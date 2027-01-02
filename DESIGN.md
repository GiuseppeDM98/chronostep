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
  button-compact:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
    height: "2.125rem"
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
    textColor: "{colors.ink-muted}"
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
for the verdict sentence, the labels and the controls and for nothing else; Erg does, Fucina
brings two, one for the verdict and one for labels and controls, and Parsec brings one for the
verdict sentence and a dialog's title alone, its labels and controls staying in JetBrains Mono.

Colour is spent on one job only: judgement. Green means on track, amber means it wants attention,
red means behind. Nothing is tinted for decoration, and a world's identity colour may only draw
marks — a border, a ring, a stroke, a small body in an ornament — never a word and never the fill
of a control or a surface, which is why the primary action is ink rather than a brand hue — a
coloured button would spend the single signal the interface has. One world bends that: Fucina's
primary action is an armour plate, a dark red with a gold edge, under the Armour Rule (see
«Fucina»). Light and dark are both
first-class: each is a complete token set in every world, and the un-toggled state follows the
operating system.

**Key Characteristics:**
- Conclusion first: dateline, verdict sentence, one 68ch paragraph, then the work.
- No cards, no nested containers; 1px rules and whitespace divide everything.
- Serif for voice, mono for every figure set as data, the world's label face for labels and
  controls — the split is the identity.
- Colour means judgement; a world's identity marks and never colours a word; the primary action is
  ink, and in Fucina alone an armour plate.
- In Verdetto, Erg and Fucina, square corners everywhere except the focus ring (2px), the pending
  spinner, the scrollbar thumb and a world's ornament: Erg's sun, Fucina's gauge. In Fucina a button
  is a plate with two opposite corners cut; nothing there is rounded either. Parsec is the world
  that rounds: its controls, fields, notes and dialogs (see «Shapes»).
- No text colour lighter than `ink-muted`; anything lighter may only draw a rule.

## Worlds

A **world** is a look a person chooses in the settings, where the interface calls it «Tema»; light
or dark is the **mode**, «Modalità». There are four worlds: **Verdetto**, the default; **Erg**,
a desert by day and a blue night, lettered like an inscription; **Fucina**, armour plates, gold
seams and one dial, brushed metal by day and graphite by night; and **Parsec**, a charted sky,
orbits and a horizon, a station's white deck by day and a violet-black field of stars by night. Two attributes on `<html>` decide what is on screen: `data-theme` holds
the mode, always there and already resolved to light or dark, and `data-world` holds the world,
absent for the default.

**This document describes Verdetto.** The front matter holds its light values, and wherever the
prose names a material — the cool ground, the white panel, the near-black navy, the size of a
verdict — that is Verdetto's answer. The roles, the rules and the components hold in every world.
Erg's answers are under «Erg» below, Fucina's under «Fucina» and Parsec's under «Parsec», and
where a sentence elsewhere is Verdetto's alone it says so.

**What a world may change:**
- **Colour:** every colour token, `shadow-panel` and `scrim`, all of them, in light and in dark. `accent` is
  the world's identity. In Verdetto it equals `ink`, because this world has no hue of its own; in
  Erg it is a blue; in Fucina its one mark sits in the header, where it is gold; in Parsec it is
  an ultraviolet, the same colour as its `focus`, and it draws more marks than one (see «Parsec»).
- **Tokens of its own:** a world may declare names no other world has, in its two colour blocks
  (colours) or beside its type tokens (shapes). Only that world's rules define and read them.
  Fucina has `armour`, `armour-ink`, `armour-muted`, `armour-line`, `armour-sunken` and `gold`, and
  the shapes `chamfer` and `notch`. Parsec has the shapes `radius-control`, `radius-field` and
  `radius-panel`, and `ring-gap`, the surface a ringed thing sits on.
- **Type and shape:** the display face, size, leading, tracking, weight, style, case and measure of
  the verdict sentence (`--font-display`, `--verdict-*`); the label face, with the size and tracking
  of a label and the tracking and case of a control (`--font-label`, `--label-*`, `--control-*`).
  They are defined once, with Verdetto's values. A world that changes them does it in one block of
  its own, outside any mode: light and dark share one set of type. A width may set a size or a
  tracking again.
- **A costume:** rules of the world's own, written after its colour blocks and scoped to the world
  and to the hooks the markup carries for the purpose (`data-cs` on the header, the wordmark, the
  nav, the dateline, the verdict block, a list of rows, a row's marker, a dialog's panel and its
  title and the sign-in wall; on every `Button` (`button`, with `data-variant`), on every input,
  textarea and select of `controls.tsx` (`field`), on a section whose heading is a label
  (`section`), on a block headed by a date, a day of Timeline or the month over the calendar of
  Insights (`day`: not a section, so never numbered), on a note or a band (`note`),
  and on a control drawn outside `Button` and `controls.tsx` (`compact`, read by Parsec alone:
  named `button` it would turn into a plate in Fucina);
  `data-part="stop"` on the verdict's full stop and, inside an ornament, on the parts its world
  colours (`lit`, `body`); `data-size` on the verdict block). Through them a costume may set
  spacing, tracking, the ground of the header, the face and size of a dialog's title, the weight of
  a rule, a border or a letter's stroke, the shape of a marker and the radius of a control, a
  field, a note and a dialog, and may draw ornaments as
  pseudo-elements, which add nothing to the markup; a CSS counter may number things as decoration,
  never as data. An ornament too intricate for two
  pseudo-elements is a drawing of `WorldOrnament`: one `<svg class="cs-ornament">` per drawing,
  named by `data-ornament`, in the markup wherever the component is
  rendered (today the home verdict and the sign-in wall), hidden by `cs-ornament` and shown only by its world's rule, which names the place as well as the drawing.
  A costume may also re-map the shared tokens inside one surface of its own, so that every neutral
  class in that subtree keeps working; the judgement hues are never re-mapped, so nothing inside
  such a surface is coloured by one. Fucina's header is the one such surface. It may also set the page's own ground on
  `<body>`, and reach what has no hook through the register classes (`cs-label`, `cs-control`,
  `font-prose`, `font-mono`), an element (a table's cells) or the app's root; never through a
  utility class.

Three classes read the type and shape tokens: `cs-verdict` for the verdict sentence and the two
headings set like one, `cs-label` for a word that names a thing, `cs-control` for a word that names
an action or a place. A costume's own rules may read them too, as Erg's and Parsec's dialog titles
read the display face.

**What a world may not change:** the colour of a word — `accent` stays on marks, and Erg sets no text colour at all
(Fucina re-maps tokens inside its header and gives its primary plate a text colour of its own:
both are under «Fucina», held by the Armour Rule; Parsec sets `ink` on the section number it
draws before a heading, a mark of the costume's and no word of the app's); the face of a figure set as data (JetBrains Mono) and the face of prose and of the person's own
words (Literata; see the Own Words Rule); what is under a word — an ornament never sits beneath
text, the page's own faint texture aside; what green, amber and red mean; the contrast floors — 4.5:1 for text on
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
labels is taken back from them; that no rule of Erg's or of Parsec's that selects through the
verdict block declares what makes a stacking context, from a list, and that the block's own
classes are border and spacing only; and that the faces the stylesheet names are the ones the
layout loads, in Erg, in Fucina and in Parsec. Of a world's private tokens it holds: that only that world defines them and only
its rules read them; and Fucina's pairs, in both modes — `armour-ink` and `armour-muted` at 4.5:1
on `armour` and on `armour-sunken`, `armour-ink` at 4.5:1 on `armour-line`, `gold` at 3:1 on
`armour`, `armour` at least 12 from `bad` and `gold` at least 8 from `warn` (OKLab × 100). Of
Fucina's rules it holds: that none sets `color` to `armour`, and that no declaration in the
stylesheet sets `background-color` to `bad`; that no rule landing on `[data-cs="button"]` itself declares a
`clip-path`; that the gauge is shown only under `[data-cs="verdict"][data-size="large"]`; and that
selected text in the header has a pair of its own that can be read. Of Parsec's rules it holds:
that none declares a blur, a `drop-shadow`, an animation, a transition or a `text-shadow`, and
that every `box-shadow` is made of rings alone — no offset, no blur, a spread and a colour; that
the section number is drawn on the `h2` that opens a section and on nothing else, with its empty
alternative text inside `@supports` and not in the rule that draws it everywhere; that only
Parsec's rules read `compact`; that the orbits are shown in their two places only, each from its
width; that every star is placed from the middle of the page, beyond half the column, and that
there are eighteen. Of the markup and of the worlds together: that each of the five elements showing a
work-log message today (Timeline, a task's page, Insights, Report, Cattura) carries the class that
breaks a word too long for its column — a sixth place added elsewhere is not seen; that every other
word with no space takes the break from one rule on `body`, that the app's own words (a label, a
button, a figure, a table's heading) are taken out of it and stay whole, that the places where one
of those holds the person's words
(a tag, twice in Insights) carry the class instead, and that no costume sets
`overflow-wrap` on a block to anything else (the reasons: `doc/guide/temi.md`, «Parsec»); that a day of Timeline and the
calendar of Insights are `day` and not `section`, and that Fucina's tick stays on such a heading, removed in forced colours too; and that
the app's root clips sideways only from the width at which a world's ornament leaves the window
(1100px in Parsec, 1200px in Erg).

### Erg

An inscription under an open sky. By day the ground is bleached sand, by night a deep blue, and in
both a haze comes down from the top of the page. The conclusion is cut in thin, wide capitals and
everything under it stays quiet: prose and the person's own words remain in Literata, every figure
set as data in JetBrains Mono. A date or a number that is part of a label or of the verdict
sentence is cut in the same capitals as the words around it: the dateline, a day's heading in
Timeline, the month over the calendar. The ornament is counted: one slab, one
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
  `ink` in place of the 1px rule: 90px in all from 640px, 132px below.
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

### Fucina

A workshop instrument: armour plates, gold seams and one dial. By day the page is brushed
aluminium, by night graphite. The header is a dark red armour closed by a gold seam, every button
is a plate with two corners cut, and on Oggi a gauge that reads nothing stands beside the verdict.
Under all of it the contract is the one of every world: prose and the person's own words in
Literata, every figure set as data in JetBrains Mono, green, amber and red for judgement alone.
The ornament is counted: one hanging plate, one bracket and five ticks, one gauge, a tick before a
label.

**The Armour Rule.** Armour and gold are surface colours, never a word's. `armour` fills the header
and the primary plate; `gold` draws seams, edges, ticks and the bracket. The red a person
reads as «behind» is `bad`, brighter, and it is only ever a word, a hairline, a row marker or one swatch
of a theme's preview in the picker: never a surface. `armour` is darker and duller than `bad`, and the suite holds the two at least 12 apart
(OKLab × 100) in both modes, `gold` at least 8 from `warn`, refuses `armour` as the colour of a
word and a `background-color` of `bad` in the stylesheet. This is what lets Fucina alone bend «the primary
action is ink». The words that sit on armour are `armour-ink` and `armour-muted`, cream tokens of
their own, never a judgement hue.

- **The page's colours.** By day `ground` `oklch(0.925 0.004 250)`, `panel` `oklch(0.975 0.002 250)`,
  `ink` `oklch(0.20 0.015 255)`; by night `ground` `oklch(0.165 0.012 250)`, `panel`
  `oklch(0.205 0.014 250)`, `ink` `oklch(0.95 0.008 230)`. The judgement hues are `good`
  `oklch(0.45 0.12 155)`, `warn` `oklch(0.47 0.108 72)`, `bad` `oklch(0.48 0.185 27)` by day and
  `oklch(0.80 0.14 155)`, `oklch(0.83 0.135 78)`, `oklch(0.73 0.165 24)` by night. `focus` is a
  blue, `oklch(0.50 0.16 250)` by day and `oklch(0.80 0.10 228)` by night. `accent` is the gold by
  day and equals `focus` by night; its one mark, the active nav item, sits in the header, where
  `accent` is `gold` in both modes.
- **The private tokens.** By day `armour` `oklch(0.36 0.135 24)`, `armour-ink`
  `oklch(0.97 0.012 85)`, `armour-muted` `oklch(0.87 0.04 60)`, `armour-line` `oklch(0.52 0.12 28)`,
  `armour-sunken` `oklch(0.30 0.115 24)`, `gold` `oklch(0.76 0.12 85)`. By night `armour`
  `oklch(0.25 0.08 22)`, `armour-ink` `oklch(0.96 0.012 85)`, `armour-muted` `oklch(0.82 0.035 55)`,
  `armour-line` `oklch(0.40 0.09 25)`, `armour-sunken` `oklch(0.20 0.065 22)`, `gold`
  `oklch(0.88 0.05 95)`. Night gold is champagne, not the day's gold: brought to that lightness the
  day's gold is 5.4 from the amber of judgement, against the 8 the suite asks.
- **The faces.** Saira at 600 is the display face: the verdict sentence and a dialog's title. Saira
  Condensed, at 500 and 600, is the label face: labels and controls. Both are loaded with
  `next/font/google`, not preloaded, and named in the stylesheet by family, as Erg's is; until the
  files arrive the verdict shows in Literata and labels in JetBrains Mono.
- **The verdict.** Weight 600, tracked -0.015em, capped at 30em: 2.125rem / 2.45rem, and
  2.75rem / 3.05rem on Oggi from 640px. Sentence case, as in Verdetto.
- **Labels and controls.** Both at weight 600, the dateline aside. A label is 0.78rem, tracked +0.16em. A control is in
  capitals, tracked +0.12em (the wordmark keeps its own +0.2em); a `Button` and a nav link are 0.875rem. The dateline is 0.875rem at
  weight 500; on a task's page the task's own title inside it keeps weight 400 and a due date set
  as data keeps 0.75rem. A dialog's title is in the display face at 600, at Verdetto's title size.
  With every other control at 600, the active nav item is told by `ink` and its gold mark, not by weight.
- **The armoured header.** The header's ground is `armour`, closed by a 2px `gold` seam in place of
  the 1px rule: 88px in all from 640px, 130px below. It is the re-mapped surface: inside it `ground` and `panel` are
  `armour`, `sunken` is `armour-sunken`, `ink` and `ink-muted` are `armour-ink` and `armour-muted`,
  `line` and `line-strong` are `armour-line`, `accent` and `focus` are `gold`, and the inverse pair
  is `armour-ink` on `armour` — so the active mark and the focus ring are gold and the selected mode
  segment is cream with an armour icon. Selected text there is `armour-ink` on `armour-line`, a
  pair of its own, because the page's selection field is pale and cream would vanish on it. A
  dialog is never rendered inside the header: it would turn to armour.
- **The hanging plate.** From 640px a 15rem plate in `armour`, 9px tall with its two lower corners
  cut and a 2px gold foot, hangs from the centre of the header's seam. It covers the top 9px of
  what follows and no word: the read-only band takes 0.75rem of padding at its top to make room.
  Not on a phone, where it would span most of the header.
- **Below 640px.** The nav links stand 0.75rem apart and are tracked +0.06em, so that the last one
  shows whole at 390; nothing else tells a person that the row scrolls, as it still does at 360.
- **Plates.** Every `Button` has two opposite corners cut by 10px, top right and bottom left.
  Primary: `armour` fill, `gold` edge, `armour-ink` label; under the pointer the fill is
  `armour-line`. Secondary: a `line-strong` edge, no fill. Danger: a `bad` edge and a `bad` label,
  no fill. Quiet: no edge. Under the pointer a plate that is not primary fills `sunken`, and no
  plate fades. The fill, the edge and the cut live on the button's `::before`, behind the label,
  and never on the button: a `clip-path` clips outlines, so on the control it would cut the focus
  ring. The button keeps its border, transparent, so forced colours still draw one.
- **The edge along the cuts.** A plate's straight sides are an inset 1px shadow, which the clip
  cuts off at the two corners; two diagonal hairlines in the same colour, one per cut and 10px
  like it, close the edge. The plates of the two bordered variants, secondary and danger, are
  drawn over the transparent border (`inset: -1px`), so they are as tall as the primary beside
  them.
- **The verdict block.** Indented 1.5rem, with 1.5rem above the dateline and 2.25rem at its
  foot. A bracket stands at its top left corner: 1.1rem each way, 2px in `gold`. In place of
  the bottom rule it closes with a 1px hairline in `line-strong` and, 7px above the block's foot,
  five `gold` ticks 1.6rem long and 3px tall, 0.4rem apart, at the left. The block is a stacking
  context on purpose, the opposite of Erg's: the gauge lives inside it and must end inside it. A
  long tag in the sentence may break.
- **The gauge.** A drawn dial, `WorldOrnament`'s `gauge`: rings, graduations and cross-hairs in
  `line-strong` by day and a dim blue (`oklch(0.46 0.06 225)`) by night, in that one colour: no
  thick arc, no hand, nothing that points at a value. It
  appears in one place only, Oggi's verdict block (the one whose size is `large`), and only from
  1100px: 19rem, at the block's right, beside the words and never under one. It is `aria-hidden`,
  deaf to the pointer and still: it is the same with four things due and
  with none. Beside it the verdict sentence is capped at 15.5em, and the block is at least 21rem
  tall, so the gauge always ends inside it.
- **Ticks and markers.** A section's visible `h2` or `h3` label, and the heading of a block headed by a date (a day of Timeline, the month over the calendar of Insights), take a `gold` notched tick before
  it, 0.55rem square; a heading that is `sr-only` takes none. A row's marker is a 10px notched
  square in the colour it had as Verdetto's 8px square. The top rule of a list is `line-strong`.
- **Textures.** By day the page carries brushed metal: hairlines at 115°, 1px in every 4px, in ink
  at 2.2%. By night, a 22px grid of small dots, 1px in radius, in the night's blue at 10%. Both are faint enough that
  text on them clears 4.5:1 against the texture's worst pixel.
- **What stays square.** Inputs, textareas, selects, notes and dialogs are rectangles as in
  Verdetto: a note would lose the corners of its border, a dialog its shadow, and a native select
  cannot carry the pseudo-element. So is every button that is not a `Button`, among them the two of the
  unsaved-edits band, «Scarta le modifiche» and «Continua a modificare».
- **Forced colours.** The verdict block gets a real 1px bottom border back and loses its ticks;
  the tick before a label is removed with its room; a plate loses its diagonals and its shadow,
  and the button's own border is what is left. The primary plate then has no edge, as the primary
  has none in Verdetto.

### Parsec

The diary read from orbit: far, calm, exact. By night the page is a violet-black field with a
sparse chart of stars in its margins and three faint clouds; by day the white deck of a station under two of the
same clouds. The conclusion is set wide and light and rests on a horizon, the controls are round,
and on Oggi a set of orbits stands half out of frame beside the verdict. Under all of it the
contract is the one of every world: prose and the person's own words in Literata, every figure set
as data in JetBrains Mono, green, amber and red for judgement alone. Nothing glows and nothing
moves: no blur, no animation and no transition of the costume's own. The ornament is
counted: one sky, one horizon, one set of orbits, a ring round what matters, a number before a
section.

**A ring is not a shadow — zero blur.** Parsec draws its rings with `box-shadow`, two layers with
no offset and no blur: 3px of the surface underneath (`ring-gap`), then 1px of colour. It lifts
nothing; `shadow-panel` is still the dialog's alone. Of this world's own rules the suite refuses
a `box-shadow` that is not such a ring; it does not read a utility class of the markup.

- **The page's colours.** By day `ground` `oklch(0.955 0.008 255)`, `panel`
  `oklch(0.99 0.003 255)`, `sunken` `oklch(0.915 0.012 258)`, `line` `oklch(0.86 0.014 260)`,
  `line-strong` `oklch(0.70 0.02 262)`, `ink` `oklch(0.20 0.04 275)`, `ink-muted`
  `oklch(0.43 0.035 272)`; by night `ground` `oklch(0.135 0.03 280)`, `panel`
  `oklch(0.175 0.035 280)`, `sunken` `oklch(0.105 0.025 280)`, `line` `oklch(0.27 0.04 280)`,
  `line-strong` `oklch(0.40 0.045 280)`, `ink` `oklch(0.95 0.012 260)`, `ink-muted`
  `oklch(0.76 0.03 270)`. The judgement hues are `good` `oklch(0.48 0.125 158)`, `warn`
  `oklch(0.49 0.115 66)`, `bad` `oklch(0.50 0.185 25)` by day and `oklch(0.81 0.145 158)`,
  `oklch(0.83 0.135 80)`, `oklch(0.73 0.17 20)` by night. `inverse-ground` is `ink` in both modes,
  and `inverse-ink` is `panel`'s colour by day and `ground`'s by night: the primary action is ink
  here too.
- **The accent.** An ultraviolet, `oklch(0.48 0.20 292)` by day and `oklch(0.76 0.13 300)` by
  night, and `focus` is the same colour in both modes: the two tokens stay separate, each with its
  own job. It draws the active nav item's bottom border, the ring of the primary action, the ring
  before the dateline, one dashed orbit and the two small bodies of the orbit drawing. It is never
  a word's colour and never fills a control or a surface.
- **The face.** Unbounded is the display face: the verdict sentence and a dialog's title, at
  weight 300, and nothing else — light at this weight thins out below 1.5rem. It is loaded with
  `next/font/google` (300 and 400), not preloaded, and named in the stylesheet by family, as
  Erg's is: its files are requested only with Parsec on screen, and until they arrive the verdict
  shows in Literata. The label face is Verdetto's, JetBrains Mono.
- **The verdict.** Weight 300, tracked -0.02em, capped at 24em, sentence case: 1.55rem / 2.15rem
  below 640px, 1.75rem / 2.45rem from 640px, and 2.15rem / 2.95rem on Oggi from 640px. On the
  seeded data no verdict runs past four lines at 1440 or six at 390. A long tag in the sentence
  may break rather than push the page sideways: the face is wide.
- **Labels and controls.** A label keeps Verdetto's face and size and is tracked +0.2em. A control
  is tracked +0.04em from 768px and not at all below, where the brand and five controls are tight,
  on one row from 640px and on two under it; the wordmark is tracked +0.34em from 768px and Verdetto's +0.2em below. A dialog's title is
  in the display face at 300, at Verdetto's title size.
- **The sky.** The page's background, never fixed. By day two flat radial fades at the top, a
  violet one at the right (`oklch(0.90 0.05 300)`) and a blue one (`oklch(0.93 0.035 225)`). By
  night the same two, dark, a third at the bottom left, and eighteen stars: hard-edged discs of
  1px and 1.5px, in the two margins beside the 72rem column and never behind it (owner,
  2026-12-31: behind a line a star read as a full stop), so a window narrower than 1200px,
  a phone included, has none. Under the verdict paragraph and a row, text on the sky clears 4.5:1 against the
  worst pixel behind it with the star layers taken out; the lowest measured there is `good` by
  day, 5.15:1.
- **The header.** Transparent: the sky is behind it. It keeps Verdetto's 1px rule in `line` and
  Verdetto's height at every width: 87px in all from 640px, 129px below.
- **Round where a hand lands.** A `Button` and a control drawn by hand (`compact`) take
  `radius-control`, 1.25rem: half the height of a one-line button, so a pill, and a rounded plate
  when the label wraps. An input, a textarea, a select and an error note take `radius-field`,
  0.75rem; a dialog takes `radius-panel`, 1rem. A `Button`'s inline padding is 1.25rem. The mode
  toggle is a pill holding round segments. What stays
  square is under «Shapes».
- **The ring of the primary action.** A primary `Button` is inverted ink, as in Verdetto, inside a
  1px `accent` ring 3px off it. The gap is `ring-gap`: `ground` on the page, `panel` inside a
  dialog. Focus is a second ring outside the first: the outline stands 6px off a primary button,
  and off a link that wraps a `Button`, which takes the button's radius.
- **Markers.** A row's marker is Verdetto's 8px square made a disc, in the colour it had, inside a
  1px ring of that same colour 3px off it — never the accent. Under the pointer the row is washed
  `sunken` and the ring's gap follows.
- **The ringed dateline.** A dateline made of words opens with a 0.5rem ring, 1px in `accent`. The
  task page's dateline, a row of elements with the task's own title among them, takes none.
- **Section numbers.** The `h2` label that opens a section is preceded by the section's number on
  that screen, «01  /  », in `ink` at weight 500: a CSS counter, decoration and not data, hidden
  from assistive technology where the alternative-text syntax is supported. A heading inside a
  section, one that is `sr-only`, a day of Timeline and the month over the calendar of Insights
  take none: a number before a date would read as data.
- **The horizon.** The verdict block has no bottom rule: it keeps 3.25rem of padding at its foot
  and closes on one shallow arc, 1px in `line-strong`, centred on the window and deaf to the pointer. It has
  three forms. From 1100px, the border of an ellipse as wide as the window plus 8rem, its two ends
  cut by the app's root, which clips sideways only from that width. Below 1100px, a masked curve
  on a box as wide as the window less 1.25rem, a scrollbar's width, so that it stops about 10px
  short of each edge and nothing needs clipping: a root that clipped at every width would leave a
  control pushed out by one very long word unreachable on a phone. In an engine without masks,
  below 1100px, the plain ellipse as wide as the page's gutters allow. In a dialog there is no
  window to cross: the block closes with a 1px `line-strong` rule, 2rem under its last line.
- **The orbits.** A drawing of `WorldOrnament`, `orbit`: four thin ellipses round a small body,
  crossed by a dotted course, 36rem, in `line-strong`, with one ellipse dashed in `accent` and two
  small bodies filled with it. It appears in two places only. Beside Oggi's verdict, from 1100px:
  measured from the window and not from the block, 11rem past the window's right edge and 13.5rem
  above the block, so the outer orbit is cut by the window and passes behind the header; it
  scrolls away with the page, the block is at least 19rem tall so that no row runs under a stroke,
  and the sentence beside it is capped at 19em. On the sign-in wall, from 1360px, fixed. It is
  `aria-hidden`, deaf to the pointer, still, and painted behind the whole page, so the verdict
  block must never become a stacking context, as in Erg.
- **The unsaved-edits band.** Of its two hand-drawn buttons, both pills here, the filled one,
  «Continua a modificare», is the band's primary action and wears the accent ring, its gap being
  the band's `warn-field`; its focus outline stands 6px off, like a primary button's.
- **The dialog.** The panel scrolls (`overflow: auto`) rather than hiding what overflows: either
  cuts its children at the round corners, but in a very low window the foot stays reachable.
- **Forced colours.** The verdict block gets a real 1px bottom border back and the horizon is
  removed: below 1100px it is a fill, which forced colours repaint.

How a theme is chosen, stored and added is in [doc/guide/temi.md](./doc/guide/temi.md).

## Colors

A cool near-neutral ground with three judgement hues held at text weight, plus a matched set of
faint fields for the rare moment a judgement needs a background.

### Primary
- **Ink** — the near-black cool navy that carries all primary text, the underline of the selected
  status filter, the border of the selected theme, the filled bars in the load charts, and,
  inverted, every primary button (in Fucina the primary is an armour plate instead). It is the
  closest thing Verdetto has
  to a brand colour, and it is deliberately not a hue.
- **Accent** — the world's identity colour, equal to `ink` in Verdetto. In Verdetto, Erg and
  Fucina it draws one mark, the active nav item's bottom border, which in Fucina's header is
  `gold`. In Parsec it draws that and four more: the primary action's ring, the dateline's ring,
  one dashed orbit and the two small filled bodies of the orbit drawing. It never colours a word
  and never fills a control or a surface.
- **Inverse Ground / Inverse Ink** — the same pair flipped. Used only by the primary button (not in
  Fucina, where it is armour), the filled button of the unsaved-edits band (in Fucina too) and the
  selected mode-toggle segment, so an inverted surface always means "this is the action", or in the
  toggle "this is the one chosen".

### Secondary
- **On-Track Green** — the judgement colour for a healthy reading: the verdict's full stop, a
  `figure` run inside the paragraph, the "Fatto" status chip.
- **Wants-Attention Amber** — due today, in progress, what is to be chased, the unsaved-changes
  confirmation band.
- **Behind Red** — overdue, destructive actions, required-field asterisks, error notes.

Each judgement hue has a **field** partner (`good-field`, `warn-field`, `bad-field`): a very faint
tint used only as a background behind text already set in `ink`, and as the text-selection colour.
Fields never appear on their own as decoration.

### Neutral
- **Ground** — the page. Faintly cool, so the judgement hues read as signal against it.
- **Panel** — pure white in light, one step above ground in dark. Carries the header (in Verdetto;
  Erg's sits on `ground`, Fucina's is `armour`, Parsec's is transparent over the sky), dialogs, and every input. Not a card: it is a surface, always edge-to-edge or rule-bounded.
- **Sunken** — the hover wash on list rows and secondary buttons, and the track behind a load bar.
- **Line / Line Strong** — the 1px dividers that do all the structural work, the input border, the
  scrollbar thumb, and the neutral column in the six-month chart. `line-strong` is also the hover
  border on an input.
- **Ink Muted** — supporting prose, labels, metadata, placeholders. It clears 4.5:1 on
  `ground`, `panel` and `sunken` in every world, light and dark.
- **Focus** — the colour of the focus ring, the caret, and the focused input border, and of nothing
  else: a blue in Verdetto, Erg and Fucina, an ultraviolet in Parsec. It is not a judgement colour
  and never carries meaning. In Erg the accent is the same blue, and in Parsec the same
  ultraviolet: the two tokens stay separate, each with its own job. Inside Fucina's header the ring is `gold`,
  which the suite holds at 3:1 on `armour`.

### Named Rules

**The Judgement-Only Rule.** Colour in this interface means exactly one thing: how something stands.
Green on track, amber wants attention, red behind. If a colour is not answering that question, it is
`ink`, `ink-muted`, a rule, `focus`, or `accent` on a mark that names the world — never on a word,
never as the fill of a control or a surface (the two small bodies of Parsec's orbit drawing are
marks). Fucina adds two surface colours of its own, `armour` and `gold`, under the Armour
Rule: neither is ever a word's, and its judgement red is never a surface.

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

**Display Font:** the world's; in Verdetto Literata (with Georgia, Times New Roman, serif), in Erg Julius Sans One (with Literata), in Fucina Saira (with Literata), in Parsec Unbounded (with Literata)
**Body Font:** Literata (with Georgia, Times New Roman, serif), in every world
**Label Font:** the world's; in Verdetto and in Parsec JetBrains Mono (with ui-monospace, SFMono-Regular, Menlo, monospace), in Erg Julius Sans One (with JetBrains Mono), in Fucina Saira Condensed (with JetBrains Mono)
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
  dialog title is 1.125rem / 1.75rem in the display face, capitals at +0.11em, in Fucina
  it is in the display face at 600 at this size and in Parsec in the display face at 300 at this
  size; the task's `<h1>`, the person's own words, stays
  as here.
- **Lead** (400, 1.25rem / 1.75rem): a decision row's label.
- **Body** (400, 1.0625rem / 1.7rem): the verdict paragraph, capped at 68ch. The only real body copy.
- **Body Small** (400, 0.9375rem / 1.55rem): input text, error notes, in-row prose.
- **Small** (0.8125rem / 1.25rem): mono selects, date inputs, tag readouts.
- **Figure** (mono, 500, 0.75rem / 1.1rem, tabular): every duration, count, date and data value in a
  metadata line.
- **Control** (label face, 0.75rem / 1.1rem, 500 on a button and on the active nav item, where the
  face has that weight: Erg's has one, and there the active item is told by `ink` and its mark; in
  Fucina every control but the dateline is 600, and 0.875rem on a button and a nav link; in Parsec
  as in Verdetto, tracked +0.04em from 768px): button
  labels, nav items, quiet links, the dateline, hints beside a heading.
- **Label** (label face, 0.6875rem / 1rem, +0.05em, uppercase): section headings above a list, field
  labels, status chips. The wordmark is a control at the same size, uppercase at +0.2em. Size and
  tracking are Verdetto's; Erg's are under «Erg», Fucina's under «Fucina»; Parsec keeps the size
  and tracks a label +0.2em, and its wordmark +0.34em from 768px.

### Named Rules

**The Two Registers Rule.** Literata is the voice; JetBrains Mono is the instrument. A duration,
count, date or time set as data — a figure in a paragraph, a row or a metadata line, marked
`data-numeric` or `<time>` — is always JetBrains Mono, in every world, and so are a data value and
the person's own words set as data (a `#tag`, the step a log entry belongs to). A date or a number
written into a label or into the verdict sentence takes that sentence's face: mono in Verdetto's
labels and in Parsec's, the costume's capitals in Erg's, Saira Condensed in Fucina's. A label or a control
takes the world's label face, which in Verdetto is JetBrains Mono: it is set with `cs-label` or
`cs-control`, never with `font-mono`, the class of a figure. A word in a sentence is serif. Setting
a word like "oggi" in mono is monospace as costume.

**The Own Words Rule.** What the person wrote is never dressed, in any world. A task's or a step's
title, a description and a note stay in Literata, in the case they were typed in; a tag, and a title
set as data, stay in JetBrains Mono with no tracking — also inside a label or a control, where the
costume's capitals and stroke stop at them, and its tracking stops at the mono ones. One exception:
a sentence of the app that quotes such a word dresses it like itself — the tag in the verdict of
Timeline and Report under a tag filter. Under a decision
on Oggi the tags are mono like everywhere else, the first two of them; where a step sits, on the
same line, is a sentence about the work and stays Literata.

**The Split Quantity Rule.** A counted quantity splits: the digit is mono, the noun is prose
("**3** cose scadute"). `countRuns()` in `src/lib/verdicts.ts` enforces this, and every counted
phrase goes through it. Hours go through `hoursRuns()`: «circa» is prose, the figure is mono ("circa **3h 15m**").
The due phrase of a row (`describeDue`) is a readout, set whole in mono, and so are the hours of a row, a
cell or a heading, «circa» included (`HoursLabel`), where «circa» may go to a line of its own and the
figure never breaks; the rule holds for sentences.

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
1024px; and the rows of Oggi go on one line at 1024px, their metadata beneath the title below
that, because «in ritardo di 6 giorni lavorativi» does not shrink): the verdict steps from 2.125rem
to 2.75rem on the home screen (Verdetto's sizes); the controls of a step row drop beneath its title
below the breakpoint, where «Modifica» and «Elimina» lose their fixed box and are always shown, as they are on a
work-log entry (the controls of a step row also go to a line of their own, keeping their boxes and starting at
the row's indent, wherever they would leave its title less than 6rem: in the task page's two
columns, for a step three levels down up to about 1060px, four up to about 1105px, five up to about
1150px, and at every width for a deeper one; in one column, just above 640px, for a step seven
levels down or more); the figures of a task row leave their columns and
follow one another, an empty one leaving no gap; the theme options go from two columns to one; in the header the
user's email is hidden and the word «Impostazioni» becomes an icon. The header is two rows from
640px, 87px in all in Verdetto and in Parsec, 90px in Erg and 88px in Fucina. Below, its upper row
breaks once, after «Cattura», and each is 42px taller: 129, 132 and 130px. The nav scrolls
horizontally in the lowest row rather than wrapping into a column one line per link tall. There is
no mobile-only navigation pattern and no hamburger — the same six links are always present. Erg's
costume uses two widths more, for its own reasons and for nothing structural: below 768px the
header's capitals close up, and from 1200px there is room for the sun (see «Erg»). Fucina's uses
640px, from which the plate hangs under the header and below which the nav links close up, and one
width more, 1100px, from which there is room for the gauge (see «Fucina»). Parsec's uses 640px,
from which its verdict grows; 768px, from which the header's controls and the wordmark take their
tracking; 1100px, from which the orbits stand beside Oggi's verdict, the horizon runs past the
window and the app's root clips sideways; and 1360px, from which the orbits stand on the sign-in
wall (see «Parsec»).

The verdict paragraph is capped at 68ch in every world, inside the 65–75ch reading band. The
verdict sentence above it is capped by the world: 68ch in Verdetto, 18.5em in Erg, 30em in Fucina
(15.5em on Oggi beside the gauge), 24em in Parsec (19em on Oggi from 1100px, beside the orbits). The same 68ch
also caps other prose where a screen holds it at length: a task's description, a note of the work
log, most of the messages that explain an empty list.

### Named Rules

**The No-Tile Rule.** A figure stated in the verdict paragraph is never also drawn as a tile, a
counter, or a KPI card. If a number deserves a screen, it goes in the sentence.

## Elevation & Depth

This system is flat. Depth is carried by 1px rules, by a faint tonal step between `ground`, `panel`
and `sunken`, and by inversion — never by a cast shadow. There is exactly one shadow token in the
build and it is spent on exactly one component. Two worlds use `box-shadow` to draw a line and not
to lift: Fucina the 1px edge of its plates, inset, and Parsec its rings. A ring is not a shadow —
zero blur.

### Shadow Vocabulary
- **Panel** (`box-shadow: 0 1px 2px oklch(0.22 0.014 260 / 0.06), 0 8px 24px oklch(0.22 0.014 260 / 0.05)`
  in light; `0 1px 2px oklch(0 0 0 / 0.4), 0 8px 24px oklch(0 0 0 / 0.28)` in dark): the modal dialog
  only. It is the one surface that genuinely floats above another.

### Named Rules

**The One Shadow Rule.** `shadow-panel` belongs to the dialog and nothing else. A shadow anywhere
else in this interface would be a card, and there are no cards. A ring is not a shadow — zero
blur: Parsec's rings and the inset edge of Fucina's plates have no blur and no offset, and lift
nothing.

**The Inversion Rule.** When something must dominate the screen it inverts (`inverse-ground` on
`inverse-ink`) rather than lifting. That is how the primary button and the
selected mode segment read as foreground without a single pixel of blur. In Fucina the primary
button does not invert: it is an armour plate, and reads as foreground by its fill and its gold
edge, still without lifting. In Parsec it inverts as in Verdetto and wears an accent ring besides.

## Shapes

Three worlds are square and one rounds.

**Verdetto, Erg and Fucina are square.** Corner radius is `0` on every button, input, select, textarea, chip, dialog, error note and
status glyph. In Fucina two opposite corners of a `Button` are cut by 10px, a plate, and a marker
and the tick before a label are notched: cut, never rounded. Four exceptions exist. Three are functional rather than stylistic: the focus ring
takes a 2px radius so it does not read as a hard box on inline text; the pending spinner is a circle
by nature; the scrollbar thumb is a pill so it does not collide
visually with the square UI it scrolls. The fourth is a world's ornament, which is no control and holds nothing: Erg's sun, a ring and a
disc (see «Erg»), and Fucina's gauge, a dial of rings and graduations (see «Fucina»).

**Parsec rounds where a hand lands**, with three radii of its own. `radius-control`, 1.25rem, is
on every `Button` and every control drawn by hand, the segments of the mode toggle and the box
that holds them among them: half the height of a one-line button,
so a pill, and a rounded plate when the label wraps. `radius-field`, 0.75rem, is on inputs,
textareas, selects and error notes. `radius-panel`, 1rem, is on the dialog. A row's marker is a
disc. What stays square there: the calendar's day cells and the theme picker's cards; the
read-only band, which is full-bleed; native checkboxes and radios; the
status glyphs; and the bars of a chart, which keep square ends because a rounded end misstates a
length. A text link stays text.

In every world the focus ring follows a control's own radius: 2px where the control is square, the
control's radius where a costume gives it one.

In Verdetto borders are 1px and a neutral (`line` at rest, `line-strong` for emphasis or hover,
`focus` when focused, `bad` on a destructive or error surface). Three marks of a selection are 2px:
the active nav item's bottom border, in `accent`; the selected status filter's bottom border on the
task list, in `ink`; and the selected theme's border, in `ink`, all round. There are no others.
Erg keeps all of that and adds one border that is neither: its header closes with a 4px slab in
`ink`, and the rules of its lists and of its verdict block are `line-strong`. Fucina adds 2px
marks in `gold` that are no selection: the seam that closes its header, the foot of the plate that
hangs from it and the bracket at the verdict block's corner. The edge of its plates is 1px.
Parsec keeps Verdetto's borders, takes the verdict block's bottom rule away for the horizon, a
1px arc in `line-strong`, and adds 1px rings: in `accent` round the primary action, 3px off it,
and before the dateline; in a marker's own colour round the marker.

Iconography is drawn SVG on a 12px or 16px viewBox with `currentColor` strokes at 1.25–1.5px: the
four status glyphs (empty square, half-filled, solid, two bars), the three mode icons, the settings
icon that stands in for its word below 640px, and the dialog close. Icons are geometric and
stroke-based; nothing is filled for decoration, and no icon font or glyph character stands in for
one.

## Components

### Buttons
- **Shape:** square (0 radius) in Verdetto, Erg and Fucina, minimum height 2.5rem, `px-4 py-2`, label in the world's label
  face at 0.75rem/500 (Erg's face has one weight, 400; in Fucina 0.875rem/600, and two opposite
  corners are cut: see «Fucina»). In Parsec the radius is 1.25rem, a pill on one line, and the
  inline padding 1.25rem.
- **Primary:** inverted — `inverse-ground` fill, `inverse-ink` label. Hover drops to 90% opacity.
  Never a hue — except in Fucina, where it is an armour plate: `armour` fill, `gold` edge,
  `armour-ink` label, `armour-line` on hover and no fade. In Parsec it is inverted as here and
  sits inside a 1px `accent` ring, 3px off it.
- **Secondary (default):** transparent on `panel` with a 1px `line-strong` border and `ink` label;
  hover fills `sunken`.
- **Quiet:** `ink-muted` label, no border, no fill; hover raises to `ink`.
- **Danger:** 1px `bad` border and `bad` label; hover fills `bad-field`.
- **In Fucina** the other variants are plates too: secondary with a `line-strong` edge, danger with
  a `bad` edge and label, quiet with no edge; hover fills the plate `sunken`, the danger one too.
- **Compact:** the same button, smaller, for the header: 2.125rem tall (34px, the height of the mode
  toggle beside it), `px-3 py-1`. It is a variant, `Button`'s `compact`, and never a `className`: of
  two paddings on one control the one that wins is the order Tailwind writes them in. In Parsec it
  keeps the 1.25rem every `Button` has there.
- **Leading a verdict's actions:** a quiet button has no edge, so its padding would read as an indent
  under the paragraph. The one on Oggi, «Scrivi che cosa è successo» (`OpenCaptureButton`), is pulled
  back by that padding, 1rem and 1.25rem in Parsec: its words start where the paragraph does.
- **Pending:** every async button takes `pending`, which disables it, sets `aria-busy`, swaps in a
  spinning ring drawn from `currentColor`, and may swap the label ("Salvo…", "Un attimo…").
  Disabled is 50% opacity with `cursor-not-allowed`. One exception, the controls of «Storia», which
  are no `Button`: they take `aria-disabled` instead, so that the focus stays (see «Storia»).

### Chips
- **Status chip:** a drawn glyph plus an uppercase label in the label face at the world's label
  size and tracking (0.6875rem/+0.05em in Verdetto), tinted with the status colour. No background, no border, no pill. The glyph carries the status
  independently of colour, so it survives greyscale and colour blindness.
  «In attesa» is neutral, `ink-muted` with two bars: waiting for somebody is not a failure. What
  turns amber is the row on Oggi, when it is time to chase.
- **Tag:** `#tag` in mono at 0.75rem, `ink-muted`, no container. Tags are the user's own vocabulary
  and are never restyled by meaning. Overflow renders as `+N` in the same style.

### Cards / Containers
There are none. Regions are sections separated by a bottom rule in `line` and by vertical rhythm.
Lists are ruled top and per-row. The only bounded surfaces in the build are the header (`panel` with
a bottom rule; in Erg `ground` with the slab; in Fucina `armour` with the gold seam; in Parsec no fill, the sky behind it, with the bottom rule), the dialog, the error note, and the theme options of the settings page: `panel` with
a border because each one is a radio button, not a card that holds content.

### Inputs / Fields
- **Style:** full-width, `panel` fill, 1px `line` border, square (in Parsec a 0.75rem radius), `px-3 py-2.5`, body-small serif.
  Selects and date inputs switch to mono at 0.8125rem, because their values are data.
- **Label:** always rendered by `Field`, which generates the id and wires `htmlFor`/`id` itself, so
  a control cannot ship with a label that is merely adjacent. Uppercase in the label face at the
  world's label size and tracking (0.6875rem/+0.05em in Verdetto), in `ink-muted`; a required field appends a `bad` asterisk. An optional hint sits below in serif tiny,
  wired through `aria-describedby`.
- **Hover / Focus:** border moves to `line-strong` on hover and `focus` on focus; the global
  `:focus-visible` ring is a 2px `focus` outline at 2px offset, and the caret is `focus`. In
  Parsec the offset is 6px on the primary action, whose own accent ring the outline stands
  outside.
- **Placeholder:** `ink-muted` at full opacity.
- **Refused:** in the two forms of hours (a log entry, «Ore di una giornata») the reason stands beside the
  field, in `bad` at serif tiny, above the hint (`Field`'s `error`); the field takes a `bad` border, which
  gives way to `focus` while it holds the focus, and the reason goes as soon as the field is edited. In
  Cattura an estimate and a «Quando» say it beside the field, as it is typed, and above the buttons too;
  a date with an impossible year, a note's day still to come and a duration take the border, their
  reason above the buttons only.
- **Hidden label:** `Field` takes `labelHidden`, which moves the label to `sr-only` and lets the
  control sit directly in its parent's row or grid. For a ruled table of controls where a column
  heading already says what each one is; the label still exists, because the alternative — dropping
  it — is the failure `Field` was built to make impossible.
- **Checkbox:** the native control at 1rem square with `accent-ink`, and nothing else. It is already
  a square in this form language, its unchecked state already reads as "off", and its label is
  `sr-only` because the row beside it is the label. It appears in the capture review, where every
  row can be dropped, on the steps that close with a change there, and — with a visible label, beside the native radio — in the capture
  questions.

### Read-Only Band
A full-width band in the chrome, directly under the header: `warn-field` ground, `ink` text, a
bottom rule in `line`. It carries one sentence — this account may look and not change. `warn` rather
than `bad` because nothing is wrong; it is a condition to know about before trying something, not a
failure. It lives in the chrome because it is true of the whole application, not of whichever
screen is open. While it shows, the screens below it render no write
controls at all rather than disabled ones — except where disabling carries the meaning better, as a
step's status menu does, because its value is information worth reading. The mode and the theme can
still be chosen: the choice stays on the device and writes nothing to the account.

### Review Row (Cattura)
A ruled row that is also a form: a checkbox, then the proposed value in an editable control rather
than as text. Nested rows carry the same `depth * 1.5rem` indent and the same mono numbering gutter
("1", "1.1") as the task screen. A dropped row stays in place at 50% opacity instead of
disappearing — a list that reflows under the cursor makes the next tick a guess. Dropping a proposed
step drops what is nested under it, and those rows dim and lock with it: the screen asks
`droppedSteps` the same question the writer does, so a row still upright is a row that will be
written. A checkbox that disagrees with the verdict above it is the one defect this component cannot
survive.

- **«Cambia»:** one line per field, «label · stored value → control». From 640px these are four
  columns; below, the label takes a line of its own. «Quando» and «Perché» have no stored value and
  leave its column and the arrow's empty, or the control would read as what was. A stored figure is
  mono and a stored word serif, both in `ink`; a stored status is its chip; the word for nothing
  («nessuna») is `ink-muted`.
- **Notes after a control:** serif small in `ink-muted`, saying what an empty one does: «facoltativo»,
  «resta com'è» (not on a step that another row closes: it will wait for nobody), «oggi», and «tolta» for a
  deadline, with «Rimetti» to put the day back. A «Quando» or a «Perché» with nothing left to be written beside is
  disabled, and «non serve: …» says why.
- **Edited back to what is stored:** the row is dimmed, unticked and its checkbox locked, because
  there is nothing to write; its fields stay live, since an edit is what brings it back.
- **«chiude anche»:** under that `cs-label`, the steps a closing takes with it, at the same indent
  without the numbers, each with its own checkbox and a status chip only when «In attesa». The rule is
  the inverse of a proposed outline: a step left open keeps open, and locks, those above it, not those
  below. The screen asks `closingSteps`, as the writer does. When a task closes by itself a sentence
  under the section says so: «Con l'ultimo step si chiude anche il task «…».»
- **Estimate:** hours in a mono field, followed by «stima dell'AI» until it is edited.
- **In the Cattura box** the four controls of a new task (status, priority, deadline, tags) stand in
  two columns from 640px, not four: abreast they would cut the longest of their words.
- **Name and control:** in the rows of new tasks and notes they wrap together (`Labelled`); a name
  left at the end of a line is nobody's.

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

### Cattura Box
Cattura from any screen: a dialog titled «Cattura» with one field, opened from the header or by its
key. A typed line either finds a task or a step by its title and opens it, with no AI, or goes to the
AI and comes back as the proposal of the page, drawn by the same components. On the page of Cattura,
for an account that may use it, the button and the key focus the notes instead.

- **Field:** one row that grows with its text to six lines and then scrolls, its label `sr-only`.
  Under it the hint «Invio per leggere · Maiusc+Invio per andare a capo» (`cs-control`, from 640px),
  which adds «Freccia giù per scegliere» while there are results under a text with no line break, and says
  «Invio per aprire» while one is highlighted,
  and, in serif tiny, what is sent, with the link «Che cosa viene inviato», which opens in its own tab so that the line stays; both `ink-muted`, both
  wired by `aria-describedby`, and gone while questions or a proposal are on screen. While the line is being read, while
  a write confirmed here is going and while questions are open the field is read-only and its text `ink-muted`,
  never `disabled`, which would drop the focus (with a write started elsewhere the field and the search still work); with questions open the sentence under it says why
  and what going back costs.
- **Results:** under the label «Apri», a ruled `listbox`: a status chip, the title in Literata, and
  for a step its task after a middle dot, in `ink-muted`. A long title wraps and is never cut. The
  focus stays in the field, which names the highlighted row through `aria-activedescendant`: that
  row is `sunken` with a 2px `focus` outline, inset, the field's own focus shown where the arrows
  have taken it and not a mark of selection. None is highlighted until an arrow is pressed, and
  Enter then opens that row; otherwise it sends the line. How many there are is said to a screen
  reader only.
- **Reply:** the verdict block inside the box, a `<p>` with no dateline, then the questions or the
  review. After a write it is the outcome, with what was not written listed by name.
- **Actions:** in the dialog's footer, which does not scroll, so they are in view however long the
  proposal is: «Leggi»; with questions «Torna alle note», «Salta le domande» and «Continua con le
  risposte»; with a proposal «Torna alla frase», quiet, and «Scrivi in archivio», primary. What holds
  an action back is said above or beside the buttons (an archive that could not be read, in a note under the field too). On a window small both ways the footer scrolls with the
  panel (see «Dialog»).
- **Focus:** on open, the field. With questions, their heading. With a proposal, «Scrivi in archivio»;
  «Torna alla frase» when it is empty; the review itself, where Enter does nothing, when something in
  it must be corrected first. After a write confirmed here, «Chiudi», or «Scrivi in archivio» again
  when the write failed; the outcome of a write that was already going moves nothing.
- **Half a second unread:** for 500ms after questions, a proposal or the outcome of a write confirmed here appear, or after the dialog gives the focus back, neither Enter, Space nor
  a click works on the footer's buttons, and every letter typed there starts the wait again: a key
  meant for the line must not confirm what nobody has seen. The repeats of a held key never press them.
- **Without the AI:** the field and the results work, with nothing under the field. In place of
  «Leggi», in `ink-muted`, stands the sentence that says why, «Questo account non può usare l'AI.» or
  «L'AI non è configurata qui.»; a search that finds nothing says «Nessun task con queste parole.»,
  which an account with the AI is never told.

### Row to Chase (Oggi)
Under «Da qui si riparte», after everything late or due today, come the things that have waited
long enough: the same row, with an amber marker and, where the others have their due phrase, the
waiting phrase in amber: «in attesa dello studio legale da 4 giorni lavorativi». It is a sentence
and not a readout, so it is prose with its figure in mono, and it may wrap, because it can hold a
name the person typed. At most five are listed, outside the count of the late and due ones; when
there are more, a line in `ink-muted` under the list says how many are left out, with a link to the
tasks.

### Step Row (task page)
A ruled row: the mono number, the title with its description, then the status menu and the quiet
controls. Under the title, in `ink-muted`, stand the due date in mono and, for a step «In attesa»,
whom it waits for and since when, in prose, its figure muted too; then, for a step worked on, its days of
work and their hours, in the same voice. They share a line while they
fit. Nothing here turns amber: chasing is said on Oggi.

### Storia (task page)
A section at the foot of the page, a ruled list of dated records, newest first; with no record there
is no section. A row is the date in mono, `ink-muted`; the sentence in prose, `ink`; after a middle
dot the step's title as typed; after a colon the reason, `ink-muted`; then a quiet underlined
control, «Era un errore». A record is never edited: marked, it stays in its place, the
whole row `ink-muted` with its figures, «(segnato come errore)» at its end — on a status, «(segnato
come errore: non conta come giorno di lavoro)» — and «Conta di nuovo» as its control. Below 640px the date and the control share the first line and the sentence takes the
next. While a mark is being saved the controls take `aria-disabled`, never `disabled`, and a press
does nothing: a disabled one would drop the focus, in a list made to be gone through. The one
pressed also takes `aria-busy` and reads «Un attimo…». The read-only account sees the rows without
the control.

### Worked Days and Hours
Days first, hours after. In **Insights** the calendar's bar is the number of tasks of a day against the
busiest of the month, and the month carries the key «la barra conta i task»; the day's hours stand over
it from 640px. The bars of the six months are days of work, their number in `ink` above them and the
hours muted under it from 640px. In **Report** the columns are «Giorni» and «Tempo»; the total row counts
distinct days. **Timeline** has a section for every day worked; a task worked on without an entry has
a row after the entries, its title alone and its hours. Where a task has no hours that day the slot is an
em dash; where the first row of a task already carries them, the others stay empty.

On a **task**, «Ci ho lavorato oggi» is a secondary button, first of the actions. Once the day has the
task it is a sentence in its place, «Oggi ci hai già messo mano.», which takes the focus of the button
just pressed.

### Navigation
A header in two rows from 640px; below, the upper one breaks once. In Verdetto it is `panel` with a
1px bottom rule in `line`, 87px in all from 640px and 129px below; in Erg it is `ground` closed by a
4px `ink` slab, 90px and 132px; in Fucina it is `armour` closed by a 2px `gold` seam, 88px and 130px,
with its words in `armour-ink` and `armour-muted`; in Parsec it has no fill, the sky showing behind
it, with Verdetto's rule and Verdetto's heights. The upper row never scrolls: the wordmark at the left
(label face, micro, uppercase at +0.2em; in Erg +0.42em and in Parsec +0.34em from 768px), the button
«Cattura» after it, then at the right the mode toggle, «Impostazioni», the user's email and «Esci».
Below 640px the break always falls after «Cattura», which stands at the right edge, and the rest
takes a line of its own. The email is the one thing in it that shortens, and it is hidden below
640px; «Impostazioni» is not one of the nav links, and below 640px it is a 16px drawn icon in a 2rem
square that keeps the word for assistive technology.

«Cattura» is a secondary compact button that opens the Cattura box from any screen, for every
account. Its key stands beside the word in `ink-muted`, «⌘K» on Apple's systems and «Ctrl K»
elsewhere, hidden below 640px and from a screen reader, which has it from `aria-keyshortcuts`. The key
does nothing while a dialog is open. The nav link of the same name leads to the page, where long
notes belong.

The lower row is the nav: six permanent links in the label face at 0.75rem (0.875rem in Fucina),
40px tall. The active
item carries `aria-current="page"`, a 2px `accent` bottom border — `gold` in Fucina's header, ultraviolet in Parsec — and, in Verdetto and in Parsec, medium weight in `ink`;
inactive items are `ink-muted` with a transparent border and raise to `ink` on hover. Where the
links do not fit, the row scrolls sideways inside itself with no scrollbar, and a link reached with
the keyboard is scrolled wholly into view, focus ring included. On the settings page no nav link is
active: «Impostazioni» carries `aria-current`, `ink` and, in Verdetto, medium weight, with no border.

### Mode Toggle
Three segments in one 1px `line` box — system, light, dark — named «Modalità». They behave as radio
buttons: one stop for Tab, then the arrows, which move and choose at once. The selected segment is
inverted; the others are `ink-muted` and raise to `ink`. In the header each is an icon in a 2rem
square with the name on the control; on the settings page the same toggle shows «Sistema», «Chiaro»
and «Scuro» beside the icons. In Parsec the box is a pill and each segment is round.

### Settings Page and Theme Picker
Verdict first, like every screen: the sentence names the theme and the mode in use, the paragraph
says where each is kept. Three ruled sections follow, «Modalità» with the hint «questo dispositivo»
and «Tema» with «il tuo account» — «questo dispositivo» for the read-only account, whose choice stays
there — and «Lavoro», again «il tuo account», which that account does not see.

«Lavoro» holds two fields, each with its own «Salva». «Sollecita dopo»: a 5rem number input, the words «giorni lavorativi di
attesa» beside it in prose, and a secondary «Salva», disabled until the figure is a new one from 1
to 30. «Ore di una giornata»: a 5rem text input, so that «7,5» and «7.5» both read, «ore» beside it, and
what it refuses said beside it. Unlike a theme, they are saved only when asked.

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
Verdetto, in the display face's capitals at 1.125rem in Erg, in Saira 600 at title size in
Fucina and in Unbounded 300 at title size in Parsec, where the panel's radius is 1rem and the
panel itself scrolls when the window is too low for it, capped at `calc(100dvh - 3rem)` with an
internally scrolling body so a long form stays reachable on a short viewport. In a window under
640px wide and no more than 30rem tall, a page zoomed to 400%, title and foot would leave the form a
slit: there the panel has no cap and scrolls whole in the veil. Focus is trapped on
Tab, which from a heading or a panel that took the focus by script goes on from there. On open the
focus goes to the element the caller names (`initialFocusRef`); with none, it stays on the field that
asked for it with `autoFocus`; with neither, it goes to the first focusable, the close button. On close it goes back to the opener,
when that is still on the page and the dialog was not dismissed by a click on the backdrop. The second press of a double click whose
first opened the dialog does nothing in it, wherever it falls. A held Enter counts once; a textarea keeps its repeats as new lines, but not those of the Enter
that opened the dialog. The page behind is
scroll-locked. The backdrop is `scrim`, a veil that dims the page and leaves it visible: ink at 40% in the
light, black at 60% in the dark, where ink is a light colour. Header, body and footer are
separated by 1px rules. When the form holds unsaved edits, every dismissal — Escape, backdrop, close
button and the form's own «Annulla» — routes through the same amber confirmation band, offering
both answers explicitly ("Scarta le modifiche" / "Continua a modificare"; in Parsec both are
pills and the second, the filled one, wears the primary action's accent ring). Every field counts: the
form is compared whole with what it held when the dialog opened. Untouched, it closes at once;
so it does while its own save is on its way, when its fields are disabled, and the band is
withdrawn when the field is put back as it was. While the band asks, Enter in a one-line field
does nothing, and neither do Enter and Space on a control the caller marks as sending or writing
(`data-sends`; in a field that sends, Enter alone). When the fields come back after a save that failed, and after «Continua a modificare», the
focus goes back to where it was: the last field that held it, the last control that sends or writes,
or a place to read from that asks for it (`data-returns`: the review of a proposal), whichever held it later; walking
to the band with Tab does not count, writing in a field on the way does. While a letter is being composed out of several keys the dialog takes none of them. A save that fails after its dialog was dismissed
is said in an error note stuck to the top of the window, never taller than 40vh, on whichever
page the person is by then: what it was about, the sentence of the failure with its reason when
the database gave one, and «Ho capito». The note lives in memory: a reload takes it away too.

In the forms of a task and of a step some fields are there only when they have something to say.
«Chi o che cosa aspetti» and «Risentire il» follow the status «In attesa»; when editing, «Iniziato
il» shows once the status is past «Da fare» or a start is stored, «Chiuso il» at «Fatto», and
«Perché si sposta» under the deadline, in its own cell, while a stored deadline is being changed.
They are fields of the form's own grid, with no box and no animation. A form that cannot be sent
says why in an error note at its top, brought into view at every attempt, because «Salva» is at the
foot of a form that can be longer than the window. The form of a log entry says it beside the field
instead, which takes the focus at every attempt.

### Verdict Block (signature)
The opening of every screen, and of a reply in the Cattura box (a `<p>` there, with no dateline), and
the component the system is named for. A tiny dateline in the label
face; then the sentence at headline or display size in `ink`, capped at the world's measure (68ch
in Verdetto, 18.5em in Erg, 30em in Fucina, 24em in Parsec), with its final full stop alone taking the judgement colour; then the
supporting paragraph at 68ch in `ink-muted`,
assembled from typed runs. A run is `text` (serif prose), `figure` (a number, duration, percentage
or tag in mono, optionally judgement-coloured) or `emphasis` (a judged *word*, serif,
judgement-coloured). The block closes with a bottom rule (`line` in Verdetto, `line-strong` in Erg; in Fucina a
`line-strong` hairline under five gold ticks, and the block is indented under a gold bracket; in
Parsec no rule but the horizon, one shallow `line-strong` arc across the window, and in a dialog a
plain `line-strong` rule)
and may carry one primary action beneath it. It is the page's `<h1>` unless something else already names the page. A `gap` is
the room of a sentence that is not being said just now, invisible and unread, so that what is below
does not move under the pointer: the settings page uses it while a choice of theme is being saved.

**Nothing read.** When the archive was never read, the block is the whole page on Oggi, Task, a task,
Timeline, Report and Insights: «Non sono riuscito a leggere i tuoi dati» with the red stop, a
paragraph saying that it does not mean there is nothing and what may be the cause, and the primary «Riprova», which while it
tries reads «Riprovo…», for at least 600ms when it fails, and keeps the focus. No note above it, no filter, no figure. When only a re-read failed the page stays as it was, under an
error note that says it may be old.

## Do's and Don'ts

### Do:
- **Do** open every screen with the verdict block: dateline, one sentence, one 68ch paragraph.
- **Do** set every duration, count, date and time that stands as data in JetBrains Mono, and mark
  it `data-numeric` so tabular figures apply.
- **Do** set every label with `cs-label` and every control, link or hint with `cs-control`, so it
  takes the world's label face.
- **Do** split a counted quantity through `countRuns()` — mono digit, serif noun — and hours through
  `hoursRuns()`.
- **Do** keep all text at `ink` or `ink-muted`; use `line` / `line-strong` for rules only.
- **Do** draw magnitude as a filled `ink` bar on a `sunken` track, or as column height.
- **Do** draw zero rather than leaving a slot blank: an em dash (—) with an `sr-only` explanation is
  this system's mark for "nothing here".
- **Do** pass `pending` to every button that fires an async write; it disables, announces
  `aria-busy`, and shows a spinner. The controls of «Storia» take `aria-disabled` instead.
- **Do** pair every status colour with its drawn glyph, so status survives greyscale.
- **Do** ship every world in light and dark: a colour token every world shares needs a value in each
  world's two blocks, and `npm run test:themes` fails when one of its list is missing.
- **Do** divide regions with 1px rules and vertical rhythm: `line` in Verdetto, `line-strong` for
  Erg's lists and verdict block and for the top rule of Fucina's lists; in Parsec `line`, and the
  `line-strong` horizon under the verdict block.
- **Do** dress a world through its tokens and the `data-cs` hooks, and keep every rule of a costume
  scoped to its world.
- **Do** draw every icon as inline SVG on `currentColor`.

### Don't:
- **Don't** add a text colour lighter than `ink-muted`, and don't add a `text-faint` token.
- **Don't** use colour to encode quantity; no heat ramps, no graduated greens.
- **Don't** set prose words in the mono face — `figure` is a number, never a word. The readouts of a row
  (a due phrase, its hours) are the exception.
- **Don't** set a label or a control in `font-mono`; that class belongs to figures and data.
- **Don't** put `accent` on a word, or fill a control or a surface with it; it marks: the active
  nav item in every world, and in Parsec also the primary action's ring, the dateline's ring, one
  dashed orbit and the two small bodies of the orbit drawing.
- **Don't** set a word in `armour` or `gold`, and don't fill anything with `bad`: in Fucina the
  first two are surfaces and marks, the third is a word, a hairline or a row marker.
- **Don't** introduce cards or nested containers; nothing gets a border *and* a fill *and* a shadow.
- **Don't** colour the primary action. It is ink, inverted; a hue there spends the judgement signal.
  Fucina's armour plate is the one exception, and it stands on the Armour Rule.
- **Don't** apply `shadow-panel` to anything but the dialog. Parsec's rings and the edge of
  Fucina's plates are lines drawn with `box-shadow`: a ring is not a shadow — zero blur.
- **Don't** repeat a figure from the verdict paragraph as a tile, counter or KPI card.
- **Don't** use slash-opacity on a colour token (`bg-panel/50`); the tokens are complete `oklch()`
  values and it silently fails.
- **Don't** round a corner in Verdetto, Erg or Fucina. Square is their form language; the focus
  ring, the pending spinner, the scrollbar thumb, Erg's sun and Fucina's gauge are the only
  exceptions. A
  plate's cut corner is not a round one. In Parsec round through its three radii and the hooks,
  and leave square what «Shapes» lists: a chart's bar never takes a round end.
- **Don't** clip a focusable element: a `clip-path` cuts its focus ring with it. Draw the cut on a
  pseudo-element behind the label, as Fucina's plates do.
- **Don't** dress the person's own words in a costume: no display face and no capitals on a task or
  step title, a description, a note or a tag.
- **Don't** put a costume's ornament under a word, and don't let a costume rule set the colour of
  one.
- **Don't** leave a focusable element without a visible focus ring.
- **Don't** add a kicker or eyebrow above a heading; the dateline is content, not a label.
