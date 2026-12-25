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
its sections and paints a sky behind the page; none of the three has a mechanism yet.

## 2. Goal and criteria

| # | Criterion | Proof |
|---|---|---|
| C1 | Verdetto, Erg and Fucina are untouched | Their pairs on every route, both modes, 1440 and 390: identical, counted in one line |
| C2 | Oggi in Parsec matches the mock's first viewport in both modes: the sky (stars and three nebula clouds by night, two pale clouds by day), the orbits with one dashed in the accent and their course line, the verdict in a wide light face resting on a curved horizon, numbered sections, ringed markers, pill controls with a ring around the primary | Captures at 1440 beside the mock's tab; the finish reviewer's verdict |
| C3 | Nothing glows and nothing moves | Source check: no `blur(`, no `drop-shadow(`, no `animation`, no `transition` in Parsec's rules, and every `box-shadow` there has zero blur radius |
| C4 | Body text on the sky still clears AA against the lightest pixel behind it | Script: sample the composited background under the verdict paragraph and under a row at 1440 and 390, both modes; worst-case contrast of `ink-muted` ≥ 4.5 |
| C5 | The section numbers are not read out as content | Script: the accessible name of each section heading equals its visible words without the number |
| C6 | No ornament sits under a word, 360 to 1920 | As spec 02 C3, for the orbits and the horizon |
| C7 | Figures stay mono, the person's own words stay Literata | As spec 02 C4 and C5 |
| C8 | The face loads only in Parsec | Network log |
| C9 | Rounded controls keep a whole focus ring | Script: focus a button, an input, the mode toggle; the ring follows the radius and is unbroken |
| C10 | The mock is gone from the repo and no document links to it | `git ls-files doc/spec/compagno/assets` lists `progress-sketches.svg` alone (spec 15's); `git grep worlds-mock` finds nothing |

What the owner must see in the artifact: Oggi, the task list, one task, Cattura, Insights, Settings
and the sign-in wall in Parsec, both modes, at 1440; Oggi at 390; the mock beside Oggi; and one
strip with Oggi in all four worlds side by side, light and dark.

## 3. Decisions

**The owner's** (2026-12-25): D19, D21, D22, D37, D38.

**Adopted, reversible:**

- **A17 · Parsec rounds.** Buttons are pills, inputs and notes take 0.75rem, the dialog 1rem, row
  markers are discs. DESIGN.md's «Square» stays the rule of Verdetto, Erg and Fucina; the Shapes
  section says which world rounds and that the focus ring follows.
- **A18 · The section numbers are CSS counters**, decoration set in mono, hidden from assistive
  technology with the `content` alternative-text syntax. They count the sections a screen has;
  they are not data.
- **A19 · The sky is on every screen, the orbits on Oggi and the sign-in wall only**, from 1100px.
- **A20 · The label face stays JetBrains Mono in Parsec**: a console's labels are mono, and the
  world's one new face is spent on the verdict.

## 4. The solution

### 4.1 Direction contract (surface brief, not source)

- **THESIS** — The diary is read from orbit: far, calm, exact. It refuses the neon console: no
  glow, no motion, no black — a charted sky and thin instruments.
- **OWN-WORLD** — By night a violet-black field with a sparse chart of stars and three faint
  clouds; by day the white deck of a station under the same haze. A wide, light face for the
  verdict; JetBrains Mono for labels and figures; Literata for prose and the person's words. One
  accent, ultraviolet, on the active mark, the focus ring, the primary action's ring and one
  dashed orbit. Everything a hand touches is round.
- **STORY** — Unchanged.
- **FIRST VIEWPORT** — A header with no fill and a hairline. A ringed dateline. The verdict at
  2.15rem, weight 300, on two lines, resting on a horizon: one shallow arc wider than the column.
  To the right, half out of frame, four orbits around a small body, one of them dashed in the
  accent, crossed by a dotted course. Sections numbered `01 /`, `02 /`.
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
"swap", preload: false, variable: "--font-parsec" })`.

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
}
```

### 4.4 The costume

```css
/*
 * Parsec — the costume. A charted sky behind the page, a wide light verdict on a horizon, round
 * controls. Nothing here glows or moves: every shadow has no blur, and there is no animation.
 */
[data-world="parsec"] {
  --font-display: var(--font-parsec), var(--font-prose), Georgia, serif;
  --verdict-size: 1.55rem;
  --verdict-leading: 2.15rem;
  --verdict-tracking: -0.02em;
  --verdict-size-lg: 2.15rem;
  --verdict-leading-lg: 2.95rem;
  --verdict-tracking-lg: -0.02em;
  --verdict-weight: 300;
  --verdict-measure: 24em;
  --label-tracking: 0.2em;
  --control-tracking: 0.04em;
  --radius-control: 999px;
  --radius-field: 0.75rem;
  --radius-panel: 1rem;
}
@media (min-width: 640px) {
  [data-world="parsec"] { --verdict-size: 1.75rem; --verdict-leading: 2.45rem; }
}

/* The sky. Stars are 1px and 1.5px discs with a hard edge; the clouds are flat radial fades. */
[data-world="parsec"] body {
  overflow-x: clip;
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
[data-world="parsec"] [data-cs="wordmark"] { letter-spacing: 0.34em; }

/* Round where a hand lands. The focus ring follows the radius. */
[data-world="parsec"] [data-cs="button"] { border-radius: var(--radius-control); padding-inline: 1.25rem; }
[data-world="parsec"] [data-cs="button"][data-variant="primary"] {
  box-shadow: 0 0 0 3px var(--ground), 0 0 0 4px var(--accent);
}
[data-world="parsec"] [data-cs="field"],
[data-world="parsec"] [data-cs="note"] { border-radius: var(--radius-field); }
[data-world="parsec"] [data-cs="dialog"] { border-radius: var(--radius-panel); overflow: hidden; }
[data-world="parsec"] :focus-visible { border-radius: inherit; }
[data-world="parsec"] [data-cs="button"]:focus-visible { border-radius: var(--radius-control); }
[data-world="parsec"] [data-cs="field"]:focus-visible { border-radius: var(--radius-field); }

[data-world="parsec"] [data-cs="marker"] {
  border-radius: 50%;
  margin-inline: 4px;
  box-shadow: 0 0 0 3px var(--ground), 0 0 0 4px currentColor;
}

/* Console numbering. The second declaration hides the number from assistive technology where the
   alternative-text syntax is supported; the first is what an older engine keeps. */
[data-world="parsec"] main { counter-reset: cs-section; }
[data-world="parsec"] [data-cs="section"] { counter-increment: cs-section; }
[data-world="parsec"] [data-cs="section"] :is(h2, h3).cs-label:not(.sr-only)::before {
  content: counter(cs-section, decimal-leading-zero) "  /  ";
  content: counter(cs-section, decimal-leading-zero) "  /  " / "";
  color: var(--ink);
  font-weight: 500;
  letter-spacing: 0.06em;
  white-space: pre;
}

[data-world="parsec"] [data-cs="dateline"]::before {
  content: "";
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  margin-right: 0.6rem;
  border-radius: 50%;
  border: 1px solid var(--accent);
}

/* The horizon the verdict rests on. */
[data-world="parsec"] [data-cs="verdict"] {
  position: relative;
  isolation: isolate;
  border-bottom: 0;
  padding-bottom: 3.25rem;
}
[data-world="parsec"] [data-cs="verdict"]::after {
  content: "";
  position: absolute;
  left: -12%;
  right: -12%;
  bottom: -2.6rem;
  height: 4rem;
  border-top: 1px solid var(--line-strong);
  border-radius: 50%;
  pointer-events: none;
}

@media (min-width: 68.75rem) {
  [data-world="parsec"] [data-cs="verdict"][data-size="large"] .cs-verdict { max-width: 19em; }
  [data-world="parsec"] [data-ornament="orbit"] {
    display: block;
    position: absolute;
    z-index: -1;
    right: -11rem;
    top: -11rem;
    width: 36rem;
    height: 36rem;
    color: var(--line-strong);
    pointer-events: none;
  }
  [data-world="parsec"] [data-ornament="orbit"] [data-part="lit"] { stroke: var(--accent); }
  [data-world="parsec"] [data-ornament="orbit"] [data-part="body"] { fill: var(--accent); stroke: none; }
  [data-world="parsec"] [data-cs="auth"] [data-ornament="orbit"] { position: fixed; right: -8rem; top: -12rem; }
}

[data-world="parsec"] [data-cs="title"] { font-family: var(--font-display); font-weight: 300; }
```

The row marker's ring reads `currentColor`, so the marker needs its judgement as a **text**
colour too: in `src/app/page.tsx` the decision row's square gains `text-bad` / `text-warn` /
`text-line-strong` beside its `bg-*` class. In the other worlds a text colour on an empty span
changes nothing.

`--radius-*` are world-private tokens (only Parsec defines them).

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
| Every screen | Sections count from `01` on each page; a screen with one section shows `01 /` | A page whose `<main>` is not the counter's root: put `counter-reset` on that page's outermost content element |
| Task detail | The step tree's `Select` takes the field radius; nested rows' numbering gutter (`1.1`) is untouched by the section counter | The gutter is text, not a counter: no conflict |
| Cattura | Checkboxes and radios are native and unchanged; the textarea is rounded and its resize handle stays reachable | — |
| Insights | Bars keep square ends: a rounded bar end misstates its length | Do not round `[role="img"]` chart marks |
| Dialog | Rounded panel, `overflow: hidden` does not cut the confirmation band or the scrolling body's focus rings | Give the scrolling body `padding` of 2px instead of removing `overflow` |
| Timeline, Report | The sky ends before the long lists: the three clouds are anchored to the top and the bottom-left corner; mid-page is plain ground with stars | — |

## 5. Constraints and traps

- **«Colour means judgement, nothing else.»** The ring around a marker is the marker's own
  judgement colour, never the accent. The accent is on the active nav mark, the focus ring, the
  primary action's ring, the dateline's ring and one orbit.
- **No glow.** A `box-shadow` with a blur radius, `filter: blur()` and `drop-shadow()` are the
  cliché this world refuses (C3). The dialog's `--shadow-panel` is the one blurred shadow, as in
  every world.
- **`content: … / ""`** is the alternative-text syntax; an engine that does not know it drops the
  whole declaration and falls back to the line above. Keep both, in that order.
- **`[data-world="parsec"] :focus-visible { border-radius: inherit }`** makes the ring follow a
  rounded control. It must not reach the global 2px rule for inline links: the selector above is
  followed by explicit radii for buttons and fields, and inline links inherit `0` — that is
  correct in a world whose text is not rounded.
- **Twenty-one gradients on `body`** repaint with the page; do not make the background `fixed`
  (it would re-composite on every scroll frame).
- **Unbounded at weight 300** thins out below 1.5rem: nothing but the verdict and dialog titles
  uses it.

## 6. Tests

| Level | Check | Mutation |
|---|---|---|
| `test:themes` | K2 checks over four worlds | — |
| `test:themes` | Source checks over Parsec's rules (C3): no `blur(`, no `drop-shadow(`, no `animation`, no `transition`; every `box-shadow` value is made of `0 0 0 <n>px <colour>` layers | Add `box-shadow: 0 0 12px var(--accent)` |
| `test:themes` | The section-number rule has both `content` declarations, the plain one first | Delete the first |
| Browser script | C4, C5, C6, C9 | Each seen red once |

## 7. Verification

**Before** (on the merge of 03): every route and the sign-in wall in the three existing worlds,
both modes, 1440; `/` at 390.

**After**: those, identical (C1); the same set in Parsec; the four-world strip.

| Phase | Expected |
|---|---|
| A | The three worlds' pairs identical. In Parsec: create a task, change a step's status, open the delete dialog and dismiss it |
| B | `<html data-world="parsec">`; the verdict computes Unbounded once fonts are ready |
| C | C2 to C9 |
| D, E | No object |
| F | Look: all pairs, the mock beside Oggi, the four-world strip. Use: Tab through Oggi, a dialog and Cattura; resize the textarea. Read: the accessibility tree of Oggi lists «Da qui si riparte» without «01 /». Finish reviewer with the contract and the mock |
| G | Emulators and `next dev` stopped by PID; `doc/spec/compagno/assets/worlds-mock.html` removed (C10) |

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». On the live site: each of the four worlds chosen once, in both modes.

## 9. Documentation

- **DESIGN.md** (documenter, **merge**): «Worlds → Parsec»; «Shapes» rewritten to say which worlds
  are square and that Parsec rounds, with its three radii; «Elevation» gains: *a ring is not a
  shadow — zero blur*. The front matter gains nothing: it describes Verdetto.
- **`doc/guide/temi.md`**: the sky pattern (hard-edged discs, flat fades, never `fixed`), CSS
  counters as decoration and the two-line `content`, a costume that changes radius.
- **CLAUDE.md** «Latest» and the note that the themes are complete. **Draft Release Temp.md**: the
  theme bullet names the four worlds.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Dressing the screens the rest of the series adds | Each of those specs: series rule R4 |
| A fifth world | Not planned; `doc/guide/temi.md` says how to add one |
| Stars that twinkle, orbits that turn | Not planned: C3 |

---

`/implementa doc/spec/compagno/04-parsec.md` · Fable · medium · M · a work of taste on one area, with
a pinned composition.
