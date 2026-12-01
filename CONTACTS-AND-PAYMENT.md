# Numbers and email replies — what changed

The two changes the school asked for, what they look like now, and what to do
when a parent's screenshot lands in the inbox.

Everything here is live on `main`. The figures are not copied from a design
document — they are read out of `data/program.js` and `lib/templates.js`, the
same objects the site and the emails are built from.

---

## 1. The numbers

| Registrar | Number | Dials as |
|---|---|---|
| **Noelle Quitos** | **0956 5977 279** | `+639565977279` |
| Jofel Valencia | 0925 787 4791 | `+639257874791` |

Jofel keeps the number the school has always published. Noelle's is new and is
now published wherever a parent is told to call her.

### Why this was more than a digit swap

The site used to say:

> Call **0925 787 4791** and look for Noelle Quitos **or** Jofel Valencia.

One number, two names. It reads well on a business card and fails on the phone:
a parent who wants Noelle dials it, Jofel answers, the parent asks for Noelle,
hears *"she is not here"* and rings off — having done exactly what the page told
them to. The name did more harm than good.

So a registrar is now a record with their own number attached, in
`data/program.js`:

```js
contacts: [
  { name: 'Noelle Quitos', role: 'Registrar',
    phone: '0956 5977 279', phoneDial: '+639565977279' },
  { name: 'Jofel Valencia', role: 'Registrar',
    phone: '0925 787 4791', phoneDial: '+639257874791' }
]
```

Every surface prints the **number beside the name**, and each number is its own
tap-to-call link. A parent taps the person they want and reaches that person.

### Where the numbers appear

| Surface | Shape |
|---|---|
| Home → inquiry card | One card, two rows. Each number is its own tap target |
| Help → contact card | A full-width call button per registrar, name underneath |
| Enrollment email → hotline | One line each: `0956 5977 279 · Noelle Quitos` |
| Plain-text email | `Noelle Quitos on 0956 5977 279 or Jofel Valencia on 0925 787 4791` |
| Refund clause, print header, schema.org `telephone`, both `/go/` 404 pages | Both numbers, each labelled with whose it is |

The Home card is laid out as two rows rather than two side-by-side buttons so
that **both numbers stay above the fold** without the card growing tall enough
to push the enrol button off a small phone.

On very narrow screens (under 360px) the card drops the **names** and keeps both
numbers. Measured at 320, 360 and 390px: each number renders 122px of text into
122px of space — no truncation, no sideways scroll.

### What to do when a registrar changes

Edit the one object in `data/program.js`, then run:

```bash
npm run check
node samples/build.js
```

`npm run check` refuses to pass if a registrar's display number and their
`tel:` link disagree, if two registrars share a number, or if the main line
stops being the number of one of the registrars.

---

## 2. Email replies

### Reply-to is the school inbox

The confirmation is sent **from** the school and **to** the parent, and its
`Reply-To` is set to the school inbox:

| Field | Value |
|---|---|
| To | the parent's own address |
| From | the school's sending address |
| **Reply-To** | **`horizonenrollments.csda@gmail.com`** |
| Subject | `Enrollment received · BCR-… · Creative Digital Arts Program` |

So a parent who hits **Reply** reaches the enrollment inbox — never the
mail-sending robot, and never back to themselves. This is what makes the
"reply with your screenshot" instruction below safe to give.

### The reply we are asking for

Step 5 of the payment instructions in the family email reads:

> **5.** Reply to this email with that screenshot attached, so the payment can be
> matched to the seat.

The same instruction on the website says it the way a web page has to:

> **5.** Email that screenshot to us — the addresses are below — quoting your
> reference if you have one, so the payment can be matched to the seat.

Two wordings, one instruction. A web page cannot say "reply to this email", and
an email should not send a parent to another screen to find an address.

### The full five steps

In this order, on purpose:

1. **Call the registrar** — Noelle Quitos on 0956 5977 279, or Jofel Valencia on
   0925 787 4791.
2. Confirm the student, the term and the exact amount with them.
3. **Only then** deposit or transfer to the CSDA account.
4. Screenshot the deposit slip or the bank transfer receipt.
5. **Reply to this email** with that screenshot attached.

Above the account details sits the warning, in the school's amber:

> **Before you send money:** Do not send money before you have spoken to a
> registrar. A seat is not verified until that call happens, and CSDA will never
> ask you to deposit to a personal account.

### Where the money goes

| | |
|---|---|
| Bank | **Security Bank Corporation** |
| Account name | **Cordillera School of Digital Arts, Inc.** |
| Account number | **0000007820893** |

Every family email prints the parent's reference number as well, with the
instruction to put it on the deposit slip and in the subject of the reply, so a
payment that arrives without context can still be matched to a seat.

The refund rule is unchanged and sits directly under the payment block:
**50% refund before the 3rd session; nothing from the 3rd session onward.**

---

## 3. What to do when a screenshot arrives

A short process for whoever reads `horizonenrollments.csda@gmail.com`.

**1. Find the reference.** In the subject of the reply (it is already there if
they replied to the confirmation) or on the deposit slip. It looks like
`BCR-K4M2-9XQZ`. Prefixes tell you what you are holding:

| Prefix | What it is |
|---|---|
| `BCR-` | an enrollment |
| `BCP-` | a place in the pool for a term that has not opened |
| `BCA-` | an absence slip |

**2. Check the screenshot against the quoted amount.** Open the registrar's
copy of the same reference — its subject carries the reference, the plan, the
discount and the total. The amount on the slip should equal the first
installment, not the term total, when the family chose instalments.

**3. Confirm the seat by call, not by email.** The payment is evidence, not
verification. Ring the parent on the number on the form, confirm the seat, and
only then mark it.

**4. If the amount is short or wrong**, reply to the same email — the
`Reply-To` already points back to the parent — quoting the reference and the
figure from the registrar's copy. Do not ask a family to deposit a second time
until the first transfer is confirmed as received.

**5. If no reference is visible**, reply and ask for it rather than guessing
from a name. Two children in one family enrolling in two terms will produce two
references and two payments.

**A payment arriving to any account other than the CSDA account above is not a
payment.** The email promises CSDA will never ask for a deposit to a personal
account; if a parent reports such a request, treat it as fraud, and reply from
the school address confirming the only correct account.

---

## 4. Where the wording lives

No number, price or instruction in this document is retyped anywhere in the
codebase. Change it in one place and every surface follows.

| What | File |
|---|---|
| Phone numbers, names, contact email, Messenger | `data/program.js` → `school` |
| Bank details, the five steps, the warning | `data/program.js` → `payment` |
| Email rendering | `lib/templates.js` |
| Web page rendering | `assets/js/app.js` → `renderContact()`, `renderPayment()` |
| The assertions that keep them honest | `scripts/check.js` |

`npm run check` currently runs **190 assertions in 17 sections**. The ones that
guard this document:

- Each registrar's display number and their `tel:` link carry the same digits,
  under the Philippine leading-zero rule.
- The two registrars do not share a number.
- The main line is the number of one of the registrars.
- The confirmation's `Reply-To` is the school inbox, the school copy's is the parent,
  and neither is empty.
- The bank name and account number are in the confirmation, in the plain-text
  twin, and identical on the Fees screen.
- The call to the registrar comes before any instruction to deposit.
- The payment block comes **after** the sentence confirming the seat.
- The Discord invite is reached through a redirect, never pasted raw.

---

## 5. Preview the messages

```bash
node samples/build.js
```

Then open **`samples/index.html`**. Five messages, rendered with a fictional
family — nothing is sent, and the build is byte-identical every time, so a
change in the output always means a real change.

---

*Cordillera School of Digital Arts — Creative Digital Arts Program,
Bookreative Edition. Questions: 0956 5977 279 (Noelle Quitos) or
0925 787 4791 (Jofel Valencia) · horizonenrollments.csda@gmail.com.*
