# Ten Impatient Users

A usability review of the Bookreative enrollment app, written as ten people who
each give it roughly **60–90 seconds** and will not scroll, hunt or read.

Every finding below is **measured from the running app**, not estimated. The
measurements are in §Findings so you can re-check them.

> **Status: applied.** Every critical and high finding has been fixed and
> re-measured. See [FIXES.md](FIXES.md) for what changed and the before/after
> numbers. Findings kept below as written, with a note where they were fixed.

---

## The one number that matters

On the phones most Filipino families actually use, **the main button is below
the fold**:

| Screen | Fold height | Hero art | "Reserve a seat" |
|---|---|---|---|
| iPhone 12 (390×844) | 718px | 29% of fold | ✅ visible |
| iPhone SE (375×667) | 541px | 37% | ❌ **85px below** |
| Android (360×640) | 514px | 38% | ❌ **102px below** |
| iPhone SE 1st (320×568) | 442px | 39% | ❌ **139px below** |

The layout was tuned against a 390px phone. Three out of four common sizes never
see the button. Nothing else in this review matters as much as this.

---

## The ten

### 1. Maria, 38 — the forwarder

**Arrives:** mid-chat, from a link her sister forwarded. One thumb, standing in a
queue. **Budget: 20 seconds.**

She needs exactly four things: what is it, when, who's it for, how much.

**What she gets:** the artwork, the title, "A full-year creative skills journey",
four chips, a countdown, four stats — and then she has to scroll. The price is
not on her screen. She never scrolls to it.

> **Fix:** get `₱4,420/term` into the fold. The countdown costs 108px and 4 stats
> cost 123px; the price is worth more than either. A one-line strip under the
> chips — *"₱4,420/term · Sats 9–12 · Baguio"* — answers all four questions in
> one glance.

### 2. Joel, 41 — one bar of signal

**Arrives:** jeepney, 3G, drops in and out. **Budget: until it annoys him.**

The page is **823 KB** — 656 KB of it images. On a weak 3G connection that's
10–20 seconds of a blank-ish screen, and there's no loading state.

**What goes wrong:** the hero is `fetchpriority="high"` (correct) but the term
images load as he scrolls, so scrolling stutters. If the connection dies
mid-load he gets a broken image icon and a half-styled page — and no way to know
whether to retry.

> **Fix:** the hero is 174 KB for a 390px-wide slot — serve a 1600w and an 800w
> version with `srcset` and `sizes`, and he downloads ~90 KB. Add
> `onerror` handling that swaps in the flat `og.jpg` crop, and keep a
> `background` colour behind the art so the box is never white.

### 3. Ana, 34 — the price-first mother

**Arrives:** from a Facebook group post. Wants one number. **Budget: 15 seconds.**

**What she gets:** the price exists in two places — the promo card (bottom of
home, 1.7 screens down) and the Fees tab — but **not above the fold anywhere**.
Measured: the only `₱` on the home screen sits at `y=1155`, well past the 718px
fold.

> **Fix:** the same one-line price strip as #1. If the early bird is what you're
> selling, it belongs in the hero, not in a card under four term rows.

### 4. Rico, 45 — "is this near me?"

**Arrives:** Baguio commuter, weighing it against a nearer studio.
**Budget: 30 seconds.**

**What he gets:** nothing. Measured — the home screen contains **no venue
information at all**. No "face to face", no "online", no address. The word
"Baguio" appears once, in a grey footnote roughly **1,200px down** — about 1.7 screens of scrolling.

The phrase "face to face in Baguio" exists only in the `<noscript>` fallback and
in the JSON-LD — neither of which a sighted user ever sees.

This is the worst gap in the app: a parent will not commit a Saturday morning to
a location they cannot confirm.

> **Fix:** add the schedule line to the hero (§1) and a location row to the stat
> grid — *"Baguio · Holy Ghost"* replacing one of the four current stats. Keep
> each term's location in `data/program.js` so a second venue is a data change.

### 5. Liza, 39 — the alumna

**Arrives:** her eldest took CSDA classes. Wants the legacy discount.
**Budget: 40 seconds.**

**What she gets:** nothing on Home, nothing on Fees. The CSDA Legacy plan appears
only as the **fifth radio button in wizard step 2**, after she's already started
enrolling. The sibling discount likewise appears only on Fees.

> **Fix:** a single line on Home under the price strip — *"Returning family? 20%
> off — see Fees."* It costs 20px and recovers a whole audience segment who
> otherwise assume full price.

### 6. Grace, 52 — the cautious one

**Arrives:** burned before by a site that charged her. **Budget: 45 seconds.**

**What she needs:** reassurance *before* she taps Enroll — that this is an
inquiry, not a payment.

**What she gets:** measured — the phrase "nothing is charged" is **absent from
Home**. It first appears on Fees, again in wizard step 3, and in a footnote on
the enroll screen. Her first CTA tap is unsupervised.

> **Fix:** put *"No payment here — a registrar calls you first"* directly under
> the Reserve button, in `--muted` at 12px. One line, immediately under the thing
> she's about to press.

### 7. Lola Nena, 68 — reading on a big font

**Arrives:** her daughter set up the phone at 200% text. **Budget: as long as it takes.**

**What works:** at 200% text zoom there is **no horizontal overflow and no clipped
tab labels** — better than most sites.

**What fails:**
- Tab labels are **9.5px**. At default size that's a caption, not a label.
- `--muted` on paper measures **4.51:1** — it passes AA by 0.01. Any future
  lightening breaks it.
- The class bracket radios are **26px tall** (measured 173×26). That's an
  accessibility failure, not a nitpick — iOS guidance is 44px.

> **Fix:** tab labels to 10.5px and shorten to Home / Terms / Fees / Enroll /
> Help (already short — the win is size). Break the radios out of the 26px box
> (the `input` is visually hidden; the visible label is the tap target, so make
> the *label* 48px tall).

### 8. Jun, 36 — two kids

**Arrives:** has a 9-year-old and a 13-year-old. **Budget: 60 seconds.**

**What he gets:** a 32×32 stepper to say "a sibling is joining too", then two
more fields, and the total silently jumps from ₱4,420 to ₱9,100 — a **105%
increase with no explanation** of what the second child costs.

He also can't tell from Home that both age brackets run *at the same time* — the
fact that saves him a second trip is buried in the Help accordion.

> **Fix:** when siblings > 0, show the arithmetic in the total bar: *"₱4,420 +
> ₱4,680 sibling"*. And lift "Juniors and Teens run the same Saturday morning" to
> the stat grid — it's the single most persuasive fact for a two-child family.

### 9. Marites, 43 — wants a human first

**Arrives:** not ready to fill a form; wants to ask a question.
**Budget: 15 seconds to find a way to talk to someone.**

**What she gets:** Help tab → scroll past seven FAQs → contact card. Two taps and
a scroll. There is **no phone number in the app at all** (`school.phone` is empty
in `data/program.js`), and no tap-to-call even if there were.

> **Fix:** a persistent "Ask a question" affordance — a small mail icon in the app
> bar on every screen, or a line under the hero CTA. Put the phone number in
> `program.js` with a `tel:` link. For this audience the phone call *is* the
> conversion.

### 10. Dennis, 40 — deciding with his wife

**Arrives:** wants to send the specific term to his wife, who is at work.
**Budget: 30 seconds.**

**What he gets:** deep links exist (`#term-2`, `#fees`) but **there is no share
button and no way to copy a link**. His only option is the browser address bar,
which on mobile is hidden behind the toolbar.

If he prints instead, the print stylesheet **hides the logo, the hero art and
every button** — measured: all three `false`. All six screens print stacked in
one long document. The school's email does survive (it's in the Help contact
card), so a printed page is identifiable but has no branding and no call to
action.

> **Fix:** a share control in the pushed term screen's app bar using
> `navigator.share()` with a fallback to copy-link. For print: keep the app bar
> logo and add a one-line header — *Creative Digital Arts · Sats 9–12 · Baguio ·
> horizonenrollments.csda@gmail.com* — and print only the screen the parent was
> looking at, not all six.

---

## Findings, ranked by cost

| # | Finding | Evidence | Severity |
|---|---|---|---|
| 1 | Main CTA below the fold on ≤667px phones | 85–139px below | **Critical** |
| 2 | No venue ("Baguio", face-to-face) anywhere in the app UI | sole mention in a footnote ~1,200px down | **Critical** |
| 3 | Price not above the fold on Home | only `₱` at y=1155, fold 718 | **High** |
| 4 | "Nothing is charged" absent from Home | absent; first on Fees | **High** |
| 5 | Test Drive unfindable | 0 mentions on Fees; inside collapsed "+ Walk-in & trial" | **High** |
| 6 | 57% of the Fees screen's text is inside collapsed accordions | 957 vs 2,237 chars | Medium |
| 7 | Legacy + sibling discounts absent from Home | 0 mentions | Medium |
| 8 | No phone number, no tap-to-call | `phone: ''` | Medium |
| 9 | No share/copy-link for a term | no UI | Medium |
| 10 | 823 KB page, 656 KB images, no `srcset` | measured | Medium |
| 11 | Tab labels 9.5px | computed style | Medium |
| 12 | Bracket radios 26px tall | 173×26 | Medium |
| 13 | Sibling steps: 32px targets, unexplained total jump | 32×32; ₱4,420→₱9,100 | Low |
| 14 | Print hides logo, art and all buttons | measured false/false/false | Low |
| 15 | Terms screen never says the school's name | absent | Low |

---

## If you only do five things

Ranked by *minutes of work* against *impatience saved*:

1. **Put a facts strip under the hero chips** — `₱4,420/term · Sats 9–12 ·
   Baguio · 8 weeks`. Answers personas 1, 2, 3, 4 and 5 in one line. Half an hour.
2. **Raise the CTA above the fold on short phones** — shrink the hero to ~150px
   under 700px tall, or move the countdown below the button. One media query.
3. **One reassurance line under the Reserve button** — "No payment here — a
   registrar calls you first." Two minutes. Unblocks persona 6.
4. **Surface the Test Drive** — pull "Walk-in & trial" open by default, or add
   `From ₱1,000 to try one Saturday` next to the price. Persona 5 and every
   hesitant parent.
5. **Real phone number + `tel:` link** — data change plus one anchor. Persona 9
   converts by phone, not by form.

---

## What's already good

Worth protecting as you change things:

- **The shell never moves.** App bar and tab bar are fixed; only the middle
  scrolls. On every device tested.
- **Deep links work.** `#fees`, `#enroll`, `#term-2` all restore correctly, and
  Back pops the pushed term, then the tabs, then leaves.
- **The running total is pinned from step 1** — `₱4,420 · save ₱780` is visible
  before the parent has typed anything. Most four-step forms hide the price until
  the end.
- **200% text zoom causes no overflow** and no clipped labels.
- **Motion respects `prefers-reduced-motion`** — all six screen animations
  collapse to 0.001ms.
- **Zero console errors and zero horizontal overflow** at 320–1280px.
- **Contrast passes AA** everywhere (lowest: 4.51:1).
- **Print degrades to a plain document** rather than a broken app shell.

---

## Method

Measured with headless Chromium against the local server at
`localhost:8000`, at 320×568, 360×640, 375×667, 390×844 and 1280×900, with
`isMobile` and `hasTouch` set. Fold height = viewport minus the app bar and the
tab bar. Text checks ran against `innerText` of the visible screen only, so
`<noscript>` and JSON-LD content is correctly excluded from "what a user sees".
Totals include all network responses on first load, uncompressed.

Personas are hypotheses, not research. But every *failure* attributed to them is
a measured property of the current build.
