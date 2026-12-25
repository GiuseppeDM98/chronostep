# 02 · Erg: the desert world, as a full costume

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 01 merged. Unblocks: 03 and 04 reuse the costume mechanism this spec introduces.

## 1. The problem today

After spec 01, Erg exists as two blocks of colour (`src/app/globals.css`, `[data-world="erg"]`):
sand by day, night blue in the dark. Everything else is still Verdetto's — Literata verdicts,
mono labels, 8px markers, a white two-row header with a hairline. The owner asked for a theme
inspired by *Dune*, «prendendo ispirazione sia dai film di Villeneuve che dai libri», pushed as far as it goes
(D20), and on 2026-12-25 chose direction 1 of four mocked on the real Oggi screen (D35).

The chosen composition is the tab «Dune 1 · Monumento» of
[`assets/worlds-mock.html`](./assets/worlds-mock.html) (open it in a browser; invented data). It is
the composition this build matches. Its world id in the mock is `erg-monumento`; in the app it is
`erg`.

## 2. Goal and criteria

Erg becomes a costume: its own face for the verdict, labels and controls, a slab under the header,
bars for markers, a sun out of frame on the two screens a person lands on, a haze from the top.
Verdetto does not change by one pixel, except the line that describes Erg in its picker.

| # | Criterion | Proof |
|---|---|---|
| C1 | Verdetto is untouched | The before/after pairs of every route and of the sign-in wall in Verdetto, both modes, 1440 and 390: identical, except the picker's line on `/settings`; counted in one line |
| C2 | Oggi in Erg matches the mock's first viewport: slab, dateline, verdict in wide capitals on at most three lines, paragraph, sun to the right behind everything | Captures at 1440, light and dark, beside the mock's frame (1148px wide at most): same order, sizes and proportions, not the same pixels; the header has two rows (D45) where the mock has one. The finish reviewer's verdict |
| C3 | No ornament sits under a word, at any width from 360 to 1920 | Script: for 360, 390, 640, 768, 1024, 1200, 1440, 1920, the sun's bounding box intersects no text node's box on `/` (seeded and empty account) and on the sign-in wall, outside the header, the chrome bands and the read-error note, whose own ground covers it |
| C4 | Every element marked as a figure is still JetBrains Mono | Script: every `[data-numeric]` and every `<time>` on every route computes a `font-family` that starts with the mono face |
| C5 | The person's own words take neither the costume's face nor its capitals | Script: the task title `<h1>` on `/tasks/preventivo-rossi`, row titles, notes and descriptions compute Literata and `text-transform: none`; every `#tag` and every «su *step*» computes JetBrains Mono, `text-transform: none` and no letter-spacing. The two quotations of A96 are not checked |
| C6 | No verdict runs past four lines at 1440, nor past six at 390, on the seeded data and on the empty account | Script: line count of `.cs-verdict` on every route, both accounts |
| C7 | Contrast holds for every text token and judgement hues stay apart (unchanged tokens, re-run) | `npm run test:themes` |
| C8 | The costume face loads only when Erg is chosen | Network log on `/` in Verdetto: no request for the Erg font file; in Erg: one |
| C9 | No page scrolls sideways because of the sun | `document.documentElement.scrollWidth === clientWidth` on `/` and on the sign-in wall at the eight widths of C3 |
| C10 | The picker describes Erg as it now is | Script on `/settings`: the entry reads «Erg» and «Deserto di giorno, notte blu, lettere scolpite» |
| C11 | The header keeps its two rows in Erg | Script: at the eight widths of C3 the header is exactly 3px taller than in Verdetto at the same width: the slab, and no wrapped row |

What the owner must see in the artifact: Oggi, the task list, one task, Insights, Cattura, Settings
and the sign-in wall in Erg, light and dark, at 1440; Oggi and one task at 390; the mock beside
Oggi.

## 3. Decisions

**The owner's** (2026-12-25): D20 a full costume — colours, a face for titles and verdicts,
textures and ornaments; figures stay mono, AA holds, green/amber/red stay judgement; the *words*
of the app do not change · D21 a world of our own: no trademark, no logo, no character, no sentence
from the books or the films, anywhere in the repo · D35 direction 1, «Monumento» · D38 the name is
Erg · D45 the header always has two rows, brand and controls above, the navigation below: the slab
closes the whole header, under the navigation.

**Adopted, reversible:**

- **A8 · The person's own words never take a costume's face or its capitals**, in any world. Task
  and step titles, descriptions and notes stay in Literata; tags and the titles that are mono today
  («su *step*» in a metadata line) stay in JetBrains Mono, with none of the costume's tracking. A
  title somebody typed in a hurry is not an inscription.
- **A9 · The sun appears on Oggi and on the sign-in wall only**, and only from 1200px up. Every
  other screen carries the slab, the type and the bars.
- **A10 · The direction is pinned, so the implementation session runs no concept round.** With the
  `impeccable` skill: `seed: none (pinned)`, code-led, the finish review and the documenter as
  usual; the documenter is told **merge** for DESIGN.md.
- **A11 · Costume faces are loaded with `next/font/google` and `preload: false`**, one variable per
  world on `<html>`.
- **A95 · From 1200px up the home verdict is at least 22.5rem tall**, the height at which the sun
  ends, so the decisions always start below it. Oggi's verdicts are one short line on most days;
  the emptiness beside the sun is the composition, not a gap.
- **A96 · A sentence of the app that quotes a word of the person's dresses it like itself.** Two do
  today: the button «Avvia su «*step*»» on the task page, which spec 05 removes, and the tag in the
  verdict of Timeline and Report when a tag filter is on. A8 binds the words where they stand alone.
- **A96a · The strong rules reach every ruled list.** The hook `data-cs="rows"` goes also on the
  lists that have no rule of their own at the top: the step tree, the work log, the entries of a
  Timeline day, the body of Report's table, «Nelle prossime tre settimane».
- **A96b · Below 768px the header keeps Verdetto's tracking.** Its first row has no room for wide
  capitals beside four controls.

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
  Markers are thin vertical bars. A 4px ink slab closes the two-row header.
- **STORY** — Unchanged: the person opens the app, reads in one sentence how things stand, sees
  the next decisions, and takes one.
- **FIRST VIEWPORT** — Two-row header on the page's own ground, closed by the slab. Dateline in
  tracked capitals. Verdict in wide capitals at 2.25rem on at most three lines, measure 18.5em, its
  full stop in the judgement colour. The paragraph in Literata at 68ch. To the right the sun, cut by the window's
  edge and by the header: a 34rem hairline circle with a filled disc inside, behind everything.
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
  // Without this next/font puts an Arial-based fallback in the variable, ahead of Literata.
  adjustFontFallback: false,
  variable: "--font-erg",
});
```

and `ergDisplay.variable` joins the class list on `<html>`. Julius Sans One has one weight: nothing
in Erg may ask it for bold (`font-medium` on a `cs-control` resolves to the same file, which is
correct; `body` already refuses a synthetic weight). Until the file arrives, and if it never does,
the verdict shows in Literata and the labels in JetBrains Mono.

### 4.3 `src/lib/worlds.ts`

`WORLD_META.erg.description` becomes `"Deserto di giorno, notte blu, lettere scolpite"`.

### 4.4 The costume, in `src/app/globals.css`

First, in `@layer components`, after `.cs-control`, the rule that keeps A8 and the figures in every
world. `:where()` gives it no weight, so any utility on the element still wins and Verdetto does not
move:

```css
  /* The person's own words and the figures inside a label or a control keep their own setting. */
  :where(.cs-label, .cs-control) :where(.font-prose, .font-mono, [data-numeric]) {
    text-transform: none;
  }
  :where(.cs-label, .cs-control) :where(.font-mono, [data-numeric]) {
    letter-spacing: 0;
  }
```

Then, after the token blocks, under a comment that names the world and says what it changes beyond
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
}

[data-world="erg"] [data-cs="header"] {
  background-color: var(--ground);
  border-bottom: 4px solid var(--ink);
}
[data-world="erg"] [data-cs="wordmark"] { letter-spacing: 0.42em; }
[data-world="erg"] [data-cs="nav"] a { font-size: 0.6875rem; }
/* Brand and four controls share one row: on a narrow window they track as in the default world. */
@media (max-width: 47.99rem) {
  [data-world="erg"] [data-cs="header"] { --control-tracking: 0em; }
  [data-world="erg"] [data-cs="wordmark"] { letter-spacing: 0.2em; }
}

[data-world="erg"] [data-cs="dateline"] { letter-spacing: 0.2em; }

/* A long tag in the sentence breaks instead of pushing the page sideways: capitals are wide. */
[data-world="erg"] [data-cs="verdict"] { overflow-wrap: break-word; }
[data-world="erg"] [data-cs="verdict"][data-size="large"] { padding-bottom: 3.5rem; }
[data-world="erg"] main:has(> [data-cs="verdict"][data-size="large"]) { padding-top: 4.5rem; }

/* The last selector is a heading that draws the top rule of the list right after it. */
[data-world="erg"] [data-cs="verdict"],
[data-world="erg"] [data-cs="rows"],
[data-world="erg"] [data-cs="rows"] > li,
[data-world="erg"] [data-cs="rows"] > tr,
[data-world="erg"] :has(+ [data-cs="rows"]) { border-color: var(--line-strong); }

[data-world="erg"] [data-cs="marker"] { width: 0.1875rem; height: 1.25rem; margin-top: 0.25rem; }

[data-world="erg"] [data-cs="title"] {
  font-family: var(--font-display);
  font-size: 1.125rem;
  line-height: 1.75rem;
  letter-spacing: 0.11em;
  text-transform: uppercase;
}

/*
 * The sun. On the home verdict it scrolls away with the page; on the sign-in wall it is the sky.
 * It is painted behind the whole page, so the verdict must not become a stacking context: with
 * `isolation`, `transform`, `clip-path` or a `z-index` the disc would cover the header and the rows.
 */
@media (min-width: 75rem) {
  /*
   * The ring runs past the window. Both elements, because a clip on <body> alone is handed to the
   * viewport and the page keeps the ring's width.
   */
  :root[data-world="erg"],
  [data-world="erg"] body { overflow-x: clip; }

  /* As tall as the sun is deep, and its words end 1rem before the ring at the narrowest width. */
  [data-world="erg"] [data-cs="verdict"][data-size="large"] {
    position: relative;
    min-height: 22.5rem;
    padding-right: 23rem;
  }
  [data-world="erg"] [data-cs="verdict"][data-size="large"]::before,
  [data-world="erg"] [data-cs="auth"]::before {
    content: "";
    position: absolute;
    z-index: -1;
    /* From the window's edge, not the column's: 72rem is the width of the page's column. */
    right: calc(min(0px, (72rem - 100vw) / 2) - 10.5rem);
    top: -11.5rem;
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
    right: calc(min(0px, (72rem - 100vw) / 2) - 5rem);
    top: -6rem;
    width: 23rem;
    height: 23rem;
    border-radius: 50%;
    background-color: var(--sunken);
    pointer-events: none;
  }
  [data-world="erg"] [data-cs="auth"]::before,
  [data-world="erg"] [data-cs="auth"]::after { position: fixed; }
  [data-world="erg"] [data-cs="auth"]::before { right: -12rem; top: -9rem; }
  [data-world="erg"] [data-cs="auth"]::after { right: -6.5rem; top: -3.5rem; }
}
```

The geometry, for whoever changes a value: ring and disc share their centre; on Oggi the ring ends
9rem past the window's edge and 22.5rem below the top of the verdict block; at 1200 it starts at
x=800 and the words end at 784, on the wall it starts at 848 and the form ends at 832. At wider
windows the gap only grows, and the wall's holds at any window height.

The night haze starts from `--panel`, not from the mock's bluer `oklch(0.205 0.040 258)`: a costume
rule carries no colour of its own.

The component edits, which draw nothing in Verdetto:

- `src/components/AppShell.tsx`: `AuthWall`'s root gains `relative isolate`, so an ornament's
  `z-index: -1` stays inside the wall, behind the form.
- `data-cs="rows"` (A96a) on the step tree's `<ul>` and the work log's `<ol>`
  (`src/app/tasks/[id]/page.tsx`), on each day's `<ol>` (`src/app/timeline/page.tsx`), on the
  `<tbody>` (`src/app/report/page.tsx`) and on the `<ul>` of «Nelle prossime tre settimane»
  (`src/app/insights/page.tsx`).

The round exceptions of DESIGN.md's Shapes grow by one: the sun.

### 4.5 Screen by screen

The costume is carried by tokens and hooks, so most screens need no edit. What each must be
checked for, and the one thing to fix if it fails:

| Screen | Look for | If it fails |
|---|---|---|
| Every screen | The header on two rows, the slab under the navigation (C11) | Between 768 and 1024px: raise the header's narrow rule from `47.99rem` to `63.99rem`. Below 768px: in that rule, the wordmark's tracking goes to `0.1em` |
| Oggi | The mock's first viewport; the sun behind the header and the rows; with the read-only band, the session bar or the read-error note on screen, the sun moves down with the verdict and stays behind them; bars beside the three decision rows; «Il resto» chips in tracked capitals not wrapping | Shorten nothing: let the chip column grow (`shrink-0`) |
| Task list | Filter controls: the values of the filter selects stay mono, their labels take the label face (the status select of the step tree is a label, by spec 01's sweep) | A value in the label face is a missed case of spec 01's sweep: fix the class |
| Task detail | The task's own title in Literata, as typed (A8); in the dateline the deadline and the tags mono; the total beside «Work log» mono; the step tree's numbering gutter and the work-log times mono | A figure in the label face lacks `font-mono`: add it |
| Cattura | The textarea and review rows on `panel`; the question legends in Literata | — |
| Timeline, Report | Day headings in the label face with their mono totals beside them; with a long tag as filter at 390, the verdict breaks inside the tag and the page does not scroll sideways | — |
| Insights | Bars still `ink` on `sunken`; the six-month chart's neutral column still `line-strong`; nothing coloured by Erg's accent | Remove the accent: a chart colour is magnitude, never identity |
| Settings | The picker's own previews unaffected by the page's world | A preview that inherits is missing its `data-world` |
| Dialog | Title in capitals at 1.125rem; the amber confirmation band legible on `warn-field` | — |
| Sign-in wall | The sun fixed top right from 1200px; the greeting in capitals; the form on `panel`; in a window 600px high the content scrolls and the sun stays clear of it | — |
| «Verifico la sessione…», «Leggo i dati…» | The label face on the hazed ground, no sun, no slab before the header exists | — |
| «Questo task non c'è più» | The sentence in capitals at the regular size, no sun | — |
| Read-only band | `ink` on `warn-field` under the slab | — |

## 5. Constraints and traps

- **«Colour means judgement, nothing else.»** Here: `--accent` (the blue) marks the active nav
  link and nothing more; the sun is `line-strong` and `sunken`, which are not hues.
- **«Never introduce a text colour lighter than `--ink-muted`.»** The sun's disc is `sunken`: a
  word placed over it would sit on a surface the contrast suite does check, but C3 forbids it
  anyway.
- **The No-Ramp Rule and the One Shadow Rule** hold in Erg unchanged.
- **Julius Sans One has no italic and no bold.** An `<em>` inside a `cs-control` would be slanted by
  the browser, and a `<strong>` would look like the words around it; there is neither today, keep
  it so.
- **`text-transform: uppercase` on Italian**: «È», «più», «perché» must render with their accents.
  They are in the face's `latin` file; the capture of «Questo task non c'è più» shows
  «NON C'È PIÙ».
- **The home verdict must not create a stacking context** (`isolation`, `transform`, `clip-path`,
  `z-index`): the sun would then paint over the header and the rows below.
- **`overflow-x: clip` on `<html>` and on `<body>`, never `hidden`.** With a value on `<html>`, the
  one on `<body>` stays on `<body>` and cuts the ring there; `hidden` would make `<body>` a scroll
  container and break the sticky behaviour any later spec relies on. Only from 1200px up, where the
  sun is: below, a page that overflows must show in the probe.
- **`adjustFontFallback: false`** on every costume face: without it `next/font` puts an Arial-based
  fallback before Literata and before JetBrains Mono.
- **Do not copy the direction contract into source** or into any file the browser is served.
- **AGENTS.md → «A width class passed to a control from `controls.tsx` does not reliably apply».**
  Size the box around a control; do not fight `w-full` from the costume.

## 6. Tests

| Level | Check | Mutation |
|---|---|---|
| `test:themes` | The checks of spec 01 pass with the costume block present. Its selector is a token block's, so its declarations merge with Erg's light ones and a colour put there by mistake is measured too | Add `--ink-muted: oklch(0.60 0.02 70)` to the costume block |
| `test:themes` | The Erg costume block outside any `@media` defines `--font-display`, `--font-label`, every `--verdict-*` except `--verdict-style`, `--label-tracking`, `--control-tracking`, `--control-transform`; the 640px block defines exactly `--verdict-size` and `--verdict-leading`; no `[data-theme="dark"]` block defines a type token (type does not change with the mode). The reader keeps the enclosing `@media` of each rule | Delete `--verdict-tracking-lg` from the base block; move `--verdict-transform` into the dark block |
| `test:themes` | No costume rule sets `color:` to `var(--accent)` (source check over `globals.css`) | Add `color: var(--accent)` to the wordmark |
| `test:themes` | No Erg rule on `[data-cs="verdict"]`, pseudo-elements aside, declares `isolation`, `transform`, `clip-path` or `z-index` | Add `isolation: isolate` to the large verdict |
| Browser script (collaudo, kept in the scratchpad) | C3 | Set the ring's `right` to `0` |
| | C4 | Replace `font-mono` with `cs-control` on a `data-numeric` |
| | C5 | Delete the `:where(.cs-label, .cs-control)` rule that sets `text-transform`: the task's title turns to capitals |
| | C6 | Set `--verdict-measure: 6em` |
| | C8 | Use `var(--font-erg)` in a rule of Verdetto |
| | C9 | Remove `overflow-x: clip` from both elements |
| | C11 | Set the wordmark's tracking to `2em` in the narrow rule |

Each is seen red once on its mutation, then green with the mutation undone.

## 7. Verification

**Before** (on the merge of 01): the eight routes (`/settings` included) and the sign-in wall, light
and dark, at 1440 and 390, in Verdetto and in Erg, which has only its colours.

**After**: the same set. Verdetto: identical, except the picker's line on `/settings` (C1). Erg:
every capture changes. Besides, in Erg at 1440: Oggi of the empty account, and Oggi of the demo
account with its read-only band, `/tasks/` followed by an id that does not exist, and Timeline
filtered by a tag; the last also at 390, with a tag of 30 letters planted for it.

| Phase | Expected |
|---|---|
| A | Verdetto's pairs as C1 says; `npm test` green, C7 with it. In Erg: create a task, change a step's status, open and dismiss a dialog with unsaved edits (the amber band appears), confirm nothing in Cattura with the fake key |
| B | `<html data-world="erg">`; `getComputedStyle` of the verdict reports the Erg face once the font has loaded (wait on `document.fonts.ready`). With the font file blocked, the verdict renders in Literata and the labels in JetBrains Mono |
| C | C2, C3, C4, C5, C6, C8, C9, C10, C11 |
| D | No object: the costume has no route and no rule |
| E | No object |
| F | Look: all pairs, the mock beside Oggi, the 11px labels at device scale 1 in both modes. Use: Tab through Oggi and the task page, the focus ring is visible on sand and on night blue; the mode toggle switches with the sun in view. Read: no new words except the picker's description. The `impeccable` finish reviewer gets the captures, the contract of 4.1 and the mock |
| G | Emulators and `next dev` stopped by PID |

Four outcomes only a browser can tell, and what to do when the outcome is the other one:

| Expected | Otherwise |
|---|---|
| C9 at 1200, 1440 and 1920: `scrollWidth` equals `clientWidth` | Replace the two `overflow-x` selectors with `[data-world="erg"] body > div`, the root of `AppShell`, which is as wide as the window |
| C6 at 390 | In the costume block, `--verdict-tracking: 0.07em` and `--verdict-size: 1.375rem` |
| C6 at 1440 | `[data-world="erg"] [data-cs="verdict"][data-size="regular"] { --verdict-measure: 22em; }`; the home verdict keeps 18.5em, which clears the sun |
| The 11px labels read without effort at device scale 1: Julius is thin, and the contrast suite measures colour, not stroke | `--label-size: 0.75rem` in the costume block, and the `nav a` size rule deleted |

Impact on who uses the app: none unless Erg is chosen.

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». On the live site: choose Erg, reload, the verdict is in capitals on first
paint after the font arrives; choose Verdetto again.

## 9. Documentation

- **DESIGN.md** (documenter, **merge**): under «Worlds», a subsection «Erg» with its contract in
  prose (not the six blocks), its tokens, the face, the slab, the bars, the sun and where it may
  appear; the rule of A8 as a Named Rule («The Own Words Rule») that binds every world, with its one
  exception, a sentence of the app that quotes such a word; «Shapes» gains the sun among the round
  exceptions, and its border sentence is scoped to Verdetto: Erg's header closes with a 4px `ink`
  slab.
- **`.impeccable/design.json`**: refreshed by the documenter.
- **`doc/guide/temi.md`**: «A costume» — what a costume may set (the type tokens, hook-scoped
  rules, pseudo-element ornaments), what it may not (a word's colour, a figure's face, an ornament
  under text), the font pattern of 4.2 with `adjustFontFallback: false`, and the two traps of an
  ornament that leaves its column: the stacking context and the clip on both `<html>` and `<body>`.
- **CLAUDE.md** «Latest»; **Draft Release Temp.md**: fold into the theme bullet of spec 01 (the
  feature is unreleased).

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Fucina | 03 |
| Parsec | 04 |
| Dressing the screens that do not exist yet (the capture box, the progress chart, the jobs line, the day close) | Each spec that adds a screen captures it in every world: index, series rule R4 |
| A tag or a step's title set apart inside a sentence of the app that quotes it | Not planned: A96; the button goes with 05 |
| A different voice for the app's sentences inside a world | Not planned: D20 |

---

`/implementa doc/spec/compagno/02-erg.md` · Fable · medium · M · a work of taste on one area, with a
pinned direction and a mock to match.
