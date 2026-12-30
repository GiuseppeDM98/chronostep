---
name: ChronoStep
description: An operational diary that opens every screen with a verdict and backs it with prose carrying the figures inside the sentence.
colors:
  ground: "oklch(0.976 0.004 255)"
  panel: "oklch(1 0 0)"
  sunken: "oklch(0.952 0.005 255)"
  line: "oklch(0.893 0.006 255)"
  line-strong: "oklch(0.795 0.008 255)"
  ink: "oklch(0.22 0.014 260)"
  ink-muted: "oklch(0.442 0.012 260)"
  good: "oklch(0.505 0.128 155)"
  good-field: "oklch(0.945 0.036 155)"
  warn: "oklch(0.508 0.115 68)"
  warn-field: "oklch(0.951 0.042 78)"
  bad: "oklch(0.515 0.178 26)"
  bad-field: "oklch(0.949 0.032 26)"
  inverse-ground: "oklch(0.22 0.014 260)"
  inverse-ink: "oklch(0.975 0.003 260)"
  focus: "oklch(0.55 0.17 258)"
  accent: "oklch(0.22 0.014 260)"
  scrim: "oklch(0.22 0.014 260 / 0.4)"
typography:
  display:
    fontFamily: "Literata, Georgia, 'Times New Roman', serif"
    fontSize: "2.75rem"
    fontWeight: 600
    lineHeight: "3.1rem"
    letterSpacing: "-0.024em"
  headline:
    fontFamily: "Literata, Georgia, 'Times New Roman', serif"
    fontSize: "2.125rem"
    fontWeight: 600
    lineHeight: "2.5rem"
    letterSpacing: "-0.021em"
  title:
    fontFamily: "Literata, Georgia, 'Times New Roman', serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: "1.9rem"
    letterSpacing: "-0.011em"
  lead:
    fontFamily: "Literata, Georgia, 'Times New Roman', serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: "1.75rem"
  body:
    fontFamily: "Literata, Georgia, 'Times New Roman', serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: "1.7rem"
  body-small:
    fontFamily: "Literata, Georgia, 'Times New Roman', serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: "1.55rem"
  figure:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: "1.1rem"
    fontFeature: "tnum 1"
  control:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: "1.1rem"
  label:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: "1rem"
    letterSpacing: "0.05em"
rounded:
  none: "0px"
  focus: "2px"
  pill: "999px"
spacing:
  hairline: "4px"
  tight: "8px"
  snug: "12px"
  base: "16px"
  section: "24px"
  block: "40px"
  chapter: "48px"
components:
  button-primary:
    backgroundColor: "{colors.inverse-ground}"
    textColor: "{colors.inverse-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "8px 16px"
    height: "2.5rem"
  button-secondary:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "8px 16px"
    height: "2.5rem"
  button-quiet:
    textColor: "{colors.ink-muted}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "8px 16px"
    height: "2.5rem"
  button-danger:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.bad}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "8px 16px"
    height: "2.5rem"
  input-text:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.none}"
    padding: "10px 12px"
  field-label:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
  status-chip-done:
    textColor: "{colors.good}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
  status-chip-in-progress:
    textColor: "{colors.warn}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
  status-chip-blocked:
    textColor: "{colors.bad}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
  status-chip-todo:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
  error-note:
    backgroundColor: "{colors.bad-field}"
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  running-session-bar:
    backgroundColor: "{colors.inverse-ground}"
    textColor: "{colors.inverse-ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.none}"
    padding: "12px 24px"
  dialog-panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "20px 24px"
    width: "42rem"
  theme-option:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.lead}"
    rounded: "{rounded.none}"
    padding: "12px"
  mode-segment-selected:
    backgroundColor: "{colors.inverse-ground}"
    textColor: "{colors.inverse-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    height: "2rem"
---

# Design System: ChronoStep

## Overview

**Creative North Star: "The Verdict"**

ChronoStep reads like a page from a well-set report rather than a dashboard. Every screen opens with
a dateline, then one sentence that says how things actually stand, then a single paragraph at
reading measure that backs that sentence with figures set inline. The figures are never repeated as
tiles: the paragraph *is* the readout. That refusal is the identity, and it is why the interface has
no KPI row, no card grid, and no chart competing with the sentence above it.

The world is a cool near-neutral ground with no cards. Regions are divided by 1px rules and by
whitespace, not by floating panels; the only elevated surface in the whole build is the modal
dialog. Two typefaces carry the whole hierarchy: Literata is the human voice (verdicts, prose,
descriptions, notes) and JetBrains Mono is the instrument (every duration, count, date and time).
Labels and controls take the label face, which here is JetBrains Mono too. Strip out all the content
and the alternation of those two faces still reads as this product. A world may bring a third face,
for the verdict sentence, the labels and the controls and for nothing else; Erg does.

Colour is spent on one job only: judgement. Green means on track, amber means it wants attention,
red means behind. Nothing is tinted for decoration, and a world's identity colour may only draw a
mark, never a word or a fill, which is why the primary action is ink rather than a brand hue — a
coloured button would spend the single signal the interface has. Light and dark are both
first-class: each is a complete token set in every world, and the un-toggled state follows the
operating system.

**Key Characteristics:**
- Conclusion first: dateline, verdict sentence, one 68ch paragraph, then the work.
- No cards, no nested containers; 1px rules and whitespace divide everything.
- Serif for voice, mono for every figure set as data, the world's label face for labels and
  controls — the split is the identity.
- Colour means judgement; a world's identity marks and never colours a word; the primary action is
  ink.
- Square corners everywhere except the focus ring (2px), two circular dots, the scrollbar thumb and,
  in Erg, the sun.
- No text colour lighter than `ink-muted`; anything lighter may only draw a rule.

## Worlds

A **world** is a look a person chooses in the settings, where the interface calls it «Tema»; light
or dark is the **mode**, «Modalità». There are two worlds: **Verdetto**, the default, and **Erg**,
a desert by day and a blue night, lettered like an inscription. Two attributes on `<html>` decide what is on screen: `data-theme` holds
the mode, always there and already resolved to light or dark, and `data-world` holds the world,
absent for the default.

**This document describes Verdetto.** The front matter holds its light values, and wherever the
prose names a material — the cool ground, the white panel, the near-black navy, the size of a
verdict — that is Verdetto's answer. The roles, the rules and the components hold in every world.
Erg's answers are under «Erg» below, and where a sentence elsewhere is Verdetto's alone it says so.

**What a world may change:**
- **Colour:** every colour token, `shadow-panel` and `scrim`, all of them, in light and in dark. `accent` is
  the world's identity. In Verdetto it equals `ink`, because this world has no hue of its own; in
  Erg it is a blue.
- **Type and shape:** the display face, size, leading, tracking, weight, style, case and measure of
  the verdict sentence (`--font-display`, `--verdict-*`); the label face, with the size and tracking
  of a label and the tracking and case of a control (`--font-label`, `--label-*`, `--control-*`).
  They are defined once, with Verdetto's values. A world that changes them does it in one block of
  its own, outside any mode: light and dark share one set of type. A width may set a size or a
  tracking again.
- **A costume:** rules of the world's own, written after its colour blocks and scoped to the world
  and to the hooks the markup carries for the purpose (`data-cs` on the header, the wordmark, the
  nav, the dateline, the verdict block, a list of rows, a row's marker, a dialog's title and the
  sign-in wall; `data-part="stop"` on the verdict's full stop). Through them a costume may set
  spacing, tracking, the ground of the header, the face and size of a dialog's title, the weight of
  a rule, a border or a letter's stroke and the shape of a marker, and may draw ornaments as
  pseudo-elements, which add nothing to the markup. It may also set the page's own ground on
  `<body>`, and reach what has no hook through the register classes (`cs-label`, `cs-control`,
  `font-prose`, `font-mono`), an element (a table's cells) or the app's root; never through a
  utility class.

Three classes read the type and shape tokens: `cs-verdict` for the verdict sentence and the two
headings set like one, `cs-label` for a word that names a thing, `cs-control` for a word that names
an action or a place. A costume's own rules may read them too, as Erg's dialog title reads the
display face.

**What a world may not change:** the colour of a word — `accent` stays on marks, and Erg sets no text colour at all
(a world that re-maps tokens inside a surface of its own says so in its own section); the face of a figure set as data (JetBrains Mono) and the face of prose and of the person's own
words (Literata; see the Own Words Rule); what is under a word — an ornament sits behind the page
and never beneath text; what green, amber and red mean; the contrast floors — 4.5:1 for text on
every surface it sits on, 3:1 for the focus ring on `ground` and `panel` — and the distance that
keeps the judgement hues apart from one another, from `ink` and from the accent; which components
a screen is made of, their order and their words.

`npm run test:themes` reads the stylesheet and holds the tokens, the contrasts and the distances.
Of a costume it holds: which type tokens each of Erg's four blocks defines (always, from 640px,
below 640px, and the header below 768px), that no other rule of Erg's defines one, and that the
verdict and the controls are in capitals; that no dark block defines a type token; that no
costume rule sets `color` to the accent, and that no rule of Erg's gives a word a colour — by
`color`, by a colour token set again on a piece, or by a stroke that is not `currentColor`; that
the two rules which keep the person's own words and the figures inside a label or a control as
typed are there, that no costume rule names those registers to dress them, and that a stroke on
labels is taken back from them; that no rule of Erg's that selects through the verdict block
declares what makes a stacking context, from a list, and that the block's own classes are border
and spacing only; and that the face the stylesheet names is the one the layout loads.

### Erg

An inscription under an open sky. By day the ground is bleached sand, by night a deep blue, and in
both a haze comes down from the top of the page. The conclusion is cut in thin, wide capitals and
everything under it stays quiet: prose and the person's own words remain in Literata, every figure
set as data in JetBrains Mono. A date or a number that is part of a label or of the verdict
sentence is cut in the same capitals as the words around it: the dateline, a day's heading in
Timeline, the month over the calendar, «42H 42M IN TUTTO». The ornament is counted: one slab, one
sun, and nothing else.

- **The face.** Julius Sans One, which has one weight (400) and is the display face and the label
  face at once: the verdict sentence, labels and controls. It is loaded with `next/font/google` and
  not preloaded, so the file is fetched only when this world is on screen. The stylesheet names it
  by its family and not through the variable the loader makes, which carries a fallback of its own;
  until the file arrives the verdict shows in Literata and labels in JetBrains Mono.
- **The verdict.** Capitals at weight 400, tracked +0.11em, capped at 18.5em. 1.5rem / 2.2rem
  below 640px; from 640px, 1.875rem / 2.6rem, and 2.25rem / 3.1rem on Oggi. Oggi's page opens
  72px from the header and its verdict block closes 56px above its rule. A long tag in the sentence
  may break rather than push the page sideways.
- **Labels and controls.** A label is 0.75rem, a step larger than Verdetto's because these capitals
  are hairlines, tracked +0.24em. A control is set in capitals too, tracked +0.16em. The dateline
  is tracked +0.2em, the wordmark +0.42em, and the dialog title is 1.125rem / 1.75rem in the
  display face, capitals at +0.11em.
- **The slab.** The two-row header sits on `ground`, not `panel`, and closes with a 4px border in
  `ink` in place of the 1px rule: 90px in all.
- **The haze.** The page's background runs from `panel` at the top to `ground` at 26rem: two flat
  stops, no texture, no repeat, in light and in dark.
- **Rules a step stronger.** The verdict block's bottom rule, the rules of a list and of its rows,
  and the rule a heading draws above its list are `line-strong`.
- **Bars.** A row's marker is a vertical bar, 3px by 20px, in the colour it had as Verdetto's 8px
  square: a judgement hue or `line-strong`.
- **The sun.** A 34rem ring, 1px in `line-strong`, with a 23rem disc in `sunken` inside it, cut by
  the window's right edge and by the header. It appears in two places only, where a person lands:
  Oggi's verdict block, where it scrolls away with the page, and the sign-in wall, where it stays
  fixed. Only from 1200px, behind everything, deaf to the pointer, and never under a word: Oggi's
  verdict block keeps 23rem clear at its right and is at least 22.5rem tall. Because it is painted
  behind the whole page, the verdict block must never become a stacking context.
- **Below 768px.** In the header the controls lose their tracking, the wordmark goes back to
  +0.2em and the nav links close up to 14px apart, so that the last link shows whole.
- **Below 640px.** Labels take Verdetto's size, 0.6875rem, at +0.12em, and controls lose their
  tracking, except where they carry one of their own at every width (the dateline and the
  wordmark, +0.2em; the lines shown while data loads, +0.05em): a phone has no room for capitals
  this wide beside figures.
- **Strokes.** On a screen of ordinary density (up to 1.5 device pixels per pixel) the stems of a
  label or a control are thinner than a pixel, so they take a stroke of 0.03em in their own colour;
  a dense screen draws them whole and gets none, and neither do the figures and the person's own
  words inside them. The verdict's full stop takes 0.13em in its own colour at every density: in
  this face it is a speck too small to tell amber from green.
- **What wide capitals cost.** In a table the cells take 8px between them and the first column may
  break anywhere; a label that is a button in a row takes half the tracking, +0.12em, so that it
  fits the box the row keeps for it.

How a theme is chosen, stored and added is in [doc/guide/temi.md](./doc/guide/temi.md).

## Colors

A cool near-neutral ground with three judgement hues held at text weight, plus a matched set of
faint fields for the rare moment a judgement needs a background.

### Primary
- **Ink** — the near-black cool navy that carries all primary text, the underline of the selected
  status filter, the border of the selected theme, the filled bars in the load charts, and,
  inverted, every primary button and the running-session bar. It is the closest thing Verdetto has
  to a brand colour, and it is deliberately not a hue.
- **Accent** — the world's identity colour, equal to `ink` in Verdetto. It draws one mark, the
  active nav item's bottom border. It never colours a word and never fills a surface.
- **Inverse Ground / Inverse Ink** — the same pair flipped. Used only by the primary button, the
  selected mode-toggle segment, and the running-session bar, so an inverted surface always means
  "this is the action" or "this is live right now".

### Secondary
- **On-Track Green** — the judgement colour for a healthy reading: the verdict's full stop, a
  `figure` run inside the paragraph, the "Fatto" status chip, the pulsing dot on a live session.
- **Wants-Attention Amber** — due today, in progress, the unsaved-changes confirmation band.
- **Behind Red** — overdue, blocked, destructive actions, required-field asterisks, error notes.

Each judgement hue has a **field** partner (`good-field`, `warn-field`, `bad-field`): a very faint
tint used only as a background behind text already set in `ink`, and as the text-selection colour.
Fields never appear on their own as decoration.

### Neutral
- **Ground** — the page. Faintly cool, so the judgement hues read as signal against it.
- **Panel** — pure white in light, one step above ground in dark. Carries the header (in Verdetto;
  Erg's sits on `ground`), dialogs, and every input. Not a card: it is a surface, always edge-to-edge or rule-bounded.
- **Sunken** — the hover wash on list rows and secondary buttons, and the track behind a load bar.
- **Line / Line Strong** — the 1px dividers that do all the structural work, the input border, the
  scrollbar thumb, and the neutral column in the six-month chart. `line-strong` is also the hover
  border on an input.
- **Ink Muted** — supporting prose, labels, metadata, placeholders. It clears 4.5:1 on
  `ground`, `panel` and `sunken` in every world, light and dark.
- **Focus** — a blue for the focus ring, the caret, and the focused input border, and for nothing
  else. It is not a judgement colour and never carries meaning. In Erg the accent is the same blue:
  the two tokens stay separate, each with its own job. In the running-session bar the ring takes
  `inverse-ink`, because on the inverted ground the focus colour falls below 3:1 in every look but
  Verdetto's light one.

### Named Rules

**The Judgement-Only Rule.** Colour in this interface means exactly one thing: how something stands.
Green on track, amber wants attention, red behind. If a colour is not answering that question, it is
`ink`, `ink-muted`, a rule, `focus`, or `accent` on a mark that names the world — never on a word,
never as a fill.

**The Muted Floor Rule.** `ink-muted` is the lightest colour any text may take. There is no
`text-faint` token and none may be added. Anything lighter (`line`, `line-strong`) may draw a rule
or a border and may never carry a word. A previous build shipped a 2.56:1 grey holding real
information; making that unrepresentable in the token set is the fix that survives future edits.

**The No-Ramp Rule.** Colour never encodes quantity. Magnitude is drawn — a filled `ink` bar against
a `sunken` track, a taller column — never a green that gets greener. A heat ramp once made every
other green on the screen ambiguous.

**The Opaque Token Rule.** The tokens hold complete `oklch()` colours, so slash-opacity utilities
(`bg-panel/50`) do not work on them and must not be reintroduced. Reach for a dedicated token
instead of fading one; a faded ink is how unreadable text gets shipped.

## Typography

**Display Font:** the world's; in Verdetto Literata (with Georgia, Times New Roman, serif), in Erg Julius Sans One (with Literata)
**Body Font:** Literata (with Georgia, Times New Roman, serif), in every world
**Label Font:** the world's; in Verdetto JetBrains Mono (with ui-monospace, SFMono-Regular, Menlo, monospace), in Erg Julius Sans One (with JetBrains Mono)
**Figure Font:** JetBrains Mono (with ui-monospace, SFMono-Regular, Menlo, monospace), in every world

**Character:** Literata is drawn for extended screen reading, which is exactly what a verdict
paragraph is, and it holds its colour at 44px without turning into a magazine masthead. JetBrains
Mono, with tabular figures forced on, keeps columns of durations comparable down the page. The two
faces do not split by size; they split by **register**.

### Hierarchy
The verdict's and the labels' values are Verdetto's: they are the tokens a world may change.

- **Display** (600, 2.75rem / 3.1rem, -0.024em): the home verdict at `sm` and up. One per screen.
- **Headline** (600, 2.125rem / 2.5rem, -0.021em): the verdict on every other screen, the home
  verdict below `sm`, the auth wall's greeting, and the task page's "not found" heading.
- **Title** (400, 1.5rem / 1.9rem, -0.011em): dialog titles and the task detail `<h1>`. In Erg the
  dialog title is 1.125rem / 1.75rem in the display face, capitals at +0.11em; the task's `<h1>`,
  the person's own words, stays as here.
- **Lead** (400, 1.25rem / 1.75rem): a decision row's label; the running elapsed clock, in mono.
- **Body** (400, 1.0625rem / 1.7rem): the verdict paragraph, capped at 68ch. The only real body copy.
- **Body Small** (400, 0.9375rem / 1.55rem): input text, error notes, in-row prose.
- **Small** (0.8125rem / 1.25rem): mono selects, date inputs, tag readouts.
- **Figure** (mono, 500, 0.75rem / 1.1rem, tabular): every duration, count, date and data value in a
  metadata line.
- **Control** (label face, 0.75rem / 1.1rem, 500 on a button and on the active nav item, where the
  face has that weight: Erg's has one, and there the active item is told by `ink` and its mark): button
  labels, nav items, quiet links, the dateline, hints beside a heading.
- **Label** (label face, 0.6875rem / 1rem, +0.05em, uppercase): section headings above a list, field
  labels, status chips. The wordmark is a control at the same size, uppercase at +0.2em. Size and
  tracking are Verdetto's; Erg's are under «Erg».

### Named Rules

**The Two Registers Rule.** Literata is the voice; JetBrains Mono is the instrument. A duration,
count, date or time set as data — a figure in a paragraph, a row or a metadata line, marked
`data-numeric` or `<time>` — is always JetBrains Mono, in every world, and so are a data value and
the person's own words set as data (a `#tag`, the step a log entry belongs to). A date or a number
written into a label or into the verdict sentence takes that sentence's face: mono in Verdetto's
labels, the costume's capitals in Erg's. A label or a control
takes the world's label face, which in Verdetto is JetBrains Mono: it is set with `cs-label` or
`cs-control`, never with `font-mono`, the class of a figure. A word in a sentence is serif. Setting
a word like "oggi" in mono is monospace as costume.

**The Own Words Rule.** What the person wrote is never dressed, in any world. A task's or a step's
title, a description and a note stay in Literata, in the case they were typed in; a tag, and a title
set as data, stay in JetBrains Mono with no tracking — also inside a label or a control, where the
costume's capitals and stroke stop at them, and its tracking stops at the mono ones. One exception:
a sentence of the app that quotes such a word dresses it like itself — the button «Avvia su
«step»», and the tag in the verdict of Timeline and Report under a tag filter. Under a decision
on Oggi the tags are mono like everywhere else, the first two of them; where a step sits, on the
same line, is a sentence about the work and stays Literata.

**The Split Quantity Rule.** A counted quantity splits: the digit is mono, the noun is prose
("**3** cose scadute"). `countRuns()` in `src/lib/verdicts.ts` enforces this, and every counted
phrase goes through it.

**The Coloured Full Stop Rule.** The verdict sentence is set in `ink` and only its final period
takes the judgement colour. The page announces its own reading without a badge, a banner, or a
coloured heading. The stop is `aria-hidden` because it is a visual reading, not a word. A world
whose display face draws the stop too small to tell one hue from another grows it and leaves its
colour alone: in Erg the stop takes a stroke of 0.13em in its own colour.

**The Tabular Rule.** Every figure in this interface is compared against another figure. `.tnum`,
`<time>` and `[data-numeric]` all force `tabular-nums` globally; a mono figure that is not marked
`data-numeric` is a bug.

## Layout

A single centred column, no grid framework. Three container widths carry most screens and each
means something (Insights sits between two of them, at 5xl, 64rem): **6xl (72rem)** for screens whose content is lists that benefit from width (Oggi, Task,
task detail, and the app chrome); **4xl (56rem)** for the reading screens (Timeline, Report) and the
settings; **lg (32rem)** for the auth wall. Gutters are `px-6` (24px) at every width, and page
bodies open with `py-10` (40px); Oggi in Erg opens 72px from the header.

The vertical rhythm is coarse and consistent: 48px between chapters of a screen, 40px between the
verdict block and the first section, 16px between a heading and its list, 4–12px between a label and
the thing it labels. Inside a row, 12–16px; inside a control, 6–8px.

Lists are the primary structure: a top rule on the list and a bottom rule on each row, so rows read
as a ruled table without a table's chrome. Row hover is a `sunken` wash across the full row.

Responsive behaviour turns on one breakpoint, 640px, and only for real reflows (three grids also go
to columns further up: the task page's two halves at 1024px, two of Insights' at 768px and at
1024px): the verdict steps from 2.125rem to 2.75rem on the home screen (Verdetto's sizes); a
decision row's metadata drops beneath its title below the breakpoint, and so do the controls of a
step row, where «Modifica» and «Elimina» lose their fixed box and are always shown, as they are on a
work-log entry; the theme options go from two columns to one; in the header the
user's email is hidden and the word «Impostazioni» becomes an icon. The header does not reflow: it
is two rows at every width, 87px in all in Verdetto and 90px in Erg, and the nav scrolls
horizontally in the lower one rather than wrapping into a column one line per link tall. There is
no mobile-only navigation pattern and no hamburger — the same six links are always present. Erg's
costume uses two widths more, for its own reasons and for nothing structural: below 768px the
header's capitals close up, and from 1200px there is room for the sun (see «Erg»).

The verdict paragraph is capped at 68ch in every world, inside the 65–75ch reading band. The
verdict sentence above it is capped by the world: 68ch in Verdetto, 18.5em in Erg. The same 68ch
also caps other prose where a screen holds it at length: a task's description, a note of the work
log, most of the messages that explain an empty list.

### Named Rules

**The Chrome-Above Rule.** The running session lives in the application chrome, above the dateline,
never inside a page. A session outlives the page it was started from, and a Stop that existed only
on one task's screen stranded the timer when that task was deleted.

**The No-Tile Rule.** A figure stated in the verdict paragraph is never also drawn as a tile, a
counter, or a KPI card. If a number deserves a screen, it goes in the sentence.

## Elevation & Depth

This system is flat. Depth is carried by 1px rules, by a faint tonal step between `ground`, `panel`
and `sunken`, and by inversion — never by shadow. There is exactly one shadow token in the build and
it is spent on exactly one component.

### Shadow Vocabulary
- **Panel** (`box-shadow: 0 1px 2px oklch(0.22 0.014 260 / 0.06), 0 8px 24px oklch(0.22 0.014 260 / 0.05)`
  in light; `0 1px 2px oklch(0 0 0 / 0.4), 0 8px 24px oklch(0 0 0 / 0.28)` in dark): the modal dialog
  only. It is the one surface that genuinely floats above another.

### Named Rules

**The One Shadow Rule.** `shadow-panel` belongs to the dialog and nothing else. A shadow anywhere
else in this interface would be a card, and there are no cards.

**The Inversion Rule.** When something must dominate the screen it inverts (`inverse-ground` on
`inverse-ink`) rather than lifting. That is how the primary button, the live session bar, and the
selected mode segment all read as foreground without a single pixel of blur.

## Shapes

Square. Corner radius is `0` on every button, input, select, textarea, chip, dialog, error note and
status glyph. Four exceptions exist. Three are functional rather than stylistic: the focus ring
takes a 2px radius so it does not read as a hard box on inline text; the live-session pulse dot and
the pending spinner are circles by nature; the scrollbar thumb is a pill so it does not collide
visually with the square UI it scrolls. The fourth is a world's ornament: Erg's sun, a ring and a
disc, which is no control and holds nothing (see «Erg»).

In Verdetto borders are 1px and a neutral (`line` at rest, `line-strong` for emphasis or hover,
`focus` when focused, `bad` on a destructive or error surface). Three marks of a selection are 2px:
the active nav item's bottom border, in `accent`; the selected status filter's bottom border on the
task list, in `ink`; and the selected theme's border, in `ink`, all round. There are no others.
Erg keeps all of that and adds one border that is neither: its header closes with a 4px slab in
`ink`, and the rules of its lists and of its verdict block are `line-strong`.

Iconography is drawn SVG on a 12px or 16px viewBox with `currentColor` strokes at 1.25–1.5px: the
four status glyphs (empty square, half-filled, solid, crossed), the three mode icons, the settings
icon that stands in for its word below 640px, and the dialog close. Icons are geometric and
stroke-based; nothing is filled for decoration, and no icon font or glyph character stands in for
one.

## Components

### Buttons
- **Shape:** square (0 radius), minimum height 2.5rem, `px-4 py-2`, label in the world's label
  face at 0.75rem/500 (Erg's face has one weight, 400).
- **Primary:** inverted — `inverse-ground` fill, `inverse-ink` label. Hover drops to 90% opacity.
  Never a hue.
- **Secondary (default):** transparent on `panel` with a 1px `line-strong` border and `ink` label;
  hover fills `sunken`.
- **Quiet:** `ink-muted` label, no border, no fill; hover raises to `ink`.
- **Danger:** 1px `bad` border and `bad` label; hover fills `bad-field`.
- **Pending:** every async button takes `pending`, which disables it, sets `aria-busy`, swaps in a
  spinning ring drawn from `currentColor`, and may swap the label ("Salvo…", "Un attimo…").
  Disabled is 50% opacity with `cursor-not-allowed`.

### Chips
- **Status chip:** a drawn glyph plus an uppercase label in the label face at the world's label
  size and tracking (0.6875rem/+0.05em in Verdetto), tinted with the status colour. No background, no border, no pill. The glyph carries the status
  independently of colour, so it survives greyscale and colour blindness.
- **Tag:** `#tag` in mono at 0.75rem, `ink-muted`, no container. Tags are the user's own vocabulary
  and are never restyled by meaning. Overflow renders as `+N` in the same style.

### Cards / Containers
There are none. Regions are sections separated by a bottom rule in `line` and by vertical rhythm.
Lists are ruled top and per-row. The only bounded surfaces in the build are the header (`panel` with
a bottom rule; in Erg `ground` with the slab), the dialog, the error note, and the theme options of the settings page: `panel` with
a border because each one is a radio button, not a card that holds content.

### Inputs / Fields
- **Style:** full-width, `panel` fill, 1px `line` border, square, `px-3 py-2.5`, body-small serif.
  Selects and date inputs switch to mono at 0.8125rem, because their values are data.
- **Label:** always rendered by `Field`, which generates the id and wires `htmlFor`/`id` itself, so
  a control cannot ship with a label that is merely adjacent. Uppercase in the label face at the
  world's label size and tracking (0.6875rem/+0.05em in Verdetto), in `ink-muted`; a required field appends a `bad` asterisk. An optional hint sits below in serif tiny,
  wired through `aria-describedby`.
- **Hover / Focus:** border moves to `line-strong` on hover and `focus` on focus; the global
  `:focus-visible` ring is a 2px `focus` outline at 2px offset, and the caret is `focus`.
- **Placeholder:** `ink-muted` at full opacity.
- **Hidden label:** `Field` takes `labelHidden`, which moves the label to `sr-only` and lets the
  control sit directly in its parent's row or grid. For a ruled table of controls where a column
  heading already says what each one is; the label still exists, because the alternative — dropping
  it — is the failure `Field` was built to make impossible.
- **Checkbox:** the native control at 1rem square with `accent-ink`, and nothing else. It is already
  a square in this form language, its unchecked state already reads as "off", and its label is
  `sr-only` because the row beside it is the label. It appears in the capture review, where every
  row can be dropped, and — with a visible label, beside the native radio — in the capture
  questions.

### Read-Only Band
A full-width band in the chrome, above the running-session bar: `warn-field` ground, `ink` text, a
bottom rule in `line`. It carries one sentence — this account may look and not change. `warn` rather
than `bad` because nothing is wrong; it is a condition to know about before trying something, not a
failure. It lives in the chrome for the same reason the session bar does: it is true of the whole
application, not of whichever screen is open. While it shows, the screens below it render no write
controls at all rather than disabled ones — except where disabling carries the meaning better, as a
step's status menu does, because its value is information worth reading. The mode and the theme can
still be chosen: the choice stays on the device and writes nothing to the account.

### Review Row (Cattura)
A ruled row that is also a form: a checkbox, then the proposed value in an editable control rather
than as text. Nested rows carry the same `depth * 1.5rem` indent and the same mono numbering gutter
("1", "1.1") as the task screen, so a proposed outline and a real one read identically. A dropped
row stays in place at 50% opacity instead of disappearing — a list that reflows under the cursor
makes the next tick a guess. Dropping a row drops what is nested under it, and those rows dim and
lock with it: the screen asks `droppedSteps` the same question the writer does, so a row that is
still upright is a row that is still going to be written. A checkbox that disagrees with the verdict
above it is the one defect this component cannot survive.

### Question (Cattura)
A ruled list of fieldsets, one per question, shown only when the model asks before proposing. The
legend is the question at body size with its mono number; under it, in `ink-muted`, one clause on
what the answer changes, so no question reads as idle. The answers are native radios or checkboxes
at 1rem with `accent-ink` and a visible serif label; a question that takes several answers says so
in a line in the label face, because round or square boxes are not a sentence. The last option is
always «Altro, lo scrivo io», which opens a text input beneath it. Nothing here is required: a
question with anything ticked grows a «Togli la risposta» link in the label face, because a radio
cannot be unticked and leaving a question alone is a promise the screen makes. When the questions
arrive, focus moves to their heading. The primary action is held until one answer exists and a
sentence beneath it says so; the secondary skips the questions, the quiet one goes back to the
notes, which stay locked while questions are open — the answers are about that text — with a
sentence under them saying so and what going back costs.

### Navigation
A header in two rows at every width. In Verdetto it is `panel` with a 1px bottom rule in `line`,
87px in all; in Erg it is `ground` closed by a 4px `ink` slab, 90px in all. The upper row neither
wraps nor scrolls: the wordmark at the left (label face, micro, uppercase at +0.2em; in Erg +0.42em
from 768px), then at the right the mode toggle, «Impostazioni», the user's email and «Esci». The email is the one thing in it
that shortens, and it is hidden below 640px; «Impostazioni» is not one of the nav links, and below
640px it is a 16px drawn icon in a 2rem square that keeps the word for assistive technology.

The lower row is the nav: six permanent links in the label face at 0.75rem, 40px tall. The active
item carries `aria-current="page"`, a 2px `accent` bottom border and, in Verdetto, medium weight in `ink`;
inactive items are `ink-muted` with a transparent border and raise to `ink` on hover. Where the
links do not fit, the row scrolls sideways inside itself with no scrollbar, and a link reached with
the keyboard is scrolled wholly into view, focus ring included. On the settings page no nav link is
active: «Impostazioni» carries `aria-current`, `ink` and, in Verdetto, medium weight, with no border.

### Mode Toggle
Three segments in one 1px `line` box — system, light, dark — named «Modalità». They behave as radio
buttons: one stop for Tab, then the arrows, which move and choose at once. The selected segment is
inverted; the others are `ink-muted` and raise to `ink`. In the header each is an icon in a 2rem
square with the name on the control; on the settings page the same toggle shows «Sistema», «Chiaro»
and «Scuro» beside the icons.

### Settings Page and Theme Picker
Verdict first, like every screen: the sentence names the theme and the mode in use, the paragraph
says where each is kept. Two ruled sections follow, «Modalità» with the hint «questo dispositivo»
and «Tema» with «il tuo account» — «questo dispositivo» for the read-only account, whose choice stays
there.

The picker is a radio group with one option per world, in two columns from 640px and one below. An
option is a `panel` button holding two 2.75rem preview strips, light above dark, then the name in
serif lead and one line in serif tiny. Each strip is drawn with that world's own tokens whatever is
on screen around it: its `ground`, the letters «Aa» in `ink`, a `line-strong` rule, and three 8px
squares in green, amber and red. An option at rest has a 1px `line` border, `line-strong` on hover;
the selected one a 2px `ink` border, and its padding gives the pixel back so nothing moves.

The group is one Tab stop and the arrows choose, as in the mode toggle. A choice is on screen at
once and saved after, and the options are **never disabled while the save is going**: a disabled one
would drop the focus and with it the next arrow key. The page claims only what is true of the save:
nothing while it is going, a line of prose when it is still unconfirmed after twenty seconds, and an
error note with «Riprova» when it is refused, with the chosen theme left on screen.

### Dialog
`role="dialog"` with `aria-modal`, labelled by its title and described by its optional line. A
`panel` surface with a 1px `line` border and `shadow-panel`, its title in serif at title size in
Verdetto and in the display face's capitals at 1.125rem in Erg, capped at `calc(100dvh - 3rem)` with an
internally scrolling body so a long form stays reachable on a short viewport. Focus is trapped on
Tab, moved to the first focusable on open, and restored to the opener on close; the page behind is
scroll-locked. The backdrop is `scrim`, a veil that dims the page and leaves it visible: ink at 40% in the
light, black at 60% in the dark, where ink is a light colour. Header, body and footer are
separated by 1px rules. When the form holds unsaved edits, **every** dismissal — Escape, backdrop,
close button — routes through the same amber confirmation band, offering both answers explicitly
("Scarta le modifiche" / "Continua a modificare").

### Verdict Block (signature)
The opening of every screen and the component the system is named for. A tiny dateline in the label
face; then the sentence at headline or display size in `ink`, capped at the world's measure (68ch
in Verdetto, 18.5em in Erg), with its final full stop alone taking the judgement colour; then the
supporting paragraph at 68ch in `ink-muted`,
assembled from typed runs. A run is `text` (serif prose), `figure` (a number, duration, percentage
or tag in mono, optionally judgement-coloured) or `emphasis` (a judged *word*, serif,
judgement-coloured). The block closes with a bottom rule (`line` in Verdetto, `line-strong` in Erg)
and may carry one primary action beneath it. It is the page's `<h1>` unless something else already names the page. A `gap` is
the room of a sentence that is not being said just now, invisible and unread, so that what is below
does not move under the pointer: the settings page uses it while a choice of theme is being saved.

### Running Session Bar (signature)
A full-bleed inverted bar in the app chrome, above every page's dateline. A pulsing `good` dot, the
elapsed clock in mono lead with tabular figures, the task title as a linked sentence in serif, and
the Stop action pinned right as an `inverse-ink` button. The Stop is dimmed, with one line of
prose under the bar saying why, while the archive is still being read, when its read failed (the
line then carries «Riprova») and while the bar checks whether the session's task still exists.
When that task no longer exists, the bar says so in prose and offers "Scarta sessione" instead;
the same outlined button sits beside the Stop after a save that failed, or one that has waited
twenty seconds. A session that has been
stopped and not yet saved is not live: the dot stops pulsing and dims, the clock stands at the
instant of the stop, and the action reads «Salva la sessione»; when nothing else on the bar
explains it, a line says when it was stopped. A save that takes long gets its own line of prose
in the same place.

## Do's and Don'ts

### Do:
- **Do** open every screen with the verdict block: dateline, one sentence, one 68ch paragraph.
- **Do** set every duration, count, date and time that stands as data in JetBrains Mono, and mark
  it `data-numeric` so tabular figures apply.
- **Do** set every label with `cs-label` and every control, link or hint with `cs-control`, so it
  takes the world's label face.
- **Do** split a counted quantity through `countRuns()` — mono digit, serif noun.
- **Do** keep all text at `ink` or `ink-muted`; use `line` / `line-strong` for rules only.
- **Do** draw magnitude as a filled `ink` bar on a `sunken` track, or as column height.
- **Do** draw zero rather than leaving a slot blank: an em dash (—) with an `sr-only` explanation is
  this system's mark for "nothing here".
- **Do** pass `pending` to every button that fires an async write; it disables, announces
  `aria-busy`, and shows a spinner.
- **Do** pair every status colour with its drawn glyph, so status survives greyscale.
- **Do** ship every world in light and dark: any new colour token needs a value in each world's two
  blocks, and `npm run test:themes` fails without it.
- **Do** divide regions with 1px rules and vertical rhythm: `line` in Verdetto, `line-strong` for
  Erg's lists and verdict block.
- **Do** dress a world through its tokens and the `data-cs` hooks, and keep every rule of a costume
  scoped to its world.
- **Do** draw every icon as inline SVG on `currentColor`.

### Don't:
- **Don't** add a text colour lighter than `ink-muted`, and don't add a `text-faint` token.
- **Don't** use colour to encode quantity; no heat ramps, no graduated greens.
- **Don't** set prose words in the mono face — `figure` is a number, never a word.
- **Don't** set a label or a control in `font-mono`; that class belongs to figures and data.
- **Don't** put `accent` on a word or a fill; it marks, and today it marks only the active nav item.
- **Don't** introduce cards or nested containers; nothing gets a border *and* a fill *and* a shadow.
- **Don't** colour the primary action. It is ink, inverted; a hue there spends the judgement signal.
- **Don't** apply `shadow-panel` to anything but the dialog.
- **Don't** repeat a figure from the verdict paragraph as a tile, counter or KPI card.
- **Don't** use slash-opacity on a colour token (`bg-panel/50`); the tokens are complete `oklch()`
  values and it silently fails.
- **Don't** round a corner. Square is the form language; the focus ring, the two dots, the
  scrollbar thumb and Erg's sun are the only exceptions.
- **Don't** dress the person's own words in a costume: no display face and no capitals on a task or
  step title, a description, a note or a tag.
- **Don't** put a costume's ornament under a word, and don't let a costume rule set the colour of
  one.
- **Don't** leave a focusable element without a visible focus ring.
- **Don't** add a kicker or eyebrow above a heading; the dateline is content, not a label.
