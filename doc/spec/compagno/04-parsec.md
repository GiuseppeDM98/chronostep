# 04 · Parsec: the deep-field world

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 01, 02 and 03 merged (`WorldOrnament`, world-private tokens). Unblocks: nothing;
> it closes the themes. **This spec deletes [`assets/worlds-mock.html`](./assets/worlds-mock.html)
> in its commit**: no later spec reads it.

## 1. The problem today

The owner asked for a «super futuristico spaziale» theme (D19), as a full costume (D22), and
on seeing a first proposal asked for it «più spinta» (D37). The composition to match is the tab
«Spazio · Parsec» of the mock, both modes; its world id there and in the app is `parsec`.

Every surface in the app is square (DESIGN.md → Shapes). This world rounds its controls, numbers
its sections and paints a sky behind the page; none of the three has a mechanism yet. Several
controls with a border or a fill (the mode toggle, the filters, the month arrows) are written
outside `Button` and `controls.tsx`, so no hook reaches them; and on Timeline a «section» is a day,
in front of which a number would read as data.

## 2. Goal and criteria

| # | Criterion | Proof |
|---|---|---|
| C1 | Verdetto, Erg and Fucina are untouched, except the picker's new line on `/settings` | Their pairs on every route and on the sign-in wall, both modes, 1440 and 390: identical, except the picker on `/settings`; counted in one line |
| C2 | Oggi in Parsec matches the mock's first viewport in both modes: the sky (stars and three nebula clouds by night, two pale clouds by day), the orbits with one dashed in the accent and their course line, the verdict in a wide light face resting on a curved horizon, numbered sections, ringed markers, pill controls with a ring around the primary | Captures at 1440 beside the mock's tab: composition, order and proportions are compared, not pixels or line counts (the mock's frame stops at 1148px, its sentences are invented, its header has one row); the finish reviewer's verdict |
| C3 | Nothing glows and nothing moves | Source check over Parsec's declarations, comments stripped: no `blur(`, no `drop-shadow(`, no `animation`, no `transition`, and every `box-shadow` there has zero blur radius |
| C4 | Text on the sky clears AA against the worst pixel behind it, the lightest by night and the darkest by day, with the star layers removed: a star is a 1px disc, not a surface | Script: take the star layers out, sample the composited background under the verdict paragraph and under a row at 1440 and 390, both modes; worst-case contrast of `ink-muted`, `good`, `warn`, `bad` ≥ 4.5 |
| C5 | The section numbers are not read out as content | Script: the name Chromium computes for each section heading, read over CDP with `Accessibility.getFullAXTree`, equals its visible words without the number. Playwright's own role engine skips `counter()` and passes either way |
| C6 | No drawn line sits under a word, 360 to 1920 | Script, at 360, 390, 640, 768, 1024, 1100, 1200, 1360, 1440 and 1920, on `/` (the seeded account, one with a single open task and nothing due, the empty one) and on the sign-in wall: no drawn part crosses a text node's client rects. For the orbits, sample points along each shape with `getPointAtLength` and `getScreenCTM`; for the horizon, sample the top edge of its ellipse. The empty box around a drawing may overlap a word; its strokes may not. At 1100 the strokes stay at least 12px clear of the verdict paragraph, the width a scrollbar takes |
| C7 | Figures stay JetBrains Mono, and the person's own words never take Unbounded nor the label tracking | Script: on every route, every `[data-numeric]` and `<time>` computes a `font-family` that starts with the mono face; task and step titles, notes and descriptions compute Literata, or, where they are mono in Verdetto, JetBrains Mono with no letter-spacing. The two places where a sentence of the app quotes them are not checked: the button «Avvia su «*step*»» and the tag in the verdict of Timeline and Report |
| C8 | The face loads only in Parsec | Network log on `/`: no request for an Unbounded file in the other three worlds; in Parsec, Unbounded files are the only fonts added |
| C9 | Rounded controls keep a whole focus ring, and on the primary action it is a second ring outside the accent one | Script: focus a button of each variant, an input, a segment of the mode toggle, a step's status menu, a month arrow of Insights; the ring follows the radius and is unbroken; on the primary button the outline starts 6px out, beyond the 4px of the accent ring |
| C10 | The mock is gone from the repo and no document links to it | `git ls-files doc/spec/compagno/assets` lists `progress-sketches.svg` alone (spec 15's); `git grep worlds-mock` finds nothing, the series index included |
| C11 | The header keeps its two rows, and no page scrolls sideways because of the orbits, the horizon or a wide word | Script, at the ten widths of C6, on `/`, `/timeline`, `/tasks/preventivo-rossi` and the sign-in wall: `document.documentElement.scrollWidth === clientWidth`; where there is a header, it is as tall as in Verdetto at the same width |
| C12 | No verdict runs past four lines at 1440, nor past six at 390, on the seeded data and on the empty account | Script: line count of `.cs-verdict` on every route, both accounts |

What the owner must see in the artifact: Oggi, the task list, one task, Cattura, Insights, Settings
and the sign-in wall in Parsec, both modes, at 1440; Oggi at 390; the mock beside Oggi; and one
strip with Oggi in all four worlds side by side, light and dark. Then, in Parsec, the states of § 7:
the dialog, an error, the focused primary button, the read-only band, the empty account.

## 3. Decisions

**The owner's** (2026-12-25): D19, D21, D22, D37, D38 · D45 the header always has two rows: brand
and controls above, the navigation on a row of its own.

**Adopted, reversible:**

- **A17 · Parsec rounds.** Buttons are pills: the radius is 1.25rem, half the height of a one-line
  button, so a label on two lines sits in a rounded plate and no letter meets a curve. Inputs,
  menus and notes take 0.75rem, the dialog 1rem, row markers are discs. DESIGN.md's «Square» stays
  the rule of Verdetto, Erg and Fucina; the Shapes section says which world rounds and that the
  focus ring follows.
- **A18 · The section numbers are CSS counters**, decoration set in mono, hidden from assistive
  technology with the `content` alternative-text syntax. They count the sections on screen now, so
  one that appears shifts the numbers after it; they are not data.
- **A19 · The sky is on every screen, the orbits on Oggi and the sign-in wall only**: from 1100px on
  Oggi, from 1360px on the wall, whose centred column the orbits would cross below that.
- **A20 · The label face stays JetBrains Mono in Parsec**: a console's labels are mono, and the
  world's one new face is spent on the verdict.
- **A98 · A control drawn outside `Button` and `controls.tsx` carries `data-cs="compact"`**, a hook
  only Parsec reads. Giving it `button` would turn it into a plate in Fucina.
- **A99 · A day of Timeline is `data-cs="day"`, not a section**: a number before a date reads as
  data. Fucina's tick selector names both hooks, so its day headings keep their tick.
- **A99a · The calendar's day cells and the picker's cards stay square**: the first are marks of a
  chart, the second are samples of other worlds.
- **A99b · From 1100px the home verdict is at least 19rem tall**, the height at which the orbits end:
  Oggi's verdicts are one short line on most days, and the rows below would run under a stroke.

## 4. The solution

### 4.1 Direction contract (surface brief, not source)

- **THESIS** — The diary is read from orbit: far, calm, exact. It refuses the neon console: no
  glow, no motion, no black — a charted sky and thin instruments.
- **OWN-WORLD** — By night a violet-black field with a sparse chart of stars and three faint
  clouds; by day the white deck of a station under the same haze. A wide, light face for the
  verdict; JetBrains Mono for labels and figures; Literata for prose and the person's words. One
  accent, ultraviolet, on the active nav mark, the focus ring, the primary action's ring, the
  dateline's ring, one dashed orbit and the two bodies. Every control with a border or a fill is
  round, except the calendar's cells and the picker's cards; a text link stays text.
- **STORY** — Unchanged.
- **FIRST VIEWPORT** — A header with no fill, two rows and a hairline. A ringed dateline. The verdict
  at 2.15rem, weight 300, on one or two lines, resting on a horizon: one shallow arc wider than the
  column. To the right, half out of frame, four orbits around a small body, one of them dashed in
  the accent, crossed by a dotted course. Sections numbered `01 /`, `02 /`.
- **FORM** — `seed: none (pinned)`. The owner's words on 2026-12-25, on the first proposal: «Più
  spinta», offered as «nebulosa più presente, più geometrie orbitali, etichette da plancia».
- **FINISH** — unreviewed and undocumented is unfinished; this build ends with the finish review,
  the verdict, DESIGN.md, and every shipping raster carrying its provenance.

### 4.2 Registry and face

`WORLDS` becomes `["verdetto", "erg", "fucina", "parsec"]`;

```ts
parsec: {
  name: "Parsec",
  description: "Campo profondo: stelle, orbite, un orizzonte",
  themeColor: { light: "#edf0f6", dark: "#060714" },
},
```

`layout.tsx`: `Unbounded({ weight: ["300", "400"], subsets: ["latin", "latin-ext"], display:
"swap", preload: false, adjustFontFallback: false, variable: "--font-parsec" })`, and its variable
joins the class list on `<html>`. **The stylesheet names the family, `"Unbounded"`, and does not
read the variable**: Turbopack puts an Arial-based face inside the variable, before Literata, even
with `adjustFontFallback: false` (seen with Erg, 2026-12-30). Named by its family, a verdict whose
file has not arrived is set in Literata (`doc/guide/temi.md`, «A costume»).

### 4.3 Tokens (verified 2026-12-25)

```css
[data-world="parsec"] {
  color-scheme: light;
  --ground: oklch(0.955 0.008 255);
  --panel: oklch(0.99 0.003 255);
  --sunken: oklch(0.915 0.012 258);
  --line: oklch(0.86 0.014 260);
  --line-strong: oklch(0.70 0.02 262);
  --ink: oklch(0.20 0.04 275);
  --ink-muted: oklch(0.43 0.035 272);
  --good: oklch(0.48 0.125 158);
  --good-field: oklch(0.93 0.04 158);
  --warn: oklch(0.49 0.115 66);
  --warn-field: oklch(0.935 0.05 80);
  --bad: oklch(0.50 0.185 25);
  --bad-field: oklch(0.935 0.035 22);
  --inverse-ground: oklch(0.20 0.04 275);
  --inverse-ink: oklch(0.99 0.003 255);
  --focus: oklch(0.48 0.20 292);
  --accent: oklch(0.48 0.20 292);
  --shadow-panel: 0 1px 2px oklch(0.20 0.04 275 / 0.07), 0 8px 24px oklch(0.20 0.04 275 / 0.06);
  --scrim: oklch(0.20 0.04 275 / 0.4);
}

[data-world="parsec"][data-theme="dark"] {
  color-scheme: dark;
  --ground: oklch(0.135 0.03 280);
  --panel: oklch(0.175 0.035 280);
  --sunken: oklch(0.105 0.025 280);
  --line: oklch(0.27 0.04 280);
  --line-strong: oklch(0.40 0.045 280);
  --ink: oklch(0.95 0.012 260);
  --ink-muted: oklch(0.76 0.03 270);
  --good: oklch(0.81 0.145 158);
  --good-field: oklch(0.28 0.055 160);
  --warn: oklch(0.83 0.135 80);
  --warn-field: oklch(0.30 0.055 78);
  --bad: oklch(0.73 0.17 20);
  --bad-field: oklch(0.29 0.07 18);
  --inverse-ground: oklch(0.95 0.012 260);
  --inverse-ink: oklch(0.135 0.03 280);
  --focus: oklch(0.76 0.13 300);
  --accent: oklch(0.76 0.13 300);
  --shadow-panel: 0 1px 2px oklch(0 0 0 / 0.5), 0 8px 24px oklch(0 0 0 / 0.36);
  --scrim: oklch(0 0 0 / 0.6);
}
```

### 4.4 The costume

```css
/*
 * Parsec — the costume. A charted sky behind the page, a wide light verdict on a horizon, round
 * controls. Nothing here glows or moves: every shadow has no blur, and there is no animation.
 */
[data-world="parsec"] {
  --font-display: "Unbounded", var(--font-prose), Georgia, serif;
  --verdict-size: 1.55rem;
  --verdict-leading: 2.15rem;
  --verdict-tracking: -0.02em;
  --verdict-size-lg: 2.15rem;
  --verdict-leading-lg: 2.95rem;
  --verdict-tracking-lg: -0.02em;
  --verdict-weight: 300;
  --verdict-measure: 24em;
  --label-tracking: 0.2em;
  /* Half the height of a one-line button: a pill, and a rounded plate when the label wraps. */
  --radius-control: 1.25rem;
  --radius-field: 0.75rem;
  --radius-panel: 1rem;
  /* The gap between a control and its ring: the surface the control sits on. */
  --ring-gap: var(--ground);
}
@media (min-width: 640px) {
  [data-world="parsec"] {
    --verdict-size: 1.75rem;
    --verdict-leading: 2.45rem;
  }
}
/* Brand and four controls share one row: on a narrow window they track as in the default world. */
@media (min-width: 48rem) {
  [data-world="parsec"] { --control-tracking: 0.04em; }
  [data-world="parsec"] [data-cs="wordmark"] { letter-spacing: 0.34em; }
}

/* The sky. Stars are 1px and 1.5px discs with a hard edge; the clouds are flat radial fades. */
[data-world="parsec"] body {
  background-repeat: no-repeat;
  background-image:
    radial-gradient(52rem 26rem at 88% -6%, oklch(0.90 0.05 300) 0, transparent 70%),
    radial-gradient(40rem 22rem at 58% -12%, oklch(0.93 0.035 225) 0, transparent 72%);
}
[data-world="parsec"][data-theme="dark"] body {
  background-image:
    radial-gradient(1px 1px at 12% 18%, oklch(0.9 0.02 260) 50%, transparent 51%),
    radial-gradient(1px 1px at 31% 64%, oklch(0.8 0.03 280) 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 47% 9%, oklch(0.92 0.02 260) 50%, transparent 51%),
    radial-gradient(1px 1px at 58% 41%, oklch(0.7 0.03 280) 50%, transparent 51%),
    radial-gradient(1px 1px at 66% 83%, oklch(0.85 0.02 270) 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 78% 27%, oklch(0.9 0.03 290) 50%, transparent 51%),
    radial-gradient(1px 1px at 89% 58%, oklch(0.75 0.03 280) 50%, transparent 51%),
    radial-gradient(1px 1px at 94% 12%, oklch(0.9 0.02 260) 50%, transparent 51%),
    radial-gradient(1px 1px at 6% 78%, oklch(0.7 0.03 280) 50%, transparent 51%),
    radial-gradient(1px 1px at 22% 92%, oklch(0.85 0.02 270) 50%, transparent 51%),
    radial-gradient(1px 1px at 3% 36%, oklch(0.8 0.02 260) 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 38% 30%, oklch(0.88 0.03 300) 50%, transparent 51%),
    radial-gradient(1px 1px at 52% 71%, oklch(0.75 0.03 270) 50%, transparent 51%),
    radial-gradient(1px 1px at 71% 6%, oklch(0.85 0.02 260) 50%, transparent 51%),
    radial-gradient(1px 1px at 83% 91%, oklch(0.8 0.03 290) 50%, transparent 51%),
    radial-gradient(1px 1px at 17% 52%, oklch(0.72 0.03 280) 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 97% 74%, oklch(0.9 0.02 270) 50%, transparent 51%),
    radial-gradient(1px 1px at 43% 96%, oklch(0.78 0.03 280) 50%, transparent 51%),
    radial-gradient(52rem 26rem at 88% -6%, oklch(0.24 0.10 300) 0, transparent 70%),
    radial-gradient(40rem 22rem at 58% -12%, oklch(0.20 0.07 235) 0, transparent 72%),
    radial-gradient(46rem 30rem at -8% 108%, oklch(0.18 0.06 265) 0, transparent 70%);
}

[data-world="parsec"] [data-cs="header"] { background-color: transparent; }

/* Round where a hand lands. These outrank the global :focus-visible radius, so the ring follows. */
[data-world="parsec"] [data-cs="button"] { border-radius: var(--radius-control); padding-inline: 1.25rem; }
[data-world="parsec"] [data-cs="button"][data-variant="primary"] {
  box-shadow: 0 0 0 3px var(--ring-gap), 0 0 0 4px var(--accent);
}
[data-world="parsec"] [data-cs="compact"] { border-radius: var(--radius-control); }
[data-world="parsec"] select[data-cs="compact"],
[data-world="parsec"] [data-cs="field"],
[data-world="parsec"] [data-cs="note"][role="alert"] { border-radius: var(--radius-field); }
[data-world="parsec"] [data-cs="dialog"] {
  --ring-gap: var(--panel);
  border-radius: var(--radius-panel);
  overflow: hidden;
}
/* The primary action already wears an accent ring: focus is a second one, outside it. */
[data-world="parsec"] [data-cs="button"][data-variant="primary"]:focus-visible { outline-offset: 6px; }
[data-world="parsec"] a:has(> [data-cs="button"]):focus-visible {
  border-radius: var(--radius-control);
  outline-offset: 6px;
}

[data-world="parsec"] [data-cs="marker"] {
  border-radius: 50%;
  margin-inline: 4px;
  box-shadow: 0 0 0 3px var(--ring-gap), 0 0 0 4px currentColor;
}

/* Console numbering, on the heading that opens a section and not on the ones inside it. Where the
   alternative-text syntax is supported, the number is hidden from assistive technology. */
[data-world="parsec"] main { counter-reset: cs-section; }
[data-world="parsec"] [data-cs="section"] { counter-increment: cs-section; }
[data-world="parsec"] [data-cs="section"] h2.cs-label:not(.sr-only)::before {
  content: counter(cs-section, decimal-leading-zero) "  /  ";
  color: var(--ink);
  font-weight: 500;
  letter-spacing: 0.06em;
  white-space: pre;
}
@supports (content: "a" / "b") {
  [data-world="parsec"] [data-cs="section"] h2.cs-label:not(.sr-only)::before {
    content: counter(cs-section, decimal-leading-zero) "  /  " / "";
  }
}

/* A dateline made of words. The task page's holds a row of elements, the title among them. */
[data-world="parsec"] [data-cs="dateline"]:not(:has(> *))::before {
  content: "";
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  margin-right: 0.6rem;
  border-radius: 50%;
  border: 1px solid var(--accent);
}

/* The horizon the verdict rests on: as wide as the page's gutters allow, wider where there is room. */
[data-world="parsec"] [data-cs="verdict"] {
  position: relative;
  border-bottom: 0;
  padding-bottom: 3.25rem;
  /* A long tag in the sentence breaks instead of pushing the page sideways: this face is wide. */
  overflow-wrap: break-word;
}
[data-world="parsec"] [data-cs="verdict"]::after {
  content: "";
  position: absolute;
  left: -1.5rem;
  right: -1.5rem;
  bottom: -2.6rem;
  height: 4rem;
  border-top: 1px solid var(--line-strong);
  border-radius: 50%;
  pointer-events: none;
}

/* The orbits: beside the home verdict, which is kept tall enough to hold them, and on the sign-in
   wall once its column leaves them room. */
[data-world="parsec"] [data-ornament="orbit"] {
  z-index: -1;
  width: 36rem;
  height: 36rem;
  color: var(--line-strong);
  pointer-events: none;
}
[data-world="parsec"] [data-ornament="orbit"] [data-part="lit"] { stroke: var(--accent); }
[data-world="parsec"] [data-ornament="orbit"] [data-part="body"] { fill: var(--accent); stroke: none; }
@media (min-width: 68.75rem) {
  /* Orbits and horizon run past the window, and the app's own root, as wide as the window, cuts
     them there. Not <html> and <body>: with a value on <html> the `overflow: hidden` a dialog
     puts on <body> is no longer handed to the viewport, and the page scrolls behind it. */
  [data-world="parsec"] body > div { overflow-x: clip; }
  [data-world="parsec"] [data-cs="verdict"]::after { left: -12%; right: -12%; }
  [data-world="parsec"] [data-cs="verdict"][data-size="large"] { min-height: 19rem; }
  [data-world="parsec"] [data-cs="verdict"][data-size="large"] .cs-verdict { max-width: 19em; }
  [data-world="parsec"] [data-cs="verdict"][data-size="large"] [data-ornament="orbit"] {
    display: block;
    position: absolute;
    right: -11rem;
    top: -11rem;
  }
}
@media (min-width: 85rem) {
  [data-world="parsec"] [data-cs="auth"] [data-ornament="orbit"] {
    display: block;
    position: fixed;
    right: -8rem;
    top: -12rem;
  }
}

[data-world="parsec"] [data-cs="title"] { font-family: var(--font-display); font-weight: 300; }
```

Component edits, none of which moves a pixel in the other three worlds:

- **`src/app/page.tsx`, the decision row's marker**: its ring reads `currentColor`, so the square
  gains `text-bad` / `text-warn` / `text-line-strong` beside its `bg-*` class.
- **`src/app/page.tsx`, the block that says the data could not be read** (it has `role="alert"` and
  is not an `ErrorNote`): `data-cs="note"`.
- **`data-cs="compact"`** on the controls written by hand: the group and the three segments of
  `ThemeToggle.tsx`; «Scarta le modifiche» and «Continua a modificare» in `Dialog.tsx`; the two month
  arrows of `src/app/insights/page.tsx`; the stop button and «Scarta sessione» in `AppShell.tsx`
  (spec 05 deletes both); the step filter and each step's status menu in
  `src/app/tasks/[id]/page.tsx`; the three filters of `src/app/report/page.tsx` and the three of
  `src/app/timeline/page.tsx`.
- **`src/app/timeline/page.tsx`**: each day's `<section>` carries `data-cs="day"` in place of
  `section`. In `globals.css` Fucina's tick selector becomes
  `[data-world="fucina"] :is([data-cs="section"], [data-cs="day"]) :is(h2, h3).cs-label:not(.sr-only)::before`:
  same specificity, same tick on every day heading (C1). Erg has no rule on `section`.

`--radius-*` and `--ring-gap` are world-private tokens (only Parsec defines them).

### 4.5 `WorldOrnament.tsx`

Add beside the gauge:

```tsx
<svg
  data-ornament="orbit"
  className="cs-ornament"
  viewBox="0 0 400 400"
  fill="none"
  stroke="currentColor"
  strokeWidth="0.6"
  aria-hidden="true"
  focusable="false"
>
  <ellipse cx="200" cy="200" rx="196" ry="72" transform="rotate(-24 200 200)" />
  <ellipse data-part="lit" cx="200" cy="200" rx="150" ry="52" transform="rotate(-24 200 200)" strokeDasharray="3 5" />
  <ellipse cx="200" cy="200" rx="102" ry="34" transform="rotate(-24 200 200)" />
  <ellipse cx="200" cy="200" rx="58" ry="18" transform="rotate(-24 200 200)" strokeDasharray="1 4" />
  <circle cx="200" cy="200" r="13" />
  <circle cx="200" cy="200" r="20" strokeDasharray="2 4" />
  <path d="M40 330 360 70" strokeDasharray="1 7" />
  <circle data-part="body" cx="62" cy="262" r="4" />
  <circle cx="62" cy="262" r="9" />
  <circle data-part="body" cx="296" cy="150" r="2.5" />
  <circle cx="118" cy="204" r="2" fill="currentColor" stroke="none" />
  <path d="M330 96h14M337 89v14" strokeWidth="0.8" />
</svg>
```

`AuthWall` renders `<WorldOrnament />` as its first child (the gauge stays hidden there: Fucina's
rule shows it only inside a large verdict).

### 4.6 Screen by screen

| Screen | Look for | If it fails |
|---|---|---|
| Oggi | The mock's first viewport, both modes | — |
| Header, every screen | Two rows with no fill, the sky behind them, a hairline under the second. Under 768px the wordmark and the controls keep Verdetto's tracking, so the first row is as wide as in Verdetto (C11) | Between 768 and 1024px: raise the 48rem of that rule to 64rem |
| Every screen | Sections count from `01` on each page; a screen with one section shows `01 /`; `/tasks`, `/report` and Timeline have no numbered section and show none | A page whose `<main>` is not the counter's root: put `counter-reset` on that page's outermost content element |
| Task detail | The dateline is a row of elements, title included, and has no ring | — |
| Every verdict | At most four lines at 1440 and six at 390 (C12): Unbounded is far wider than Literata | At 390, `--verdict-size: 1.4rem` and `--verdict-leading: 1.95rem` in the base block; at 1440, `--verdict-measure: 28em`; never the words |
| Task detail | The status menus take the field radius; the button «Avvia su «…»» with a long title is a rounded plate, no letter on the curve; nested rows' numbering gutter (`1.1`) is untouched by the section counter | The gutter is text, not a counter: no conflict |
| Timeline | Day headings carry no number | The day's `<section>` still says `data-cs="section"` |
| Cattura | Checkboxes and radios are native and unchanged; the textarea is rounded and its resize handle stays reachable; «Le tue risposte» is not a numbered section, and the count passes over it | — |
| Insights | Bars keep square ends: a rounded bar end misstates its length. With `?tag=`, the inner headings «Task», «Step», «Work log» carry no number. The calendar is a section: `01 / dicembre 2026` | Do not round `[role="img"]` chart marks |
| Settings | The mode toggle is a pill of rounded segments; the picker's cards are square, and their previews keep their own world | — |
| Dialog | Rounded panel; `overflow: hidden` cuts neither the confirmation band nor a focus ring: the body and the footer leave at least 16px around a control, the widest ring takes 8px | — |
| Read-only band | Full-bleed and square: only a note with `role="alert"` rounds | — |
| Session bar | Full-bleed and square, its two buttons round | — |
| Oggi, empty account | «Crea il primo task» is a button inside a link: the link's focus ring is a pill too, outside the accent ring | — |
| Timeline, Report | The sky ends before the long lists: the three clouds are anchored to the top and the bottom-left corner; mid-page is plain ground with stars | — |

## 5. Constraints and traps

- **«Colour means judgement, nothing else.»** The ring around a marker is the marker's own
  judgement colour, never the accent. The accent is on the active nav mark, the focus ring, the
  primary action's ring, the dateline's ring, one orbit and the two bodies.
- **«Never introduce a text colour lighter than `--ink-muted`.»** The marker's `text-line-strong`
  colours no word: the span is empty and `aria-hidden`, and `currentColor` is read only by its ring.
- **No glow.** A `box-shadow` with a blur radius, `filter: blur()` and `drop-shadow()` are the
  cliché this world refuses (C3). The dialog's `--shadow-panel` is the one blurred shadow, as in
  every world.
- **`content: … / ""`** is the alternative-text syntax. It sits in an `@supports` block, not in a
  second declaration of the same rule, which a minifier is free to merge with the first. An engine
  that does not know it draws the number and reads it out.
- **The focus ring follows the element's own radius.** The global `:focus-visible` rule sets 2px; the
  world's `[data-cs]` rules outrank it, so a pill keeps its pill and an inline link keeps the 2px.
  Never write `border-radius: inherit` for it: it takes the parent's radius, not the control's.
- **The home verdict must not create a stacking context** (`isolation`, `transform`, a `z-index`):
  the orbits would then paint over the header and the rows below. On the sign-in wall the root's
  own `isolate` is what keeps them behind the form.
- **The `min-height` of the home verdict is geometry**: the lowest stroke of the orbits is 299px
  below the block's top, so 19rem keeps every stroke above the next section when the verdict is
  short.
- **Twenty-one gradients on `body`** repaint with the page; do not make the background `fixed`
  (it would re-composite on every scroll frame).
- **Unbounded at weight 300** thins out below 1.5rem: nothing but the verdict and dialog titles
  uses it.

## 6. Tests

| Level | Check | Mutation |
|---|---|---|
| `test:themes` | K2 checks over four worlds; `themeColor` equals each `--ground` | Delete `--accent` from Parsec dark |
| `test:themes` | The check that the face a costume names is the one the layout loads, extended to Parsec: the import behind `--font-parsec` is `Unbounded`, `--font-display` starts with `"Unbounded", var(--font-` and does not read the variable | Write `var(--font-parsec)` in `--font-display` |
| `test:themes` | The check that keeps a verdict block from becoming a stacking context, Erg's today, extended to Parsec (§ 5), not to Fucina, whose block is isolated on purpose | Add `isolation: isolate` to Parsec's large verdict |
| `test:themes` | Source checks over Parsec's declarations, comments stripped (C3): no `blur(`, no `drop-shadow(`, no `animation`, no `transition`; every `box-shadow` value is made of `0 0 0 <n>px <colour>` layers | Add `box-shadow: 0 0 12px var(--accent)` |
| `test:themes` | The section number is on `h2` alone, with a plain `content` in the rule and the `/ ""` form inside `@supports` | Delete the `@supports` block; put `:is(h2, h3)` in the selector |
| `test:themes` | `data-cs="compact"` is read only by selectors that start with `[data-world="parsec"]` | Add `[data-world="fucina"] [data-cs="compact"] { color: inherit; }` |
| `test:themes` | `src/app/timeline/page.tsx` holds `data-cs="day"` and no `data-cs="section"`; Fucina's tick selector names both hooks | Take `[data-cs="day"]` out of Fucina's selector |
| Browser script (collaudo, kept in the scratchpad) | C4, C5, C6, C7, C8, C9, C11, C12 | One each, seen red: C4 a flat layer of `oklch(0.55 0.03 280)` in the dark sky · C5 delete the `@supports` block · C6 the orbits' `right` to `6rem`, then the horizon's `bottom: auto; top: 3rem` · C7 `cs-verdict` on a row title · C8 `"Unbounded"` first in Verdetto's `--font-display` · C9 `outline-offset: 2px` on the focused primary, then `clip-path: inset(0)` on `button` · C11 remove the `overflow-x: clip` rule · C12 `--verdict-measure: 6em` |

## 7. Verification

**Before** (on the merge of 03): `/`, `/tasks`, `/tasks/preventivo-rossi`, `/timeline`, `/report`,
`/insights`, `/capture`, `/settings` and the sign-in wall, in the three existing worlds, both modes,
1440 and 390.

**After**: those, identical except the picker on `/settings` (C1); the same set in Parsec; the
four-world strip; plus, in Parsec, both modes, 1440: the edit dialog with its amber band, an
`ErrorNote` (a wrong password on the sign-in wall), the focused primary button, the read-only band
(`admin@example.com`, also at 390), the session bar with a session started from «Avvia», Oggi on an
empty account and on one with a single open task and nothing due, `/insights?tag=cliente`.

| Phase | Expected |
|---|---|
| A | The three worlds' pairs identical, the picker aside; the sign-in wall in Fucina shows no gauge. In Parsec: create a task, change a step's status, open the delete dialog and dismiss it |
| B | `<html data-world="parsec">`; the verdict computes Unbounded once fonts are ready; with the font file blocked it is set in Literata and nothing overlaps. After `npm run build`, the CSS under `.next/static` holds both `content` declarations of the section number, the one with `/ ""` inside `@supports`; a missing one blocks the commit |
| C | C2 to C9, C11, C12. In C11 also: at 1440×700 with a dialog open, a wheel turn over the veil leaves `window.scrollY` at 0, as in Verdetto (with the clip on `<html>` and `<body>` the page scrolled behind Erg's dialogs). In C6 at 1100px the orbits are expected to clear the verdict paragraph by 12px or more; if they do not, the `68.75rem` of the block becomes `72rem` (1152px, where the column reaches its full width and gives them 52px more), and A19's «1100px» becomes «1152px» wherever a document says it |
| D, E | No object |
| F | Look: all pairs, the mock beside Oggi, the four-world strip, the states above. Use: Tab through Oggi, a dialog and Cattura; resize the textarea. Read: the accessibility tree of Oggi, over CDP, lists «Da qui si riparte» without «01 /». Finish reviewer with the contract and the mock |
| G | Emulators and `next dev` stopped by PID; the extra accounts removed; `doc/spec/compagno/assets/worlds-mock.html` removed (C10) |

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». On the live site, with the public demo account, whose choice stays on the
device: each of the four worlds chosen once, in both modes, then Verdetto again.

## 9. Documentation

- **DESIGN.md** (documenter, **merge**): «Worlds → Parsec»; the hooks `compact` (a control drawn
  outside the shared components) and `day` join the list of «Worlds»; «Shapes» rewritten to say which
  worlds are square and that Parsec rounds, with its three radii; «Key Characteristics», «Buttons»,
  «Inputs / Fields» and the «Don't round a corner» line say «in Verdetto, Erg and Fucina»;
  «Elevation» gains: *a ring is not a shadow — zero blur*. The front matter gains nothing: it
  describes Verdetto.
- **`.impeccable/design.json`**: refreshed by the documenter.
- **`doc/guide/temi.md`**: the sky pattern (hard-edged discs, flat fades, never `fixed`), CSS
  counters as decoration and the `@supports` block of their alternative text, a costume that changes
  radius and how the focus ring follows, when a control takes `button`, `field` or `compact`, `day`
  against `section`, reading an accessible name over CDP.
- **CLAUDE.md** «Latest»: this spec's entry takes the place of the one before it, and says that the
  themes are complete. **Draft Release Temp.md**: the theme bullet names the four worlds.
- **`doc/spec/compagno/README.md`**: the row of 04 leaves «State»; R8 becomes «**R8 · The asset of
  this folder is temporary.** `assets/progress-sketches.svg` is deleted by spec 15.»

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Dressing the screens the rest of the series adds | Each of those specs: series rule R4 |
| A fifth world | Not planned; `doc/guide/temi.md` says how to add one |
| Stars that twinkle, orbits that turn | Not planned: C3 |
| Forced colours (Windows high contrast): the browser drops the sky, the rings and the fills, and keeps the words and the focus outline | Not planned: Parsec loses there nothing that Verdetto has |
| Rounded calendar cells and picker cards | Not planned: A99a |

---

`/implementa doc/spec/compagno/04-parsec.md` · Fable · medium · M · a work of taste on one area, with
a pinned composition.
