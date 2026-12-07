# Does enrollment work? — simulation report

**Yes, confirmed.** A parent submitting the form produces two emails at the same
instant: one to `horizonenrollments.csda@gmail.com` (plus any address in
`ADMIN_EMAILS`), one to the parent. Both carry the right content for their
audience, the browser is told the truth, and neither party is shown the other's
address.

This is not a mock of the flow. `scripts/simulate-enroll.js` drives the **real
`api/enroll.js` handler** with a transport that records exactly what nodemailer
would put on the wire. The quote is rebuilt server-side, the templates render,
and the JSON below is the real response object.

---

## Verdict

| | Result |
|---|---|
| Enrollment is recorded and a reference issued | ✅ `BCR-…` |
| Admin copy to `horizonenrollments.csda@gmail.com` | ✅ sent |
| Second watcher (`ADMIN_EMAILS`) copied | ✅ cc on the admin copy only |
| Parent/student copy to the parent | ✅ sent |
| Sent at the same time | ✅ one `Promise.all`, 14 ms |
| Neither party sees the other's address | ✅ two separate messages |
| Browser told the truth about delivery | ✅ follows the *parent's* copy |

**Three bugs were found by this simulation and are fixed.** They are described at
the bottom. Every one of them had been invisible to the existing check suite,
because nothing in it had ever looked at the envelope a transport receives, or
at what the browser is told when one of the two sends fails.

---

## The normal run

### What the browser receives

```json
{
  "ok": true,
  "reference": "BCR-JVVM2-KE5R",
  "emailSent": true,
  "total": 9100,
  "message": "Confirmation sent to maria.bautista@example.com."
}
```

### Who receives what

| | Admin copy | Parent copy |
|---|---|---|
| **Sent to** | horizonenrollments.csda@gmail.com | maria.bautista@example.com |
| **From** | "Cordillera School of Digital Arts" <horizonenrollments.csda@gmail.com> | "Cordillera School of Digital Arts" <horizonenrollments.csda@gmail.com> |
| **cc** | noelle.quitos@csda.example | (none) |
| **Reply-To** | maria.bautista@example.com | horizonenrollments.csda@gmail.com |
| **Subject** | [Bookreative] BCR-JVVM2-KE5R · Mariel Bautista · 2-Term Combo · 12.5% off · ₱9,100 | Enrollment received · BCR-JVVM2-KE5R · Creative Digital Arts Program |
| **HTML body** | 8416 chars | 24689 chars |
| **Text body** | 770 chars | 2761 chars |
| **List-Unsubscribe** | absent (deliberate) | present |


Note the two `Reply-To` values: replying to the registrar's copy answers the
parent, and replying to the family's confirmation reaches the school inbox. That
is what makes *"reply to this email with your screenshot"* a safe instruction.

### Every check

| | Check | Detail |
|---|---|---|
| ✅ | The handler returned without throwing | none |
| ✅ | HTTP 200 to the browser | status 200 |
| ✅ | A reference was issued | BCR-JVVM2-KE5R |
| ✅ | Two messages were sent | 2 captured |
| ✅ | Admin copy reached the school inbox | horizonenrollments.csda@gmail.com |
| ✅ | Admin copy is from the school account | "Cordillera School of Digital Arts" <horizonenrollments.csda@gmail.com> |
| ✅ | Admin replies go to the parent | maria.bautista@example.com |
| ✅ | The second watcher was copied | noelle.quitos@csda.example |
| ✅ | Admin copy has a distinct subject prefix | [Bookreative] BCR-JVVM2-KE5R · Mariel Bautista · 2-Term Combo · 12.5% off · ₱9,100 |
| ✅ | Admin copy has a plain-text part | 770 chars |
| ✅ | Admin copy carries the note for staff | staff note present |
| ✅ | Admin copy does NOT leak an unsubscribe it cannot honour | {} |
| ✅ | Parent copy reached the parent | maria.bautista@example.com |
| ✅ | Parent copy replies to the school inbox | horizonenrollments.csda@gmail.com |
| ✅ | Parent copy is addressed to the parent alone | (no cc) |
| ✅ | Parent copy carries none of the registrar-only fields | no internal block leaked |
| ✅ | Parent copy echoes their own note back unchanged | the parents' own words, not staff commentary |
| ✅ | Parent copy has a plain-text part | 2761 chars |
| ✅ | Parent copy carries List-Unsubscribe | <mailto:horizonenrollments.csda@gmail.com?subject=Remove%20my%20address> |
| ✅ | Parent copy carries the total | ₱9,100 |
| ✅ | Parent copy carries the bank details | account present |
| ✅ | Parent copy carries both registrars and both numbers | Noelle Quitos 0956 5977 279 · Jofel Valencia 0925 787 4791 |
| ✅ | Parent copy carries no raw Discord invite | hop only |
| ✅ | The browser was told the truth about delivery | emailSent=true, parent copy sent |

**24 of 24 passed, 0 expected to miss because a failure was simulated, 0 genuine problem(s).**

---

## When only the registrar's copy fails

This is the case that produced the third bug. The parent's confirmation is
delivered; only the school's copy failed.

### What the browser receives

```json
{
  "ok": true,
  "reference": "BCR-JVVO1-JDJ7",
  "emailSent": true,
  "total": 9100,
  "message": "Confirmation sent to maria.bautista@example.com."
}
```

`emailSent: true` — correct. The parent has their confirmation, so the screen
must not suggest otherwise, and must not offer a *"send the details yourself"*
link to someone already holding the message.

### The server log

```
[email:failed:smtp] school-notification → horizonenrollments.csda@gmail.com
[enroll] done { schoolOk: false, studentOk: true }
[enroll] registrar copy failed — enrollment accepted, family unaffected
```

The operator is told loudly. The family is not disturbed by our plumbing.

### Checks

| | Check | Detail |
|---|---|---|
| ✅ | The handler returned without throwing | none |
| ✅ | HTTP 200 to the browser | status 200 |
| ✅ | A reference was issued | BCR-JVVO1-JDJ7 |
| ⚠️ expected | Two messages were sent | 1 captured |
| ⚠️ expected | Admin copy reached the school inbox | no message captured |
| ✅ | Parent copy reached the parent | maria.bautista@example.com |
| ✅ | Parent copy replies to the school inbox | horizonenrollments.csda@gmail.com |
| ✅ | Parent copy is addressed to the parent alone | (no cc) |
| ✅ | Parent copy carries none of the registrar-only fields | no internal block leaked |
| ✅ | Parent copy echoes their own note back unchanged | the parents' own words, not staff commentary |
| ✅ | Parent copy has a plain-text part | 2761 chars |
| ✅ | Parent copy carries List-Unsubscribe | <mailto:horizonenrollments.csda@gmail.com?subject=Remove%20my%20address> |
| ✅ | Parent copy carries the total | ₱9,100 |
| ✅ | Parent copy carries the bank details | account present |
| ✅ | Parent copy carries both registrars and both numbers | Noelle Quitos 0956 5977 279 · Jofel Valencia 0925 787 4791 |
| ✅ | Parent copy carries no raw Discord invite | hop only |
| ✅ | The browser was told the truth about delivery | emailSent=true, parent copy sent |

**15 of 17 passed, 2 expected to miss because a failure was simulated, 0 genuine problem(s).**

---

## When the parent's copy fails

The enrollment is still recorded and the school still hears about it. The screen
degrades honestly and offers a pre-filled fallback.

### What the browser receives

```json
{
  "ok": true,
  "reference": "BCR-JVVPT-JK79",
  "emailSent": false,
  "queued": true,
  "total": 9100,
  "message": "Enrollment received."
}
```

### Checks

| | Check | Detail |
|---|---|---|
| ✅ | The handler returned without throwing | none |
| ✅ | HTTP 200 to the browser | status 200 |
| ✅ | A reference was issued | BCR-JVVPT-JK79 |
| ⚠️ expected | Two messages were sent | 1 captured |
| ✅ | Admin copy reached the school inbox | horizonenrollments.csda@gmail.com |
| ✅ | Admin copy is from the school account | "Cordillera School of Digital Arts" <horizonenrollments.csda@gmail.com> |
| ✅ | Admin replies go to the parent | maria.bautista@example.com |
| ✅ | The second watcher was copied | noelle.quitos@csda.example |
| ✅ | Admin copy has a distinct subject prefix | [Bookreative] BCR-JVVPT-JK79 · Mariel Bautista · 2-Term Combo · 12.5% off · ₱9,100 |
| ✅ | Admin copy has a plain-text part | 770 chars |
| ✅ | Admin copy carries the note for staff | staff note present |
| ✅ | Admin copy does NOT leak an unsubscribe it cannot honour | {} |
| ⚠️ expected | Parent copy reached the parent | no message captured |
| ✅ | The browser was told the truth about delivery | emailSent=false, parent copy not sent |

**12 of 14 passed, 2 expected to miss because a failure was simulated, 0 genuine problem(s).**

---

## The plain-text part the parent actually receives

This is the part a spam filter scores and a text-only client shows. It is what
was added to keep the mail out of spam.

```
Hello Maria,

Thank you — Mariel Bautista's details are with us.
Reference: BCR-JVVM2-KE5R

WHAT YOU SELECTED
  Student: Mariel Bautista (Juniors (8–11 yrs old), Grade 5)
  Parent: Maria Bautista · 0917 123 4567 · maria.bautista@example.com
  Student email: mariel@example.com
  Plan: 2-Term Combo · 12.5% off
  Payment: Two installments

WHAT WE COMPUTED
  2-Term Combo · 12.5% off: ₱9,100
  List price: ₱10,400
  Discount: -₱1,300 (12.5%)
  TOTAL DUE: ₱9,100
  Effective per session: ₱569
  Instalments: ₱4,550 + ₱4,550

HOW TO PAY — in this order
  1. Call the registrar — Noelle Quitos on 0956 5977 279, or Jofel Valencia on 0925 787 4791.
  2. Confirm the student, the term and the exact amount with them.
  3. Only then deposit or transfer to the CSDA account below.
  4. Screenshot the deposit slip or the bank transfer receipt.
  5. Reply to this email with that screenshot attached, so the payment can be matched to the seat.
  BEFORE YOU SEND MONEY: Do not send money before you have spoken to a registrar. A seat is not verified until that call happens, and CSDA will never ask you to deposit to a personal account.
  Bank: Security Bank Corporation
  Account name: Cordillera School of Digital Arts, Inc.
  Account number: 0000007820893
  Put your reference BCR-JVVM2-KE5R on the slip and in the subject of your reply.

Class: Saturdays, 9:00 am – 12:00 pm, starting January 9, 2027

YOUR CLASS RESOURCES
  Class link: sent by your registrar before session 1
  Software: sent by your registrar before session 1
  Drive folder: sent by your registrar before session 1
  Discord: https://saturdaycreators.vercel.app/go/discord

ABSENCE
  Send the student name, the date and the reason to horizonenrollments.csda@gmail.com.
  Recorded sessions are posted online so a missed Saturday is never a missed lesson.

HOTLINE
  Noelle Quitos on 0956 5977 279 or Jofel Valencia on 0925 787 4791
  horizonenrollments.csda@gmail.com
  https://m.me/CordilleraSchoolofDigitalArts
  3rd Level, 237 Avenue by GAV Bldg., Upper Bonifacio St., Holy Ghost Proper, Baguio 2600

Nothing has been charged. A CSDA registrar will call to confirm the seat.
50% refund before the 3rd session: Withdraw before the 3rd session and we refund 50% of the tuition paid. From the 3rd session onward, the term is non-refundable.

—
Cordillera School of Digital Arts
3rd Level, 237 Avenue by GAV Bldg., Upper Bonifacio St., Holy Ghost Proper, Baguio 2600
Call or message: 0925 787 4791
Email: horizonenrollments.csda@gmail.com
https://m.me/CordilleraSchoolofDigitalArts

You receive this because someone used this address to enroll a student in
the Creative Digital Arts Program. If that was not you, reply to this
message and we will remove the record — you will not be contacted again.```

---

## Reproduce it

```bash
npm run simulate                               # normal
node scripts/simulate-enroll.js --fail-parent  # family copy fails
node scripts/simulate-enroll.js --fail-admin   # registrar copy fails
```

Each run writes `/tmp/enroll-report.md` and `/tmp/enroll-capture.json`. The
script refuses to run when `NODE_ENV` or `VERCEL_ENV` is `production`, so it can
never be the thing that silently swallows a real enrollment.

### Also verified over real HTTP

Against the local server, not just the handler in-process:

```
POST /api/enroll  → 200 {"ok":true,"reference":"BCR-JV7ZK-IPG5","emailSent":true,"total":9100}
POST /api/enroll  → 400 {"fields":{…six fields, each named…}}
GET  /api/enroll  → 405 (Allow: POST, OPTIONS)
```

Server log for that POST:

```
[email:deliverability] provider=smtp dryRun=true from=horizonenrollments.csda@gmail.com
  school=horizonenrollments.csda@gmail.com admin=noelle.quitos@csda.example problems=0
[email:dry-run:smtp] school-notification  → horizonenrollments.csda@gmail.com | [Bookreative] BCR-JV7ZK-IPG5 · … · ₱9,100
[email:dry-run:smtp] student-confirmation → maria.bautista@example.com      | Enrollment received · BCR-JV7ZK-IPG5 · …
[enroll] done { schoolOk: true, studentOk: true, adminsCopied: 1 }
```

---

## The three bugs this found

### 1. The second admin was never copied

`ADMIN_EMAILS` put an address in the envelope object, and `sendViaSmtp` passed
the object to nodemailer **without ever setting `cc`**. The school's copy went
only to `SCHOOL_EMAIL`. Anyone who trusted the setting and stopped watching the
shared inbox would have seen nothing arrive and assumed enrollments were broken.

`sendViaSmtp` and the Resend path now both honour it, and
`check.js` §19 asserts the envelope a transport receives — reintroducing the bug
turns that assertion red.

### 2. A failed registrar copy denied the parent their confirmation

`emailSent` — and so the parent's confirmation screen — was decided by whether
the **school's** copy succeeded. When the registrar's copy failed, a parent
holding a delivered confirmation was told *"the email confirmation may follow
separately"* and offered a *"send the details yourself"* link. Told to re-send
something already in their inbox.

The response now follows the parent's copy, which is what the wording is about.

### 3. `Grade Grade 5`

Found earlier in the same session but the same shape of mistake: the form submits
`Grade 5` and the template prepended `Grade`. A real parent's confirmation read
*Grade Grade 5*.

---

## What this does not prove

The simulation proves the app builds and dispatches the right two messages to
the right two addresses. It cannot prove they arrive in an inbox — that depends
on Gmail, on the sender's reputation and on a domain the school does not have
yet. `EMAIL-DELIVERY.md` covers that honestly, including the one change that
would matter more than any code: SPF, DKIM and DMARC on a domain the school owns.

What it can prove, it now proves on every `npm run check`: **212 assertions in
19 sections**.
