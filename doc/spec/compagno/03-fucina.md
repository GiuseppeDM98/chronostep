# 03 · Fucina: the workshop world

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 01 and 02 merged (the costume mechanism, `doc/guide/temi.md`). Unblocks: 04 reuses
> `WorldOrnament` and the pattern of world-private tokens.

## 1. The problem today

The owner asked for a theme inspired by *Iron Man* (D19), as a full costume (D22), and on seeing
a first proposal asked for it «più spinta»: red and gold beyond the header, more of the
instrument (D36). The composition to match is the tab «Iron Man · Fucina» of
[`assets/worlds-mock.html`](./assets/worlds-mock.html), in both modes; its world id there and in
the app is `fucina`.

After specs 01 and 02 the registry knows two worlds, and a costume can set type tokens and
hook-scoped rules. Two things the mock needs do not exist yet: a surface whose tokens differ from
the page's (the armoured header), and an ornament too intricate for two pseudo-elements (the
gauge).

## 2. Goal and criteria

| # | Criterion | Proof |
|---|---|---|
| C1 | Verdetto and Erg are untouched | Their before/after pairs on every route and on the sign-in wall, both modes, 1440 and 390: identical, except the picker's new entry on `/settings`, counted in one line |
| C2 | Oggi in Fucina matches the mock's first viewport in both modes: armoured header with its plate and gold seam, corner bracket and tick bar on the verdict, the gauge with one gold arc, the red primary plate, gold ticks before section labels | Captures at 1440 beside the mock's frame (1148px wide at most): same order, sizes and proportions, not the same pixels. The mock's sentences and buttons are invented, so composition is compared and not line count; its header has one row and the app's has two; the chamfered field and note at its foot are not built (§ 10). The finish reviewer's verdict |
| C3 | The armour red and the judgement red cannot be mistaken: the first is never the colour of a word, the second is only ever a word, a hairline or a row marker, and they are at least 12 apart in OKLab×100 | `test:themes`; script, on every route: no element with text of its own computes `color` equal to `--armour` (the selected segment of the mode toggle, an icon on `armour-ink`, holds no text), and none computes `background-color` equal to `--bad` except `[data-cs="marker"]` and the picker's `aria-hidden` swatches |
| C4 | Text on the armour clears AA and the focus ring is visible there | `test:themes`: `armour-ink` and `armour-muted` on `armour` and on `armour-sunken` ≥ 4.5:1, `armour-ink` on `armour-line` (the plate under the pointer) ≥ 4.5:1, `gold` on `armour` ≥ 3:1; script: Tab into the header, the ring's colour is `--gold` |
| C5 | A plate keeps its shape under the pointer and its focus ring is whole | Script: focus the primary button; a screenshot of its box grown by 6px shows the 2px outline on all four sides. Hover each variant, enabled and disabled, and wait for its transition to end: the `<button>` computes a transparent `background-color`; the enabled ones compute `opacity: 1` |
| C6 | No ornament sits under a word, 360 to 1920 | Script: at 360, 390, 640, 768, 1024, 1100, 1150, 1200, 1440 and 1920 the bounding box of the gauge and of the header plate intersects no text node's box, outside the header, the chrome bands between it and the page and the read-error note, whose own ground covers an ornament; measured on the seeded account, on an account with one open task, nothing due and no access to Cattura, and on the empty one |
| C7 | Figures stay mono, the person's own words stay Literata | Script: every `[data-numeric]` and every `<time>` on every route computes a `font-family` that starts with the mono face; the task title `<h1>` on `/tasks/preventivo-rossi`, row titles, notes and descriptions compute Literata and `text-transform: none`; every `#tag` that has an element of its own (the heading of the Insights drilldown included) and every «su *step*» computes JetBrains Mono, `text-transform: none` and no letter-spacing. Not checked: the two quotations (the button «Avvia su «*step*»», the tag in the verdict of Timeline and Report). The tags under a decision on Oggi have elements of their own since 2026-12-30 and are checked with the rest |
| C8 | The faces load only in Fucina | Network log on `/`: in Verdetto and Erg no request for a Saira file; in Fucina only files of its two faces beside Literata and JetBrains Mono |
| C9 | The page's texture does not cost legibility: `ink-muted` on it still measures ≥ 4.5:1 against the worst pixel, the lightest by night and the darkest by day | Script: sample the composited background under a paragraph in both modes, take the worst pixel |
| C10 | No verdict runs past four lines at 1440, nor past six at 390, and no page scrolls sideways | Script: line count of `.cs-verdict` on every route, on the seeded and on the empty account; `document.documentElement.scrollWidth === clientWidth` on `/` and on the sign-in wall at 360, 390, 640, 768, 1024, 1200, 1440 and 1920, and at 360 and 390 on every route, the task page included |
| C11 | The header is two rows at every width, and the plate hangs from the second | Script at 390, 640, 768, 1024 and 1440: the wordmark, the account controls and «Esci» share one row, the `nav` sits below them; the plate's box is centred on the header from 640px and absent under it |

What the owner must see in the artifact: Oggi, the task list, one task, Cattura, Insights, Settings
and the sign-in wall in Fucina, both modes, at 1440; Oggi at 390; the mock beside Oggi.

## 3. Decisions

**The owner's** (2026-12-25): D19, D21, D22, D36, D38 · D45 the header always has two rows, the
wordmark and the account controls above and the navigation below, scrolling sideways where it does
not fit (built by spec 01): the plate, the seam and the armour dress that form.

**Adopted, reversible:**

- **A12 · The primary action is an armour plate in Fucina.** DESIGN.md says a hue on the primary
  action spends the judgement signal; D36 asks for red beyond the header. They are reconciled by
  C3: the armour red is darker and duller than the judgement red, sits only on surfaces, and the
  suite refuses a pair that drifts together.
- **A13 · A surface may re-map the tokens inside itself.** The header declares its surfaces, its
  text and line colours, `--accent`, `--focus` and the inverse pair for its own subtree, so every
  neutral class inside it keeps working. No other surface does this in this spec.
- **A14 · The gauge appears on Oggi only**, from 1100px up. It is an instrument with no reading:
  `aria-hidden`, and it never animates.
- **A15 · A chamfer is drawn by a pseudo-element, never by clipping the control.** `clip-path` on
  a button clips its focus ring.
- **A16 · Night gold is a pale champagne**, not the day's gold: at night's lightness the day's gold
  measures 3.7 from the amber of judgement.
- **A97 · The two bare buttons of the «modifiche non salvate» band stay rectangles**, one of them
  ink. They are not `Button`, and the band is a question about losing work, not a place for armour.
- **A97a · The home verdict is at least 21rem tall from 1100px**, so the gauge always ends inside
  its own block. Today's verdicts are one line: without a floor the rows below would run under it.
- **A97b · Notes stay square**, though the mock cuts their corners: a clip would cut their border
  and the focus ring of the «Riprova» inside them.

## 4. The solution

### 4.1 Direction contract (surface brief, not source)

- **THESIS** — The diary is a workshop instrument: plates, seams and one dial. It refuses the
  neon-on-black console; by day it is brushed metal in daylight.
- **OWN-WORLD** — Deep armour red and gold on surfaces only. Brushed aluminium by day, graphite by
  night with the instrument's faint dot grid and a cyan reading line. A squared technical face for
  the verdict, its condensed cut for labels and controls, Literata for prose and the person's
  words, JetBrains Mono for figures. Plates with two opposite corners cut.
- **STORY** — Unchanged.
- **FIRST VIEWPORT** — Armoured header on two rows, the account above and the sections below, a
  plate hanging from its centre, a gold seam under both. Verdict block indented under a gold corner
  bracket, the verdict at 2.75rem semibold, one line with today's sentences and two when the
  sentence is as long as the mock's, closed by a hairline and five gold ticks. To the right the
  gauge, 19rem, one arc in gold. The primary action is a red plate with a gold edge.
- **FORM** — `seed: none (pinned)`. The owner's words on 2026-12-25, on the first proposal: «Più
  spinta», offered as «rosso e oro anche fuori dalla testata, più linee da visore».
- **FINISH** — unreviewed and undocumented is unfinished; this build ends with the finish review,
  the verdict, DESIGN.md, and every shipping raster carrying its provenance.

### 4.2 Registry and faces

`src/lib/worlds.ts`: `WORLDS` becomes `["verdetto", "erg", "fucina"]`;

```ts
fucina: {
  name: "Fucina",
  description: "Corazza rossa e oro, metallo, uno strumento",
  themeColor: { light: "#e4e6e9", dark: "#0a0f13" },
},
```

`src/app/layout.tsx`: `Saira({ weight: ["600"], variable: "--font-fucina" })` and
`Saira_Condensed({ weight: ["500", "600"], variable: "--font-fucina-label" })`, both
`subsets: ["latin", "latin-ext"]`, `display: "swap"`, `preload: false`,
`adjustFontFallback: false`. Both `.variable` classes join the list on `<html>`, but **the
stylesheet names the families, `"Saira"` and `"Saira Condensed"`, and does not read the
variables**: Turbopack puts an Arial-based fallback in the variable even with
`adjustFontFallback: false` (seen with Erg, 2026-12-30), and it would stand in for the face ahead
of Literata and of the mono (`doc/guide/temi.md`, «A costume»).

### 4.3 Tokens (verified 2026-12-25 with the checker that became `test:themes`)

```css
[data-world="fucina"] {
  color-scheme: light;
  --ground: oklch(0.925 0.004 250);
  --panel: oklch(0.975 0.002 250);
  --sunken: oklch(0.885 0.006 250);
  --line: oklch(0.83 0.006 250);
  --line-strong: oklch(0.68 0.01 250);
  --ink: oklch(0.20 0.015 255);
  --ink-muted: oklch(0.42 0.015 255);
  --good: oklch(0.45 0.12 155);
  --good-field: oklch(0.90 0.045 155);
  --warn: oklch(0.47 0.108 72);
  --warn-field: oklch(0.90 0.06 80);
  --bad: oklch(0.48 0.185 27);
  --bad-field: oklch(0.90 0.045 25);
  --inverse-ground: oklch(0.20 0.015 255);
  --inverse-ink: oklch(0.975 0.002 250);
  --focus: oklch(0.50 0.16 250);
  --accent: oklch(0.76 0.12 85);
  --shadow-panel: 0 1px 2px oklch(0.20 0.015 255 / 0.08), 0 8px 24px oklch(0.20 0.015 255 / 0.07);
  --scrim: oklch(0.20 0.015 255 / 0.4);
  /* The armour: surfaces only. See the armoured-surface rule below. */
  --armour: oklch(0.36 0.135 24);
  --armour-ink: oklch(0.97 0.012 85);
  --armour-muted: oklch(0.87 0.04 60);
  --armour-line: oklch(0.52 0.12 28);
  --armour-sunken: oklch(0.30 0.115 24);
  --gold: oklch(0.76 0.12 85);
}

[data-world="fucina"][data-theme="dark"] {
  color-scheme: dark;
  --ground: oklch(0.165 0.012 250);
  --panel: oklch(0.205 0.014 250);
  --sunken: oklch(0.135 0.010 250);
  --line: oklch(0.30 0.016 250);
  --line-strong: oklch(0.43 0.02 250);
  --ink: oklch(0.95 0.008 230);
  --ink-muted: oklch(0.75 0.015 235);
  --good: oklch(0.80 0.14 155);
  --good-field: oklch(0.29 0.05 158);
  --warn: oklch(0.83 0.135 78);
  --warn-field: oklch(0.31 0.055 75);
  --bad: oklch(0.73 0.165 24);
  --bad-field: oklch(0.30 0.065 22);
  --inverse-ground: oklch(0.95 0.008 230);
  --inverse-ink: oklch(0.165 0.012 250);
  --focus: oklch(0.80 0.10 228);
  --accent: oklch(0.80 0.10 228);
  --shadow-panel: 0 1px 2px oklch(0 0 0 / 0.45), 0 8px 24px oklch(0 0 0 / 0.32);
  --scrim: oklch(0 0 0 / 0.6);
  --armour: oklch(0.25 0.08 22);
  --armour-ink: oklch(0.96 0.012 85);
  --armour-muted: oklch(0.82 0.035 55);
  --armour-line: oklch(0.40 0.09 25);
  --armour-sunken: oklch(0.20 0.065 22);
  /* Champagne, not gold: at this lightness gold is 3.7 from the amber of judgement. */
  --gold: oklch(0.88 0.05 95);
}
```

`--armour`, `--armour-ink`, `--armour-muted`, `--armour-line`, `--armour-sunken` and `--gold` are
**world-private tokens**, as are the two shapes `--chamfer` and `--notch` that § 4.4 declares with
the type tokens: they are not among the names every world defines, only Fucina defines them, and
only Fucina's costume rules may read them. A later world declares private names of its own.

### 4.4 The costume

```css
/*
 * Fucina — the costume. Armour is a SURFACE colour and never a word's; the red a person reads as
 * "behind" is --bad, brighter, and only ever text or a row marker. test:themes holds the two apart.
 */
[data-world="fucina"] {
  --font-display: "Saira", var(--font-prose), Georgia, serif;
  --font-label: "Saira Condensed", var(--font-mono), ui-monospace, monospace;
  --verdict-size: 2.125rem;
  --verdict-leading: 2.45rem;
  --verdict-tracking: -0.015em;
  --verdict-size-lg: 2.75rem;
  --verdict-leading-lg: 3.05rem;
  --verdict-tracking-lg: -0.015em;
  --verdict-weight: 600;
  --verdict-measure: 30em;
  --label-size: 0.78rem;
  --label-tracking: 0.16em;
  --control-tracking: 0.12em;
  --control-transform: uppercase;
  --chamfer: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px));
  --notch: polygon(0 0, 60% 0, 100% 40%, 100% 100%, 0 100%);
}

[data-world="fucina"] .cs-label,
[data-world="fucina"] .cs-control { font-weight: 600; }

/* Brushed metal by day, the instrument's grid by night: both faint enough that text on them still
   clears AA, measured against the texture's worst pixel. */
[data-world="fucina"] body {
  background-image: repeating-linear-gradient(115deg, transparent 0 3px, oklch(0.2 0.015 255 / 0.022) 3px 4px);
}
[data-world="fucina"][data-theme="dark"] body {
  background-image: radial-gradient(oklch(0.80 0.10 228 / 0.10) 1px, transparent 1.5px);
  background-size: 22px 22px;
}

/* The armoured surface: it re-maps the tokens for its own subtree, so every neutral class inside works. */
[data-world="fucina"] [data-cs="header"] {
  --ground: var(--armour);
  --panel: var(--armour);
  --sunken: var(--armour-sunken);
  --ink: var(--armour-ink);
  --ink-muted: var(--armour-muted);
  --line: var(--armour-line);
  --line-strong: var(--armour-line);
  --accent: var(--gold);
  --focus: var(--gold);
  --inverse-ground: var(--armour-ink);
  --inverse-ink: var(--armour);
  position: relative;
  background-color: var(--armour);
  color: var(--armour-ink);
  border-bottom: 2px solid var(--gold);
}
/* The plate that hangs from the header's centre. Not on a phone, where it would span most of it. */
@media (min-width: 640px) {
  /* The plate covers the top 9px of what follows: the read-only band makes room for it. */
  [data-world="fucina"] [data-cs="header"] + [data-cs="note"] { padding-top: 0.75rem; }
  [data-world="fucina"] [data-cs="header"]::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: -11px;
    width: 15rem;
    height: 9px;
    transform: translateX(-50%);
    background-color: var(--armour);
    clip-path: polygon(0 0, 100% 0, calc(100% - 12px) 100%, 12px 100%);
    box-shadow: inset 0 -2px 0 var(--gold);
    pointer-events: none;
  }
}
[data-world="fucina"] [data-cs="nav"] a { font-size: 0.875rem; }
[data-world="fucina"] [data-cs="dateline"] { font-size: 0.875rem; font-weight: 500; }
/* On a task's page the dateline holds the task's own title, which keeps its weight. */
[data-world="fucina"] [data-cs="dateline"] h1 { font-weight: 400; }

/* Plates. The fill and the edge live on ::before so the control's own focus ring is never clipped. */
[data-world="fucina"] [data-cs="button"] {
  position: relative;
  isolation: isolate;
  border-color: transparent;
  background-color: transparent;
  font-size: 0.875rem;
}
/* The utilities' own hover fills the whole rectangle, and the primary's fades it. */
[data-world="fucina"] [data-cs="button"]:hover { background-color: transparent; }
[data-world="fucina"] [data-cs="button"]:hover:not(:disabled) { opacity: 1; }
[data-world="fucina"] [data-cs="button"]::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  clip-path: var(--chamfer);
  box-shadow: inset 0 0 0 1px var(--line-strong);
}
[data-world="fucina"] [data-cs="button"][data-variant="primary"] { color: var(--armour-ink); }
[data-world="fucina"] [data-cs="button"][data-variant="primary"]::before {
  background-color: var(--armour);
  box-shadow: inset 0 0 0 1px var(--gold);
}
[data-world="fucina"] [data-cs="button"][data-variant="danger"]::before { box-shadow: inset 0 0 0 1px var(--bad); }
[data-world="fucina"] [data-cs="button"][data-variant="quiet"]::before { box-shadow: none; }
[data-world="fucina"] [data-cs="button"]:hover:not(:disabled)::before { background-color: var(--sunken); }
[data-world="fucina"] [data-cs="button"][data-variant="primary"]:hover:not(:disabled)::before {
  background-color: var(--armour-line);
}

[data-world="fucina"] [data-cs="marker"] { width: 0.625rem; height: 0.625rem; clip-path: var(--notch); }
[data-world="fucina"] [data-cs="rows"] { border-top-color: var(--line-strong); }
[data-world="fucina"] [data-cs="section"] :is(h2, h3).cs-label:not(.sr-only)::before {
  content: "";
  display: inline-block;
  width: 0.55rem;
  height: 0.55rem;
  margin-right: 0.55rem;
  background-color: var(--gold);
  clip-path: var(--notch);
}

/* The verdict: a bracket at its corner, five ticks under it. */
[data-world="fucina"] [data-cs="verdict"] {
  position: relative;
  isolation: isolate;
  border-bottom: 0;
  padding: 1.5rem 0 2.25rem 1.5rem;
}
[data-world="fucina"] [data-cs="verdict"]::before {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  width: 1.1rem;
  height: 1.1rem;
  border-left: 2px solid var(--gold);
  border-top: 2px solid var(--gold);
}
[data-world="fucina"] [data-cs="verdict"]::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 7px;
  background:
    linear-gradient(var(--line-strong), var(--line-strong)) 0 100% / 100% 1px no-repeat,
    repeating-linear-gradient(90deg, var(--gold) 0 1.6rem, transparent 1.6rem 2rem) 0 0 / 9.6rem 3px no-repeat;
}

/* The gauge, and the room the home verdict leaves for it: beside the words, and down to its foot. */
@media (min-width: 68.75rem) {
  [data-world="fucina"] [data-cs="verdict"][data-size="large"] { min-height: 21rem; }
  [data-world="fucina"] [data-cs="verdict"][data-size="large"] .cs-verdict { max-width: 15.5em; }
  [data-world="fucina"] [data-cs="verdict"][data-size="large"] [data-ornament="gauge"] {
    display: block;
    position: absolute;
    z-index: -1;
    right: 0.5rem;
    top: 0.75rem;
    width: 19rem;
    height: 19rem;
    color: var(--line-strong);
    pointer-events: none;
  }
  [data-world="fucina"][data-theme="dark"] [data-cs="verdict"][data-size="large"] [data-ornament="gauge"] {
    color: oklch(0.46 0.06 225);
  }
  [data-world="fucina"] [data-cs="verdict"][data-size="large"] [data-ornament="gauge"] [data-part="hot"] {
    stroke: var(--gold);
  }
}

[data-world="fucina"] [data-cs="title"] { font-family: var(--font-display); font-weight: 600; }
```

One rule is world-neutral and goes with the component classes of K3, in `@layer components`:
`.cs-ornament { display: none; }`.

### 4.5 `src/components/WorldOrnament.tsx` (new)

A world's drawn ornament, when two pseudo-elements are not enough. It renders **every** world's
drawing, hidden by `.cs-ornament`; the stylesheet shows the one whose world is on `<html>`. That
way the right one is there on first paint, and nothing depends on a hook that knows the world only
after mount.

```tsx
/**
 * The drawn ornaments of the worlds that have one.
 *
 * All of them are in the markup and all of them are `display: none`; the world's stylesheet turns
 * its own on. Rendering by `useTheme().world` instead would show nothing on the first paint and
 * pop the drawing in after hydration. They are decoration: aria-hidden, never focusable, never
 * under a word, and they do not move.
 */
const WorldOrnament = () => (
  <>
    <svg
      data-ornament="gauge"
      className="cs-ornament"
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="100" cy="100" r="97" strokeWidth="1" />
      <circle cx="100" cy="100" r="88" strokeWidth="5" strokeDasharray="1.6 7.6" />
      <circle cx="100" cy="100" r="76" strokeWidth="1" />
      <path data-part="hot" d="M100 24a76 76 0 0 1 65.8 38" strokeWidth="5" />
      <path d="M34.2 138A76 76 0 0 1 24 100" strokeWidth="5" />
      <circle cx="100" cy="100" r="58" strokeWidth="1" strokeDasharray="60 31" />
      <circle cx="100" cy="100" r="40" strokeWidth="8" strokeDasharray="2 10.57" />
      <circle cx="100" cy="100" r="24" strokeWidth="1" />
      <path d="M100 3v16M100 181v16M3 100h16M181 100h16M100 76v-10M100 124v10M76 100H66M124 100h10" strokeWidth="1.5" />
      <path d="M31 31l11 11M169 31l-11 11M31 169l11-11M169 169l-11-11" strokeWidth="1" />
    </svg>
  </>
);

export default WorldOrnament;
```

`Verdict.tsx` renders `<WorldOrnament />` as the first child of its `<section>` **when
`size === "large"`** and nowhere else.

The contract spec 04 builds on: `WorldOrnament`, default export of
`src/components/WorldOrnament.tsx`, no props; one `<svg class="cs-ornament">` per drawing, named by
`data-ornament` (`gauge` here), its parts by `data-part` (`hot` here; outside an ornament the
attribute already names the verdict's full stop, `data-part="stop"` in `Verdict.tsx`, which Erg
thickens: an ornament's rules reach its parts through `data-ornament`). A world's rule shows its own
drawing **by naming the place as well as the drawing**, so that rendering the component somewhere
else shows nothing of the worlds that did not ask for it.

### 4.6 Screen by screen

| Screen | Look for | If it fails |
|---|---|---|
| Oggi | The mock's first viewport, both modes | — |
| Task list, task detail | Every `Button` variant as a plate: primary red with a gold edge, secondary with a hairline, danger with a `bad` edge, quiet with none; `pending` spinner visible on the red plate | The spinner takes `currentColor`: it is `armour-ink` on the plate |
| Task detail | The primary button quotes a step's title («Avvia su «…»») and dresses it as its own words, in capitals: a sentence of the app that quotes the person speaks in the app's voice. The button goes with spec 05 | — |
| Task detail | The step tree's status menu (a native `<select>`) is not chamfered and keeps its border; «Avvia» stays inside its 3rem column and, from 640px, «Modifica», «Elimina» on one line in their 9.5rem, clear of «Avvia» when the row is hovered (below 640px they have no box, are always shown and may sit on a line of their own) | Do not add a pseudo-element to a `<select>`: it cannot have one. A label that leaves its column: give the label buttons of a `rows` list less tracking, as Erg does (`[data-cs="rows"] button:where(.cs-label)`, `doc/guide/temi.md`, «A costume»). Do not turn the boxes into minimum widths: a wider cluster pushes the step's title under its status menu around 1024px |
| Cattura | «Scrivi in archivio» is a red plate; the review's checkboxes keep `accent-ink` | — |
| Insights | Bars `ink` on `sunken`; no gold, no red in a chart | Remove it |
| Dialog | Title in the display face; the dialog panel is square, not chamfered; «Scarta le modifiche» and «Continua a modificare» stay rectangles, the second in ink | The dialog scrolls inside: `clip-path` on it would clip the shadow |
| Error notes | Square, with their whole `bad` border | — |
| Sign-in wall | Primary plate; no gauge | — |
| Read-only band | The plate covers the band's top 9px and no word: from 640px the band gains `padding-top` of 0.75rem over its own 0.625rem | — |
| Running-session bar (until spec 05) | The plate covers its top 9px, inside its 0.75rem padding, and no word | — |
| 390px | The header's two rows, the nav scrolling sideways; no plate under it; the gauge is gone; the verdict's bracket and ticks remain | The account row wraps: `[data-world="fucina"] [data-cs="header"] .cs-control { letter-spacing: 0.04em; }` under 640px |

## 5. Constraints and traps

- **«Colour means judgement, nothing else»**, and **«The primary action is ink»** (AGENTS.md,
  DESIGN.md). Fucina is the one world that bends the second, by A12, and C3 is the price: armour
  is never the colour of a word, `--bad` is never a background except the row marker's and the
  picker's swatch.
- **Tailwind appends its `hover:` variants after everything in `globals.css`.** At equal
  specificity the utility wins: a costume rule that must beat one needs a higher specificity, not
  a later position.
- **`clip-path` clips outlines.** Never put it on something focusable (A15). The marker and the
  label tick are not focusable; the header's plate is a pseudo-element.
- **A re-mapped surface re-maps the focus ring too.** Inside the header `--focus` is gold: the
  global `:focus-visible` rule reads the token where the element is. The judgement hues are not
  re-mapped, so nothing in the header is coloured by one. A dialog is not portalled: rendered
  inside the `<header>` it would turn to armour, so it is rendered outside it.
- **The verdict block is `isolation: isolate`**, so its ornaments paint above the unpositioned
  sections after it: the gauge must end inside the block, which is what the `min-height` holds.
- **`:is(h2, h3).cs-label:not(.sr-only)::before` adds a box before the text**: a heading that is a
  flex item keeps its baseline, and a heading that is `sr-only` gets no tick.
- **Saira Condensed at 0.78rem with 0.16em tracking** is wider than the mono it replaces in a few
  chips. The `w-16` columns hold figures and are unaffected; the step tree's action columns
  (`w-12`, and `w-[9.5rem]` from 640px) hold labels and are looked at (§ 4.6).
- **The texture is a `background-image` on `body`**, so any surface with a fill of its own (the
  header, a dialog, an input, a hovered row) covers it.
- **Forced colours** remove `box-shadow` and repaint fills, and paint a transparent border in the
  system's colour: the secondary and danger buttons keep a border because theirs is transparent
  and not `0`. Do not set `border-width: 0` on a plate.

## 6. Tests

| Level | Check | Mutation |
|---|---|---|
| `test:themes` | The K2 checks, now over three worlds | — |
| `test:themes` | The check that the face a costume names is the one the layout loads, extended from Erg to Fucina's two: the import behind `--font-fucina` is `Saira` and `--font-display` starts with `"Saira", var(--font-`; the same for `--font-fucina-label`, `Saira_Condensed` and `--font-label`; neither token reads its variable | Write `var(--font-fucina)` in `--font-display` |
| `test:themes` | The check that keeps Erg's verdict block from becoming a stacking context stays Erg's alone: Fucina's block is `isolation: isolate` on purpose (§ 5) | — |
| `test:themes` | World-private pairs, read from a table beside the world's entry in the suite: Fucina — `armour-ink` and `armour-muted` on `armour` and on `armour-sunken` ≥ 4.5, `armour-ink`/`armour-line` ≥ 4.5, `gold`/`armour` ≥ 3 (contrast); `armour`~`bad` ≥ 12, `gold`~`warn` ≥ 8 (distance), in both modes | One at a time: dark `--gold` to `oklch(0.80 0.12 85)`; light `--gold` to `oklch(0.55 0.10 85)`; light `--armour-muted` to `oklch(0.60 0.04 60)`; light `--armour-line` to `oklch(0.60 0.12 28)`; light `--armour` to `oklch(0.46 0.17 26)` |
| `test:themes` | Source check over `globals.css`, on the property name and not on a substring (`background-color: var(--armour)` is allowed): no declaration whose property is `color` and value `var(--armour)`; none whose property is `background-color` and value `var(--bad)` | Add each |
| `test:themes` | Source check: no rule whose last compound contains `[data-cs="button"]` and no pseudo-element declares `clip-path` | Move the chamfer onto `[data-cs="button"][data-variant="primary"]` |
| `test:themes` | Source check: every selector that names `[data-ornament="gauge"]` also names `[data-cs="verdict"][data-size="large"]` | Drop it from the `display: block` rule |
| Browser script | C3 to C11 | Each seen red once. C3: `color: var(--armour)` on the dateline. C4: drop `--focus` from the header. C5: drop the two `:hover` rules; put the chamfer on the button. C6: the gauge's `right` to `30rem`; drop the `min-height` (red on the account with one open task). C7: replace `font-mono` with `cs-control` on a `data-numeric`; delete the `:where(.cs-label, .cs-control)` rule that sets `text-transform`. C8: `"Saira"` in a rule of Verdetto. C9: the night dot's alpha to `0.9`. C10: `--verdict-measure: 6em`; the plate's `width` to `120rem`. C11: the plate's `left` to `20%` |

## 7. Verification

**Before** (on the merge of 02): every route (`/settings` included) and the sign-in wall in Verdetto
and Erg, both modes, 1440 and 390.

**After**: those, identical except the picker's new entry (C1); the same set in Fucina; and in
Fucina, both modes: `/` as the read-only account (`admin@example.com`) at 1440 and 390; `/` with a
session running at 1440; `/` at 1440 on the account with one open task (the server started with
`AI_ALLOWED_EMAILS` naming another address, so the Cattura link is absent) and on the empty one;
`/` at 768 and 1024; a dialog with its «modifiche non salvate» band; an error note.

| Phase | Expected |
|---|---|
| A | Verdetto and Erg pairs identical. In Fucina: create a task, change a step's status, delete a step through its danger plate, dismiss a dialog with edits |
| B | `<html data-world="fucina">`; the verdict computes Saira once fonts are ready |
| C | C2 to C11. If C11 finds the account row on two lines at 390, apply the remedy of § 4.6 and measure again |
| D, E | No object |
| F | Look: all pairs, the mock beside Oggi. Use: every button variant clicked, hovered and focused in both modes; a `pending` button on the red plate; `/tasks/preventivo-rossi` with `emulateMedia({ forcedColors: "active" })`: every button that has a border in Verdetto has one here — if one has not, add `border: 1px solid ButtonText` to it under `@media (forced-colors: active)`. Read: no new words except the picker's description. Finish reviewer with the contract and the mock |
| G | Emulators and `next dev` stopped by PID |

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». On the live site the session, signed in as the public demo account, chooses
Fucina, reloads and tabs into the header: gold ring, and the read-only band's words clear of the
plate. The demo account's choice stays on the device.

## 9. Documentation

- **DESIGN.md** (documenter, **merge**): «Worlds → Fucina» — tokens, the two faces, the armoured
  surface and the rule that armour is a surface (a Named Rule: «The Armour Rule»), the chamfer and
  why it lives on a pseudo-element, the gauge and where it may appear. «Do's and Don'ts» gains:
  *Don't clip a focusable element.* The places that speak for the whole app each name the Fucina
  exception: the Overview's sentence on the primary action, «Key Characteristics», the
  Judgement-Only Rule, the Inversion Rule, Buttons → Primary, «Don't colour the primary action»;
  and in «Shapes» the square corners (two are cut on a plate), the 2px-border sentence (the
  header's gold seam, the verdict's bracket) and the round exceptions (the gauge).
- **`.impeccable/design.json`**: refreshed by the documenter, `WorldOrnament` included.
- **Comments**: the one above `VARIANTS` in `src/components/controls.tsx` and the head of
  `src/app/globals.css` say that the primary action is ink in every world but one, and why that
  one may.
- **`doc/guide/temi.md`**: world-private tokens (declared in the world's blocks, checked by the
  suite's private table, never read outside the world's rules); a re-mapped surface;
  `WorldOrnament`, when to reach for it instead of a pseudo-element, and that its rules name the
  place; the `hover:` trap and the forced-colours line of § 5.
- **AGENTS.md** Code organization: `WorldOrnament`. The rule «The primary action is ink» becomes:
  *The primary action is ink; in Fucina alone it is the armour plate, a surface red the suite keeps
  at least 12 (OKLab×100) from the red of judgement.* **CLAUDE.md** «Latest». **Draft Release
  Temp.md**: folded into the theme bullet.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Parsec | 04 |
| Chamfered inputs, notes and dialogs | Not planned: an input cannot carry the pseudo-element, a note would lose the corners of its border (A97b), a dialog its shadow |
| A gauge that reads real data | Not planned: an ornament that looks like a reading and is one only sometimes is worse than either |

---

`/implementa doc/spec/compagno/03-fucina.md` · Fable · medium · M · a work of taste on one area, with
a pinned composition and one rule (armour never a word) that tests hold.
