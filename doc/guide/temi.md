# Themes

How the app's look is chosen, stored and checked, and how to add a theme. The look itself is in
[DESIGN.md](../../DESIGN.md) («Worlds»). In the code a theme is a **world**: «theme» already meant
light or dark there. The interface says «Tema» for the world and «Modalità» for light and dark.

## The two choices

| | Mode | World |
|---|---|---|
| Values | light, dark, or the system's | `verdetto` (the default), `erg` (a costume, below) |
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
   `:root`, so a block written another way is reported as missing. For Erg's costume it also holds
   which type tokens each of its four blocks defines (outside any query, from 640px, below 640px,
   the header below 768px) and that no other rule of Erg's defines one, and, of the rules
   of «A costume» below, those it names there; it compares names, and of the values only the two
   capitals.
4. Look at every screen in the new world, light and dark (WORKFLOW.md § 3).

A world's blocks come after every `:root` block, or they change nothing; the suite holds that too.
The type and shape tokens (`--font-display`, `--font-label`, `--verdict-*`, `--label-*`,
`--control-*`) are defined once, on `:root`: a world overrides the ones it wants to change.

## A costume

A world that changes more than colour is a **costume**. Erg is the first; its rules sit in
`globals.css` after the colour blocks, under a comment that names the world.

**What a costume may set**
- The type and shape tokens, in a block whose selector is the world's own (`[data-world="erg"]`):
  it is read as a token block, so a colour put there by mistake is measured like any other. Type
  does not change with the mode: no dark block defines a type token.
- Rules scoped to the `data-cs` hooks (`header`, `wordmark`, `nav`, `verdict`, `dateline`, `rows`,
  `marker`, `title`, `auth`, …) and to `data-part="stop"`, the verdict's full stop. Never a Tailwind
  utility as a selector; the register classes `cs-label`, `cs-control`, `font-prose`, `font-mono`
  and `[data-numeric]` are the vocabulary of the type system and may be named.
- Ornaments drawn as pseudo-elements, in `line-strong` and `sunken`, which are not hues.

**What it may not**
- Colour a word: `--accent` marks, and no costume rule sets `color` to it. Erg sets no text colour
  at all, and `test:themes` holds that for Erg alone: a world that re-maps tokens inside a surface
  of its own (Fucina's header) gets its own check when it is built.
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

**Lists.** The stronger rules reach a list through `data-cs="rows"`: a list that has no rule of its
own at the top carries the hook too (the step tree, the work log, a day of Timeline, the body of
Report's table, «Nelle prossime tre settimane»). A new ruled list without it stays in hairlines.

**Traps of an ornament that leaves its column**
- **The block that holds it must not become a stacking context** (`isolation`, `transform`,
  `clip-path`, a `z-index`): Erg's sun is at `z-index: -1` so that it paints behind the whole page,
  and inside a stacking context it would cover the header and the rows. `test:themes` refuses a
  list of properties that make one (the common ones, `position: sticky` and `fixed`, masks and
  animations included) on every rule of Erg's that selects through the verdict block, and lets
  the block's own `className` carry border and spacing only; it does not see a rule on an
  ancestor, a property outside its list, nor an inline style.
  On the sign-in wall the root's own `isolate` is what keeps it behind the form.
- **Cut it with `overflow-x: clip` on the app's root (`body > div`), never on `<html>` and `<body>`.**
  With a value on `<html>`, the `overflow: hidden` that `Dialog` puts on `<body>` is no longer handed
  to the viewport, and the page scrolled behind every dialog (found 2026-12-30, before the commit).
  Never `hidden`: it makes a scroll container.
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
  beside the title, it left that title from nothing to about 145px at 600. From 640px a row is as it
  was. A title that is one very long word still widens the page, as before.
- **A hairline face fades at small sizes on a screen of ordinary density.** At 12px Julius's stems
  are thinner than a pixel: with the token's colour passing AA, the strongest pixel of «Tutti»
  measured 2.9:1 by day. Under `max-resolution: 1.5dppx` labels and controls take a
  `-webkit-text-stroke` of 0.03em in their own colour («Tutti» 5.6 after; the labels measured, 5.6
  to 6.7; in Chromium, the one browser it was tried in), reset on figures and on
  the person's words inside them; a dense screen draws them as designed. The verdict's full stop,
  a speck 2px wide whose colour is the page's reading, takes 0.13em at every density (7px).
  `scripts/screenshots.mjs` shoots at device scale 2, so its captures never show the stroke.
  `-webkit-text-stroke` does nothing to SVG text.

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
  (a title of a hundred letters with no space), which is the price of the clip. With a session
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
  wall in Verdetto as it was. Not seen there: any page behind the sign-in — the owner's to look
  at: choose Erg, reload, and see the verdict in capitals.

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
