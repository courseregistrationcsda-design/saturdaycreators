# Email delivery — the inbox, not the spam folder

What the app does when a parent enrolls, what it does to stay out of spam, and
what only the school can do. Read the honest bit first.

---

## The honest bit

**No code change can guarantee the inbox.** Whether Gmail or Outlook files a
message under Spam is decided by the receiving provider, using things the
sender controls (domain reputation, authentication, content, how recipients
behave) and things nobody controls. Anyone who tells you otherwise is selling
something.

What the code *can* do is stop doing the things that get mail filed:

| Was | Now | Why it matters |
|---|---|---|
| Every email had an HTML-only body of inline-styled tables | Every email carries a substantial **text/plain** part | A message with no readable text has nothing for a filter to score |
| Resend's fallback sender was `onboarding@resend.dev` | The school's own Gmail address | `resend.dev` is Resend's shared sender, used by every account on the platform. A family receiving an enrollment confirmation from it has every reason to mark it spam |
| No `List-Unsubscribe` header | A real `List-Unsubscribe` + one-click, pointing at the school inbox | Providers look for an off-ramp before they trust a sender |
| Body began mid-sentence, no greeting, no signature | Greeting by name, signature with address, phone, inbox | A real organisation says who it is and how to reach it |
| No visibility into configuration | A `[email:deliverability]` line on every cold start | Silent misconfiguration is what actually costs an enrollment |

Those changes are real and they help. They are not a guarantee.

### The one thing that would matter more than all of it

**A domain you can point at the mail service** — `csda.ph`, `arts-csda.com`,
anything the school owns. With SPF, DKIM and DMARC records published, the school
becomes the authenticated sender of its own mail. Gmail's shared domain is
signed correctly, but it is shared with every other Gmail user, so its
reputation is not the school's to earn.

You chose to stay on Gmail for now, which is the right call until a domain
exists — it costs nothing and it does not fail. The day a domain exists, the
switch is three records and one environment variable. `EMAIL-SETUP.md` has the
DNS values.

---

## What happens on every enrollment

Both messages are sent **together**, in one round trip, so neither party waits
on the other:

```
parent submits form
        │
        ├─► family confirmation ──► the parent's address
        │      Reply-To: the school inbox
        │      Subject:  Enrollment received · BCR-… · Creative Digital Arts Program
        │
        └─► registrar copy ───────► the school inbox (+ ADMIN_EMAILS as cc)
               Reply-To: the parent's address
               Subject:  [Bookreative] BCR-… · Student · Plan · Total
```

**Two messages, not one with two addresses.** This is deliberate:

- The registrar's copy carries the notes the parent typed for staff, plus
  *"Call the parent"* and *"Email the parent"* buttons. Putting the parent on
  that message would show them the staff note about their own child.
- One message with both addresses hands each party the other's email address.
  A parent should not learn the registrar's personal inbox from an automated
  receipt, and the school should not be replying-all to a family thread.

If a second person needs to see enrollments, set `ADMIN_EMAILS` — they receive
the registrar's copy as a cc. The family never sees them.

### The three addresses involved

| Setting | Who it is | Where it appears |
|---|---|---|
| `SMTP_USER` | the school's Gmail account | the **From** — what a family sees |
| `SCHOOL_EMAIL` | the enrollment inbox | the **To** of the registrar copy, and the `Reply-To` of the family copy |
| `ADMIN_EMAILS` | an optional second watcher | the **cc** of the registrar copy only |

They may be the same address, and today they mostly are. They are separate
settings because the day the school has two people watching two inboxes, nothing
has to be rewritten.

### Where a reply goes

This is the part that makes the "reply with your screenshot" instruction safe:

| You receive | Hitting Reply goes to | Because |
|---|---|---|
| The family confirmation | `horizonenrollments.csda@gmail.com` | the school reads it |
| The registrar copy | the parent | one tap answers the family |

`npm run check` §17 fails if either `Reply-To` is missing or points at the wrong
party, so this cannot quietly break.

---

## The plain-text part

Every message now ships as `multipart/alternative`: the designed HTML **and** a
real text version. This is what a filter reads, and what a text-only client
shows.

```
Hello Maria,

Thank you — Mariel Bautista's details are with us.
Reference: BCR-K4M2-9XQZ

WHAT YOU SELECTED
  Student: Mariel Bautista (Juniors (8–11), Grade 5)
  …
WHAT WE COMPUTED
  TOTAL DUE: ₱9,100
  …
HOW TO PAY — in this order
  1. Call the registrar — Noelle Quitos on 0956 5977 279, …
  …
—

Cordillera School of Digital Arts
3rd Level, 237 Avenue by GAV Bldg., Upper Bonifacio St., Holy Ghost Proper, Baguio 2600
Call or message: 0925 787 4791
Email: horizonenrollments.csda@gmail.com
https://m.me/CordilleraSchoolofDigitalArts

You receive this because someone used this address to enroll a student in
the Creative Digital Arts Program. If that was not you, reply to this
message and we will remove the record — you will not be contacted again.
```

The greeting uses the parent's **given name**, never a role address:
`no-reply@…` or `enrollments@…` produces no greeting rather than
*"Hello No Reply"*. The registrar's copy is addressed as an operational notice,
so it does not offer an unsubscribe the school cannot honour.

---

## Deliberately not done

These are the usual "spam tricks". None of them work, and several make things
worse:

- **No hidden trigger words**, no white-on-white text, no zero-width characters.
  Filters detect all of it, and it is a strong negative signal.
- **No fake unsubscribe** the school would not honour. The `List-Unsubscribe`
  points at the real inbox and a real person reads it.
- **No "Your order has shipped"-style subject lines.** An enrollment
  confirmation that pretends to be something else gets reported as phishing —
  which is worse than spam.
- **No buying a sending domain, warm-up service or inbox-placement test.** They
  are not needed for this volume (a few dozen messages a week at most), and
  they would be spending money to solve a problem the school does not have.

---

## When one email does not arrive

This is the only reliable diagnostic, and it is yours to run.

1. **Check the spam folder of the receiving account** — and click
   **Not spam** once. Providers learn from that click, and for a shared-domain
   sender it is the single most effective thing available.
2. **Add the school to contacts** in the parent's mail app. A parent who expects
   the mail will find it; a filter that sees them open it stops hiding it.
3. **Ask the parent to reply to the confirmation** with their payment
   screenshot. A reply from the recipient is a strong positive signal that the
   conversation is wanted.
4. **If it happens repeatedly**, that is the argument for a domain. Not a code
   change — a domain.

### What the logs say

Every enrollment logs one line about the sending setup:

```
[email:deliverability] provider=smtp dryRun=false from=horizonenrollments.csda@gmail.com
  school=horizonenrollments.csda@gmail.com admin=(none) problems=0
```

`problems=0` means the configuration is one that works. Anything above zero is
followed by the specific problem, for example:

| Log line | Meaning | Fix |
|---|---|---|
| `RESEND_FROM is not set: Resend will only deliver to the account owner` | Resend without a verified domain cannot reach a parent | Expected until a domain exists — the family copy falls back to Gmail |
| `The sender is a shared resend.dev address` | Something is configured to send from Resend's own domain | Set `RESEND_FROM`, or leave Resend off |
| `SMTP_USER / SMTP_PASS are missing: no mail can be sent at all` | No sending credentials | Add them, then redeploy |
| `admin copy failed` | The school got the enrollment, the second watcher did not | Check `ADMIN_EMAILS` for a typo |

A failed family copy never loses an enrollment: the site still shows the
reference and offers a pre-filled "send this yourself" link.

---

## Preview what will be sent

```bash
node samples/build.js
```

Open **`samples/index.html`**. Every sample now shows two things: the designed
HTML, and **the plain-text part exactly as the inbox receives it**, including
the `List-Unsubscribe` header. If the text part looks wrong there, it is wrong.

The build is byte-identical every time — a change in the output always means a
real change, never a random reference.

---

## Configuration reference

| Variable | Required | What it does |
|---|---|---|
| `EMAIL_PROVIDER` | — | `smtp` (default) or `resend` |
| `SMTP_USER` | for Gmail | the From address; must be the full Gmail address |
| `SMTP_PASS` | for Gmail | 16-character app password |
| `SCHOOL_EMAIL` | — | defaults to the enrollment inbox |
| `ADMIN_EMAILS` | — | comma-separated second watchers on the registrar copy |
| `MAIL_FROM_NAME` | — | the display name on the From line |
| `RESEND_API_KEY` | for Resend | `re_…` |
| `RESEND_FROM` | once a domain exists | the address a family sees |
| `ALLOWED_ORIGIN` | recommended | only accept posts from the live site |

Exact values and the DNS records for a future domain: `EMAIL-SETUP.md` and
`DEPLOY.md`.
