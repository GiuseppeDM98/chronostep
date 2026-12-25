# 02 · Erg: the desert world, as a full costume

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 01 merged. Unblocks: 03 and 04 reuse the costume mechanism this spec introduces.

## 1. The problem today

After spec 01, Erg exists as two blocks of colour (`src/app/globals.css`, `[data-world="erg"]`):
sand by day, night blue in the dark. Everything else is still Verdetto's — Literata verdicts,
mono labels, 8px markers, a white header with a hairline. The owner asked for a theme inspired by
*Dune*, «prendendo ispirazione sia dai film di Villeneuve che dai libri», pushed as far as it goes
(D20), and on 2026-12-25 chose direction 1 of four mocked on the real Oggi screen (D35).

The chosen composition is the tab «Dune 1 · Monumento» of
[`assets/worlds-mock.html`](./assets/worlds-mock.html) (open it in a browser; invented data). It is
the composition this build matches. Its world id in the mock is `erg-monumento`; in the app it is
`erg`.

## 2. Goal and criteria

Erg becomes a costume: its own face for the verdict, labels and controls, a slab under the header,
bars for markers, a sun out of frame on the two screens a person lands on, a haze from the top.
Verdetto does not change by one pixel.

| # | Criterion | Proof |
|---|---|---|
| C1 | Verdetto is untouched | The before/after pairs of every route in Verdetto, both modes, 1440 and 390: identical, counted in one line |
| C2 | Oggi in Erg matches the mock's first viewport: slab, dateline, verdict in wide capitals on at most three lines, paragraph, sun to the right behind nothing | Capture at 1440 light and dark beside a capture of the mock's tab at the same width; the finish reviewer's verdict |
| C3 | No ornament sits under a word, at any width from 360 to 1920 | Script: for 360, 390, 640, 768, 1024, 1200, 1440, 1920, the sun's bounding box intersects no text node's box on `/` and on the sign-in wall |
| C4 | Every figure is still JetBrains Mono | Script: every `[data-numeric]` and every `<time>` on every route computes a `font-family` that starts with the mono face |
| C5 | The person's own words are never set in the display face | Script: the task title `<h1>` on `/tasks/preventivo-rossi`, row titles, notes and descriptions compute Literata |
| C6 | No verdict runs past four lines at 1440, nor past six at 390, on the seeded data and on the empty account | Script: line count of `.cs-verdict` on every route, both accounts |
| C7 | Contrast holds for every text token and judgement hues stay apart (unchanged tokens, re-run) | `npm run test:themes` |
| C8 | The costume face loads only when Erg is chosen | Network log on `/` in Verdetto: no request for the Erg font file; in Erg: one |
| C9 | No page scrolls sideways because of the sun | `document.documentElement.scrollWidth === clientWidth` at the eight widths of C3 |
| C10 | The picker describes Erg as it now is | The entry reads «Erg — Deserto di giorno, notte blu, lettere scolpite» |

What the owner must see in the artifact: Oggi, the task list, one task, Insights, Cattura, Settings
and the sign-in wall in Erg, light and dark, at 1440; Oggi and one task at 390; the mock beside
Oggi.

## 3. Decisions

**The owner's** (2026-12-25): D20 a full costume — colours, a face for titles and verdicts,
textures and ornaments; figures stay mono, AA holds, green/amber/red stay judgement; the *words*
of the app do not change · D21 a world of our own: no trademark, no logo, no character, no sentence
from the books or the films, anywhere in the repo · D35 direction 1, «Monumento» · D38 the name is
Erg.

**Adopted, reversible:**

- **A8 · The person's own words stay in Literata.** Task and step titles, descriptions, notes and
  tags are never set in a costume's display face, in any world. A title somebody typed in a hurry
  is not an inscription.
- **A9 · The sun appears on Oggi and on the sign-in wall only**, and only from 1200px up. Every
  other screen carries the slab, the type and the bars.
- **A10 · The direction is pinned, so the implementation session runs no concept round.** With the
  `impeccable` skill: `seed: none (pinned)`, code-led, the finish review and the documenter as
  usual; the documenter is told **merge** for DESIGN.md.
- **A11 · Costume faces are loaded with `next/font/google` and `preload: false`**, one variable per
  world on `<html>`.

## 4. The solution

### 4.1 The direction contract

Record it with the `impeccable` skill's surface brief for `src/app/page.tsx`, **not** in source
(the comment in `src/app/layout.tsx` is the default world's, and stays as it is):

- **THESIS** — Every screen is an inscription under an open sky: the conclusion is cut in wide
  capitals and everything under it stays quiet. It refuses ornament: one slab, one sun, sand.
- **OWN-WORLD** — Bleached sand with a haze falling from the top by day, night blue in the dark.
  Near-black ink. Thin wide capitals for the verdict, for labels and for controls; Literata for
  prose and for the person's own words; JetBrains Mono for every figure. One identity colour, a
  deep blue, spent on the active mark and the focus ring. Rules a step stronger than Verdetto's.
  Markers are thin vertical bars. A 4px ink slab closes the header.
- **STORY** — Unchanged: the person opens the app, reads in one sentence how things stand, sees
  the next decisions, and takes one.
- **FIRST VIEWPORT** — Slab header on the page's own ground. Dateline in tracked capitals. Verdict
  in wide capitals at 2.25rem on at most three lines, measure 18.5em, its full stop in the
  judgement colour. The paragraph in Literata at 68ch. To the right, half out of frame, the sun: a
  34rem hairline circle with a filled disc inside, behind nothing.
- **FORM** — `seed: none (pinned)`. The owner's words on 2026-12-25: «1 · Monumento», described on
  the page he chose from as «Tutto film: verdetto in maiuscolo largo e sottile. Il più
  scenografico».
- **FINISH** — unreviewed and undocumented is unfinished; this build ends with the finish review,
  the verdict, DESIGN.md, and every shipping raster carrying its provenance.

### 4.2 The face

`src/app/layout.tsx`:

```ts
// Erg's inscription face: thin, wide capitals. Loaded only when that world asks for it.
const ergDisplay = Julius_Sans_One({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  display: "swap",
  preload: false,
  variable: "--font-erg",
});
```

and `ergDisplay.variable` joins the class list on `<html>`. Julius Sans One has one weight: nothing
in Erg may ask it for bold (`font-medium` on a `cs-control` resolves to the same file, which is
correct; do not add `font-synthesis`).

### 4.3 `src/lib/worlds.ts`

`WORLD_META.erg.description` becomes `"Deserto di giorno, notte blu, lettere scolpite"`.

### 4.4 The costume, in `src/app/globals.css`

After the token blocks, under a comment that names the world and says what it changes beyond
colour. Selectors use the `data-cs` hooks of K3 and never a Tailwind class name.

```css
/*
 * Erg — the costume. Thin wide capitals for the verdict, labels and controls; a slab under the
 * header; bars for markers; a sun out of frame where a person lands. Nothing here colours a word:
 * the judgement hues and the mono figures are the same contract as in every world.
 */
[data-world="erg"] {
  --font-display: var(--font-erg), var(--font-prose), Georgia, serif;
  --font-label: var(--font-erg), var(--font-mono), ui-monospace, monospace;
  --verdict-size: 1.5rem;
  --verdict-leading: 2.2rem;
  --verdict-tracking: 0.11em;
  --verdict-size-lg: 2.25rem;
  --verdict-leading-lg: 3.1rem;
  --verdict-tracking-lg: 0.11em;
  --verdict-weight: 400;
  --verdict-transform: uppercase;
  --verdict-measure: 18.5em;
  --label-tracking: 0.24em;
  --control-tracking: 0.16em;
  --control-transform: uppercase;
}

/* Verdicts that are not the home one are a step smaller than Verdetto's, never the phone size. */
@media (min-width: 640px) {
  [data-world="erg"] { --verdict-size: 1.875rem; --verdict-leading: 2.6rem; }
}

/* The haze: lighter at the top, settling into the ground. Two flat stops, no texture. */
[data-world="erg"] body {
  background-image: linear-gradient(180deg, var(--panel) 0, var(--ground) 26rem);
  background-repeat: no-repeat;
  /* The sun is wider than its column; clip it at the page edge without creating a scroller. */
  overflow-x: clip;
}

[data-world="erg"] [data-cs="header"] {
  background-color: var(--ground);
  border-bottom: 4px solid var(--ink);
}
[data-world="erg"] [data-cs="wordmark"] { letter-spacing: 0.42em; }
[data-world="erg"] [data-cs="nav"] a { font-size: 0.6875rem; }

[data-world="erg"] [data-cs="verdict"],
[data-world="erg"] [data-cs="rows"],
[data-world="erg"] [data-cs="rows"] > li { border-color: var(--line-strong); }

[data-world="erg"] [data-cs="marker"] { width: 0.1875rem; height: 1.25rem; margin-top: 0.25rem; }

[data-world="erg"] [data-cs="title"] {
  font-family: var(--font-display);
  font-size: 1.125rem;
  line-height: 1.75rem;
  letter-spacing: 0.11em;
  text-transform: uppercase;
}

/* The sun. On the home verdict it scrolls away with the page; on the sign-in wall it is the sky. */
@media (min-width: 75rem) {
  [data-world="erg"] [data-cs="verdict"][data-size="large"] { position: relative; isolation: isolate; }
  [data-world="erg"] [data-cs="verdict"][data-size="large"]::before,
  [data-world="erg"] [data-cs="auth"]::before {
    content: "";
    position: absolute;
    z-index: -1;
    right: -9rem;
    top: -7rem;
    width: 34rem;
    height: 34rem;
    border-radius: 50%;
    border: 1px solid var(--line-strong);
    pointer-events: none;
  }
  [data-world="erg"] [data-cs="verdict"][data-size="large"]::after,
  [data-world="erg"] [data-cs="auth"]::after {
    content: "";
    position: absolute;
    z-index: -1;
    right: -3.5rem;
    top: -1.5rem;
    width: 23rem;
    height: 23rem;
    border-radius: 50%;
    background-color: var(--sunken);
    pointer-events: none;
  }
  [data-world="erg"] [data-cs="auth"]::before,
  [data-world="erg"] [data-cs="auth"]::after { position: fixed; }
  [data-world="erg"] [data-cs="auth"]::before { right: -6rem; top: -9rem; }
  [data-world="erg"] [data-cs="auth"]::after { right: -0.5rem; top: -3.5rem; }
}
```

Two component edits this needs:

- `src/app/page.tsx`: the home `<main>` gains `pt-[4.5rem]` **only in Erg** — do it in CSS, not in
  the class string: `[data-world="erg"] main:has(> [data-cs="verdict"][data-size="large"]) {
  padding-top: 4.5rem; }`.
- `src/components/AppShell.tsx`: `AuthWall`'s root needs `relative isolate` for its two
  pseudo-elements to sit behind the form. Verdetto draws nothing there, so C1 holds.

The round exceptions of DESIGN.md's Shapes grow by one: the sun.

### 4.5 Screen by screen

The costume is carried by tokens and hooks, so most screens need no edit. What each must be
checked for, and the one thing to fix if it fails:

| Screen | Look for | If it fails |
|---|---|---|
| Oggi | The mock's first viewport; bars beside the three decision rows; «Il resto» chips in tracked capitals not wrapping | Shorten nothing: let the chip column grow (`shrink-0`) |
| Task list | Filter controls: select values stay mono, their labels take the label face | A value in the label face is a missed case of spec 01's sweep: fix the class |
| Task detail | The task's own title in Literata (A8); the step tree's numbering gutter mono; the work-log times mono | As above |
| Cattura | The textarea and review rows on `panel`; the question legends in Literata | — |
| Timeline, Report | Day headings in the label face with their mono totals beside them | — |
| Insights | Bars still `ink` on `sunken`; the six-month chart's neutral column still `line-strong`; nothing coloured by Erg's accent | Remove the accent: a chart colour is magnitude, never identity |
| Settings | The picker's own previews unaffected by the page's world | A preview that inherits is missing its `data-world` |
| Dialog | Title in capitals at 1.125rem; the amber confirmation band legible on `warn-field` | — |
| Sign-in wall | The sun fixed top right from 1200px; the greeting in capitals; the form on `panel` | — |
| Read-only band | `ink` on `warn-field` under the slab | — |

## 5. Constraints and traps

- **«Colour means judgement, nothing else.»** Here: `--accent` (the blue) marks the active nav
  link and nothing more; the sun is `line-strong` and `sunken`, which are not hues.
- **«Never introduce a text colour lighter than `--ink-muted`.»** The sun's disc is `sunken`: a
  word placed over it would sit on a surface the contrast suite does check, but C3 forbids it
  anyway.
- **The No-Ramp Rule and the One Shadow Rule** hold in Erg unchanged.
- **Julius Sans One has no italic and no bold.** A `<strong>` or `<em>` inside a `cs-control` would
  be synthesised; there is none today, keep it so.
- **`text-transform: uppercase` on Italian**: «È», «più», «perché» must render with their accents.
  The face has them (`latin-ext`); C2's capture shows «GIOVEDÌ».
- **`overflow-x: clip`**, not `hidden`: `hidden` on `body` would make it a scroll container and
  break the sticky behaviour any later spec relies on.
- **Do not copy the direction contract into source** or into any file the browser is served.
- **AGENTS.md → «A width class passed to a control from `controls.tsx` does not reliably apply».**
  Size the box around a control; do not fight `w-full` from the costume.

## 6. Tests

| Level | Check | Mutation |
|---|---|---|
| `test:themes` | Unchanged checks pass with the costume block present (the block reader ignores selectors that are not token blocks) | — |
| `test:themes` | The Erg costume defines every `--verdict-*`, `--label-tracking`, `--control-*` it overrides in both the base block and, where it differs, the 640px block; none of them is defined under `[data-theme="dark"]` (type does not change with the mode) | Move `--verdict-transform` into the dark block |
| `test:themes` | No costume rule sets `color:` to `var(--accent)` (source check over `globals.css`) | Add `color: var(--accent)` to the wordmark |
| Browser script (collaudo, kept in the scratchpad) | C3, C4, C5, C6, C8, C9 | Each seen red once: move the sun's `right` to `0`; put `font-label` on a `data-numeric`; set `--verdict-measure: 60em` |

## 7. Verification

**Before** (on the merge of 01): the seven routes and the sign-in wall in **Erg colours only**,
light and dark, at 1440; `/` and `/tasks/preventivo-rossi` at 390; and the same set in Verdetto.

**After**: the same set. Verdetto: identical (C1). Erg: every capture changes.

| Phase | Expected |
|---|---|
| A | Verdetto's pairs identical. In Erg: create a task, change a step's status, open and dismiss a dialog with unsaved edits (the amber band appears), confirm nothing in Cattura with the fake key |
| B | `<html data-world="erg">`; `getComputedStyle` of the verdict reports the Erg face once the font has loaded (wait on `document.fonts.ready`) |
| C | C2, C3, C5, C6, C9 |
| D | No object: the costume has no route and no rule |
| E | No object |
| F | Look: all pairs, the mock beside Oggi. Use: Tab through Oggi and the task page, the focus ring is visible on sand and on night blue; the mode toggle switches with the sun in view. Read: no new words except the picker's description. The `impeccable` finish reviewer gets the captures, the contract of 4.1 and the mock |
| G | Emulators and `next dev` stopped by PID |

Impact on who uses the app: none unless Erg is chosen.

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». On the live site: choose Erg, reload, the verdict is in capitals on first
paint after the font arrives; choose Verdetto again.

## 9. Documentation

- **DESIGN.md** (documenter, **merge**): under «Worlds», a subsection «Erg» with its contract in
  prose (not the six blocks), its tokens, the face, the slab, the bars, the sun and where it may
  appear; the rule of A8 as a Named Rule («The Own Words Rule») that binds every world; «Shapes»
  gains the sun among the round exceptions.
- **`.impeccable/design.json`**: refreshed by the documenter.
- **`doc/guide/temi.md`**: «A costume» — what a costume may set (the type tokens, hook-scoped
  rules, pseudo-element ornaments), what it may not (a word's colour, a figure's face, an ornament
  under text), and the font pattern of 4.2.
- **CLAUDE.md** «Latest»; **Draft Release Temp.md**: fold into the theme bullet of spec 01 (the
  feature is unreleased).

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Fucina | 03 |
| Parsec | 04 |
| Dressing the screens that do not exist yet (the capture box, the progress chart, the jobs line, the day close) | Each spec that adds a screen captures it in every world: index, series rule R4 |
| A different voice for the app's sentences inside a world | Not planned: D20 |

---

`/implementa doc/spec/compagno/02-erg.md` · Fable · medium · M · a work of taste on one area, with a
pinned direction and a mock to match.
