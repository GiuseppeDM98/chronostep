# 03 · Fucina: the workshop world

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 01 and 02 merged (the costume mechanism, `doc/guide/temi.md`). Unblocks: 04 reuses
> `WorldOrnament`.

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
| C1 | Verdetto and Erg are untouched | Their before/after pairs on every route, both modes, 1440 and 390: identical, counted in one line |
| C2 | Oggi in Fucina matches the mock's first viewport in both modes: armoured header with its plate and gold seam, corner bracket and tick bar on the verdict, the gauge with one gold arc, the red primary plate, gold ticks before section labels | Captures at 1440 beside the mock's tab; the finish reviewer's verdict |
| C3 | The armour red and the judgement red cannot be mistaken: the first is only ever a surface, the second only ever a word or a row marker, and they are at least 12 apart in OKLab×100 | `test:themes`; script: no element computes `color` equal to `--armour`, none computes `background-color` equal to `--bad` |
| C4 | Text on the armour clears AA and the focus ring is visible there | `test:themes`: `armour-ink` and `armour-muted` on `armour` ≥ 4.5:1, `gold` on `armour` ≥ 3:1; script: Tab into the header, the ring's colour is `--gold` |
| C5 | The focus ring of a chamfered control is whole | Script: focus the primary button; a screenshot of its box grown by 6px shows the 2px outline on all four sides |
| C6 | No ornament sits under a word, 360 to 1920 | As spec 02 C3, for the gauge and the header plate |
| C7 | Figures stay mono, the person's own words stay Literata | As spec 02 C4 and C5 |
| C8 | The faces load only in Fucina | Network log, as spec 02 C8 |
| C9 | The dark dot grid does not cost legibility: body text on it still measures ≥ 4.5:1 against the *lightest* pixel of the texture | Script: sample the composited background under a paragraph, take the worst pixel |

What the owner must see in the artifact: Oggi, the task list, one task, Cattura, Insights, Settings
and the sign-in wall in Fucina, both modes, at 1440; Oggi at 390; the mock beside Oggi.

## 3. Decisions

**The owner's** (2026-12-25): D19, D21, D22, D36, D38.

**Adopted, reversible:**

- **A12 · The primary action is an armour plate in Fucina.** DESIGN.md says a hue on the primary
  action spends the judgement signal; D36 asks for red beyond the header. They are reconciled by
  C3: the armour red is darker and duller than the judgement red, sits only on surfaces, and the
  suite refuses a pair that drifts together.
- **A13 · A surface may re-map the tokens inside itself.** The header declares `--ink`,
  `--ink-muted`, `--line`, `--focus` and the inverse pair for its own subtree, so every class
  inside it keeps working. No other surface does this in this spec.
- **A14 · The gauge appears on Oggi only**, from 1100px up. It is an instrument with no reading:
  `aria-hidden`, and it never animates.
- **A15 · A chamfer is drawn by a pseudo-element, never by clipping the control.** `clip-path` on
  a button clips its focus ring.
- **A16 · Night gold is a pale champagne**, not the day's gold: at night's lightness the day's gold
  measures 3.7 from the amber of judgement.

## 4. The solution

### 4.1 Direction contract (surface brief, not source)

- **THESIS** — The diary is a workshop instrument: plates, seams and one dial. It refuses the
  neon-on-black console; by day it is brushed metal in daylight.
- **OWN-WORLD** — Deep armour red and gold on surfaces only. Brushed aluminium by day, graphite by
  night with the instrument's faint dot grid and a cyan reading line. A squared technical face for
  the verdict, its condensed cut for labels and controls, Literata for prose and the person's
  words, JetBrains Mono for figures. Plates with two opposite corners cut.
- **STORY** — Unchanged.
- **FIRST VIEWPORT** — Armoured header, a plate hanging from its centre, a gold seam under both.
  Verdict block indented under a gold corner bracket, the verdict at 2.75rem semibold on two
  lines, closed by a hairline and five gold ticks. To the right the gauge, 19rem, one arc in gold.
  The primary action is a red plate with a gold edge.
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

`src/app/layout.tsx`: `Saira({ weight: ["400", "500", "600"], variable: "--font-fucina" })` and
`Saira_Condensed({ weight: ["500", "600"], variable: "--font-fucina-label" })`, both
`subsets: ["latin", "latin-ext"]`, `display: "swap"`, `preload: false`.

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
  /* The armour: surfaces only. See the armoured-surface rule below. */
  --armour: oklch(0.36 0.135 24);
  --armour-ink: oklch(0.97 0.012 85);
  --armour-muted: oklch(0.87 0.04 60);
  --armour-line: oklch(0.52 0.12 28);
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
  --armour: oklch(0.25 0.08 22);
  --armour-ink: oklch(0.96 0.012 85);
  --armour-muted: oklch(0.82 0.035 55);
  --armour-line: oklch(0.40 0.09 25);
  /* Champagne, not gold: at this lightness gold is 3.7 from the amber of judgement. */
  --gold: oklch(0.88 0.05 95);
}
```

`--armour*` and `--gold` are **world-private tokens**: they are not in K2, only Fucina defines
them, and only Fucina's costume rules may read them.

### 4.4 The costume

```css
/*
 * Fucina — the costume. Armour is a SURFACE colour and never a word's; the red a person reads as
 * "behind" is --bad, brighter, and only ever text or a row marker. test:themes holds the two apart.
 */
[data-world="fucina"] {
  --font-display: var(--font-fucina), var(--font-prose), Georgia, serif;
  --font-label: var(--font-fucina-label), var(--font-mono), ui-monospace, monospace;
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

/* Brushed metal by day, the instrument's grid by night. Both under 3% of contrast. */
[data-world="fucina"] body {
  background-image: repeating-linear-gradient(115deg, transparent 0 3px, oklch(0.2 0.015 255 / 0.022) 3px 4px);
  overflow-x: clip;
}
[data-world="fucina"][data-theme="dark"] body {
  background-image: radial-gradient(oklch(0.80 0.10 228 / 0.10) 1px, transparent 1.5px);
  background-size: 22px 22px;
}

/* The armoured surface: it re-maps the tokens for its own subtree, so every class inside works. */
[data-world="fucina"] [data-cs="header"] {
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
/* The plate that hangs from the header's centre. Hidden where the nav takes its own row. */
@media (min-width: 640px) {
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

/* Plates. The fill and the edge live on ::before so the control's own focus ring is never clipped. */
[data-world="fucina"] [data-cs="button"] {
  position: relative;
  isolation: isolate;
  border-color: transparent;
  background-color: transparent;
  font-size: 0.875rem;
}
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
[data-world="fucina"] [data-cs="section"] :is(h2, h3).cs-label::before {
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

/* The gauge, and the room the home verdict leaves for it. */
.cs-ornament { display: none; }
@media (min-width: 68.75rem) {
  [data-world="fucina"] [data-cs="verdict"][data-size="large"] .cs-verdict { max-width: 16.5em; }
  [data-world="fucina"] [data-ornament="gauge"] {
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
  [data-world="fucina"][data-theme="dark"] [data-ornament="gauge"] { color: oklch(0.46 0.06 225); }
  [data-world="fucina"] [data-ornament="gauge"] [data-part="hot"] { stroke: var(--gold); }
}

[data-world="fucina"] [data-cs="title"] { font-family: var(--font-display); font-weight: 600; }
```

The `.cs-ornament { display: none; }` rule is world-neutral and belongs with the component classes
of K3, not inside the Fucina block.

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

### 4.6 Screen by screen

| Screen | Look for | If it fails |
|---|---|---|
| Oggi | The mock's first viewport, both modes | — |
| Task list, task detail | Every `Button` variant as a plate: primary red with a gold edge, secondary with a hairline, danger with a `bad` edge, quiet with none; `pending` spinner visible on the red plate | The spinner takes `currentColor`: it is `armour-ink` on the plate |
| Task detail | The step tree's status menu (a `Select`) is not chamfered and keeps its border | Do not add a pseudo-element to a `<select>`: it cannot have one |
| Cattura | «Scrivi in archivio» is a red plate; the review's checkboxes keep `accent-ink` | — |
| Insights | Bars `ink` on `sunken`; no gold, no red in a chart | Remove it |
| Dialog | Title in the display face; the dialog panel is square, not chamfered | The dialog scrolls inside: `clip-path` on it would clip the shadow |
| Sign-in wall | Primary plate; no gauge | — |
| Read-only band | Sits under the header's plate without covering it: the band gains `padding-top` of 0.75rem in Fucina | — |
| 390px | No plate under the header (the nav has its own row); the gauge is gone; the verdict's bracket and ticks remain | — |

## 5. Constraints and traps

- **«Colour means judgement, nothing else»**, and **«The primary action is ink»** (AGENTS.md,
  DESIGN.md). Fucina is the one world that bends the second, by A12, and C3 is the price: armour
  is never `color`, `--bad` is never `background-color`.
- **`clip-path` clips outlines.** Never put it on something focusable (A15). The marker and the
  label tick are not focusable; the header's plate is a pseudo-element.
- **A re-mapped surface re-maps the focus ring too.** Inside the header `--focus` is gold: the
  global `:focus-visible` rule reads the token where the element is.
- **`:is(h2, h3).cs-label::before` adds a box before the text**: a heading that is a flex item
  keeps its baseline; a heading that is `sr-only` must not get the tick — exclude it:
  `:not(.sr-only)`.
- **Saira Condensed at 0.78rem with 0.16em tracking** is wider than the mono it replaces in a few
  chips; row meta columns with a fixed width (`w-16`) hold figures, not labels, and are unaffected.
- **The dot grid is a `background-image` on `body`**, so a surface painted `bg-ground` covers it.
  That is intended: the grid shows in the page's margins and between sections, not inside the
  sticky header or a dialog.

## 6. Tests

| Level | Check | Mutation |
|---|---|---|
| `test:themes` | The K2 checks, now over three worlds | — |
| `test:themes` | World-private pairs, read from a table beside the world's entry in the suite: Fucina — `armour-ink`/`armour` ≥ 4.5, `armour-muted`/`armour` ≥ 4.5, `gold`/`armour` ≥ 3 (contrast); `armour`~`bad` ≥ 12, `gold`~`warn` ≥ 8 (distance), in both modes | Set dark `--gold` to `oklch(0.80 0.12 85)` |
| `test:themes` | Source check over `globals.css`: no declaration `color: var(--armour)`; no `background-color: var(--bad)` | Add one |
| `test:themes` | Source check: no rule whose selector ends in `[data-cs="button"]` (without a pseudo-element) declares `clip-path` | Move the chamfer onto the button |
| Browser script | C3 (computed styles), C4, C5, C6, C9 | Each seen red once |

## 7. Verification

**Before** (on the merge of 02): every route and the sign-in wall in Verdetto and Erg, both modes,
1440; `/` at 390.

**After**: those, identical (C1); the same set in Fucina.

| Phase | Expected |
|---|---|
| A | Verdetto and Erg pairs identical. In Fucina: create a task, change a step's status, delete a step through its danger plate, dismiss a dialog with edits |
| B | `<html data-world="fucina">`; the verdict computes Saira once fonts are ready |
| C | C2 to C9 |
| D, E | No object |
| F | Look: all pairs, the mock beside Oggi. Use: every button variant clicked, hovered and focused in both modes; a `pending` button on the red plate. Read: no new words except the picker's description. Finish reviewer with the contract and the mock |
| G | Emulators and `next dev` stopped by PID |

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». On the live site: choose Fucina, reload, tab into the header: gold ring.

## 9. Documentation

- **DESIGN.md** (documenter, **merge**): «Worlds → Fucina» — tokens, the two faces, the armoured
  surface and the rule that armour is a surface (a Named Rule: «The Armour Rule»), the chamfer and
  why it lives on a pseudo-element, the gauge and where it may appear. «Do's and Don'ts» gains:
  *Don't clip a focusable element.*
- **`doc/guide/temi.md`**: world-private tokens (declared in the world's blocks, checked by the
  suite's private table, never read outside the world's rules); a re-mapped surface;
  `WorldOrnament` and when to reach for it instead of a pseudo-element.
- **AGENTS.md** Code organization: `WorldOrnament`. **CLAUDE.md** «Latest». **Draft Release
  Temp.md**: folded into the theme bullet.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Parsec | 04 |
| Chamfered inputs and dialogs | Not planned: an input cannot carry the pseudo-element, a dialog would lose its shadow |
| A gauge that reads real data | Not planned: an ornament that looks like a reading and is one only sometimes is worse than either |

---

`/implementa doc/spec/compagno/03-fucina.md` · Fable · medium · M · a work of taste on one area, with
a pinned composition and one rule (armour never a word) that tests hold.
