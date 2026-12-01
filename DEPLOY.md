# Putting the site online

Everything below happens in a browser. No terminal, no installs, no command line.

You need the two accounts you already have:

- **GitHub** — `courseregistrationcsda-design` (the code lives here)
- **Vercel** — sign in **with GitHub** using your existing account, so the two are
  already connected

> The account you sign in with is **not** the enrollment inbox. Parents write to
> and enrollments arrive at `horizonenrollments.csda@gmail.com`; that is set in
> the code and in the two environment variables below.

The whole job is three steps, and only step 3 is new each time you change something.

---

## Step 1 · Check the repo is on `main`

Open `github.com/courseregistrationcsda-design/saturdaycreators`.

Near the top-left there is a branch dropdown. It must say **`main`**.

This project deliberately has **one branch**. That is the beginner-friendly setup:

> whatever is on `main` is what Vercel publishes. One place to look, one place to edit.

If a pull request is waiting to be merged, click **Merge pull request** → **Confirm merge**.
Until it is merged, the changes are on a side branch and Vercel will not publish them.

---

## Step 2 · Import the project into Vercel (once)

1. Go to **vercel.com/new**
2. Find `saturdaycreators` in the list → click **Import**
3. On the configuration screen set:

   | Setting | Value |
   |---|---|
   | Framework Preset | **Other** |
   | Root Directory | **`./`** (leave as-is) |
   | Build Command | leave **empty** (click *Override* and clear it if it is filled) |
   | Output Directory | leave **empty** |
   | Install Command | leave as-is |

4. **Before you click Deploy**, open **Environment Variables** and add these two —
   this is what makes the enrollment emails actually send:

   | Name | Value |
   |---|---|
   | `SMTP_USER` | `horizonenrollments.csda@gmail.com` |
   | `SMTP_PASS` | the 16-character Google **app password** (see [EMAIL-SETUP.md](EMAIL-SETUP.md)) |

   Optional but recommended:

   | Name | Value |
   |---|---|
   | `SCHOOL_EMAIL` | `horizonenrollments.csda@gmail.com` |
   | `ALLOWED_ORIGIN` | `https://saturdaycreators.vercel.app` |

   > **`SMTP_USER` and `SCHOOL_EMAIL` are not the same setting.** `SMTP_USER` is the
   > Gmail account that *sends* — it must be the account you made the app password
   > for. `SCHOOL_EMAIL` is where the enrollment forms *arrive*; leave it out and
   > they go to the same place. Keeping both on
   > `horizonenrollments.csda@gmail.com` is the simple choice.

5. Click **Deploy**. It takes about 30 seconds.

Your site is live at `https://saturdaycreators.vercel.app`.

> **Already connected?** If the project exists in Vercel but the URL shows an old page or
> a 404, it is deploying the wrong branch. Go to **Settings → Git** and check that the
> **Production Branch** is `main` — then **Deployments → ⋯ → Redeploy**.

### About `ALLOWED_ORIGIN`

Leave it out at first. With it set, the enrollment form only accepts posts from that
exact address — which is good once you know your final domain, and annoying before.
If the form ever answers *“Origin not allowed”*, this variable is why: fix the address,
or delete the variable and redeploy.

### Naming the project

Vercel names the project after the repo, so the URL is
`https://saturdaycreators.vercel.app`. If you would rather have something like
`csda-bookreative.vercel.app`, rename it in **Settings → General → Project Name** before
you share the link. If you change it later, update `ALLOWED_ORIGIN` to match.

---

## Step 3 · Publish a change

Every commit to `main` republishes the site automatically, in about 30 seconds.

**The easy way, in the browser:**

1. Open the file on GitHub, e.g. `data/program.js`
2. Click the **pencil** icon (top-right)
3. Make the change
4. Scroll down → **Commit changes** → choose **Commit directly to the `main` branch** → **Commit**
5. Wait ~30 seconds, then reload the site

No “Deploy” button is needed — Vercel is watching `main`.

**Which file do I edit?**

| I want to change… | Edit this |
|---|---|
| A price, a discount, the early-bird deadline | `data/program.js` → `fees` |
| A term's dates, title, colour or sessions | `data/program.js` → `terms` |
| A paragraph on the page | `index.html` |
| Colours, spacing, type | `assets/css/style.css` (the `:root` block at the top) |
| The emails the school and parents receive | `lib/templates.js` |

---

## Step 4 · Prove the emails work

Do this once, right after the first deploy, with your own address.

1. Open the live site → **Enroll**
2. Fill the form with a real email you can check, and submit
3. You should see **“Seat reserved — almost”** with a reference like `BCR-V7KQ2-M4PX`
4. Check the school inbox **and** the parent inbox — two emails, each with the total and
   the eight session dates

If the form says the email could not be sent, open **Vercel → your project → Logs** and
look for a line beginning `[email:failed:`. It names the reason:

| What the log says | What to do |
|---|---|
| `SMTP_USER / SMTP_PASS are not configured` | The environment variables were not added, or the deploy happened before they were. Add them, then **Deployments → ⋯ → Redeploy**. |
| `535-5.7.8 Username and Password not accepted` | The Google app password is wrong, or 2-Step Verification was turned off. Make a new app password. |
| `Invalid login` | `SMTP_USER` must be the full Gmail address. |

Environment variables only apply to **new** deployments. After adding or changing one,
always redeploy: **Deployments** → the newest → **⋯** → **Redeploy**.

---

## Optional · A custom domain

1. Vercel → your project → **Settings → Domains → Add**
2. Type the domain, then point your DNS at Vercel:
   - subdomain (e.g. `arts.csda.ph`) → `CNAME` → `cname.vercel-dns.com`
   - bare domain (`csda.ph`) → `A` → `76.76.21.21`
3. Once it is live, update the social-share links in `index.html`: `og:image` and
   `twitter:image` must be **absolute** URLs (`https://arts.csda.ph/assets/og.jpg`),
   otherwise link previews on Facebook and Viber show no picture.

---

## Troubleshooting the deploy itself

**The page loads but the cards are missing.**
`/data/program.js` or `/lib/quote.js` did not deploy. Check that both folders exist on
GitHub (`data/` and `lib/`), and that their names are lowercase.

**Every page is 404.**
The Output Directory was set to something other than empty, or the Root Directory is
not `./`. Fix it in **Settings → Build & Development Settings** and redeploy.

**Vercel says “No Build Command”.** That is fine and correct — this project has no
build step. Ignore the warning.

**The preview looks stale.** Vercel serves HTML with `must-revalidate`, so a hard reload
(`Ctrl/Cmd + Shift + R`) is enough. The `.webp` illustrations are cached for a week.
