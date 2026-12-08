'use strict';

/* ══════════════════════════════════════════════════════════════════════════
   EMAIL TEMPLATES

   Three messages:
     · schoolNotification  — the registrar's copy of an enrollment
     · studentConfirmation — the family's receipt and next steps
     · waitlistNotification— a "tell me when Term 2 opens" email
   Every figure comes from the same quote the parent saw on screen.
   ══════════════════════════════════════════════════════════════════════════ */

const { PROGRAM, COLORS, escapeHtml, wrapHtml, detailRow, detailRowHtml } = require('./email');
const Quote = require('./quote');

const F = PROGRAM.fees;

/**
 * A Philippine mobile is written 0917 123 4567 locally. `tel:` wants the
 * country code, and dropping it makes the link fail for anyone ringing from
 * abroad or on a dual-SIM phone that defaults to +63.
 */
function telHref(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) return '+63' + digits.slice(1);
  if (digits.length === 12 && digits.startsWith('63')) return '+' + digits;
  if (digits.length === 10 && digits.startsWith('9')) return '+63' + digits;
  return digits;
}

/** The term's one-word kicker. Stored with parentheses, so never re-wrap it. */
function kickerOf(term) {
  const k = String(term.kicker || '').trim();
  if (!k) return '';
  return k.startsWith('(') ? k : '(' + k + ')';
}

function amount(quote) {
  return Quote.peso(quote.total);
}

function scheduleTable(quote) {
  const rows = quote.parts
    .map(
      (part, i) => `<tr>
      <td style="padding:8px 0;border-bottom:1px solid ${COLORS.line};color:${COLORS.muted};font-size:13px;">
        ${i + 1} · ${escapeHtml(part.due.label)}
      </td>
      <td style="padding:8px 0;border-bottom:1px solid ${COLORS.line};color:${COLORS.body};font-size:12.5px;">
        ${escapeHtml(part.due.note || (part.due.latest ? 'latest ' + Quote.shortDate(part.due.latest) : ''))}
      </td>
      <td style="padding:8px 0;border-bottom:1px solid ${COLORS.line};color:${COLORS.ink};
                 font-size:14px;font-weight:700;text-align:right;white-space:nowrap;">
        ${Quote.peso(part.amount)}
      </td>
    </tr>`
    )
    .join('');

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 4px;">
    ${rows}
    <tr>
      <td style="padding:12px 0 0;color:${COLORS.ink};font-size:14px;font-weight:800;">Total</td>
      <td></td>
      <td style="padding:12px 0 0;color:${COLORS.berry};font-size:17px;font-weight:900;text-align:right;">
        ${amount(quote)}
      </td>
    </tr>
  </table>`;
}

function lineTable(quote) {
  return quote.lines
    .map(
      (line) => `<tr>
      <td style="padding:8px 0;border-bottom:1px solid ${COLORS.line};color:${COLORS.ink};font-size:13.5px;">
        <strong>${escapeHtml(line.label)}</strong>
        ${line.detail ? `<div style="color:${COLORS.muted};font-size:12px;font-weight:400;">${escapeHtml(line.detail)}</div>` : ''}
      </td>
      <td style="padding:8px 0;border-bottom:1px solid ${COLORS.line};color:${COLORS.ink};
                 font-size:14px;font-weight:700;text-align:right;white-space:nowrap;vertical-align:top;">
        ${Quote.peso(line.price)}
      </td>
    </tr>`
    )
    .join('');
}

function discountLine(quote) {
  if (!quote.saving) return '';
  return `<p style="margin:10px 0 0;color:${COLORS.green};font-size:13px;font-weight:700;">
    You save ${Quote.peso(quote.saving)}${quote.saving ? ` (${pctOff(quote)} off the regular rate)` : ''}.
  </p>`;
}

/* ── The registrar's copy ─────────────────────────────────────────────── */
function schoolNotification(reg) {
  const q = reg.quote;

  const inner = `
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;
              color:${COLORS.berry};font-weight:800;">New enrollment · ${escapeHtml(reg.reference)}</p>
    <h1 style="margin:0 0 18px;font-size:24px;line-height:1.25;color:${COLORS.ink};">
      ${escapeHtml(reg.studentName)}${reg.siblingName ? ' + ' + escapeHtml(reg.siblingName) : ''}
    </h1>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${detailRow('Reference', reg.reference)}
      ${detailRow('Student', reg.studentName)}
      ${detailRow('Age / bracket', reg.ageBracket + (reg.age ? ' · ' + reg.age : ''))}
      ${detailRow('Grade', reg.grade)}
      ${detailRow('Parent / guardian', reg.parentName)}
      ${detailRow('Parent email', reg.parentEmail)}
      ${detailRow('Parent phone', reg.parentPhone)}
      ${detailRow('Student email', reg.studentEmail || '—')}
      ${detailRow('Plan', q.isTestDrive ? 'First-Session Test Drive' : Program_planName(q))}
      ${detailRow('Payment', q.paymentPlan.label + ' (' + q.parts.length + ' payment' + (q.parts.length > 1 ? 's' : '') + ')')}
      ${detailRow('Legacy family', reg.legacy ? 'Yes — verify previous enrollment' : 'No')}
      ${detailRow('Sibling', reg.siblingName ? `${reg.siblingName} (${reg.siblingGrade || 'grade not given'})` : '—')}
      ${detailRow('Quoted total', amount(q))}
      ${detailRow('Submitted', reg.submittedAt)}
    </table>

    ${
      reg.notes
        ? `<div style="margin:18px 0 0;padding:14px 16px;background:#faf7f2;border-radius:10px;
                     border-left:3px solid ${COLORS.amber};">
            <p style="margin:0 0 4px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;
                      color:${COLORS.amber};font-weight:800;">Notes from the parent</p>
            <p style="margin:0;color:${COLORS.body};font-size:14px;line-height:1.55;white-space:pre-wrap;">${escapeHtml(
              reg.notes
            )}</p>
          </div>`
        : ''
    }

    <p style="margin:22px 0 0;font-size:13px;color:${COLORS.muted};">
      Next step: call the parent to verify the enrollment and the details above, then send the
      payment instructions and the official CSDA registration form. The seat is held, not confirmed,
      until that call happens.
    </p>

    <div style="margin:22px 0 0;padding:16px 18px;background:#fff6f9;border-radius:12px;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
                color:${COLORS.berry};font-weight:800;">Quick actions</p>
      <a href="mailto:${escapeHtml(reg.parentEmail)}" style="display:inline-block;margin:0 8px 0 0;
         padding:10px 16px;background:${COLORS.green};color:#fff;text-decoration:none;
         border-radius:8px;font-size:13px;font-weight:700;">Email the parent</a>
      <a href="tel:${escapeHtml(telHref(reg.parentPhone))}" style="display:inline-block;
         padding:10px 16px;background:#ffffff;border:1px solid ${COLORS.line};color:${COLORS.ink};
         text-decoration:none;border-radius:8px;font-size:13px;font-weight:700;">Call ${escapeHtml(reg.parentPhone)}</a>
    </div>
  `;

  return {
    to: 'school',
    replyTo: reg.parentEmail,
    kind: 'school',
    subject: `[Bookreative] ${reg.reference} · ${reg.studentName} · ${q.isTestDrive ? 'Test drive' : Program_planName(q)} · ${amount(q)}`,
    html: wrapHtml('New enrollment', inner, `${reg.studentName} — ${amount(q)} quoted`),
    text: textSummary(reg)
  };
}

/* The form submits "Grade 5" but the samples pass "5", and the template used
   to prepend "Grade " to whatever it was given — so a real parent's email read
   "Grade Grade 5". Normalise here, once, and let both shapes be correct. */
function gradeLabel(value) {
  const raw = String(value === null || value === undefined ? '' : value).trim();
  if (!raw) return '—';
  if (/^grade\b/i.test(raw)) return raw.replace(/^grade\s*/i, 'Grade ');
  if (/^\d+$/.test(raw)) return `Grade ${raw}`;
  return raw;
}

/* "Noelle Quitos or Jofel Valencia" — one place, from program.js. */
function contactNames() {
  const names = (PROGRAM.school.contacts || []).map((c) => c.name);
  if (!names.length) return 'our registrar';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

/* "Noelle Quitos on 0956 5977 279 or Jofel Valencia on 0925 787 4791" —
   a name is only useful beside the number that reaches that person. */
function contactNamesPhones() {
  const cs = (PROGRAM.school.contacts || []).filter((c) => c.name);
  if (!cs.length) return `${PROGRAM.school.phoneDisplay}`;
  return cs
    .map((c) => `${c.name}${c.phone ? ' on ' + c.phone : ''}`)
    .join(' or ');
}

function Program_planName(q) {
  const p = Quote.plan(q.planId);
  return p ? p.label : 'Single term';
}

function textSummary(reg) {
  const q = reg.quote;
  const lines = [
    `NEW ENROLLMENT · ${reg.reference}`,
    `Student: ${reg.studentName} (${reg.ageBracket}${reg.age ? ', age ' + reg.age : ''}) · ${gradeLabel(reg.grade)}`,
    `Parent: ${reg.parentName} · ${reg.parentEmail} · ${reg.parentPhone}`,
    `Plan: ${q.isTestDrive ? 'First-Session Test Drive' : Program_planName(q)}`,
    `Payment: ${q.paymentPlan.label} — ${q.parts.map((p) => Quote.peso(p.amount)).join(' + ')}`,
    `Total: ${amount(q)}`,
    reg.siblingName ? `Sibling: ${reg.siblingName}` : '',
    reg.notes ? `Notes: ${reg.notes}` : '',
    `Submitted: ${reg.submittedAt}`
  ];
  return lines.filter(Boolean).join('\n');
}

/* ── The family's copy ────────────────────────────────────────────────── */
/* ── Shared blocks for the family's copy ──────────────────────────────────
   These are what make the confirmation a working document rather than a
   receipt. Every value either comes from the record (what the parent chose)
   or from the quote (what the app computed) — never typed twice.
   ──────────────────────────────────────────────────────────────────────── */

const RES = PROGRAM.resources || {};

/**
 * An empty resource is not an error — it is a promise to send it later.
 * Printing a blank row would look broken, and a placeholder URL would be
 * worse than useless, so every one of these degrades to a plain sentence.
 */
function resourceRow(label, value, hint, linkText) {
  if (!value) {
    return detailRowHtml(label, `<span style="color:${COLORS.muted};">${escapeHtml(hint)}</span>`);
  }
  const isLink = /^https?:\/\//i.test(value);
  if (!isLink) return detailRowHtml(label, escapeHtml(value));
  /* A readable label beats a pasted URL — especially a /go/ hop, which tells
     a parent nothing about where they are going. */
  const text = linkText || value.replace(/^https?:\/\//, '');
  return detailRowHtml(
    label,
    `<a href="${escapeHtml(value)}" style="color:${COLORS.green};font-weight:700;text-decoration:none;">${escapeHtml(text)}</a>`
  );
}

/**
 * The discount as a percentage, honestly.
 *
 * `q.savingPercent` rounds, so a 12.5% plan printed as "13%" beside a plan
 * card that says 12.5%. A price table has to agree with the thing it is
 * pricing, so keep one decimal when the number is not whole.
 */
function pctOff(q) {
  if (!q.regular) return '0%';
  const exact = (q.saving / q.regular) * 100;
  const rounded = Math.round(exact * 10) / 10;
  return (Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)) + '%';
}

/** The five standing resources, always in the same order. */
function resourcesTable() {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${resourceRow(
      'Class link',
      RES.classLink ? PROGRAM.site.url + '/go/class' : '',
      'Sent by your registrar before session 1',
      'Open the class link'
    )}
    ${resourceRow('Software', RES.software, 'Sent by your registrar before session 1')}
    ${resourceRow('Drive folder', RES.drive, 'Sent by your registrar before session 1')}
    ${resourceRow(
      'Discord',
      RES.discord ? PROGRAM.site.url + '/go/discord' : '',
      'Invite sent by your registrar before session 1',
      'Join the class server'
    )}
  </table>`;
}

/**
 * "What you chose" vs "what it costs" — two separate tables on purpose.
 * The first is the record of the parent's decisions. The second is the
 * arithmetic the server performed on those decisions. Keeping them apart is
 * what lets a family check the sum without trusting the total.
 */
function computedTable(q) {
  const term = PROGRAM.terms[0];
  const rows = [];

  rows.push(detailRow('Sessions', `${q.sessions} × ${Quote.peso(PROGRAM.fees.basePerSession)} base per session`));
  rows.push(detailRow('List price', Quote.peso(q.regular)));
  if (q.saving > 0) {
    rows.push(
      detailRowHtml(
        'Discount applied',
        `<span style="color:${COLORS.green};font-weight:700;">−${Quote.peso(q.saving)} (${pctOff(q)})</span>`
      )
    );
  }
  rows.push(
    detailRowHtml(
      'Total due',
      `<strong style="color:${COLORS.berry};font-size:16px;">${Quote.peso(q.total)}</strong>`
    )
  );
  rows.push(detailRow('Effective per session', Quote.peso(q.perSession)));
  rows.push(
    detailRow(
      'Terms covered',
      `${q.terms} ${q.terms === 1 ? 'term' : 'terms'} · ${term.title}${
        q.terms > 1 ? ' onward' : ''
      }`
    )
  );
  rows.push(detailRow('Instalments', `${q.parts.length} · ${escapeHtml(q.paymentPlan.label)}`));

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join('')}</table>`;
}

/** What the family told us, echoed back so a typo is caught before the call. */
function chosenTable(reg, q) {
  const siblings = reg.siblings || 0;
  const rows = [
    detailRow('Student', reg.studentName),
    detailRow('Age · grade', `${reg.ageBracket || '—'}${reg.age ? ' · age ' + reg.age : ''} · ${gradeLabel(reg.grade)}`),
    detailRow('Parent or guardian', reg.parentName),
    detailRow('Mobile', reg.parentPhone),
    detailRow('Parent email', reg.parentEmail),
    detailRow('Student email', reg.studentEmail || 'Not given'),
    detailRow('Plan', q.isTestDrive ? 'First-Session Test Drive' : Program_planName(q)),
    detailRow('Payment', q.paymentPlan.label),
    detailRow(
      'Enrolling',
      siblings > 0
        ? `${1 + siblings} children${reg.siblingName ? ` — sibling ${reg.siblingName}${reg.siblingGrade ? ', Grade ' + reg.siblingGrade : ''}` : ''}`
        : '1 child'
    )
  ];
  if (reg.notes) rows.push(detailRow('Notes', reg.notes));
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join('')}</table>`;
}

/** The hotline block — read from data, never retyped. */
function hotlineBlock() {
  const S = PROGRAM.school;
  return `<div style="margin:22px 0 0;padding:16px;background:${COLORS.paper};
              border:1px solid ${COLORS.line};border-radius:12px;">
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;
              color:${COLORS.muted};font-weight:800;">Hotline</p>
    ${registrarLines()}
    ${
      /* Only when someone on the list has no number of their own — otherwise
         the line repeats the two names directly above it. */
      (PROGRAM.school.contacts || []).some((c) => c.name && !c.phone)
        ? `<p style="margin:0 0 6px;font-size:13px;color:${COLORS.body};">
      Look for <strong>${escapeHtml(contactNames())}</strong>
    </p>`
        : '<p style="margin:0 0 6px;"></p>'
    }
    <p style="margin:0 0 2px;font-size:13px;">
      <a href="mailto:${escapeHtml(S.email)}" style="color:${COLORS.green};font-weight:700;text-decoration:none;">${escapeHtml(S.email)}</a>
    </p>
    <p style="margin:0;font-size:13px;">
      <a href="${escapeHtml(S.messenger)}" style="color:${COLORS.green};font-weight:700;text-decoration:none;">Message us on Messenger</a>
    </p>
    <p style="margin:8px 0 0;font-size:12px;color:${COLORS.muted};line-height:1.5;">
      ${escapeHtml(S.address)}
    </p>
  </div>`;
}

/* One row per registrar: the person's name, then a number that dials them.
   Falls back to the single school line if no contact carries a number. */
function registrarLines() {
  const cs = (PROGRAM.school.contacts || []).filter((c) => c.phone);
  if (!cs.length) {
    const S = PROGRAM.school;
    return `<p style="margin:0 0 2px;font-size:16px;font-weight:800;color:${COLORS.ink};">
      <a href="tel:${escapeHtml(S.phoneDial)}" style="color:${COLORS.ink};text-decoration:none;">${escapeHtml(S.phoneDisplay)}</a>
    </p>`;
  }
  return cs
    .map(
      (c) => `<p style="margin:0 0 2px;font-size:14px;color:${COLORS.body};">
      <a href="tel:${escapeHtml(c.phoneDial || c.phone.replace(/\s/g, ''))}"
         style="color:${COLORS.ink};font-weight:800;text-decoration:none;">${escapeHtml(c.phone)}</a>
      <span style="color:${COLORS.muted};"> · ${escapeHtml(c.name)}</span>
    </p>`
    )
    .join('');
}

/* ── How to pay ───────────────────────────────────────────────────────────
   A parent must never deposit money against a seat nobody has verified. So
   the call comes first, in a numbered list, and the account sits underneath
   it rather than above. The warning is not decoration — it is the sentence
   that stops a wrong payment.
   ──────────────────────────────────────────────────────────────────────── */
function paymentBlock(reg) {
  const P = PROGRAM.payment;
  const bank = P.bank;

  const steps = P.steps
    .map(
      (step, i) => `<tr>
      <td style="padding:0 10px 8px 0;width:22px;vertical-align:top;">
        <span style="display:inline-block;width:19px;height:19px;border-radius:50%;
                     background:${COLORS.berry};color:#ffffff;font-size:11px;font-weight:800;
                     text-align:center;line-height:19px;">${i + 1}</span>
      </td>
      <td style="padding:0 0 8px;color:${COLORS.body};font-size:13.5px;line-height:1.5;">
        ${escapeHtml(step)}
      </td>
    </tr>`
    )
    .join('');

  const rows = [
    ['Bank', bank.name],
    ['Account name', bank.accountName],
    ['Account number', bank.accountNumber]
  ]
    .map(
      ([label, value]) => `<tr>
      <td style="padding:7px 0;border-bottom:1px solid ${COLORS.line};color:${COLORS.muted};
                 font-size:12.5px;width:130px;vertical-align:top;">${escapeHtml(label)}</td>
      <td style="padding:7px 0;border-bottom:1px solid ${COLORS.line};color:${COLORS.ink};
                 font-size:14px;font-weight:700;">${escapeHtml(value)}</td>
    </tr>`
    )
    .join('');

  return `<div style="margin:24px 0 0;padding:16px;background:${COLORS.paper};
              border:1px solid ${COLORS.line};border-radius:14px;">
    <p style="margin:0 0 4px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
              color:${COLORS.berry};font-weight:800;">How to pay</p>
    <p style="margin:0 0 12px;font-size:13px;color:${COLORS.muted};line-height:1.5;">
      In this order. The call comes first for a reason.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 4px;">
      ${steps}
    </table>

    <div style="margin:10px 0 0;padding:11px 13px;background:#fdf6ee;
                border-left:3px solid ${COLORS.amber};border-radius:8px;">
      <p style="margin:0;font-size:12.5px;line-height:1.55;color:${COLORS.body};">
        <strong style="color:${COLORS.amber};">Before you send money:</strong>
        ${escapeHtml(P.warning)}
      </p>
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 0;">
      ${rows}
    </table>

    <p style="margin:10px 0 0;font-size:12.5px;color:${COLORS.body};line-height:1.5;">
      ${
        reg && reg.reference
          ? `Put your reference <strong style="color:${COLORS.berry};">${escapeHtml(reg.reference)}</strong> on the deposit slip and in the subject of your reply, so the payment is matched to your seat.`
          : 'Include your reference on the deposit slip and in the subject of your reply.'
      }
    </p>
  </div>`;
}

/** How to report an absence, in the email so it is never hunted for. */
function absenceBlock(reg) {
  const to = RES.absenceEmail || PROGRAM.school.email;
  const subject = `Absence · ${reg.studentName} · ${reg.reference}`;
  const body = [
    "Student's name: " + reg.studentName,
    'Date of absence: ',
    'Reason: ',
    '',
    'Reference: ' + reg.reference
  ].join('\n');
  const href =
    'mailto:' +
    to +
    '?subject=' +
    encodeURIComponent(subject) +
    '&body=' +
    encodeURIComponent(body);

  return `<div style="margin:18px 0 0;padding:16px;background:#fdf6ee;border:1px solid #eadfcc;border-radius:12px;">
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;
              color:${COLORS.amber};font-weight:800;">If your child misses a Saturday</p>
    <p style="margin:0 0 10px;font-size:13px;line-height:1.55;color:${COLORS.body};">
      Send an absence slip — the student's name, the date and the reason — and the class recording
      will be posted online for reference. A missed session never means a missed lesson.
    </p>
    <a href="${escapeHtml(href)}"
       style="display:inline-block;padding:10px 16px;background:${COLORS.amber};color:#ffffff;
              border-radius:999px;font-size:13px;font-weight:700;text-decoration:none;">
      Send an absence slip
    </a>
  </div>`;
}

function studentConfirmation(reg) {
  const q = reg.quote;
  // Every plan starts with Term 1, so the class details are Term 1's.
  const term = PROGRAM.terms[0];

  const inner = `
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;
              color:${COLORS.berry};font-weight:800;">Enrollment received</p>
    <h1 style="margin:0 0 10px;font-size:25px;line-height:1.25;color:${COLORS.ink};">
      Thank you, ${escapeHtml(reg.parentName.split(' ')[0] || 'and welcome')}.
    </h1>
    <p style="margin:0 0 20px;color:${COLORS.body};">
      We have ${escapeHtml(reg.studentName)}'s details for the
      <strong>${escapeHtml(PROGRAM.program.name)}</strong>${q.isTestDrive ? ' test drive' : ''}.
      Nothing has been charged. A CSDA registrar will call
      <strong>${escapeHtml(reg.parentPhone)}</strong> to confirm the seat and send the official
      registration form. Keep this reference number:
    </p>

    <div style="margin:0 0 22px;padding:18px;background:${COLORS.paper};border:1px dashed ${COLORS.berry};
                border-radius:12px;text-align:center;">
      <div style="font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:${COLORS.muted};font-weight:700;">
        Your reference
      </div>
      <div style="font-size:24px;font-weight:900;color:${COLORS.berry};letter-spacing:.04em;margin-top:4px;">
        ${escapeHtml(reg.reference)}
      </div>
    </div>

    <p style="margin:24px 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
              color:${COLORS.muted};font-weight:800;">What you selected</p>
    ${chosenTable(reg, q)}

    <p style="margin:24px 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
              color:${COLORS.muted};font-weight:800;">What we computed</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${lineTable(q)}
    </table>
    ${discountLine(q)}
    <div style="margin:14px 0 0;padding:12px 14px;background:${COLORS.paper};
                border:1px solid ${COLORS.line};border-radius:10px;">
      ${computedTable(q)}
    </div>

    <p style="margin:24px 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
              color:${COLORS.muted};font-weight:800;">How it is paid</p>
    ${scheduleTable(q)}

    <p style="margin:18px 0 0;font-size:13px;color:${COLORS.muted};">
      The first payment falls due once a registrar has called and confirmed the seat — within
      ${Quote.GRACE_DAYS} days of that call, and never later than the first session. Every payment is receipted.
    </p>

    ${paymentBlock(reg)}

    <div style="margin:16px 0 0;padding:14px 16px;background:${COLORS.greenSoft || '#e7f0ec'};
                border-radius:12px;border-left:3px solid ${COLORS.green};">
      <p style="margin:0 0 4px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;
                color:${COLORS.green};font-weight:800;">${escapeHtml(PROGRAM.refund.title)}</p>
      <p style="margin:0;font-size:13px;line-height:1.55;color:${COLORS.body};">
        <strong>${escapeHtml(PROGRAM.refund.headline)}.</strong>
        ${escapeHtml(PROGRAM.refund.short)}
      </p>
    </div>

    <p style="margin:24px 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
              color:${COLORS.muted};font-weight:800;">The class</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${detailRow('Term', `${term.n} · ${term.title} ${kickerOf(term)}`)}
      ${detailRow('Runs', `${Quote.longDate(q.calendar.first)} – ${Quote.longDate(q.calendar.last)}`)}
      ${detailRow('When', `${PROGRAM.program.weekday}, ${PROGRAM.program.time}`)}
      ${detailRow('Format', PROGRAM.program.mode)}
      ${detailRow('For', PROGRAM.program.ages)}
      ${detailRow('Output', term.output)}
    </table>

    <p style="margin:22px 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
              color:${COLORS.muted};font-weight:800;">Every session</p>
    <p style="margin:0;color:${COLORS.body};font-size:13.5px;line-height:1.9;">
      ${q.calendar.dates
        .map((d, i) => `${i + 1}. ${Quote.weekday(d)} ${Quote.longDate(d)}`)
        .join('<br>')}
    </p>
    ${
      q.calendar.skipped.length
        ? `<p style="margin:12px 0 0;font-size:12.5px;color:${COLORS.muted};">
            No class on ${q.calendar.skipped
              .map((s) => Quote.longDate(s.date) + (s.holiday ? ` (${s.holiday})` : ' (mid-term break)'))
              .join(', ')}.
          </p>`
        : ''
    }

    <p style="margin:26px 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
              color:${COLORS.muted};font-weight:800;">Your class resources</p>
    <p style="margin:0 0 10px;font-size:13px;color:${COLORS.muted};line-height:1.55;">
      Everything you need for the term, in one place. Anything marked "sent by your registrar"
      arrives before session 1 — if a link has not reached you, call the hotline below.
    </p>
    ${resourcesTable()}

    ${absenceBlock(reg)}
    ${hotlineBlock()}
  `;

  return {
    to: reg.parentEmail,
    replyTo: PROGRAM.school.email,
    /* `kind` and `name` are for the plain-text twin: the part of the message a
       spam filter actually reads, and the part a parent reads first. */
    kind: 'family',
    name: reg.parentName || '',
    subject: `Enrollment received · ${reg.reference} · ${PROGRAM.program.name}`,
    html: wrapHtml(
      'Enrollment received',
      inner,
      `${reg.studentName} · ${Program_planName(q)} · ${amount(q)} · next step is a call from our registrar`
    ),
    text: [
      `Thank you — ${reg.studentName}'s details are with us.`,
      `Reference: ${reg.reference}`,
      '',
      'WHAT YOU SELECTED',
      `  Student: ${reg.studentName} (${reg.ageBracket}, ${gradeLabel(reg.grade)})`,
      `  Parent: ${reg.parentName} · ${reg.parentPhone} · ${reg.parentEmail}`,
      `  Student email: ${reg.studentEmail || 'not given'}`,
      `  Plan: ${q.isTestDrive ? 'First-Session Test Drive' : Program_planName(q)}`,
      `  Payment: ${q.paymentPlan.label}`,
      '',
      'WHAT WE COMPUTED',
      ...q.lines.map((l) => `  ${l.label}: ${Quote.peso(l.price)}`),
      `  List price: ${Quote.peso(q.regular)}`,
      `  Discount: -${Quote.peso(q.saving)} (${pctOff(q)})`,
      `  TOTAL DUE: ${Quote.peso(q.total)}`,
      `  Effective per session: ${Quote.peso(q.perSession)}`,
      `  Instalments: ${q.parts.map((p) => Quote.peso(p.amount)).join(' + ')}`,
      '',
      'HOW TO PAY — in this order',
      ...PROGRAM.payment.steps.map((step, i) => `  ${i + 1}. ${step}`),
      `  BEFORE YOU SEND MONEY: ${PROGRAM.payment.warning}`,
      `  Bank: ${PROGRAM.payment.bank.name}`,
      `  Account name: ${PROGRAM.payment.bank.accountName}`,
      `  Account number: ${PROGRAM.payment.bank.accountNumber}`,
      ...(reg.reference
        ? [`  Put your reference ${reg.reference} on the slip and in the subject of your reply.`]
        : []),
      '',
      `Class: ${PROGRAM.program.weekday}, ${PROGRAM.program.time}, starting ${Quote.longDate(q.calendar.first)}`,
      '',
      'YOUR CLASS RESOURCES',
      `  Class link: ${RES.classLink || 'sent by your registrar before session 1'}`,
      `  Software: ${RES.software || 'sent by your registrar before session 1'}`,
      `  Drive folder: ${RES.drive || 'sent by your registrar before session 1'}`,
      `  Discord: ${RES.discord ? PROGRAM.site.url + '/go/discord' : 'sent by your registrar before session 1'}`,
      '',
      'ABSENCE',
      `  Send the student name, the date and the reason to ${RES.absenceEmail || PROGRAM.school.email}.`,
      '  Recorded sessions are posted online so a missed Saturday is never a missed lesson.',
      '',
      'HOTLINE',
      `  ${contactNamesPhones()}`,
      `  ${PROGRAM.school.email}`,
      `  ${PROGRAM.school.messenger}`,
      `  ${PROGRAM.school.address}`,
      '',
      'Nothing has been charged. A CSDA registrar will call to confirm the seat.',
      `${PROGRAM.refund.headline}: ${PROGRAM.refund.short}`
    ].join('\n')
  };
}

/* ── An absence slip ──────────────────────────────────────────────────────
   Two messages from one call: the school's copy (so a registrar can mark the
   register) and the family's copy (so the parent has proof they told us).
   ──────────────────────────────────────────────────────────────────────── */
function absenceSlip(entry) {
  /* `referenceCode` lets the sample builder pin a stable code; live slips
     generate one per submission and never pass it. */
  const ref = entry.referenceCode || 'BCA-' + Quote.reference('X').slice(4);
  const S = PROGRAM.school;

  const rows = [
    detailRow('Student', escapeHtml(entry.studentName)),
    detailRow('Date of absence', escapeHtml(Quote.longDate(entry.absenceDate))),
    detailRow('Class', escapeHtml(entry.classOf || '—')),
    detailRow('Reason', escapeHtml(entry.reason)),
    detailRow('Parent email', entry.studentEmail ? escapeHtml(entry.studentEmail) : 'Not given'),
    detailRow('Enrollment reference', entry.reference ? escapeHtml(entry.reference) : 'Not given'),
    detailRow('Sent', escapeHtml(entry.submittedAt))
  ].join('');

  const schoolInner = `
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;
              color:${COLORS.amber};font-weight:800;">Absence slip</p>
    <h1 style="margin:0 0 10px;font-size:24px;line-height:1.25;color:${COLORS.ink};">
      ${escapeHtml(entry.studentName)} will miss ${escapeHtml(Quote.longDate(entry.absenceDate))}.
    </h1>
    <p style="margin:0 0 18px;color:${COLORS.body};">
      Mark the register. The recorded session will be posted online for the student to catch up.
    </p>

    <div style="margin:0 0 20px;padding:12px 16px;background:${COLORS.paper};
                border-left:3px solid ${COLORS.amber};border-radius:8px;">
      <p style="margin:0;font-size:12px;letter-spacing:.1em;text-transform:uppercase;
                color:${COLORS.muted};font-weight:800;">Slip</p>
      <p style="margin:4px 0 0;font-size:19px;font-weight:900;color:${COLORS.ink};">${escapeHtml(ref)}</p>
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>

    ${
      entry.studentEmail
        ? `<p style="margin:18px 0 0;font-size:13px;">
             <a href="mailto:${escapeHtml(entry.studentEmail)}"
                style="color:${COLORS.green};font-weight:700;text-decoration:none;">Reply to the parent</a>
           </p>`
        : ''
    }
  `;

  const familyInner = `
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;
              color:${COLORS.amber};font-weight:800;">Absence recorded</p>
    <h1 style="margin:0 0 10px;font-size:24px;line-height:1.25;color:${COLORS.ink};">
      We have ${escapeHtml(entry.studentName)}'s absence.
    </h1>
    <p style="margin:0 0 18px;color:${COLORS.body};">
      ${escapeHtml(Quote.longDate(entry.absenceDate))}${entry.classOf ? ' · ' + escapeHtml(entry.classOf) : ''}.
      You do not need to do anything else.
    </p>

    <div style="margin:0 0 20px;padding:14px 16px;background:${COLORS.greenSoft || '#e7f0ec'};
                border-left:3px solid ${COLORS.green};border-radius:10px;">
      <p style="margin:0 0 4px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;
                color:${COLORS.green};font-weight:800;">You will not fall behind</p>
      <p style="margin:0;font-size:13px;line-height:1.55;color:${COLORS.body};">
        Every session is recorded and posted online for reference. The student can watch the
        missed Saturday before the next class, and the eight Saturday dates do not change.
      </p>
    </div>

    <p style="margin:0 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
              color:${COLORS.muted};font-weight:800;">The slip</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>

    ${hotlineBlock()}
  `;

  return {
    reference: ref,
    school: {
      kind: 'school',
      subject: `Absence · ${entry.studentName} · ${Quote.longDate(entry.absenceDate)} · ${ref}`,
      html: wrapHtml(
        'Absence slip',
        schoolInner,
        `${entry.studentName} · ${Quote.longDate(entry.absenceDate)} · ${entry.reason}`
      ),
      text: [
        `ABSENCE SLIP ${ref}`,
        `Student: ${entry.studentName}`,
        `Date: ${Quote.longDate(entry.absenceDate)}`,
        `Class: ${entry.classOf || '—'}`,
        `Reason: ${entry.reason}`,
        `Parent email: ${entry.studentEmail || 'not given'}`,
        `Enrollment reference: ${entry.reference || 'not given'}`,
        '',
        'Mark the register. The recorded session will be posted online.'
      ].join('\n')
    },
    family: {
      kind: 'family',
      subject: `Absence recorded · ${entry.studentName} · ${Quote.longDate(entry.absenceDate)}`,
      html: wrapHtml(
        'Absence recorded',
        familyInner,
        `We have ${entry.studentName}'s absence for ${Quote.longDate(entry.absenceDate)}`
      ),
      text: [
        `We have ${entry.studentName}'s absence for ${Quote.longDate(entry.absenceDate)}.`,
        `Class: ${entry.classOf || '—'}`,
        `Reason noted: ${entry.reason}`,
        '',
        'Every session is recorded and posted online for reference, so a missed Saturday is not a missed lesson.',
        '',
        `Hotline: ${contactNamesPhones()}`,
        `Inbox: ${PROGRAM.school.email}`,
        PROGRAM.school.email
      ].join('\n')
    }
  };
}

/* ── The pool: a term that has not opened yet ─────────────────────────── */
function poolNotification(entry) {
  const term = entry.term;
  const reference = entry.reference || Quote.reference('BCP');

  const inner = `
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;
              color:${COLORS.berry};font-weight:800;">Pool sign-up</p>
    <h1 style="margin:0 0 16px;font-size:22px;color:${COLORS.ink};">
      Term ${term.n} · ${escapeHtml(term.title)}
    </h1>
    <p style="margin:0 0 18px;color:${COLORS.body};font-size:13.5px;">
      ${escapeHtml(term.dates)} — this term has <strong>not opened</strong>. Call the parent
      when it does; they were told a registrar would.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${detailRow('Reference', reference)}
      ${detailRow('Student', entry.studentName)}
      ${detailRow('Parent phone', entry.parentPhone)}
      ${detailRow('Parent email', entry.parentEmail)}
      ${detailRow('Student email', entry.studentEmail || '—')}
      ${detailRow('Interest', `Term ${term.n} · ${term.title} ${kickerOf(term)}`)}
      ${detailRow('Signed up', entry.submittedAt)}
    </table>
    <div style="margin:22px 0 0;padding:16px 18px;background:#fff6f9;border-radius:12px;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
                color:${COLORS.berry};font-weight:800;">Quick actions</p>
      <a href="tel:${escapeHtml(telHref(entry.parentPhone))}"
         style="display:inline-block;margin:0 8px 0 0;padding:10px 16px;background:${COLORS.green};
         color:#fff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:700;">
        Call ${escapeHtml(entry.parentPhone)}</a>
      <a href="mailto:${escapeHtml(entry.parentEmail)}" style="display:inline-block;padding:10px 16px;
         background:#ffffff;border:1px solid ${COLORS.line};color:${COLORS.ink};
         text-decoration:none;border-radius:8px;font-size:13px;font-weight:700;">Email the parent</a>
    </div>
  `;

  return {
    reference,
    to: 'school',
    replyTo: entry.parentEmail,
    kind: 'school',
    subject: `[Bookreative] Pool · Term ${term.n} ${term.title} · ${entry.studentName}`,
    html: wrapHtml(
      'Pool sign-up',
      inner,
      `Term ${term.n} · ${entry.studentName} — ${entry.parentPhone}`
    ),
    text: [
      `POOL · TERM ${term.n} ${term.title.toUpperCase()}`,
      `Reference: ${reference}`,
      `Student: ${entry.studentName}`,
      `Parent: ${entry.parentEmail} · ${entry.parentPhone}`,
      `Student email: ${entry.studentEmail || '—'}`,
      `Term runs ${term.dates} — not yet open. Call when it opens.`,
      `Signed up: ${entry.submittedAt}`
    ].join('\n')
  };
}

/* ── Pool: the parent's copy ────────────────────────────────────────────
   The school copy above is the only message this used to send, so a parent
   who handed over their email heard nothing back at all. This is the
   acknowledgement: it confirms receipt, repeats the reference, and — because
   nothing is stored and no notification fires when the term opens — gives
   them a number to chase us on rather than leaving the promise of a call
   hanging with no way to follow it up. */
function poolConfirmation(entry) {
  const term = entry.term;
  const reference = entry.reference || Quote.reference('BCP');
  const first = (entry.parentName || '').split(' ')[0];

  const inner = `
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;
              color:${COLORS.berry};font-weight:800;">Pool sign-up received</p>
    <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;color:${COLORS.ink};">
      You're in the pool${first ? ', ' + escapeHtml(first) : ''}.
    </h1>
    <p style="margin:0 0 18px;color:${COLORS.body};font-size:13.5px;">
      We have ${escapeHtml(entry.studentName)} down for
      <strong>Term ${term.n} · ${escapeHtml(term.title)}</strong>, running
      ${escapeHtml(term.dates)}. That term has <strong>not opened yet</strong>, so this is
      a note of interest rather than an enrollment — no seat is held and nothing has
      been charged.
    </p>

    <div style="margin:0 0 22px;padding:18px;background:${COLORS.paper};border:1px dashed ${COLORS.berry};
                border-radius:12px;text-align:center;">
      <div style="font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:${COLORS.muted};font-weight:700;">
        Your reference
      </div>
      <div style="font-size:24px;font-weight:900;color:${COLORS.berry};letter-spacing:.04em;margin-top:4px;">
        ${escapeHtml(reference)}
      </div>
    </div>

    <p style="margin:0 0 10px;color:${COLORS.body};font-size:13.5px;">
      A CSDA registrar will call <strong>${escapeHtml(entry.parentPhone)}</strong> when the term
      opens. <strong>If you have not heard from us, please ring us</strong> — do not assume a
      message is on its way, because the call is made by a person rather than by this system.
    </p>

    <div style="margin:20px 0 0;padding:16px 18px;background:#fff6f9;border-radius:12px;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
                color:${COLORS.berry};font-weight:800;">Reach us</p>
      <a href="tel:${escapeHtml(telHref(PROGRAM.school.phoneDisplay))}"
         style="display:inline-block;margin:0 8px 0 0;padding:10px 16px;background:${COLORS.green};
                color:#fff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:700;">
        Call ${escapeHtml(PROGRAM.school.phoneDisplay)}</a>
      <a href="mailto:${escapeHtml(PROGRAM.school.email)}"
         style="display:inline-block;padding:10px 16px;background:#ffffff;border:1px solid ${COLORS.line};
                color:${COLORS.ink};text-decoration:none;border-radius:8px;font-size:13px;font-weight:700;">
        Email us</a>
    </div>

    <p style="margin:20px 0 0;color:${COLORS.muted};font-size:12.5px;">
      To stop hearing about this term, reply to this message and we will remove it.
    </p>
  `;

  return {
    reference,
    to: entry.parentEmail,
    replyTo: PROGRAM.school.email,
    kind: 'parent',
    subject: `You're in the pool · Term ${term.n} ${term.title} · ${reference}`,
    html: wrapHtml(
      'Pool sign-up received',
      inner,
      `Term ${term.n} · ${entry.studentName} · ${reference}`
    ),
    text: [
      `POOL SIGN-UP RECEIVED`,
      `Reference: ${reference}`,
      `Student: ${entry.studentName}`,
      `Term ${term.n} · ${term.title} — ${term.dates} (not open yet)`,
      ``,
      `A registrar will call ${entry.parentPhone} when the term opens.`,
      `If you have not heard from us, please ring ${PROGRAM.school.phoneDisplay}.`,
      `The call is made by a person, not automatically by this system.`,
      ``,
      `Call: ${PROGRAM.school.phoneDisplay}`,
      `Email: ${PROGRAM.school.email}`
    ].join('\n')
  };
}

/* ── Waitlist ─────────────────────────────────────────────────────────── */
function waitlistNotification(entry) {
  const inner = `
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;
              color:${COLORS.berry};font-weight:800;">Waitlist sign-up</p>
    <h1 style="margin:0 0 16px;font-size:23px;color:${COLORS.ink};">${escapeHtml(entry.interest)}</h1>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${detailRow('Email', entry.email)}
      ${detailRow('Interested in', entry.interest)}
      ${detailRow('Signed up', entry.submittedAt)}
    </table>
    <p style="margin:18px 0 0;font-size:13px;color:${COLORS.muted};">
      Email them when this term opens for enrollment.
    </p>
  `;

  return {
    to: 'school',
    replyTo: entry.email,
    subject: `[Bookreative] Waitlist · ${entry.interest}`,
    html: wrapHtml('Waitlist sign-up', inner, `${entry.interest} — ${entry.email}`),
    text: `WAITLIST · ${entry.interest}\nEmail: ${entry.email}\nSigned up: ${entry.submittedAt}`
  };
}

module.exports = {
  gradeLabel,
  schoolNotification,
  studentConfirmation,
  waitlistNotification,
  poolNotification,
  poolConfirmation,
  absenceSlip
};
