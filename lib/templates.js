'use strict';

/* ══════════════════════════════════════════════════════════════════════════
   EMAIL TEMPLATES

   Three messages:
     · schoolNotification  — the registrar's copy of an enrollment
     · studentConfirmation — the family's receipt and next steps
     · waitlistNotification— a "tell me when Term 2 opens" email
   Every figure comes from the same quote the parent saw on screen.
   ══════════════════════════════════════════════════════════════════════════ */

const { PROGRAM, COLORS, escapeHtml, wrapHtml, detailRow } = require('./email');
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
    You save ${Quote.peso(quote.saving)}${quote.savingPercent ? ` (${quote.savingPercent}% off the regular rate)` : ''}.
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

    ${reg.notes ? `<p style="margin:18px 0 0;padding:14px 16px;background:#faf7f2;border-radius:10px;
      border-left:3px solid ${COLORS.amber};color:${COLORS.body};font-size:14px;white-space:pre-wrap;">
      ${escapeHtml(reg.notes)}</p>` : ''}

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
    subject: `[Bookreative] ${reg.reference} · ${reg.studentName} · ${q.isTestDrive ? 'Test drive' : Program_planName(q)} · ${amount(q)}`,
    html: wrapHtml('New enrollment', inner, `${reg.studentName} — ${amount(q)} quoted`),
    text: textSummary(reg)
  };
}

/* "Noelle Quitos or Jofel Valencia" — one place, from program.js. */
function contactNames() {
  const names = (PROGRAM.school.contacts || []).map((c) => c.name);
  if (!names.length) return 'our registrar';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

function Program_planName(q) {
  const p = Quote.plan(q.planId);
  return p ? p.label : 'Single term';
}

function textSummary(reg) {
  const q = reg.quote;
  const lines = [
    `NEW ENROLLMENT · ${reg.reference}`,
    `Student: ${reg.studentName} (${reg.ageBracket}${reg.age ? ', ' + reg.age : ''}, ${reg.grade})`,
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
              color:${COLORS.muted};font-weight:800;">What you chose</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${lineTable(q)}
    </table>
    ${discountLine(q)}

    <p style="margin:24px 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;
              color:${COLORS.muted};font-weight:800;">How it is paid</p>
    ${scheduleTable(q)}

    <p style="margin:18px 0 0;font-size:13px;color:${COLORS.muted};">
      The first payment falls due once a registrar has called and confirmed the seat — within
      ${Quote.GRACE_DAYS} days of that call, and never later than the first session. Every payment is receipted.
    </p>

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
      ${detailRow('Term', `${term.n} · ${term.title} (${term.kicker})`)}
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

    <p style="margin:26px 0 0;font-size:13px;color:${COLORS.body};">
      Questions? Call <a href="tel:${escapeHtml(PROGRAM.school.phoneDial || '')}"
      style="color:${COLORS.green};font-weight:700;text-decoration:none;">${escapeHtml(PROGRAM.school.phoneDisplay || '')}</a>
      and look for ${escapeHtml(contactNames())}, or reply to this email. Please quote your
      reference above.
    </p>
  `;

  return {
    to: reg.parentEmail,
    replyTo: PROGRAM.school.email,
    subject: `Enrollment received · ${reg.reference} · ${PROGRAM.program.name}`,
    html: wrapHtml('Enrollment received', inner, `${reg.studentName} · ${amount(q)} · next step is a call from our registrar`),
    text: [
      `Thank you — ${reg.studentName}'s details are with us.`,
      `Reference: ${reg.reference}`,
      `Plan: ${q.isTestDrive ? 'First-Session Test Drive' : Program_planName(q)}`,
      `Total: ${amount(q)}`,
      `Payment: ${q.paymentPlan.label} — ${q.parts.map((p) => Quote.peso(p.amount)).join(' + ')}`,
      `Class: ${PROGRAM.program.weekday}, ${PROGRAM.program.time}, starting ${Quote.longDate(q.calendar.first)}`,
      '',
      'Nothing has been charged. A CSDA registrar will call to confirm the seat.',
      `${PROGRAM.refund.headline}: ${PROGRAM.refund.short}`,
      `Questions: ${PROGRAM.school.phoneDisplay} (${contactNames()}) or ${PROGRAM.school.email}`
    ].join('\n')
  };
}

/* ── The pool: a term that has not opened yet ─────────────────────────── */
function poolNotification(entry) {
  const term = entry.term;
  const reference = Quote.reference('BCP');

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
      ${detailRow('Interest', `Term ${term.n} · ${term.title} (${term.kicker})`)}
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

module.exports = { schoolNotification, studentConfirmation, waitlistNotification, poolNotification };
