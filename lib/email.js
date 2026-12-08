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
  /* A second person watching the registrar's inbox. Comma-separated, validated
     below so a typo cannot silently swallow the copy. */
  const adminEmails = clean(process.env.ADMIN_EMAILS, 400)
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean)
    .filter((a) => isValidEmail(a) && a.toLowerCase() !== schoolEmail.toLowerCase());
  const split =
    provider === 'resend' && Boolean(resendKey) && Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

  return {
    dryRun,
    provider,
    split,
    resendKey,
    resendFrom: clean(process.env.RESEND_FROM, 300),
    schoolEmail,
    adminEmails,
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
 * The address a family sees in their inbox.
 *
 * This used to fall back to `onboarding@resend.dev`. That is Resend's own
 * shared sender: it is not the school, it is shared with every other account
 * on the platform, and a family receiving an enrollment confirmation from it
 * has every reason to file it as spam. Gmail's own sender is a real, signed,
 * reputable address, so that is the fallback now.
 *
 * `RESEND_FROM` still wins, and should be set to an address on a verified
 * domain once one exists. Without a verified domain Resend will reject
 * anything else, and the campus quietly falls back to Gmail rather than
 * shipping mail from a stranger's address.
 */
function resolveResendFrom(config) {
  if (config.resendFrom) return config.resendFrom;
  if (config.user && isValidEmail(config.user)) {
    return `${config.fromName} <${config.user}>`;
  }
  return `${config.fromName} <${PROGRAM.school.email}>`;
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
  const { replyTo, subject, html, text } = message;
  /* `headers` is optional on this API and passed through as given. */

  /* Without a verified domain, Resend delivers only to the account owner.
     Rather than let the request fail, the school becomes the envelope
     recipient and the real recipient rides along in Reply-To — so replying
     still reaches the family, and nothing is lost. */
  const restricted = !config.resendFrom;
  let to = recipients;
  let effectiveReplyTo = replyTo;

  if (restricted && config.schoolEmail) {
    const school = splitAddress(config.schoolEmail).email;
    if (school && !recipients.includes(school)) {
      effectiveReplyTo = recipients[0] || replyTo;
      to = [school];
    }
  }

  const payload = { from: resolveResendFrom(config), to, subject, html, text };
  if (effectiveReplyTo) payload.reply_to = effectiveReplyTo;
  if (message.cc && !recipients.includes(message.cc)) payload.cc = [message.cc];
  if (message.headers && Object.keys(message.headers).length) {
    payload.headers = message.headers;
  }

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
  const { replyTo, subject, html, text, cc } = message;
  const transport = getTransport(config);
  const info = await transport.sendMail({
    from: `"${config.fromName}" <${config.user}>`,
    to: recipients.join(', '),
    /* A cc that is already a recipient is sent twice. This was carried in the
       envelope object and then dropped here, so a second registrar set in
       ADMIN_EMAILS was silently never copied. */
    cc: cc && !recipients.includes(cc) ? cc : undefined,
    replyTo: replyTo || undefined,
    subject,
    text,
    html,
    headers: message.headers && Object.keys(message.headers).length ? message.headers : undefined
  });
  return { messageId: info.messageId };
}

/**
 * Send one message. Never throws.
 * @returns {Promise<{ok:boolean, skipped?:boolean, error?:string, messageId?:string}>}
 */
/**
 * Send one message to one logical recipient. Never throws.
 *
 * `cc` exists for one deliberate case: a second admin address watching the
 * school's copy. It is never used to put the family and the registrar on the
 * same message — the registrar's copy carries notes the parent must not read,
 * and neither party should be handed the other's address.
 */
async function sendMail({
  to,
  cc,
  replyTo,
  subject,
  html,
  text,
  reason,
  channel,
  kind,
  name,
  greeting
}) {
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

  const message = {
    cc: cc ? splitAddress(cc).email : '',
    replyTo,
    subject,
    html,
    text,
    kind,
    name,
    greeting,
    to: recipients[0],
    config,
    reason
  };
  message.text = buildPlainText(message);
  message.headers = unsubscribeHeaders(message, config);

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

/* ══════════════════════════════════════════════════════════════════════════
   THE PLAIN-TEXT TWIN

   Every message carries a text/plain part as well as its HTML. This is not a
   courtesy for old mail clients — it is the single cheapest defence against
   the spam folder. A message whose entire body is one <table> of inline styles
   with no readable text has almost nothing for a spam filter to judge, and a
   family receiving mail they never asked for from an unfamiliar sender is
   precisely the profile filters are built to distrust.

   The templates already write a terse plain-text version for humans. This gives
   Gmail and Outlook the document they can actually score: a greeting, the
   figures, the offer, the sender's identity, an unsubscribe-shaped line, and
   `List-Unsubscribe`, which is what a provider wants to see before it trusts a
   sender with the inbox.

   Deliberately NOT done: hiding "spam trigger" words, fake-looking transactions,
   or a fake unsubscribe link. Filters are not fooled by any of that, and a real
   opt-out promise the school cannot honour is worse than none.
   ══════════════════════════════════════════════════════════════════════════ */

/* Locals that are a role, not a person. Greeting one of these by name reads
   like a mailing list that has never met you. */
const SYNTHETIC_LOCALS = new Set([
  'school',
  'admin',
  'info',
  'enrollments',
  'enrollment',
  'registrar',
  'office',
  'hello',
  'hi',
  'contact',
  'mail',
  'support',
  'team',
  'noreply',
  'donotreply',
  'postmaster',
  'webmaster',
  'billing',
  'accounts'
]);

/**
 * "juan.dela.cruz@x.com" → "Juan Dela Cruz".
 * Returns '' when the local part is a role, an address with a `+tag`, or
 * nothing a person could be called — never a guess a greeting would expose.
 */
function humanNameFromEmail(email) {
  const local = String(email || '').split('@')[0] || '';
  if (local.includes('+')) return '';
  const flat = local.toLowerCase().replace(/[._-]+/g, '');
  if (SYNTHETIC_LOCALS.has(flat)) return '';
  const words = local
    .replace(/[._-]+/g, ' ')
    .replace(/\d+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (!words.length) return '';
  return words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

/** Address the parent the way a person would, falling back gracefully. */
function greetingName(message, config) {
  const looksSynthetic =
    /^(school|admin|info|no-?reply|do-?not-?reply|postmaster|enrollments?)$/i.test(
      (String(message.name || '').split(' ')[0] || '')
    );
  if (message.greeting) return message.greeting;
  if (message.kind === 'school') {
    /* The registrar is not being greeted; the school is being told. */
    return '';
  }
  /* "Maria Bautista" → "Maria": a greeting uses the given name, and a parent
     called "Maria Bautista" should not be greeted with their own full name
     as though it were a form field. */
  const given = String(message.name || '').trim().split(/\s+/)[0] || '';
  if (given && !looksSynthetic) return given;
  const derived = humanNameFromEmail(message.to);
  /* The derived name gets the same scrutiny as a typed one. */
  if (derived && SYNTHETIC_LOCALS.has(derived.replace(/\s+/g, '').toLowerCase())) return '';
  return derived || '';
}

/**
 * Build the text/plain body: the last body paragraph, a real signature, the
 * opt-out line. Deterministic — same message in, same string out, so the
 * sample build stays byte-identical.
 */
function buildPlainText(message) {
  const config = message.config || getConfig();
  const body = String(message.text || '').replace(/\r\n/g, '\n').trim();
  const name = greetingName(message, config);
  const lines = [];

  if (name) {
    lines.push(`Hello ${name},`, '');
  } else if (message.kind === 'school') {
    lines.push('A new submission on the enrollment form.', '');
  }

  lines.push(body, '');

  /* A signature is a trust signal: a real organisation, a real address, a real
     phone number a reader could call. */
  lines.push('—');
  lines.push(PROGRAM.school.name);
  lines.push(PROGRAM.school.address);
  lines.push(`Call or message: ${PROGRAM.school.phoneDisplay}`);
  lines.push(`Email: ${PROGRAM.school.email}`);
  lines.push(PROGRAM.school.messenger);

  if (message.kind === 'school') {
    lines.push(
      '',
      'You receive this because it was sent to the enrollment form on',
      'saturdaycreators.vercel.app. It is an operational notification about a',
      'submission, not a newsletter.'
    );
  } else {
    lines.push(
      '',
      'You receive this because someone used this address to enroll a student in',
      'the Creative Digital Arts Program. If that was not you, reply to this',
      'message and we will remove the record — you will not be contacted again.'
    );
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

function unsubscribeHeaders(message, config) {
  if (message.kind === 'school') return {};
  const mailto = `mailto:${config.schoolEmail}?subject=${encodeURIComponent(
    'Remove my address'
  )}`;
  /* RFC 8058: `List-Unsubscribe-Post` tells a provider to POST an opt-out to
     the URL in `List-Unsubscribe`. A mailto: cannot be posted to, so
     declaring one-click over a bare mailto advertises an endpoint that does
     not exist — a provider that honours the header finds nothing there, which
     is worse than not claiming the capability at all.

     There is no unsubscribe endpoint in api/, and nothing server-side to
     record an opt-out against (this app stores nothing). So the honest header
     is the mailto alone, which a reader can act on and a person can honour. */
  return {
    'List-Unsubscribe': `<${mailto}>`,
    'X-Entity-Ref-ID': String(message.reason || 'enrollment')
  };
}

/**
 * Log what will decide whether this mail lands in an inbox, every cold start.
 *
 * Deliberately one line and deliberate about not promising anything: no code
 * change can force Gmail to accept a message. What code can do is refuse the
 * configurations that are known to fail, and say so where an operator will see
 * it. Silent misconfiguration is what actually costs an enrollment.
 */
function deliverabilityReport(config) {
  const problems = [];
  const from = config.provider === 'resend' ? resolveResendFrom(config) : `"${config.fromName}" <${config.user}>`;
  const fromAddress = splitAddress(from).email || '';

  if (!config.dryRun && config.provider === 'resend' && !config.resendFrom) {
    problems.push(
      'RESEND_FROM is not set: Resend will only deliver to the account owner. The family copy will fall back to Gmail.'
    );
  }
  if (!config.dryRun && config.provider === 'resend' && !config.user) {
    problems.push('SMTP_USER is not set: there is no fallback sender for the family copy.');
  }
  if (!config.dryRun && config.provider === 'smtp' && (!config.user || !config.pass)) {
    problems.push('SMTP_USER / SMTP_PASS are missing: no mail can be sent at all.');
  }
  if (fromAddress && /resend\.dev$/i.test(fromAddress)) {
    problems.push('The sender is a shared resend.dev address. Set RESEND_FROM to a verified domain.');
  }

  console.log(
    `[email:deliverability] provider=${config.provider} dryRun=${config.dryRun} from=${fromAddress || '(none)'} ` +
      `school=${config.schoolEmail} admin=${config.adminEmails.length ? config.adminEmails.join(',') : '(none)'} ` +
      `problems=${problems.length ? problems.length : 0}`
  );
  problems.forEach((p) => console.warn(`[email:deliverability] ${p}`));
  return problems;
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
  deliverabilityReport,
  buildPlainText,
  unsubscribeHeaders,
  humanNameFromEmail,
  resolveResendFrom,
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
