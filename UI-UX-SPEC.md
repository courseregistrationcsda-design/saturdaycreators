# The Mobile-App UI/UX Spec

A portable design and build guide extracted from the CSDA Bookreative app.
Lift the tokens and patterns straight into another project; swap the palette and
the copy, keep the structure.

**The one rule behind all of this:** a visitor should never be handed the whole
brochure in one scroll. One screen, one job. Everything else is one tap away.

---

## Contents

1. [Why it works](#1-why-it-works)
2. [Design tokens](#2-design-tokens)
3. [Type scale](#3-type-scale)
4. [The shell](#4-the-shell)
5. [Navigation model](#5-navigation-model)
6. [Splitting content into screens](#6-splitting-content-into-screens)
7. [Component patterns](#7-component-patterns)
8. [The wizard pattern](#8-the-wizard-pattern)
9. [Motion](#9-motion)
10. [Responsive rules](#10-responsive-rules)
11. [Accessibility checklist](#11-accessibility-checklist)
12. [Traps that cost real time](#12-traps-that-cost-real-time)
13. [Porting checklist](#13-porting-checklist)

---

## 1. Why it works

The reference sites that pull this off — `homeschoolads.vercel.app`, and this app
after it — all do the same five things:

| Move | What it buys |
|---|---|
| **Fixed shell, scrolling pane** | The header and tab bar never move, so the app always feels anchored. Only the middle scrolls. |
| **One screen at a time** | Attention is never split. A screen can be read in about two thumb-flicks. |
| **Bottom tabs for the four or five big ideas** | Everything has a home, so nothing needs to be crammed onto the home screen. |
| **Detail pushed, not expanded** | Tapping a list item slides in a full screen over the tabs (a native "push"), rather than unfolding 800px of accented content inline. |
| **A stepped flow with a pinned total** | A long form becomes four short questions, with the price always visible so nobody loses the plot. |

The information density doesn't go away. It gets **distributed**.

---

## 2. Design tokens

Drop this block at the top of the stylesheet and never write a raw hex again.

```css
:root {
  /* Brand ------------------------------------------------------------- */
  --berry:      #990340;   /* primary action, active states, price */
  --berry-deep: #7a0233;
  --ember:      #b3400a;
  --amber:      #a46104;
  --teal:       #0d7c8c;
  --green:      #025e46;   /* success, savings, secondary brand */
  --green-deep: #01432f;
  --green-soft: #e7f0ec;

  /* Ink --------------------------------------------------------------- */
  --ink:      #2b1622;     /* headings */
  --ink-soft: #4a3b41;     /* body emphasis */
  --body:     #3f3a38;     /* body copy */
  --muted:    #716866;     /* labels, meta, captions — #716866 clears 4.5:1
                              on paper, cream and green-soft alike; the old
                              #7b7270 failed 4.06:1 on green-soft */

  /* Surfaces ---------------------------------------------------------- */
  --paper:      #fffaf4;   /* the app background — warm, never #fff */
  --cream:      #fbf5ec;   /* inset panels, review cards */
  --cream-2:    #f4ebdd;
  --white:      #ffffff;   /* cards that sit on paper */
  --line:       #e9e0d4;   /* hairlines */
  --line-strong:#d9cdba;   /* input borders */

  /* Elevation --------------------------------------------------------- */
  --shadow-sm: 0 1px 2px rgba(43,22,34,.05), 0 2px 6px rgba(43,22,34,.04);
  --shadow:    0 12px 28px -16px rgba(43,22,34,.30);
  --shadow-up: 0 -10px 30px -18px rgba(43,22,34,.28);  /* pinned footers */

  /* Radii ------------------------------------------------------------- */
  --r-sm: 12px;   /* inputs, small cards */
  --r:    16px;   /* panels, list rows */
  --r-lg: 22px;   /* feature cards */
  --r-xl: 28px;

  /* Type -------------------------------------------------------------- */
  --display: 'Archivo', 'Helvetica Neue', Arial, sans-serif;
  --sans:    'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --serif:   'Fraunces', Georgia, serif;   /* italic accents only */

  /* Motion ------------------------------------------------------------ */
  --ease: cubic-bezier(.22, 1, .36, 1);   /* decelerating, never bouncy */

  /* Shell metrics ----------------------------------------------------- */
  --bar:  60px;    /* top app bar */
  --tabs: 66px;    /* bottom tab bar, before safe-area */
  --maxw: 460px;   /* the width of a comfortable phone app */
}
```

**Palette rules**

- `--paper`, not white, is the page. White is reserved for cards on top of it.
- One accent owns each domain: berry = act / pay / now, green = save / success,
  and a per-item tone (ember, amber, teal) for colour-coding a repeated list.
- Never more than one accent colour inside a single card.
- Text on a coloured fill is white; savings text on paper is `--green`.

---

## 3. Type scale

Only six sizes are needed. Anything smaller than 9.5px is decoration, not text.

| Role | Font | Size / weight | Used for |
|---|---|---|---|
| Screen title | display | 26px / 800, `-0.03em` | The one `h1` per screen |
| Section head | display | 16.5px / 800, `-0.02em` | `h2` inside a screen |
| Body | sans | 15.5px / 400, `1.6` | Paragraphs |
| Card title | display | 13.5–14px / 800 | Plan names, accordion headers |
| Detail | sans | 12–13px / 400–600 | Descriptions, review rows |
| Eyebrow / tab | display | 9.5–10.5px / 800, `+0.14em`, uppercase | Kickers, labels, tab labels |

Rules:

- **Display face for structure, sans for reading.** Never set a paragraph in the
  display face.
- Uppercase is for small labels only. It is unreadable at body size.
- Numerical totals always get `font-variant-numeric: tabular-nums`.
- Use `text-wrap: balance` on screen titles that might break to two lines.

---

## 4. The shell

```
┌─────────────────────────────┐  ← .app-shell  (centres the frame on desktop)
│  ┌───────────────────────┐  │
│  │ .app-bar        60px  │  │  fixed · blur · z-30
│  ├───────────────────────┤  │
│  │ .viewport             │  │  flex:1 · position:relative · min-height:0
│  │   .screen × N         │  │  absolute inset:0 · overflow-y:auto
│  │   .stack (overlay)    │  │  absolute inset:0 · z-40 · pushes in
│  ├───────────────────────┤  │
│  │ .tabbar         66px  │  │  fixed · blur · z-50 · safe-area padding
│  └───────────────────────┘  │
└─────────────────────────────┘
```

### Markup skeleton

```html
<div class="app-shell">
  <div class="phone">

    <header class="app-bar">
      <button class="app-bar__back" hidden aria-label="Go back">‹</button>
      <img class="app-bar__logo" src="logo.webp" alt="Brand" />
      <!-- R31: no title, eyebrow or 2027 pill — the logo is the bar.
           Every screen carries its own heading in the content.
           (The pushed stack header keeps its own kicker + title.) -->
    </header>

    <main class="viewport">
      <section class="screen" data-screen="home" aria-labelledby="homeTitle">…</section>
      <section class="screen" data-screen="fees" aria-labelledby="feesTitle" hidden>…</section>
      <section class="screen" data-screen="enroll" aria-labelledby="enrollTitle" hidden>…</section>
    </main>

    <div class="stack" id="stack" hidden aria-hidden="true">…</div>

    <nav class="tabbar" role="tablist" aria-label="Main">
      <button class="tab is-active" role="tab" aria-selected="true" aria-current="page"
              data-screen-go="home">…</button>
      <button class="tab tab--cta" role="tab" aria-selected="false"
              data-screen-go="enroll">…</button>
    </nav>

    <div class="toast" role="status" aria-live="polite"></div>
  </div>
</div>
```

### Shell CSS, reduced to its bones

```css
.app-shell {                 /* desktop: centred phone on a gradient */
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 24px 0;
  background: linear-gradient(160deg, #01432f 0%, #2b1622 100%);
}

.phone {
  position: relative;
  width: min(var(--maxw), 100vw);
  height: min(900px, calc(100dvh - 48px));
  display: flex;             /* bar / viewport / tabs stack vertically */
  flex-direction: column;
  background: var(--paper);
  border-radius: 34px;
  overflow: hidden;
}

.app-bar {
  flex: none;
  height: var(--bar);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  background: rgba(255, 250, 244, .94);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--line);
  z-index: 30;
}

.viewport { flex: 1; position: relative; min-height: 0; }

.screen {
  position: absolute;
  inset: 0;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;   /* the page behind never rubber-bands */
  background: var(--paper);
}

.screen[hidden] { display: none; }   /* required — see §12 */
```

**Why `min-height: 0` on the viewport:** a flex child defaults to
`min-height: auto`, which means it refuses to shrink below its content and the
whole shell grows instead of the middle scrolling. This one line is the
difference between an app and a tall page.

**Why `position: absolute` on screens:** every screen sits in the same box, so
switching screens never reflows the shell and the tab bar never jumps.

---

## 5. Navigation model

Two kinds of movement, and they must feel different:

### A. Tabs (lateral)

Five slots, the middle one promoted to a circular action.

```css
.tabbar {
  flex: none;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  height: calc(var(--tabs) + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  background: rgba(255, 250, 244, .97);
  backdrop-filter: blur(14px);
  border-top: 1px solid var(--line);
  z-index: 50;
}

.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 5px 2px 4px;
  border: 0;
  background: none;
  color: var(--muted);
  font-family: var(--display);
  font-size: 9.5px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
}

.tab.is-active { color: var(--berry); }
.tab.is-active svg { transform: translateY(-1px) scale(1.06); }

/* The promoted centre action: the circle sits above the bar. */
.tab--cta svg {
  position: absolute;
  top: -6px;
  left: 50%;
  margin-left: -11px;
  z-index: 2;
  color: #fff;
}

.tab--cta::before {
  content: '';
  position: absolute;
  top: -19px;
  left: 50%;
  transform: translateX(-50%);
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--berry);
  box-shadow: 0 8px 18px -8px rgba(153, 3, 64, .9), 0 0 0 4px var(--paper);
}

.tab--cta span {
  position: absolute;
  left: 0; right: 0; bottom: 8px;
  text-align: center;
  color: var(--berry);
  font-weight: 800;
}
```

### B. Push (deeper)

Tapping a list row slides a screen in from the right, **over** the tabs, with its
own back chevron. This is how detail stays out of the list.

```css
.stack {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  background: var(--paper);
  animation: pushIn .26s var(--ease);
}
.stack[hidden] { display: none; }

@keyframes pushIn {
  from { transform: translateX(16px); opacity: .4; }
  to   { transform: none; opacity: 1; }
}
```

Note it moves only 16px — a hint of direction, not a full-width slide. Long
slides feel like waiting; short ones feel like responsiveness.

### Router rules

```js
// Exactly one screen is visible; everything else is hidden.
function show(screen) {
  document.querySelectorAll('.screen').forEach(el => {
    el.hidden = el.dataset.screen !== screen;
  });
  document.querySelectorAll('.tab').forEach(tab => {
    const on = tab.dataset.screenGo === screen;
    tab.classList.toggle('is-active', on);
    tab.setAttribute('aria-selected', on);
    on ? tab.setAttribute('aria-current', 'page')
       : tab.removeAttribute('aria-current');
  });
  tabbar.style.display = screen === 'done' ? 'none' : '';  // no tabs on the finale
}
```

- **First paint uses `replaceState`, later taps use `pushState`.** Otherwise the
  back button traps the user in the app instead of leaving it.

  ```js
  history[history.state ? 'pushState' : 'replaceState']({ screen }, '', '#' + screen);
  ```

- **Deep links restore the whole stack.** `#term-2` should open Terms *with* the
  term pushed, not just Terms. Do this on boot:

  ```js
  const hash = location.hash.slice(1);
  if (/^term-\d+$/.test(hash)) { show('terms', true); openTerm(+hash.split('-')[1]); }
  else if (SCREENS[hash]) show(hash, true);
  ```

- **One `popstate` handler closes the push first, then walks the tabs.** Scrolling
  the screen resets to the top on every change.

---

## 6. Splitting content into screens

The actual method, in order:

1. **List every distinct question a visitor arrives with.** "What is it?"
   "What are the four parts?" "What does it cost?" "How do I sign up?" "Am I
   eligible / what if…"
2. **Give each question a tab.** One question per tab, no exceptions. If a tab
   needs two headings, it is two screens.
3. **Move anything longer than ~3 thumb-flicks into a push or an accordion.**
   Eight session descriptions never belong on the list screen.
4. **Turn the linear flow (signup) into steps.** Each step asks for one class of
   information and is validated on its own.
5. **Give success its own screen.** A confirmation squeezed under a form reads as
   an afterthought; a dedicated screen with the reference number reads as a
   receipt.

### Worked example

| Tab | Content | Interaction |
|---|---|---|
| **Home** | Artwork, title, pills, 2×2 facts, both CTAs, countdown, promo + footnote | **No scroll** — viewport-locked (`100dvh`); the artwork flexes to absorb slack; landscape splits art \| content |
| **Terms** | The four items as image cards | Tap → **push** with all eight details, reserve or waitlist |
| **Fees** | Headline price, bundles, discounts, walk-ins, promo rules | `<details>` accordions; tapping a bundle jumps into the wizard at step 2 |
| **Enroll** | 4 steps | Stepper, pinned total |
| **Help** | Seven questions + contact card | Accordions |
| **Done** | Reference, copy button, what happens next | Tabs hidden |

**Progressive disclosure ladder** — pick the lowest rung that fits:

| Depth | Control | Use when |
|---|---|---|
| 0 | Plain text on the screen | It's the point of the screen |
| 1 | `<details>` accordion | Reference detail someone may or may not want (rules, FAQs) |
| 2 | Pushed screen | A whole topic with its own structure (one item of a list) |
| 3 | Wizard step | It's part of a flow and can't be skipped |

---

## 7. Component patterns

### List row (thumbnail + title + meta + chevron)

```css
.term-row {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr) 18px;  /* minmax(0,1fr), not 1fr */
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 9px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--white);
  text-align: left;
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}
```

Everything clickable in a list is a `<button>`, never a `<div>` with a click
handler. That gets you keyboard support, focus rings and screen-reader "button"
for free.

### Image card with a badge cluster

```css
.term-card__art {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;   /* crop portrait art into a landscape slot */
  max-height: 190px;
  overflow: hidden;
}
.term-card__art img { width: 100%; height: 100%; object-fit: cover; object-position: center 40%; }
```

Badges (`term-card__tab`, `term-card__status`) are `position: absolute` at
`top: 10px` left/right, `white-space: nowrap` — two-word badges on a 320px card
will otherwise wrap into a vertical stack.

### Bento fact grid (4 numbers, 2×2, hairline dividers)

```css
.stat-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1px;                          /* the gap IS the divider */
  background: var(--line);
  border: 1px solid var(--line);
  border-radius: var(--r);
  overflow: hidden;
}
```

### Accordion

```css
.acc { border: 1px solid var(--line); border-radius: var(--r); background: #fff; overflow: hidden; }
.acc > summary {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 15px;
  list-style: none;
  cursor: pointer;
  font-family: var(--display); font-size: 14px; font-weight: 800;
}
.acc > summary::-webkit-details-marker { display: none; }
```

The `+` / `−` indicator: **both ends must be pinned**, or the stroke collapses.

```css
.acc > summary::after {
  content: '+';
  position: absolute;
  inset: 0 4px 0 auto;    /* ← top right bottom left, right side pinned */
  display: grid;
  place-items: center;
  ...
}
details[open] > summary::after { content: '−'; color: var(--berry); }
```

Use `content: '−'` rather than rotating a `+` by 45°. Rotation animates oddly and
reads as an `×` (close), which is a different idea.

### Form field

```css
.field input, .field select, .field textarea {
  width: 100%;
  padding: 12px 14px;
  border: 1.5px solid var(--line-strong);
  border-radius: var(--r-sm);
  background: #fff;
  font-family: var(--sans);
  font-size: 16px;      /* ← 16px. Below this, iOS zooms the page on focus. */
  line-height: 1.4;
  appearance: none;
}

.field label {
  display: block;
  font-family: var(--display);
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: .09em;
  text-transform: uppercase;
  color: var(--ink-soft);
  margin-bottom: 6px;
}
```

- Required marker: `<span class="req">*</span>` in berry; optional fields say
  "optional" inline instead of relying on the marker alone.
- Errors live under the field in the field's own colour, and flip the border —
  not a global alert box.
- Style `:invalid` to **remove** the default red ring, then judge validity in
  JavaScript. Consistent, translatable, and no browser tooltips over the design.

### Choice pills (2–3 mutually exclusive options)

```css
.pill-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
.pill span { display: block; height: 100%; padding: 9px 5px; text-align: center; font-size: 11.5px; }
.pill input { position: absolute; opacity: 0; pointer-events: none; }
.pill input:checked + span { border-color: var(--green); background: var(--green); color: #fff; }
```

Real radios, visually restyled: keyboard and screen readers keep working.

### Paired CTAs (stack)

Two actions that belong together — a lead (button + its reassurance note)
and a second door — ship as one `.cta-pair`:

```css
.cta-pair { display: flex; flex-direction: column; gap: clamp(7px, 1.1dvh, 16px); }
```

Stacked at every size, capped at 460 and centred (give the flex children
`width: 100%`, or the auto margins size them to their label instead of
the cap). The note hugs its button at `clamp(5px, 1dvh, 10px)`; the
pair's fluid gap carries the distance to the second action. Landscape
used to flip this row and centre it on the window — R33's art | content
split owns that space now, so the pair simply stacks in the right column
and the row rule (with its rail-cancel) is gone; §28 asserts their
absence. Bands below clear the next by one shared beat
(`#screen-home .pad > * + * { margin-top: clamp(7px, 1.15dvh, 20px) }`).

### Viewport-locked Home (the dashboard screen)

Home is an app screen, not a document: `100dvh`, `overflow: hidden`,
`display: flex; flex-direction: column` — artwork, intro, pad and
`.home-foot` as direct children. Exactly one child flexes
(`#screen-home .hero__art { flex: 1 1 auto; min-height: 0; object-fit:
cover }`); the intro is `flex: none`, so the artwork absorbs slack and
retracts instead of anything scrolling or overlapping.

- **Portrait:** art on top flexing to the surplus; title, pills, 2×2
  facts, the CTA pair, countdown and `.home-foot` (promo card +
  footnote) stacked below — all inside the frame from 360×640 up.
- **Landscape:** `grid-template-areas: "art intro" "art pad"` — art
  fills the left column at `height: 100%`; `.home-foot` parks
  `position: absolute; left: 0; bottom: 0; width: min(46%, 420px)` over
  the art, its footnote on a blurred paper pill.
- **Height tiers:** ≤860 portrait hides the kicker, the note's refund
  line and the promo's fine print (all three repeat on Fees/Terms);
  ≤700 also hides the fact labels; ≤480 and ≤400 drop to deep floors.
  Support copy steps aside before structure ever breaks — the required
  set never hides.

### Floating fullscreen toggle

44px, lower-right just above the nav: `right: 16px; bottom: 84px;
z-index: 50`, `rgba(23,23,23,.75)` + `backdrop-filter: blur(12px)`, a
white Maximize2/Minimize2 icon swapped on `fullscreenchange`,
`aria-pressed` kept in step. The JS pins `bottom` to `home.bottom − 84px`
so it always clears the bottom nav bar (≤768) — above the gate the nav is
the sticky top bar and nothing is in its way. The
first `pointerdown`/`keydown` anywhere requests fullscreen
(feature-detected, gesture-guarded); `manifest.webmanifest` ships
`display: "fullscreen"` with a `"standalone"` fallback so the installed
app opens that way.

### Toast

One line, top of the shell, never over the action:

```css
.toast {
  position: absolute;
  left: 50%;
  top: calc(var(--bar) + 12px);   /* NOT bottom — that's where the CTA is */
  transform: translate(-50%, -12px);
  width: max-content;
  max-width: calc(100% - 32px);
  border-radius: 999px;
  background: var(--ink);
  color: #fff;
  opacity: 0;
  pointer-events: none;
  transition: opacity .25s, transform .25s var(--ease);
}
.toast.show { opacity: 1; transform: translate(-50%, 0); }
```

And use it sparingly: if the screen already says it, don't also toast it.

---

## 8. The wizard pattern

Four steps, one ticket, always visible.

```
┌────────────────────────────────┐
│ ▬▬▬▬ ▬▬▬▬ ▬▬▬▬ ▬▬▬▬            │  progress bars: done=green on=berry
│ STEP 2 OF 4                    │
│ Choose a plan                  │  ← the step's only h1
├────────────────────────────────┤
│  (scrolls)                     │  .wizard__scroll  flex:1 min-height:0
│                                │
├────────────────────────────────┤
│ TOTAL ₱4,420        save ₱780  │  .total-bar  — the running total
│ [  Back  ]  [   Continue    ]  │  .wizard__nav
└────────────────────────────────┘
```

```css
.wizard { display: flex; flex-direction: column; height: 100%; background: var(--paper); }
.wizard__head  { flex: none; padding: 14px 18px 12px; border-bottom: 1px solid var(--line); }
.wizard__scroll{ flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 18px 18px 8px; min-height: 0; }
.wizard__foot  {
  flex: none;
  padding: 10px 18px calc(10px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  background: rgba(255, 250, 244, .97);
  backdrop-filter: blur(10px);
  box-shadow: var(--shadow-up);
  position: relative;
  z-index: 5;
}

.step { display: none; }
.step.is-active { display: block; animation: stepIn .3s var(--ease) both; }
.step.is-active.is-back { animation-name: stepBackIn; }   /* direction matters */
```

```css
@keyframes stepIn     { from { opacity: 0; transform: translateX(10px); }  to { opacity: 1; } }
@keyframes stepBackIn { from { opacity: 0; transform: translateX(-14px); } to { opacity: 1; } }
```

### Behaviour rules

| Rule | Why |
|---|---|
| **Validate per step, on Continue** | Never let someone fill four screens and then be told step 1 was wrong. |
| **Show the count of problems, not a toast** | "4 details need checking" above the button, plus field-level messages. A toast on top of the heading is noise. |
| **Back is disabled/hidden on step 1** | Step 1's back is the tab bar. |
| **The label of the last button changes** | `Continue` → `Reserve the seat`. The change signals the commit. |
| **The total is recomputed from data, never from markup** | One `buildQuote()` shared by the UI, the email and the server. |
| **Server errors jump to the owning step** | If the server rejects `parentEmail`, move to step 4, *then* mark the field (use `requestAnimationFrame` so the step is painted first). |
| **Reset only after success** | A second child's enrollment starts clean; a chatty tab-switch never wipes a half-filled form. |

### The pinned total

```html
<div class="total-bar">
  <span class="total-bar__k">Total</span>
  <b class="total-bar__v">₱4,420</b>
  <span class="total-bar__save">save ₱780</span>
</div>
```

It sits in the footer (not sticky inside the scroll area), so it is present from
step 1 to step 4 without a single scroll. This is the single biggest reason a
four-step form doesn't feel long.

---

## 9. Motion

Six animations in the entire app. All of them are **short, directional and
decelerating**. Nothing bounces, nothing loops.

| Name | Duration | Where | Curve |
|---|---|---|---|
| `screenIn` | .28s `translateY(8px)` | A tab opening | `--ease` |
| `stepIn` | .30s `translateX(10px)` | Wizard forward | `--ease` |
| `stepBackIn` | .30s `translateX(-14px)` | Wizard backward | `--ease` |
| `pushIn` | .26s `translateX(16px)` | A detail screen | `--ease` |
| `accIn` | .22s `translateY(-4px)` | Accordion body | `--ease` |
| `pop` | .45s `scale(.5→1.08→1)` | Success checkmark only | `--ease` |

```css
--ease: cubic-bezier(.22, 1, .36, 1);   /* fast out, long settle */
```

Rules:

- **Direction carries meaning.** Forward comes from the right, back from the
  left. Never animate forward and back the same way.
- **Enter only; leave instantly.** A queue of exit animations makes the app feel
  laggy. The old screen is simply gone.
- **Never block input with a transition.** Everything is under 300ms.
- **Always honour the preference:**

  ```css
  @media (prefers-reduced-motion: reduce) {
    *, ::before, ::after {
      animation-duration: .001ms !important;
      transition-duration: .001ms !important;
    }
    .screen.is-entering, .step.is-active, .done__mark { animation: none; }
  }
  ```

---

## 10. Responsive rules

Three widths, no in-between fiddling.

| Range | Behaviour |
|---|---|
| **≥ 700px** | Full-bleed: the app fills the viewport edge to edge — `padding: 0`, `width: 100%`, `height: 100dvh`, no radius, no shadow, no caption. The relayout rides on top: **R35 gates** — bottom bar 60px ≤767 (hidden entirely inside the Enroll wizard) and ONE sticky top bar ≥768 with the Enroll tile flattened to a berry tile (the left rail stays gone), containers 960/24 ≥768 and 1140/32 ≥1024, terms 2×2 ≥768 → four-up ≥1024, **hero split 52/48 from ≥768** (copy left incl. countdown + Early Bird, art right, footnote band below; landscape flips copy-left/art-right below 768 too), fees pair Early Bird + Test Drive left / bundles right ≥768, wizard split ≥900, prose keeps its measure caps. Type floors: labels/hints/errors/nav ≥13px, inputs 16px, legal 12px; selection = 2px ring + check badge, never colour alone. |
| **< 700px** | Full-bleed: no frame, no radius, no shadow, `height: 100dvh`, `padding: 0`. |
| **≤ 360px** | App bar drops the logo to 52px and hides the eyebrow line, so the screen title never truncates. Test at 320px. |

```css
@media (max-width: 699px) {
  .app-shell { padding: 0; display: block; background: var(--paper); }
  .phone { width: 100%; height: 100dvh; border-radius: 0; box-shadow: none; }
}
@media (min-width: 700px) {
  .app-shell { padding: 0; background: var(--paper); }
  .phone { width: 100%; height: 100dvh; border-radius: 0; box-shadow: none; }
}
```

Also handle:

- **Landscape phones** (`max-height: 480px`): let the frame use the full height,
  drop the desktop padding.
- **Safe areas**: every fixed edge gets `env(safe-area-inset-*)` — the tab bar
  adds it to its height *and* its padding.
- **Print**: hide the shell, show a plain document (see §12, no-JS).
- **`100dvh`, not `100vh`** — mobile browser chrome otherwise covers the tab bar.

---

## 11. Accessibility checklist

- [ ] Tab bar is `<nav role="tablist">`; each tab is a `<button role="tab">` with
      `aria-selected` and `aria-controls`.
- [ ] The active tab also carries `aria-current="page"`.
- [ ] Exactly one `<h1>` per screen; it names the screen.
- [ ] Screens are `<section aria-labelledby="…">`, and hidden ones use `hidden`.
- [ ] Every list row is a real `<button>` with an `aria-label` that reads the
      whole row ("Term 2, Illustration, Mar 13 – May 15. Open.").
- [ ] Decorative images have `alt=""`; meaningful ones have real alt text.
- [ ] Every control has a visible `:focus-visible` ring (3px teal, 2px offset).
- [ ] Tap targets are ≥ 44×44px. Small text is fine; small *targets* are not —
      give a tiny link `min-height: 44px` and centre its text.
- [ ] Progress bars expose `role="progressbar"` with `aria-valuenow/min/max`.
- [ ] Status messages (toast, waitlist confirmation) use `role="status"` +
      `aria-live="polite"`.
- [ ] Form errors are text next to the field **and** focus moves to the first
      offending input.
- [ ] Contrast: `--muted` on `--paper` is the floor — don't go lighter for body.
- [ ] Everything is reachable by keyboard, and the tab order follows the screen.

---

## 12. Traps that cost real time

These are the bugs that actually bit, in the order they bit.

### 1. Flex children ignore `min-width`

A grid/flex child defaults to `min-width: auto`, so a long word or a button with
`white-space: nowrap` widens the layout instead of shrinking. Fix:

```css
.grid-col  { min-width: 0; }          /* allow shrinking */
.price     { white-space: nowrap; }   /* then keep the number intact */
```

The nastiest version: **a flex item with a button loses its shrink-to-fit width**
and eats the whole row. If an input collapsed to 26px next to a button:

```css
.row .btn { flex: 0 0 auto; width: max-content; }
```

### 2. Under 16px inputs zoom iOS

Any `input`, `select`, `textarea` under 16px triggers an automatic page zoom on
focus in iOS Safari, and the app stays zoomed. Set 16px on the field, and shrink
the *visual* size with padding and letter-spacing if you need it smaller.

### 3. `height: 100%` doesn't work without a parent height

For the fixed-shell layout: `html, body { height: 100% }`, `.phone { height: 100dvh }`,
and every scrolling pane needs `min-height: 0` on its flex ancestor chain.

### 4. A generic `.done` class collides

`.wizard__steps i.done` (a finished progress bar) and `.done` (the success
screen) are the same class name, so the success screen's 64px checkmark padding
was applied to a 4px progress bar. **Namespace layout blocks**: `.done-screen`,
not `.done`.

### 5. `[hidden]` loses to `display: flex`

If a block sets `display: flex` (or `grid`), the browser's default
`[hidden] { display: none }` is overridden. Always restate it:

```css
.stack[hidden], .screen[hidden] { display: none; }
```

### 6. Two ends of an absolutely positioned line

A `+` drawn with `::after` needs both horizontal edges pinned, or
`height: auto` against `inset: 0` collapses the stroke:

```css
position: absolute;
inset: 0 4px 0 auto;   /* top right bottom left — both verticals resolved */
display: grid;
place-items: center;
```

### 7. Portrait art in a landscape slot

A 768×1376 poster dropped into a 148px-tall card banner stretches. Give the slot
`aspect-ratio`, then `object-fit: cover` + `object-position` to choose the crop.

An `<img>` with a `height` **attribute** also squash: either drop the attribute or
add `height: auto` in CSS.

### 8. The floating CTA clips

A 48px circle on a 62px bar with a label under it doesn't fit. Reserve the space:
`--tabs: 66px`, circle at `top: -19px`, and position the label absolutely
(`bottom: 8px`) so it can't push the circle out of the box.

### 9. Toasts over the button

A bottom-anchored toast covers the pinned total and the wizard's primary button —
exactly the two things the user is looking at. Anchor it to the **top**.

### 10. `history.pushState` on first paint

Push on load and the first Back press appears to do nothing (it returns to the
same screen with no state). Use `replaceState` when `history.state` is null.

### 11. The no-JS document

Without a router, `hidden` screens and an empty shell are all a crawler or a
locked-down browser sees. Provide a `<noscript>` block that hides `.app-shell`
entirely and renders a static document: logo, art, a term table, a fee table,
and a mailto fallback. Keep it out of the way with `<noscript><style>`.

### 12. The browser's default scrollbar cuts the rounded frame

A fixed shell puts its scroll pane *inside* the phone frame. The native
scrollbar draws an opaque grey track with ▲▼ buttons — square-cornered — so on
Windows and Linux it slices straight through the frame's curve:

```
╭──────────────────────╮
│  app bar             │
├──────────────────────╯▓ ← native track, square, over the rounded corner
│  content             ▓ ▲
```

Never style "nothing" and hope. Every scroll pane gets a slim, track-less bar:

```css
.screen, .stack__scroll, .wizard__scroll {   /* every scrolling pane */
  scrollbar-width: thin;                     /* Firefox */
  scrollbar-color: rgba(43,22,34,.26) transparent;
}

.screen::-webkit-scrollbar { width: 6px; background: transparent; }
.screen::-webkit-scrollbar-track { background: transparent; }   /* ← the fix */
.screen::-webkit-scrollbar-thumb { background: rgba(43,22,34,.22); border-radius: 999px; }
.screen::-webkit-scrollbar-button { display: none; width: 0; height: 0; }  /* no ▲▼ */
.screen::-webkit-scrollbar-corner { display: none; }

/* Touch: hide it entirely, like an installed app. */
@media (hover: none) and (pointer: coarse) {
  .screen { scrollbar-width: none; }
  .screen::-webkit-scrollbar { display: none; }
}
```

A transparent track is the whole point — a coloured track is the square strip
you were trying to avoid. List every scrolling container when you write this;
`.wizard__scroll` and `.stack__scroll` are easy to forget.

### 13. `X-Frame-Options: DENY` kills previews

If the site is shown inside an iframe (Vercel previews, dashboards, docs), `DENY`
blanks it. Use `SAMEORIGIN` at most, or omit it.

### 14. A short phone is shorter than your design

The hero was 211px tall and looked right on a 390×844 phone. On a 375×667 the
same hero is **37% of the visible band** and pushes the primary button 85px below
the fold; on a 320×568 it is 139px below. The button a visitor came to press was
not on the screen.

Measure the fold, not the viewport. Fold height = viewport − app bar − tab bar:

```js
const fold = document.querySelector('.tabbar').getBoundingClientRect().top;
const btn  = document.querySelector('.hero-cta').getBoundingClientRect();
const visible = btn.bottom <= fold;   // this is the only number that matters
```

Then compress by *height*, not width — the width-based breakpoint never fires
because the phone is not narrow, it is short:

```css
@media (max-height: 700px) and (max-width: 699px) { /* crop the art to shape */ }
@media (max-height: 600px) and (max-width: 699px) { /* last 60px */ }
```

Two traps inside this trap. First, **a later `max-width` rule wins** — the
generic `@media (max-width: 359px) { .hero__title { font-size: 23px } }` beat the
short-phone rule and silently undid it. Put height queries *last*. Second, scope
them to `max-width: 699px` as well, or a short desktop window crops the hero for
no reason.

Crop the artwork with `object-fit: cover` and an `object-position` that keeps the
subject; do not scale it down, or the art becomes a stamp.

### 15. A link that only works on a cold load

The router read `location.hash` once, at boot, and then relied on `popstate`.
That is correct for Back and for strangers arriving by URL — and wrong for
anyone who pastes a link into a tab that already has the app open, which is
exactly what happens when a share button exists. Add a `hashchange` listener
that runs the same route function:

```js
function routeHash(hash) { /* #term-3 → push a term, else show a tab */ }
if (location.hash) routeHash(location.hash.slice(1));
window.addEventListener('hashchange', () => routeHash(location.hash.slice(1)));
```

Guard the `popstate` path so the two do not both fire and open the same term
twice — `closeStack(true)` before `openTerm(n)` keeps it idempotent.

### 16. `history.back()` then navigate = wrong screen

A CTA inside the pushed overlay did the obvious thing:

```js
closeStack();   // calls history.back()
go('fees');     // shows the destination
```

The screen flickered to Fees and then landed on **Terms** — the screen the user
started from. `history.back()` is asynchronous: it queues a `popstate` that fires
*after* `go()` has run, and the handler re-shows the entry it restored.

Never pair a history pop with an immediate navigation. Replace the entry instead:

```js
function goFromStack(screen) {
  stack.hidden = true;
  state.stackOpen = false;
  show(screen, true);              // fromPop: don't write a second entry
  history.replaceState({ screen }, '', '#' + screen);
}
```

This is the same family of bug as trap #10. If a navigation depends on a history
event, assume the event arrives late.

### 17. `convert('RGB')` silently deletes transparency

Scaling the logo down with PIL threw away its alpha channel:

```python
im = Image.open('csda-logo.webp').convert('RGB')   # ← the bug
im.resize((260, 70)).save('csda-logo-260.webp')
```

The mark is cut out of the paper, so "transparent" was flattened to **black**,
and the app bar showed the logo inside a dark box. Nothing in the CSS was
wrong, and the original file was fine — only the derived size was damaged.

Resize in the mode that carries alpha, and trim the transparent padding first so
the mark actually fills its slot:

```python
src = Image.open(path).convert('RGBA')
trimmed = src.crop(src.getchannel('A').getbbox())
trimmed.resize((260, 70), Image.LANCZOS).save(out, 'WEBP', quality=92, method=6)
```

Verify the alpha flag survives the WebP encode — `VP8X` byte 8, bit `0x10` —
because that is the thing that actually broke, and it is invisible in code
review. `npm run check` now asserts it for both logo sizes.

### 18. A focus ring on a page nobody has touched

The pushed term view moved focus to the Back button so a keyboard user lands
somewhere sensible. On a deliberate tap this is right and the ring is suppressed
by `:focus-visible`.

On a **cold deep link** — `#term-2` opened from a shared URL — there has been no
interaction, so Chromium treats the programmatic focus as keyboard-ish and paints
a 3px ring on Back the moment the page appears. It reads as a rendering bug.

Focus management should follow intent, not just correctness:

```js
function openTerm(n, moveFocus) { … if (moveFocus) $('#stackBack').focus(…) }

openTerm(n, true);        // from a click — move focus, keyboard users need it
openTerm(n, false);       // from a deep link — leave focus alone
```

Do not "fix" this by removing the focus call; that breaks keyboard navigation
into the pushed view. Pass the intent down.

---

## 13. Porting checklist

Apply in order to a new project:

- [ ] **1. Copy `:root`.** Change the 6 brand colours, keep the ink/surface/line
      structure exactly as-is. Warm `--paper` is what stops it feeling clinical.
- [ ] **2. Build the shell first, empty.** `.app-shell` → `.phone` → `.app-bar` →
      `.viewport` → 2 fake `.screen`s → `.tabbar`. Verify only the middle scrolls
      and the tabs never move, on a real phone.
- [ ] **3. Pick the tabs.** One per arrival question, max five. Promote the money
      action to the centre circle.
- [ ] **4. Write the router.** `data-screen-go` delegation, `show()`, tab
      `aria-selected`, `replaceState` on boot, `popstate` handler.
- [ ] **5. Add the push overlay.** `.stack` + a back chevron + its own scroll
      container. Restore it from the hash on boot.
- [ ] **6. Fill each screen top-down:** title (`h1`) → one-line lede → the one
      primary block → secondary sections. If a screen needs two ledes, split it.
- [ ] **7. Convert the long form** into steps; add `.total-bar` to the footer on
      step 1, not step 4.
- [ ] **8. Collapse the reference material** into `<details>`: rules, policies,
      FAQs, session breakdowns.
- [ ] **9. Add the finale screen.** Reference/ID, a copy button, what happens
      next, and "start another".
- [ ] **10. Sweep:** 320 / 390 / 1280px, keyboard tab order, reduced motion,
      no-JS, print, and `scrollWidth - innerWidth === 0` on every screen.

### Definition of done

- One screen visible at a time; nothing on a screen requires a second scroll to
  understand.
- Every list row opens something.
- A link can point at any screen (`#fees`, `#term-2`) and Back behaves like a
  native app.
- No horizontal scroll at 320px.
- The total is always in view during the flow.
- Zero console errors on a full click-through.

---

*Extracted from the CSDA · Creative Digital Arts Program (Bookreative Edition)
app — `index.html`, `assets/css/style.css`, `assets/js/app.js` in this repo. Those
three files are the working reference; this document is the portable version.*
