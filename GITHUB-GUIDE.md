# GitHub in plain language

A short guide written for someone who has not used GitHub much. Nothing here is
required reading — it is just so nothing feels mysterious.

---

## The one thing to remember

This repo has **exactly one branch: `main`**. That is deliberate and good.

Whatever is on `main` is what your Vercel site publishes. One place to look, one place
to edit. No merging, no syncing, no “which copy is live?”.

---

## The five words that matter

| Word | What it means here |
|---|---|
| **Repository (repo)** | The project folder on GitHub — yours is `saturdaycreators` |
| **`main`** | The primary branch. What Vercel deploys. What you should edit |
| **Commit** | A saved snapshot with a short note. History you can always go back to |
| **File** | One thing in the folder — `data/program.js`, `index.html`, an illustration |
| **Deploy** | Vercel turning `main` into the live website. It happens by itself |

---

## Editing a file on GitHub (the everyday job)

1. Open the repo, e.g. `github.com/courseregistrationcsda-design/saturdaycreators`
2. Click into a folder, then click the file you want — for prices, that is
   `data/program.js`
3. Click the **pencil** icon (top right of the file view)
4. Make your change
5. Scroll to the bottom:

   - **Commit changes** → *Commit directly to the `main` branch* → **Commit changes**

6. Wait about 30 seconds, then reload your website. It is live.

There is no button to press on Vercel. Committing to `main` **is** publishing.

---

## Finding a price to change

Open `data/program.js` and search the page (`Ctrl/Cmd + F`) for what you want:

- **`fees`** — every price: the per-session rate, the early bird, the bundles,
  the sibling and legacy discounts, the test drive
- **`terms`** — the four terms: titles, dates, colours, the eight sessions
- **`promoTerms`** — the six enrollment rules printed on page 3 of the poster

Change a number, commit, reload the site. The page, the quote and the emails all update
together, because they all read from this one file.

> **Careful with the punctuation.** The file is JavaScript: every line of a list ends
> with a comma, and text sits inside quotes (`'like this'`). If the site suddenly loses
> its cards after an edit, a comma or a quote is missing — look at the last thing you
> changed, fix it, commit again.

---

## If something looks broken after an edit

1. Open `github.com/…/saturdaycreators/commits/main`
2. Every commit is listed, newest first
3. Click the one from *before* your change, click **Browse files**, and copy the old
   text back into the file — then commit

Nothing is ever truly lost. That is the whole point of commits.

---

## Uploading a new picture

1. Open the `assets` folder on GitHub
2. **Add file → Upload files**
3. Drag the picture in, click **Commit changes**
4. To use it, point a term at it in `data/program.js`:
   `image: '/assets/my-new-picture.webp'`

Keep pictures under about 300 KB so the page stays fast. WebP is the smallest format and
the one the site already uses.

---

## Viewing the site before it goes live (optional)

Vercel makes a **Preview** copy of every branch. If a pull request is waiting, Vercel
posts a `Preview` link in the PR comments — clicking it shows the change before you
merge. Merging is what puts it on the real site.

For a project this size, though, editing `main` directly is completely fine.
