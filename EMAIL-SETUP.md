# Making the enrollment emails actually send

The site uses the school's own Gmail account to send mail:

- an **alert** to `horizonenrollments.csda@gmail.com` when a family enrolls
- a **confirmation** to the parent, with their reference number and schedule

The only thing missing is a password the website is allowed to use. A normal Gmail
password will not work — Google blocks it. You need a **Google app password**, which
takes about three minutes to create.

> Nothing is charged anywhere on the site. This is only about sending email.

---

## 1 · Turn on 2-Step Verification

**myaccount.google.com/security** → **2-Step Verification** → turn it on.

It has to be on. Google will not issue app passwords without it.

---

## 2 · Create the app password

1. Go to **myaccount.google.com/apppasswords**
   *(if the page will not open, go to myaccount.google.com/security and search
   “App passwords”)*
2. Type a name — **`CSDA website`**
3. Click **Create**
4. Google shows a password in four groups of four, like:

   ```
   abcd efgh ijkl mnop
   ```

5. Copy it **without the spaces**: `abcdefghijklmnop`

Treat it like a key to the mailbox. Do not put it in a group chat, and do not commit it
to GitHub — it goes **only** into Vercel's environment variables.

---

## 3 · Put the password into Vercel

1. Vercel → your project → **Settings** → **Environment Variables**
2. Add two variables:

   | Name | Value |
   |---|---|
   | `SMTP_USER` | `horizonenrollments.csda@gmail.com` |
   | `SMTP_PASS` | the 16 characters from step 2 |

   `SMTP_USER` must be the **same Gmail account** you created the app password
   for. If you later want enrollments to land somewhere else, add
   `SCHOOL_EMAIL=<that inbox>` — it overrides where the alert is sent, without
   changing who sends it.

3. Leave the environment checkboxes as they are (Production, Preview and Development is
   fine)
4. Click **Save**
5. **Settings → Deployments → ⋯ → Redeploy** — variables only reach a *new* deployment

---

## 4 · Test it

Open the live site → **Enroll** → fill the form with your own email → submit.

You should see a reference number, and then two emails should arrive within a minute:

**To the school** — subject begins `[Bookreative]`, with the family's phone number and
two buttons: *Email the parent* and *Call …*

**To the parent** — subject begins `Enrollment received`, with:

- the reference number in a dashed box
- what they chose and the total
- how it is split, and when the first payment is due
- all eight Saturday dates

Both messages are sent together — the family confirmation to the parent, and the
registrar copy to the school inbox (plus anyone in `ADMIN_EMAILS`).

If one does not arrive, check the spam folder of the account that did not get it. Gmail
sometimes files mail a Gmail account sends to an outside address. Click **Not spam** and
add the school to contacts — that is the most reliable fix available without a domain of
your own. It is a strong hint, not a guarantee; see **[EMAIL-DELIVERY.md](EMAIL-DELIVERY.md)**
for what the app does, what it deliberately does not do, and when a domain becomes worth
the trouble.

---

## If mail fails

Vercel → your project → **Logs**, and look for `[email:failed:`.

| Message | Meaning | Fix |
|---|---|---|
| `SMTP_USER / SMTP_PASS are not configured` | The variables are missing | Add them, then **redeploy** |
| `535-5.7.8 Username and Password not accepted` | Wrong app password, or 2-Step Verification is off | Create a new app password |
| `Invalid login: 535` | `SMTP_USER` is not the full Gmail address | Use `horizonenrollments.csda@gmail.com` |
| `Connection timeout` | The network blocked port 465 | Use Resend instead (below) |

### The safety net

The site never loses an enrollment because of an email problem. If sending fails it
still shows success, gives the family their reference, and offers a link that opens
their own mail app with all the details already written. The failure is logged for you
to fix later.

---

## Alternative · Resend (no app password)

If Gmail ever becomes awkward, Resend works over one HTTPS call:

1. resend.com → sign up → **API Keys → Create** (the key starts with `re_`)
2. In Vercel add:

   | Name | Value |
   |---|---|
   | `RESEND_API_KEY` | `re_…` |
   | `EMAIL_PROVIDER` | `resend` |

`RESEND_FROM` is the address a family sees in their inbox. Without a verified domain it
must stay unset or point at the school's own Gmail address; the app no longer falls back
to `onboarding@resend.dev`, which is Resend's shared sender and a fast route to the spam
folder.

Without a verified domain, Resend can only deliver to the account owner's own address.
The app handles that automatically: the **school** is alerted through Resend, and the
**parent** is reached through Gmail — so keep `SMTP_USER` and `SMTP_PASS` in place and
you get both, reliably.
