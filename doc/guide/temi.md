# Themes

How the app's look is chosen, stored and checked, and how to add a theme. The look itself is in
[DESIGN.md](../../DESIGN.md) («Worlds»). In the code a theme is a **world**: «theme» already meant
light or dark there. The interface says «Tema» for the world and «Modalità» for light and dark.

## The two choices

| | Mode | World |
|---|---|---|
| Values | light, dark, or the system's | `verdetto` (the default), `erg`, `fucina` and `parsec` (costumes, below) |
| On `<html>` | `data-theme`, always there, already resolved to light or dark | `data-world`, absent for the default |
| Kept | on the device, `chronostep.theme`; nothing stored means the system's | on the account, `userSettings/<uid>`; the device holds a copy (`chronostep.world`) and whose it is (`chronostep.world.owner`) |
| Changed from | the header and `/settings` | `/settings` |

- **Before the first paint** `APPEARANCE_BOOTSTRAP` (`src/lib/worlds.ts`), inlined in the root
  layout, reads the device and stamps both. After that only `useTheme` stamps, and only in answer to
  a choice, a change of the system's mode or a read of the account: never at mount, where React
  still assumes the default and would flash it.
- **The account wins over the device, once per successful read** (`useSettings`). A read that fails
  changes nothing. An account that has chosen nothing keeps the world on screen only if the device
  holds it for that account or for nobody; otherwise it gets the default, not the last person's
  world (`worldAfterRead`). The device's world and whose it is are read from the same place
  (`readDeviceWorld`): tabs share the storage and not the screen, and this tab's world beside the
  owner another tab had just written handed one account's theme to the next (2026-12-30).
- **A choice is on screen at once, then saved.** A refused save keeps the world on the device and
  says so. After a failed read the page speaks of the failure until a save goes through; then, until
  the next read, it knows what the account holds and says where the theme on screen is. The next successful read of
  the account puts the account's back. The demo account's choice stays on the device: no write is
  attempted, and a failed read does not change what its page says of the theme.
- **A world the app does not know** (a newer build wrote it) is ignored, never applied.

## Adding a world

1. Two blocks in `src/app/globals.css`, after the existing worlds: `[data-world="name"]` and
   `[data-world="name"][data-theme="dark"]`, with **no `:root` in front**, or the picker cannot put
   the world on its preview. Each defines every token, `--accent` included, and `color-scheme`.
2. The id in `WORLDS` and an entry in `WORLD_META` (`src/lib/worlds.ts`): name, description, and
   `themeColor`, the hex of `--ground` in each mode. `toHex(parseOklch(...))` of
   `src/lib/colorMath.ts` gives it; the suite prints the right one when it is wrong.
3. `npm run test:themes`. It reads the blocks from the stylesheet and holds: every token present;
   contrast of every text on every surface it can sit on; the distance of the judgement hues from
   each other, from ink and from the accent. It accepts only the two selector shapes above and
   `:root`, so a block written another way is reported as missing. A world's own tokens (below,
   «World-private tokens») are held by a table beside the world's name in the suite,
   `PRIVATE_PAIRS`. Of Parsec's costume it holds what is listed under «Parsec». For Erg's costume it also holds
   which type tokens each of its four blocks defines (outside any query, from 640px, below 640px,
   the header below 768px) and that no other rule of Erg's defines one, and, of the rules
   of «A costume» below, those it names there; it compares names, and of the values only the two
   capitals.
4. Look at every screen in the new world, light and dark (WORKFLOW.md § 3).

A world's blocks come after every `:root` block, or they change nothing; the suite holds that too.
The type and shape tokens (`--font-display`, `--font-label`, `--verdict-*`, `--label-*`,
`--control-*`) are defined once, on `:root`: a world overrides the ones it wants to change.

## A costume

A world that changes more than colour is a **costume**. Erg was the first, Fucina the second and
Parsec the third; a costume's rules sit in `globals.css` after the colour blocks, under a comment
that names the world.

**What a costume may set**
- The type and shape tokens, in a block whose selector is the world's own (`[data-world="erg"]`):
  it is read as a token block, so a colour put there by mistake is measured like any other. Type
  does not change with the mode: no dark block defines a type token.
- Rules scoped to the `data-cs` hooks (`header`, `wordmark`, `nav`, `verdict`, `dateline`, `section`,
  `day`, `rows`, `marker`, `title`, `dialog`, `auth`, `button`, `field`, `compact`, `note`; see
  «Which hook a control takes» below) and to `data-part="stop"`, the verdict's full stop. Never a Tailwind
  utility as a selector; the register classes `cs-verdict`, `cs-label`, `cs-control`, `font-prose`,
  `font-mono` and `[data-numeric]` are the vocabulary of the type system and may be named, and so
  may `.sr-only` inside a `:not()`, to leave out what is not on screen.
- Ornaments drawn as pseudo-elements, in `line-strong` and `sunken`, which are not hues, or in a
  colour of the world's own that is no judgement hue (Fucina's gold). One too intricate for two
  pseudo-elements is a drawing of `WorldOrnament` (below).
- Tokens of its own, and a surface that re-maps the shared ones inside itself (both below).
- The radius of a control, a field and a panel (Parsec alone rounds; «A costume that rounds», below),
  and CSS counters as decoration («Numbers that are decoration»).

**What it may not**
- Colour a word: `--accent` marks, and no costume rule sets `color` to it. Erg sets no text colour
  at all, and `test:themes` holds that for Erg alone. Fucina re-maps tokens inside its header and
  gives its primary plate a text colour of its own, so it is held by other checks: its private
  pairs (below, «World-private tokens») and the two source checks named under «Fucina». Parsec
  sets one `color`, `ink`, on the number before a section's heading, which is decoration and no word.
- Change the face of a figure, or dress the person's own words. Titles, descriptions and notes stay
  in Literata; tags and titles set as data stay in JetBrains Mono, as typed and untracked, also
  inside a label or a control: the two `:where(.cs-label, .cs-control)` rules in the components
  layer do that in every world, and weigh nothing, so no utility is outranked. The one exception is
  a sentence of the app that quotes such a word, which dresses it like itself: today the button
  «Avvia su «*step*»» and the tag in the verdict of Timeline and Report under a tag filter. A tag
  that stands alone gets an element of its own in `font-mono` (the heading of the Insights
  drilldown), and so do the tags under a decision on Oggi: `nextDecisions` hands them over as
  `tags`, one by one, and the row draws the first two with `TagList`, as the list below it does —
  joined into the row's sentence they were prose in every world until 2026-12-30, all of them.
- Put an ornament under a word, at any width.

**The face.** `next/font/google` in `layout.tsx`, `preload: false`, its variable on `<html>`. The
file is fetched only when a rule that names the face applies, so only with that world on screen.
**The stylesheet names the family (`"Julius Sans One"`) and does not read the variable**: Turbopack
puts an Arial-based fallback in the variable even with `adjustFontFallback: false` (2026-12-30), and
with the variable a verdict whose file had not arrived was set in Arial, not in Literata.
`test:themes` holds the name in the stylesheet to the import in the layout. Whether the family keeps
that name in a production build is checked on the built CSS, not by the suite.

**World-private tokens.** A world may declare names no other world has: Fucina's `--armour`,
`--armour-ink`, `--armour-muted`, `--armour-line`, `--armour-sunken` and `--gold` in its two colour
blocks, and the shapes `--chamfer` and `--notch` beside its type tokens. They are not among the
names every world defines, and only that world's rules define and read them: the suite holds
both in the stylesheet, from a hand-kept list of the names beside the world's (`PRIVATE_TOKENS`,
shapes included; a utility class in the markup is not read). Parsec's are shapes only:
`--radius-control`, `--radius-field`, `--radius-panel` and `--ring-gap`, the surface a ring's gap
is painted in. What the
colours among them must hold is a second table (`PRIVATE_PAIRS`): a contrast for a text or a mark
on a surface, a distance for two colours a reader must tell apart, in both modes. A later world
declares private names of its own and adds its rows to both.

**A re-mapped surface.** A surface may set the shared tokens again for its own subtree, so that
every neutral class inside it keeps working: Fucina's header declares `--ground`, `--panel`,
`--sunken`, `--ink`, `--ink-muted`, `--line`, `--line-strong`, `--accent`, `--focus` and the
inverse pair from its armour tokens. The focus ring follows, because the global `:focus-visible`
rule reads `--focus` where the element is. The judgement hues and their fields are not re-mapped,
so nothing inside such a surface may be coloured by one — and selected text, which the global
`::selection` rule sets in `ink` on `good-field`, needs a rule of its own there: cream on the
page's pale green measured 1.22:1 by day, so inside the header a selection is `armour-ink` on
`armour-line`, and the suite holds that pair. **A dialog is not portalled**: rendered inside the
`<header>` it would turn to armour, so it is rendered outside it. No other surface re-maps its
surfaces and its text; the session bar sets `--focus` alone.

**`WorldOrnament`** (`src/components/WorldOrnament.tsx`, no props) holds the drawings that two
pseudo-elements cannot make: one `<svg class="cs-ornament">` per drawing, named by `data-ornament`
(`gauge`, `orbit`); a part of a drawing that its world colours apart is named by `data-part`
(`lit`, `body`). It renders every world's drawing, all hidden by
`.cs-ornament { display: none }`, and the stylesheet shows the one whose world is on `<html>`: so
the right one is there on the first paint, and nothing waits for a hook that knows the world only
after mount. **A rule that shows a drawing names the place as well as the drawing**
(`[data-cs="verdict"][data-size="large"] [data-ornament="gauge"]`), so that rendering the component
somewhere else shows nothing of the worlds that did not ask for it there; `test:themes` holds it
for the gauge and, with the width each place starts at, for the orbits. Two places render it:
`Verdict` when `size === "large"`, and the sign-in wall (`AuthWall`), where only Parsec shows
anything. Reach for it when the ornament needs more than two boxes or a path; a slab, a ring, a
bracket stay pseudo-elements.

**A cut corner is drawn by a pseudo-element, never by clipping the control.** `clip-path` clips
outlines, so on a button it cuts the focus ring. Fucina's plates carry the fill, the edge and the
cut on `::before`, behind the label (`z-index: -1` inside the button's own `isolation`); the
suite refuses `clip-path` on any rule that lands on `[data-cs="button"]` itself. What cannot take
focus may be clipped: a row's marker, the tick before a label, the plate under the header. A
native `<select>` cannot have a pseudo-element, and stays a rectangle.

**Lists.** The stronger rules reach a list through `data-cs="rows"`: a list that has no rule of its
own at the top carries the hook too (the step tree, the work log, a day of Timeline, the body of
Report's table, «Nelle prossime tre settimane»). A new ruled list without it stays in hairlines.

**Traps of an ornament that leaves its column**
- **The block that holds it must not become a stacking context** (`isolation`, `transform`,
  `clip-path`, a `z-index`): Erg's sun and Parsec's orbits are at `z-index: -1` so that they paint
  behind the whole page, and inside a stacking context they would cover the header and the rows.
  `test:themes` refuses a list of properties that make one (the common ones, `position: sticky` and
  `fixed`, masks and animations included) on every rule of Erg's and of Parsec's that selects
  through the verdict block (not on its pseudo-elements, which may be transformed or masked), and lets
  the block's own `className` carry border and spacing only; it does not see a rule on an
  ancestor, a property outside its list, nor an inline style.
  On the sign-in wall the root's own `isolate` is what keeps it behind the form.
- **Cut it with `overflow-x: clip` on the app's root (`body > div`), never on `<html>` and `<body>`.**
  With a value on `<html>`, the `overflow: hidden` that `Dialog` puts on `<body>` is no longer handed
  to the viewport, and the page scrolled behind every dialog (found 2026-12-30, before the commit).
  Never `hidden`: it makes a scroll container. **And only from the width at which the ornament
  leaves the window**: a root that clips cannot be scrolled sideways at all, not even by the
  browser bringing the focus into view, so on a phone a control pushed out by one very long word
  could no longer be reached (2026-12-31: Parsec's root clipped at every width for an hour, to let
  its horizon run past the window; with a file name of some 150 letters in a note, at 1024px nine
  controls ended past the edge and the page did not scroll). `test:themes` holds the two rules
  that clip, each to its width.
- **Wide labels in boxes sized for narrow ones.** The controls of a step row sit in boxes of a fixed
  width (`w-12`, `w-[9.5rem]`), sized for Verdetto's labels. At Erg's tracking «Avvia» ran past its
  box and «Modifica» slid 5px under «Avvia» when a row showed its controls. Erg gives the label
  buttons of a `rows` list half the tracking (0.12em) at every width, and they fit. Turning the
  boxes into minimum widths was tried and taken back: the status menus of the tree stood 1.6px out
  of line (the box with «Avvia» grew, the empty one did not), and the wider cluster pushed a step's
  title further under its status menu at 1024 and 1048px. The box of «Modifica», «Elimina» is fixed
  from 640px only (the status menu and «Avvia» keep theirs at every width): below it the cluster
  takes a line of its own, starting at the row's indent, and the two keep their own width at its
  right end, going together to a second line when they do not fit. Where that happens depends on the
  world and on how deep the step is: every row at 320px; at 360px every row in Erg and the nested
  ones in Verdetto; at 390px the nested ones in Erg, and in Verdetto those two levels down. Below
  640px the two are always shown, as «Elimina» is in the task list (owner, 2026-12-30): a touch
  screen has no hover, and hidden they left that second line standing empty. From 640px they show on
  hover or on focus, as before — also on a tablet, which has no hover either: there they show after
  a tap on the row. The entries of the work log on the same page follow the same rule; with
  «Elimina» in the task list, no other list in the app hides a control. With the box fixed the cluster was 344px: a task's page scrolled
  sideways on a phone in every world (8px at 360 with top-level steps alone; 2px at 390 and 32px at
  360 with one level of nesting, 24px more with two), and from about 456px, where the cluster fitted
  beside the title, it left that title from nothing to about 145px at 600. From 640px (but where the title would have less than 6rem: «Parsec», its limits) a row is as it
  was. A title that is one very long word widened the page until 2026-12-31; it now breaks («Parsec», its limits).
- **A hairline face fades at small sizes on a screen of ordinary density.** At 12px Julius's stems
  are thinner than a pixel: with the token's colour passing AA, the strongest pixel of «Tutti»
  measured 2.9:1 by day. Under `max-resolution: 1.5dppx` labels and controls take a
  `-webkit-text-stroke` of 0.03em in their own colour («Tutti» 5.6 after; the labels measured, 5.6
  to 6.7; in Chromium, the one browser it was tried in), reset on figures and on
  the person's words inside them; a dense screen draws them as designed. The verdict's full stop,
  a speck 2px wide whose colour is the page's reading, takes 0.13em at every density (7px).
  `scripts/screenshots.mjs` shoots at device scale 2, so its captures never show the stroke.
  `-webkit-text-stroke` does nothing to SVG text.

**Traps of a plate**
- **Tailwind writes its `hover:` variants after everything in `globals.css`.** At equal weight the
  utility wins: a costume rule that must beat one needs a heavier selector, not a later place.
  Fucina's `[data-cs="button"]:hover` rules win that way over `hover:bg-sunken` and
  `hover:opacity-90`, which would fill the whole rectangle around the cut plate, or fade it.
- **Forced colours** drop `box-shadow`, repaint fills and paint a transparent border in the
  system's colour: a plate keeps `border-color: transparent`, never `border-width: 0`, so the
  buttons that have a border in Verdetto have one there too (seen 2026-12-30 with
  `forcedColors: "active"` on a task's page: nine bordered controls in each world).
- **A pseudo-element wider than the window scrolls the page sideways.** The header's plate is
  15rem and absent below 640px; made wider than the window it added its overhang to every page.
- **`inset: 0` on the pseudo-element stops inside the control's border.** The secondary and danger
  buttons keep a 1px border, the primary has none: their plates were drawn 38px tall beside the
  primary's 40. Those two take `inset: -1px`.
- **A clipped inset shadow is open where the clip cuts.** An unfilled plate read as a border that
  had failed to draw (the mock had it so). The two cut corners are closed by two diagonal
  hairlines, background images of the same `::before`, 10px like the cut; forced colours drop them
  with the shadow, and the button's own border is what is left there.
- **Forced colours drop what a costume draws as a background.** Fucina's verdict closes with a
  background and its labels are indented by a tick: under `forced-colors: active` the verdict gets
  a real bottom border back and the tick's box is removed.

## Erg

Sand by day with a haze from the top (`panel` into `ground`, 26rem), night blue in the dark. The
verdict, labels and controls in Julius Sans One, one weight: nothing asks it for bold, and it has
no italic, so no `<em>` goes inside a control. Verdicts at 1.5rem, 1.875rem from 640px, the home
one at 2.25rem, in capitals on a measure of 18.5em. A 4px `ink` slab closes the two-row header,
which sits on `ground` (90px in all, 3 more than Verdetto's). Markers are bars, 3 by 20px. A dialog's
title is 1.125rem in capitals.

- **The sun** is on Oggi's verdict block and on the sign-in wall only, from 1200px: a 34rem ring
  with a 23rem disc at the same centre. On Oggi it ends 9rem past the window's edge and 22.5rem
  below the top of the block, which is at least that tall, so the decisions always start below it;
  at 1200 the ring starts at x=800 and the words end at 784. On the wall it is fixed: the ring
  starts at 848 and the form ends at 832, at any window height. With a band, the session bar or the
  read-error note above the verdict, it moves down with it and stays behind them.
- **Labels** are 0.75rem with 0.24em of tracking from 640px (11px tired the eye at device scale 1).
  Below 640px they are 0.6875rem with 0.12em and controls have no tracking, except those that
  carry one of their own at every width (the dateline and the wordmark, 0.2em; the lines shown
  while data loads, 0.05em): a phone has no room for
  capitals that wide, and a row of chip and figures broke its figures in two. Below 768px the header
  keeps Verdetto's tracking and its links stand 0.875rem apart, so the last one shows whole at 390.
- **A table** gets 0.5rem between its columns, because tracked capitals fill a header cell to its
  edge, and its first column may break a long tag.
- **Its own limits.** From 1200px what runs past the window cannot be reached by scrolling sideways
  (something drawn wider than the window), which is the price of the clip. With a session
  running, the slab and the session bar are one colour and read as one block; the bar goes with the
  timer. A browser without `overflow: clip` (Safari before 16) scrolls sideways by the ring's 9rem;
  Next's own targets start later. A date or a number written into a label or into the verdict
  takes the face and the capitals of the words around it: the dateline, a day's heading in
  Timeline, the month over Insights' calendar, «42H 42M IN TUTTO»; what is set as data
  (`data-numeric`, `<time>`) stays mono, and `test:themes` checks only that. At 360px one more
  figure of the task list breaks in two than in Verdetto (three against two).
- **Its direction contract** is the surface brief `.impeccable/surfaces/src-app-page-tsx.md`,
  never in source: the comment in `layout.tsx` is the default world's.
- In production since 2026-12-30: see «In production» below.

## Fucina

Armour, gold and one dial. Brushed aluminium by day (a 115° hairline texture on `<body>`),
graphite by night with a 22px grid of faint dots. The verdict in Saira 600 at Verdetto's sizes on
a measure of 30em; labels and controls in Saira Condensed 600, labels at 0.78rem with 0.16em of
tracking, controls in capitals at 0.12em. The faces are loaded like Erg's and named in the
stylesheet by family.

- **The armour is a surface, never a word.** `--armour` is darker and duller than `--bad`, the red
  of judgement, which is only ever a word, a hairline or a row marker (and one of the three
  swatches of a theme's preview in the picker, which is `aria-hidden`). `test:themes` holds the two
  at least 12 apart (OKLab×100) in both modes, refuses `color: var(--armour)` and
  `background-color: var(--bad)` as declarations of the stylesheet — it does not read the utility
  classes of the markup, where the marker and the swatch get their colour — and holds the
  contrasts of the text that sits on armour. This is what lets Fucina alone bend «the primary action is ink»: its
  primary `Button` is an armour plate with a gold edge.
- **The header** is the re-mapped surface: armour ground, a 2px gold seam under it (88px in all,
  one more than Verdetto's), and from 640px a 15rem plate hanging 9px below its centre. The plate covers the top 9px of what follows and no
  word: the read-only band takes 0.75rem of padding at its top from 640px, the session bar already
  has it. Inside the header the active mark and the focus ring are gold, and the selected mode
  segment is cream with an armour icon. Below 640px the nav links stand 0.75rem apart at 0.06em
  of tracking, so that the last one shows whole at 390 (it ended 46px past the row's room, also
  when it was the open page: nothing tells a person that the row scrolls); at 360 it scrolls, as
  in Verdetto.
- **Plates.** Every `Button` has two opposite corners cut by 10px. Primary: armour fill, gold edge,
  `armour-ink` label, `armour-line` under the pointer. Secondary: a `line-strong` edge. Danger: a
  `bad` edge and label. Quiet: no edge. Under the pointer a plate fills `sunken`. The edge runs
  along the two cuts as well (see «Traps of a plate»). The two bare buttons of the «modifiche non salvate»
  band, the session bar's own buttons, native selects, inputs, notes and dialogs stay rectangles:
  a note would lose the corners of its border, a dialog its shadow.
- **The verdict block** is indented 1.5rem under a gold bracket at its top left corner and closes
  with a hairline and five gold ticks instead of the rule. It is a stacking context on purpose
  (`isolation: isolate`), the opposite of Erg's: the gauge lives inside it.
- **The gauge** is on Oggi's verdict block only, from 1100px: 19rem, at the block's right, beside
  the words and never under one (it is painted below them all the same), in one colour,
  `aria-hidden`, still. It is rings, graduations and cross-hairs: no thick arc and no hand, nothing that
  points at a value (it had two thick arcs, one gold, and they read as a measurement of the day). The home verdict is capped at 15.5em beside it
  and the block is at least 21rem tall, so the gauge always ends inside it: an account with one
  open task has a verdict of one line, and without the floor the rows below ran under the dial.
- **Ticks and markers.** A section's visible `h2` or `h3` label, and the heading of a block headed by a date (`day`: a day of Timeline, the month of the Insights calendar), take a gold notched tick before
  it (a heading that is `sr-only` takes none); a row's marker is a 10px notched square in its own
  colour. The top rule of a `rows` list is `line-strong`.
- **Its own limits.** The dateline is 0.875rem at weight 500, and on a task's page it holds more
  than a date: the «← Task» link grows with it, while the due date set there as data is held at
  0.75rem, beside the tags, which have that size of their own. Every other label and control is
  weight 600, so the active nav item is told by `ink` and its gold mark, not by weight. With a
  session running the plate hangs over the session bar's top edge, in the bar's padding. The home
  verdict is taller than Verdetto's (the gauge's floor), so at 1440×800 «Il resto, senza fretta»
  starts below the fold. A long tag in a verdict breaks, as in Erg. The picker's preview of a
  theme shows its ground, its ink, a `line-strong` rule and the three judgement hues, so Fucina's shows
  neither armour nor gold. In forced colours the primary plate has no edge, as the primary has none in Verdetto.
- **Its direction contract** is in the surface brief `.impeccable/surfaces/src-app-page-tsx.md`,
  beside Erg's.

## Parsec

A charted sky, thin instruments, round controls. By night a violet-black field with eighteen stars
and three faint clouds, by day the white deck of a station under two pale clouds. The verdict in
Unbounded at weight 300, wide and light: 1.55rem, 1.75rem from 640px, the home one 2.15rem, on a
measure of 24em. Labels and figures stay in JetBrains Mono, labels at 0.2em of tracking: a
console's labels are mono, and the world's one new face is spent on the verdict and on a dialog's
title (it thins out below 1.5rem, so nothing smaller uses it). The face is loaded like Erg's and
named in the stylesheet by family. One accent, ultraviolet: the active nav mark, the focus ring,
the ring of the primary action and of the dateline, one dashed orbit and the two bodies. Nothing
of the costume's own glows or moves: its rings are shadows with no blur and its rules add no
animation and no transition. The dialog keeps the one blurred shadow it has in every world, and
what moves in every world moves here too: the pending spinner, the session's dot.

- **It rounds** («A costume that rounds», below): a button is a pill (1.25rem, half the height of a
  one-line button, so a label on two lines sits in a rounded plate and no letter meets a curve), a
  field, a native select, a note with `role="alert"` take 0.75rem, a dialog 1rem, a row's marker is
  a disc. Stay square: the calendar's day cells (marks of a chart) and the picker's cards (samples
  of other worlds), the read-only band and the session bar (full-bleed), native checkboxes and
  radios, and the ends of a chart's bars: a rounded end misstates a length.
- **Rings.** The primary action wears a 1px accent ring 3px out; its focus ring is a second one,
  6px out. A row's marker wears a ring in its own judgement colour, read from `currentColor`: the
  marker's span carries the colour as text too (`bg-bad text-bad`), and one with the `bg-*` class
  alone would be ringed in the link's ink. The gap of a ring is `--ring-gap`, the surface the
  thing sits on: `ground`, `panel` inside a dialog, `sunken` on a row under the pointer. The filled
  one of the two bare buttons of the unsaved-edits band, «Continua a modificare», is ringed like a
  primary action, its gap being the band's `warn-field` (owner, 2026-12-31): it carries
  `data-variant="primary"` beside `compact`.
- **The sky** is on every screen: `background-image` on `<body>`, the stars as 1px and 1.5px
  radial gradients with a hard edge, each placed from the middle of the page beyond half the 72rem
  column (`calc(50% ± 37.5rem…58rem)`) and down its height by percentage, so none is behind the
  text and a window with no margin has none (1200px and below); the clouds as flat radial
  fades hung from the top of the page and from its bottom-left corner by a length (`-4rem`, `-8rem`,
  `calc(100% + 5.5rem)`): placed by percentage of the page's height, as first written, they slid
  out of the first viewport as a page grew, and Timeline had almost none left (decided in the
  session of 2026-12-31, after the finish review: the numbers first written were the mock's
  percentages, right on a page as tall as the mock). Never `fixed`: twenty-one layers would
  be composited again on every scroll frame. Text on it clears 4.5:1 against the worst pixel
  behind it with the star layers taken out (a star is a 1px disc, not a surface): measured
  2026-12-31 under the verdict paragraph and a row of Oggi and of Timeline, at 1440 and 390, the
  lowest is `good` by day, 5.15:1. By a reader's count, not a measure, the lowest anywhere on
  the sky is about 4.58:1, `good` at the very top of the page under the violet cloud: the margin
  there is thin, and no check of the suite looks at text on the clouds. The header has no fill, and is as tall as Verdetto's at every width.
- **Section numbers** («Numbers that are decoration», below): `01 /`, `02 /` before the `h2` label
  of a `section`. `/tasks`, Report and Timeline have no numbered section; a day of Timeline and
  the calendar of Insights, headed by its month, are `data-cs="day"`, because a number before a
  date would read as data («01 / DICEMBRE 2026» was read as a date by a reader of the session's photos who did not know the app).
- **The dateline** made of words takes an 8px accent ring before it; the task page's, which holds a
  row of elements with the task's title among them, takes none.
- **The horizon** closes every verdict block in place of its rule: one shallow arc, in three forms.
  From 1100px the border of an ellipse as wide as the window plus 8rem, centred on the block, its
  ends cut by the root. Below 1100px a curve drawn by a mask over a flat fill, on a box as wide as
  the window less 1.25rem, a scrollbar's width: it stops about 10px short of each edge, and nothing
  has to be clipped there. In an engine without masks, the ellipse as wide as the page's gutters
  allow, whose ends curl into view. Every page's column is centred in the window, and the arc is
  centred on the column. In forced colours the block gets a real bottom border back and the arc is
  removed: a fill is repainted in the page's colour there.
- **The orbits** are `WorldOrnament`'s `orbit`: four ellipses around a small body, one dashed in
  the accent, crossed by a dotted course. Beside Oggi's verdict from 1100px, measured from the
  window and not from the block: 11rem past the window's right edge and 13.5rem above the block, so
  the outer orbit is cut by the window and passes behind the header. Their lowest stroke is 259px
  below the block's top; the block is at least 19rem tall there and its sentence capped at 19em, so
  no row runs under a stroke and no stroke comes within 12px of the verdict's words (measured at
  ten widths, and at three of them with a paragraph of four lines or more). On the sign-in wall from 1360px, fixed, 8rem
  past the right edge: below that the centred column would be crossed.
- **Decided on 2026-12-31, against the numbers first written for it.** The orbits and the horizon
  were first placed with the mock's own offsets, but measured from the verdict block, while the
  mock measures from the page: the drawing sat whole in the window, 40px low, and the arc showed
  its two curling ends. Shown both, the owner chose the mock's composition. The stars he first chose
  to keep as designed, over the whole page; shown one beside a comma on an empty account («se
  serve,.una scadenza»), he moved them out of the text, to the margins. The month over the
  calendar of Insights lost its number the same day: he left the remedy to the session. The form of the arc below 1100px, the dialog's `overflow: auto` (in a window
  too low for title, band and foot together a `hidden` panel left «Salva» out of the wheel's
  reach: measured at 320×256), and the ring's gap on a row under the pointer are the session's.
- **Its own limits.**
  - On the first visit with an empty cache the face arrives after the first paint, and a verdict
    that fits one line in Literata takes two in Unbounded on a phone: what is below it moves down
    one line (measured at 390px: a layout shift of 0.12 to 0.18 on the task page, Insights and
    Settings; 0.02 at 1440; Erg and Fucina stay under 0.04). After the first page the file is
    cached. `display: "optional"` would take the shift away and leave that first page in Literata.
  - The stars are in the margins only: a phone, and any window narrower than 1200px, has a
    night sky of clouds without stars; at 1280px four or five show, at 1440 ten, all eighteen
    from about 1860px. Something drawn outside the 72rem column would have them behind it. A word
    with no space breaks where its line ends since 2026-12-31, in every world: first a work-log
    message, by a class on the five places that show one (`break-word` left the task page 225px
    too wide at 390px), then every other free text (a title, a tag, the description of a task or
    of a step) by one rule on `body`, `overflow-wrap: anywhere`, both held by `test:themes`.
    **The app's own words are taken out of it** (`.cs-label`, `button`, `[data-numeric]`, `th`):
    with `anywhere` everywhere, at 390px a task's row cut «Elimina» in two and Report's table its
    heading «VOCI» rather than keep their width (seen in the photographs, before the commit). So
    one of those that holds the person's words asks for the break itself, with the class
    `[overflow-wrap:anywhere]` («Avvia su…» on a task's page, a tag in Insights' list of tags
    and in the heading of its drilldown: the three `test:themes` holds), and a new one that does
    not runs past its column. A costume must not set `overflow-wrap` on a block to anything
    else: the three that did (`break-word` on each verdict) kept a long title whole in the line
    over it. **A title beside things of a fixed width needs a floor**: where a title had `min-w-0 flex-1`
    and no base (the session bar on a phone, a row of Oggi beside a long context) its column
    was already a few pixels wide, and with `anywhere` an ordinary title was written a letter
    or a syllable to a line there, where before its words ran under their neighbour (found by the reader,
    measured on the seeded data, before the commit). The bar's title now has a base of 10rem,
    so the button goes to the next line when less is left, at the right edge; Oggi's rows a minimum of 10rem from
    640px, which near 640px takes the room from the tags of a late task: one of fifteen letters
    may break there. **A step's row** in two columns at 1024px left its title 88px at most (64 and 40 when
    nested; about 61 on the seeded task), and a word wider than that broke where it used to run
    under the status menu («Raccogliere» did, on the seeded data, in every world). Asked, the
    owner chose on 2026-12-31 to send the controls to a line of their own there: the title has
    a base of 6rem, so the cluster goes down, starting at the row's indent as on a phone, in
    every row from 1024 to about 1038px, in a nested one up to about 1083px, in one two levels
    down up to about 1127px, and at every width from 1024px in one deeper still (measured on
    the seeded task for the first two; the rest is arithmetic). Where rows of different depth differ (in that band, and from 1024px on with a
    step three levels down) the status menus do not share a left edge. A step four levels down
    or more also has them below in one column, just above 640px. A base of 10rem was tried
    first and taken back: two columns never leave a title that much, so every row's controls
    went down at every desktop width. The menus of the filters of Timeline and Report stay in their row (`max-w-full`); a
    menu's own list is the browser's. Measured in Chromium with an account whose every text is
    one word of 60 to 240 letters: the six pages, the dialogs of a task's page and the session
    bar, in the four worlds at 1440, 390 and 360px; and on the seeded account, whose words are
    ordinary, eight pages with a session running at 360, 390, 640, 700, 768, 1024 and 1280px,
    each drawn with the rule and without: no word was cut that was whole, but in a step's row at
    1024px (above), which the base then took away. An error note keeps its own `break-words`. Report's table on a phone moved
    its columns by 1 to 3px, the first column's narrowest width being smaller now. Not tried:
    Cattura's questions, answers and notes, which take the rule from `body` like the rest; any
    engine but Chromium. The heading of Insights' drilldown with a long tag was looked at in
    two worlds only (390 and 1440px).
  - In a very wide window the orbits stand apart from the column (at 1920 their leftmost stroke is
    about 35px to the right of it): they follow the window's edge.
  - Below 1100px the arc stops about 10px short of the window's edges; reaching them would need a
    root that clips there («Traps of an ornament that leaves its column»).
  - From 1100px what runs past the window cannot be reached by scrolling sideways, as in Erg from
    1200px. A browser without `overflow: clip` scrolls sideways by what runs past, and one without
    masks draws the arc with its ends in view below 1100px. Only Chromium was tried.
  - On paper the arc below 1100px is not printed where a browser does not print backgrounds.
  - No check in the repository holds that every hand-drawn control carries `compact`, that a
    marker carries its colour as text, the block's 19rem, the wall's `isolate`, or the dialog's
    `overflow: auto`: they were measured in a browser on 2026-12-31 and are held by nothing since.
  - With the dialog scrolled in a very low window, the unsaved-edits band appears at its top and
    may be out of view; so it is in every world.
- **Its direction contract** is in the surface brief `.impeccable/surfaces/src-app-page-tsx.md`,
  beside the other two.
- **What `test:themes` holds of it**: the tokens, contrasts and distances of every world; that its
  face is the one the layout loads, named by family; that no rule through its verdict block makes
  a stacking context; no `blur(`, no `drop-shadow(`, no animation, no transition, no `text-shadow`,
  and only zero-blur ring shadows; the section number on `h2` alone, with the alternative text
  inside `@supports`; `compact` read by this world alone; a day of Timeline and the calendar of Insights `day` and
  not `section`, and Fucina's tick kept on a day, in forced colours too; the eighteen stars each
  beyond half the column, and the class that breaks a work-log message on each element that shows one; the orbits shown only in their two places, each
  from its width; the root clipping only from 1100px; its private tokens its own.
- In production since 2026-12-31: see «In production» below.

## Lessons a costume leaves

- **A costume that rounds.** The global `:focus-visible` rule sets a radius of 2px; a world's
  `[data-cs]` rule outranks it, so the ring follows the control's own radius: a pill keeps its
  pill, an inline link keeps the 2px. Never `border-radius: inherit` for it: it takes the parent's
  radius, not the control's. A panel that rounds needs its children cut at the corners:
  `overflow: auto`, not `hidden`, when the panel can be taller than the window allows.
- **Which hook a control takes.** `button` is every `Button`; `field` every input, textarea and
  select of `controls.tsx`; **`compact` is a control drawn by hand outside those two** that is a box,
  with a border all round or a fill (not the calendar's day cells nor the picker's cards, which stay
  square, nor the status tabs of the task list, marked by an underline) (the mode toggle and its segments, the two buttons of the unsaved-edits band,
  the month arrows of Insights, the session bar's buttons, the step filter and a step's status
  menu, the filters of Report and Timeline). Only Parsec reads it: named `button` it would turn
  into a plate in Fucina. A text link takes none.
- **`day`, not `section`.** A `section` is numbered in Parsec and ticked in Fucina; a section
  headed by a date (a day of Timeline, the month over the calendar of Insights) is `day`, ticked in Fucina (its selector names both hooks, in forced colours too) and
  not numbered. A `section` whose heading is not a visible `h2.cs-label` still advances the
  counter: the next number skips one.
- **Numbers that are decoration** are CSS counters on a pseudo-element: `counter-reset` on `main`,
  `counter-increment` on the section, `content: counter(…)` on the heading's `::before`. They count
  the sections on screen now, so one that appears shifts those after it. The alternative-text
  syntax, `content: … / ""`, hides them from assistive technology, and sits in an `@supports`
  block, not in a second declaration of the same rule, which a minifier is free to merge with the
  first; an engine that does not know it draws the number and reads it out. Check the built CSS
  for both declarations, not the source.
- **Reading an accessible name.** Playwright's role engine skips `counter()` and passes either
  way: ask Chromium over CDP (`Accessibility.getFullAXTree`) and read the `heading` nodes. The
  name carries the capitals of `text-transform` and joins inline pieces, so compare letters only;
  with the `@supports` block removed a heading read «/ DA QUI SI RIPARTE»: the counter is not in
  the name, the literal string is (2026-12-31).
- **A line that must not curl into view.** An ellipse drawn with `border-radius: 50%` always ends
  vertical. To show only the top of a wider curve inside a box that may not leave the window, mask
  a flat fill with an inline SVG whose path has `vector-effect='non-scaling-stroke'` and whose
  `preserveAspectRatio` is `none`; write `-webkit-mask` before `mask`, and ask `@supports` for
  either name: some of the browsers served know the mask only by its prefix.
- **A focus ring is covered by a later sibling that has a fill.** In the mode toggle a segment
  focused by script, with the selected segment to its right, loses that side of its ring. Not
  reachable from the keyboard: the group is one Tab stop and the arrows choose, so the segment
  that holds the focus is the selected one (seen 2026-12-31; a browser check focuses that one).

## Traps

- **A new custom property can read empty on a running dev server.** If a token reads `""`, stop
  `next dev`, delete `.next/dev` and start again before concluding anything (seen in another
  project, not here).
- **Tailwind scans comments and documents it is pointed at.** Never write a class with a
  placeholder in its value inside `src/`: the scanner emits it and the build fails on every page.
- **Never read a colour with `getComputedStyle`**: it returns `lab()`, not the value written. Read it
  from the stylesheet, as the suite does, or from `WORLD_META` for the browser's own chrome.
- **Do not render `<meta name="theme-color">` from React**, nor through `viewport.themeColor`. React
  writes it after the head's own children, where the bootstrap cannot find it, and on hydration it
  adds a second one beside the one the bootstrap changed. The bootstrap makes the element and
  `useTheme` rewrites it.
- **`bg-ink/40` draws nothing**: slash opacity does not work on these tokens, and nothing says so. The
  dialogs had no backdrop until 2026-12-30 for this. A see-through colour is a token with its own
  alpha (`--scrim`); the suite refuses the other form.
- **`prefers-reduced-motion` gives every property a transition of 0.01ms** (`globals.css`), so a
  script that reads a computed style right after a resize or a change of world reads the old value.
  Wait a frame (2026-12-30: a gap in the header measured 16px instead of 8).
- **The browser does not scroll a link that is only partly in view when it takes focus**, so in the
  header's nav the ring of the last link was cut at 360 and 390. `AppShell` scrolls it in, for
  keyboard focus only: with the mouse the link would leave the pointer in the middle of a click.

## In production

- **The theme system**: since 2026-12-30 (merge `ffb4025`), the Firestore rules deployed before it.
  On the live site the session saw the sign-in wall in both worlds; the owner, asked to choose Erg
  with his own account, reload and open a second device, answered «Tutto bene». Not tried there:
  the demo account, and that the rules refuse another account's settings (`test:rules` holds both).
- **Erg as a costume**: since 2026-12-30 (merge `fabc7b9`); no rules to deploy. On the live site
  the session saw, without signing in, the sign-in wall with Erg chosen on the device: the heading
  in capitals in Julius Sans One with its file loaded, the sun, no sideways scroll; and the same
  wall in Verdetto as it was. The pages behind the sign-in the owner looked at himself, with
  Fucina's: «tutto ok» (2026-12-31).
- **Fucina**: since 2026-12-30 (merge `98e500c`); no rules to deploy. On the live site the
  session saw, without signing in, the sign-in wall with Fucina chosen on the device, in the dark:
  `data-world="fucina"` on the page, the heading in Saira with Saira and Saira Condensed loaded,
  «Entra» as a plate with two corners cut, the grid of dots, the browser's colour `#0a0f13`. Not
  seen there: the light mode, a browser other than Chromium, and any page behind the sign-in,
  the public demo account's included: the session did not sign in. The owner looked at Fucina
  there himself, with Erg: «tutto ok» (2026-12-31).
- **Parsec**: since 2026-12-31 (merge `68167b3`); no rules to deploy. On the live site the
  session saw, without signing in, the sign-in wall with Parsec chosen on the device, light and
  dark, at 1440 and 390px: `data-world="parsec"` on the page, the heading in Unbounded with its
  file loaded, «Entra» as a pill with its ring, the orbits at the top right at 1440 and absent at
  390, the eighteen stars placed from the middle of the page in the dark and none by day, the
  browser's colour `#edf0f6` and `#060714`. Not seen there: a browser other than Chromium, and
  any page behind the sign-in, the public demo account's included: the session did not sign in.
  Those are the owner's to look at.
- **A word with no space breaks where its line ends**: since 2026-12-31 (merge `1d287aa`); no
  rules to deploy. On the live site the session saw, without signing in, that the stylesheet
  served carries `overflow-wrap: anywhere` on `body` and the rule that takes the app's own words
  out of it. Nothing behind the sign-in was looked at there: a title of one very long word, the
  session bar on a phone and a step's row at 1024px are the owner's to see. The control reading
  before the merge found no defect of behaviour, and one thing left as it is: on Oggi, near
  640px, a row of «Il resto, senza fretta» with two long tags may put its status on two lines
  («In / corso»), the title keeping its 10rem (read, not measured).

## Known limits

- A choice made in another tab or on another device shows at the next reload or sign-in: the app has
  no realtime listeners.
- With no connection the save waits in memory; closing the tab before it lands loses it, and the
  world stays on that device until the account is read again. The page says after twenty seconds that
  the save is not confirmed.
- A choice whose save has not arrived is lost by a reload when the account already had a theme: the
  account's comes back, as at every read.
- Leaving `/settings` while a save is waiting and coming back shows «solo su questo dispositivo»
  until it lands, when the sentence corrects itself; if it is refused meanwhile, that sentence is all
  there is.
- When a save is refused, the error under the themes is right and «Riprova» works, but the sentence
  above can be less than exact: «Non hai ancora scelto un tema» to who had never chosen and picks
  Verdetto; «solo su questo dispositivo» to who picks again the theme the account already has, after
  a failed read and a «Riprova» pressed while the save was waiting. A read that crosses a save never
  changes the theme on screen, even if the save is then refused: the next one does.
- A save still waiting when its account signs out, another signs in and the first comes back may be
  read as already on the account: the count of waiting saves starts again with each account. Read off
  the code, never produced.
- Whether a screen reader announces the line about a save not confirmed was never tried with one.
