# Privacy Statement — CSDA Creative Digital Arts Program

**Cordillera School of Digital Arts, Inc.**
3rd Level, 237 Avenue by GAV Bldg., Upper Bonifacio St., Holy Ghost Proper, Baguio 2600
horizonenrollments.csda@gmail.com · 0925 787 4791

> **Status: draft for legal review.** This statement was written from the
> application's actual behaviour — every claim below is verifiable against the
> code, and the verification is in [AUDIT.md](AUDIT.md). It has **not** been
> reviewed by counsel and is not legal advice. Have a Philippine data privacy
> practitioner approve it before you publish it.

**Effective date:** [insert]

**Last reviewed:** 2026-12-08

---

## 1. Why this statement exists

You are being asked to give us personal information about a child. Under the
**Data Privacy Act of 2012 (Republic Act No. 10173)** and its Implementing
Rules and Regulations, we must tell you — in language you can actually read —
what we collect, why, who sees it, and what you can demand of us.

This statement covers `saturdaycreators.vercel.app` and the forms on it:
enrollment, pool interest, and absence notification.

---

## 2. What we collect

Everything is entered by you on the form. We do not buy, infer, or enrich
data from any other source.

| Form | Information collected |
|---|---|
| **Enrollment** | Student's full name, class bracket (Juniors/Teens), age, grade; parent/guardian name, mobile number, email; student's email (optional); notes you choose to write; sibling's name and grade (optional); selected plan and payment schedule |
| **Pool interest** | Term of interest, student's full name, parent's mobile number and email; student's email (optional) |
| **Absence notice** | Student's full name, date of absence, reason, your email (optional) |

**What we do *not* collect:**

- No card or bank credentials — the site never asks for, and cannot accept,
  payment details.
- No government identifiers (no SSS, PhilHealth, TIN, or valid ID numbers).
- No biometric or health data. A "reason" field on the absence form is free
  text you control; please do not put medical records in it.
- No precise location.

**A note on children's information.** Students are minors (ages 8–17). The
parent or guardian who submits the form is the one consenting, and we treat
the student's details as submitted with that consent. See §7.

---

## 3. Why we use it

| Purpose | Lawful basis |
|---|---|
| To respond to your enrollment or pool interest, and to contact you about it | Necessary to take steps at your request before entering a contract |
| To confirm a seat, issue a reference number, and send official forms | Performance of the enrollment process you initiated |
| To notify a parent of a student's absence, and to mark the register | Legitimate interest in running the class you enrolled in |
| To answer questions you send us | Your request |

We do **not** use your information for advertising, profiling, automated
decision-making, or any purpose you were not told about. There is no marketing
list.

---

## 4. How it travels — and what we deliberately do not do

This is the part worth reading carefully, because it is unusual.

**Your form submission is converted into an email and sent to the school's
inbox.** It is not written to a database, a spreadsheet, a CRM, or any
customer-relationship system. The application has no database at all.

**Consequences of that design, stated honestly:**

- We cannot show you a "your data" page, because we do not hold a record we
  could show you. Your copy lives in the school's email inbox.
- We cannot delete a record on request with one click — deletion means a
  person finding the email in the inbox and removing it. We will do that, but
  it is a manual action and may take longer than an automated system would.
- Because nothing is stored, there is no server-side list of pool
  participants. When a term opens, **no automatic notification is sent** — a
  registrar must act on the email by hand. See [AUDIT.md](AUDIT.md) §2.

**Cookies, tracking, and analytics: none.** The site sets no cookies, uses no
`localStorage`, loads no analytics script, no advertising pixel, and no
session-replay tool. There is nothing to consent to and nothing to reject.

---

## 5. Who receives it

| Party | What they see | Why |
|---|---|---|
| **CSDA registrars** — Noelle Quitos, Jofel Valencia | The full submission | They are the people who call you and process the enrollment |
| **Vercel, Inc.** (hosting) | The request as it passes through, including form contents | Runs the site; processor acting on our instructions |
| **Google LLC** (Gmail SMTP) | The message in transit | Delivers the email to our inbox; processor acting on our instructions |
| **Google LLC** (Fonts) | Your browser's IP address when it fetches the typeface | Serves the site's fonts |
| **Meta Platforms** | Nothing automatically — only if you tap a Facebook or Messenger link | You leave the site by your own action |

We do **not** sell, rent, trade, or disclose your personal information to
third parties for their own marketing. We do not share it with any other
school, advertiser, or data broker.

**Sending the form means the school receives it.** If you would rather not use
the form, call **0925 787 4791** or **0956 5977 279** instead — you will get
the same service by voice.

---

## 6. How long we keep it

Because the record is an email, retention follows the school's email practices
rather than a coded schedule.

- **Enrollment records** — kept for the duration of the program year and for
  whatever accounting and registration retention the school is required to
  keep afterwards.
- **Pool interest** — kept until the term it refers to has opened and been
  processed, then removed.
- **Absence notices** — kept for the current term.

To have something removed sooner, write to
**horizonenrollments.csda@gmail.com** with the reference number if you have
one, or the student's name and the term.

---

## 7. Your rights

Under RA 10173 you have the right to:

1. **Be informed** — this statement.
2. **Access** your personal information we hold.
3. **Object** to processing, including to further processing.
4. **Rectify** inaccurate or incomplete information.
5. **Erase or block** information that is unlawfully obtained, no longer
   needed, or whose processing you object to.
6. **Damages** for violations, through the National Privacy Commission.
7. **Data portability**, where technically feasible.

**To exercise any of these**, email **horizonenrollments.csda@gmail.com** with
"Privacy request" in the subject. We will acknowledge within a reasonable
time and respond as soon as we can. We may ask you to confirm your identity
before acting, because we must not disclose a student's details to a caller
we cannot verify.

**If you are not satisfied**, you may complain to the **National Privacy
Commission (NPC)** — npc.gov.ph — which has jurisdiction over complaints
under the Act.

---

## 8. Keeping it safe

- Access to the enrollment inbox is limited to the registrars.
- The site is served over HTTPS.
- Form endpoints reject requests from unrecognised origins once
  `ALLOWED_ORIGIN` is configured.
- Rate limiting is applied to the forms so they cannot be flooded.
- No personal information is written into logs beyond what is needed to
  diagnose a failure.

**Honest limitation:** email is not an end-to-end encrypted channel. Once a
submission reaches our inbox, it is protected by Google's controls and by who
has access to that account. If you are sending something you consider
sensitive, prefer the phone.

---

## 9. Children

Students are minors. We collect their details only from a parent or guardian
who is submitting on their behalf, and only for the program the guardian
enrolled them in. We do not knowingly collect information from a child
directly, and we do not use a child's information for any purpose other than
running the program.

A guardian may request access to, correction of, or deletion of a child's
information using the contact in §7.

---

## 10. Changes to this statement

If we change what we collect or why, we will update this page and revise the
effective date. Material changes will be announced on the site.

---

## 11. Contact

**Data Privacy contact:** Cordillera School of Digital Arts, Inc.
**Email:** horizonenrollments.csda@gmail.com
**Phone:** 0925 787 4791 (Jofel Valencia) · 0956 5977 279 (Noelle Quitos)
**Address:** 3rd Level, 237 Avenue by GAV Bldg., Upper Bonifacio St., Holy
Ghost Proper, Baguio 2600

---

*Written against the application as built. Every factual claim here — no
cookies, no database, no analytics, the exact fields collected, who receives
them — is checked in [AUDIT.md](AUDIT.md). If the code changes, this
statement must change with it.*
