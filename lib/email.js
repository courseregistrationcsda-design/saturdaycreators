'use strict';

/* ══════════════════════════════════════════════════════════════════════════
   EMAIL PLUMBING — CSDA Bookreative Edition

   Design goals:
     · Never crash a request. Callers get { ok, skipped, error } and decide.
     · Fail loudly in the logs (Vercel → Logs) but gracefully for the family.
     · Work locally with zero credentials via EMAIL_DRY_RUN=true.

   Two ways to send, chosen by environment variables:
     1. Resend  — one HTTPS call, works anywhere, no SMTP ports (default)
     2. SMTP    — Gmail app password, kept as a fallback
   ══════════════════════════════════════════════════════════════════════════ */

const PROGRAM = require('../data/program.js');

let nodemailer = null; // lazily required — only needed for the SMTP path

function getNodemailer() {
  if (!nodemailer) {
    // eslint-disable-next-line global-require
    nodemailer = require('nodemailer');
  }
  return nodemailer;
}

const COLORS = {
  ink: '#2b1622',
  berry: '#990340',
  green: '#025e46',
  teal: '#14b3c7',
  amber: '#ad6704',
  line: '#e7e1da',
  muted: '#7b7270',
  body: '#3f3a38',
  paper: '#fffaf4'
};

/** Trim + collapse whitespace, strip CR/LF (header-injection safe). */
function clean(value, maxLength = 200) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Deliberately conservative address check: reject obvious junk and any
 * character that could be used for header injection. Not an RFC 5322 parser.
 */
function isValidEmail(value) {
  const email = clean(value, 254);
  if (!email) return false;
  if (/[<>()[\],;:\\"]/.test(email)) return false;
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(email);
}

function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getConfig() {
  const dryRun =
    String(process.env.EMAIL_DRY_RUN || '').toLowerCase() === 'true' ||
    String(process.env.EMAIL_DRY_RUN || '') === '1';

  const resendKey = process.env.RESEND_API_KEY || '';

  // EMAIL_PROVIDER wins; otherwise Resend whenever a key exists.
  const explicit = String(process.env.EMAIL_PROVIDER || '').toLowerCase();
  let provider = explicit === 'smtp' || explicit === 'resend' ? explicit : '';
  if (!provider) provider = resendKey ? 'resend' : 'smtp';

  /* Both channels configured? Alert the school through Resend (reliable) and
     reach the family through Gmail — Resend needs a verified domain before it
     can email anyone outside the account owner. */
  const schoolEmail = clean(process.env.SCHOOL_EMAIL, 254) || PROGRAM.school.email;
  const split =
    provider === 'resend' && Boolean(resendKey) && Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

  return {
    dryRun,
    provider,
    split,
    resendKey,
    resendFrom: clean(process.env.RESEND_FROM, 300),
    schoolEmail,
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || 'true').toLowerCase() !== 'false',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    fromName: clean(process.env.MAIL_FROM_NAME, 100) || PROGRAM.school.name,
    allowedOrigin: clean(process.env.ALLOWED_ORIGIN, 300) || ''
  };
}

/**
 * Resend requires a verified sending domain. Until one is verified you may
 * only send from onboarding@resend.dev and only to your own account address,
 * so the school inbox is the envelope recipient and the real parent address
 * rides along as Reply-To.
 */
function resolveResendFrom(config) {
  if (config.resendFrom) return config.resendFrom;
  return `${config.fromName} <onboarding@resend.dev>`;
}

function splitAddress(value) {
  // "Name <a@b.com>" → { name, email }
  const str = String(value || '').trim();
  const match = str.match(/^(.*?)\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1].replace(/^"|"$/g, '').trim(), email: match[2].trim() };
  return { name: '', email: str };
}

let cachedTransport = null;

function getTransport(config) {
  if (cachedTransport) return cachedTransport;
  if (!config.user || !config.pass) throw new Error('SMTP_USER / SMTP_PASS are not configured');
  const mailer = getNodemailer();
  cachedTransport = mailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
    // Keep serverless calls short: fail fast rather than hang the request.
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    pool: false
  });
  return cachedTransport;
}

async function sendViaResend(config, message, recipients) {
  const { cc, replyTo, subject, html, text } = message;
  const payload = { from: resolveResendFrom(config), to: recipients, subject, html, text };
  if (cc && cc !== recipients[0]) payload.cc = [cc];
  if (replyTo) payload.reply_to = replyTo;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    let body = {};
    try {
      body = await res.json();
    } catch (err) {
      body = {};
    }

    if (!res.ok) {
      const detail =
        (body && (body.message || (body.error && body.error.message))) ||
        `Resend responded ${res.status}`;
      const error = new Error(detail);
      error.statusCode = res.status;
      error.detail = body;
      throw error;
    }

    return { messageId: body.id || 'resend-ok' };
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaSmtp(config, message, recipients) {
  const { cc, replyTo, subject, html, text } = message;
  const transport = getTransport(config);
  const info = await transport.sendMail({
    from: `"${config.fromName}" <${config.user}>`,
    to: recipients.join(', '),
    cc: cc && cc !== recipients[0] ? cc : undefined,
    replyTo: replyTo || undefined,
    subject,
    text,
    html
  });
  return { messageId: info.messageId };
}

/**
 * Send one message. Never throws.
 * @returns {Promise<{ok:boolean, skipped?:boolean, error?:string, messageId?:string}>}
 */
async function sendMail({ to, cc, replyTo, subject, html, text, reason, channel }) {
  const config = getConfig();

  const useProvider =
    channel === 'resend' && config.resendKey
      ? 'resend'
      : channel === 'smtp' && config.user && config.pass
        ? 'smtp'
        : config.provider;

  const recipients = (Array.isArray(to) ? to : [to]).map((a) => splitAddress(a).email).filter(Boolean);

  if (!recipients.length) return { ok: false, skipped: true, error: 'No recipients resolved' };

  if (config.dryRun) {
    console.log(`[email:dry-run:${useProvider}] ${reason || 'mail'} → ${recipients.join(', ')} | ${subject}`);
    return { ok: true, skipped: true, messageId: 'dry-run', reason: 'EMAIL_DRY_RUN' };
  }

  const message = { cc: cc ? splitAddress(cc).email : '', replyTo, subject, html, text };

  try {
    const result =
      useProvider === 'resend'
        ? await sendViaResend(config, message, recipients)
        : await sendViaSmtp(config, message, recipients);

    console.log(
      `[email:sent:${useProvider}] ${reason || 'mail'} → ${recipients.join(', ')} | ${subject} | ${result.messageId}`
    );
    return { ok: true, messageId: result.messageId };
  } catch (error) {
    console.error(`[email:failed:${useProvider}] ${reason || 'mail'} → ${recipients.join(', ')}`, {
      message: error && error.message,
      code: error && error.code,
      statusCode: error && error.statusCode,
      detail: error && error.detail
    });
    return { ok: false, error: (error && error.message) || 'Send failed' };
  }
}

/** Shared HTML shell so every email looks like the same brand. */
function wrapHtml(title, innerHtml, preheader) {
  const pre = preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>`
    : '';
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f1ea;">
${pre}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea;padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;
                    font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;
                    box-shadow:0 6px 24px rgba(43,22,34,.10);">
        <tr>
          <td style="background:${COLORS.green};padding:24px 28px;">
            <div style="color:#a9d3c6;font-size:11px;letter-spacing:.18em;text-transform:uppercase;font-weight:700;">
              ${escapeHtml(PROGRAM.school.name)}
            </div>
            <div style="color:#ffffff;font-size:21px;font-weight:800;margin-top:6px;line-height:1.2;">
              ${escapeHtml(PROGRAM.program.name)}
            </div>
            <div style="color:#bfe3d8;font-size:12px;margin-top:4px;font-style:italic;">
              ${escapeHtml(PROGRAM.program.edition)}
            </div>
          </td>
        </tr>
        <tr><td style="padding:28px;color:${COLORS.body};font-size:15px;line-height:1.6;">
          ${innerHtml}
        </td></tr>
        <tr>
          <td style="padding:20px 28px;background:${COLORS.paper};border-top:1px solid ${COLORS.line};
                     color:${COLORS.muted};font-size:12px;line-height:1.6;">
            <strong style="color:${COLORS.green};">${escapeHtml(PROGRAM.school.name)}</strong><br>
            ${escapeHtml(PROGRAM.school.address)}<br>
            ${escapeHtml(PROGRAM.school.email)}
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

/**
 * One label/value row.
 *
 * `value` is escaped by default. Callers that need a link or a coloured figure
 * use `detailRowHtml`, which trusts the string — and every call site of that
 * must escape its own user-supplied parts. Passing markup into `detailRow`
 * printed the raw tags in the first draft of the confirmation email.
 */
function detailRow(label, value) {
  return detailRowHtml(label, escapeHtml(value));
}

function detailRowHtml(label, html) {
  return `<tr>
    <td style="padding:9px 0;border-bottom:1px solid ${COLORS.line};color:${COLORS.muted};
               font-size:13px;width:150px;vertical-align:top;">${escapeHtml(label)}</td>
    <td style="padding:9px 0;border-bottom:1px solid ${COLORS.line};color:${COLORS.ink};
               font-size:14px;font-weight:600;">${html}</td>
  </tr>`;
}

module.exports = {
  PROGRAM,
  COLORS,
  clean,
  isValidEmail,
  escapeHtml,
  getConfig,
  sendMail,
  wrapHtml,
  detailRow,
  detailRowHtml,
  splitAddress
};
