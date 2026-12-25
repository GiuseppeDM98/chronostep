# Series «compagno» — index

Planned on 2026-12-25 with the owner, at commit `0e5b4a2`. Eighteen specs, one per implementation
session, each run with `/implementa <path>`. This file holds what the specs share: the owner's
words, the decisions, the order, the contracts, the state, the rules of the series.

## The three points, in the owner's words

1. «Dare la possibilità di scegliere i temi, come in net worth tracker, poi sviluppare e spingere
   al massimo su un design a tema DUNE, prendendo ispirazione sia dai film di Villeneuve che dai
   libri.» — specs 01–04.
2. «Pensare a come poter evolvere l'app in modi diversi! Espanderla di funzionalità e soprattutto
   curarla dal punto di vista del design con impeccable.» — every spec that draws a screen; 05,
   14–18 in particular.
3. «Vorrei che quest'app sia quella dove vado quando c'è un nuovo task al lavoro, quando devo
   segnarmi qualcosa, anche quando devo dire che qualcosa è pronto, qualcosa è finito, che un task
   è stato spostato. […] integrare molto meglio l'interazione con AI. […] il mio compagno fidato
   per tutti i task lavorativi, tutte le timeline, vedere quanto dura un progetto.» — specs 06–13.

Added while planning: «mi piacerebbe vedere una specie di grafico con i punti collegati […] nel
tempo il progetto o il task con i sottotask come è andato, in quanto si è chiuso» — spec 15; and
«il pain più difficile era che dovevo avviarlo e ricordarmi di spegnerlo» (the timer) — 05, 08.

## The owner's decisions (all 2026-12-25, each asked and answered)

| # | Decision | Specs |
|---|---|---|
| D1 | The specs live in `doc/spec/compagno/`, in English | all |
| D2 | A «progetto» is sometimes a task with steps, sometimes several jobs: an **optional** level above the task | 14 |
| D3 | Things reach him four ways: a line typed on the fly, long texts pasted, screenshots, his voice | 10, 11 |
| D4 | Always a confirmation before data changes: «before → after», then Enter | 09, 10 |
| D5 | «Pronto» ≠ «finito»: ready means his part is done and he waits for someone → «In attesa», with whom and since when | 07, 09 |
| D6 | «X è finito» with open steps: the proposal closes the job and lists the open steps, ticked | 09 |
| D7 | The reason for a moved deadline is optional, taken from the sentence, never asked for | 07, 09 |
| D8 | A correction is not a slip: every change is born a move; a record can be marked «era un errore» | 07 |
| D9 | A job starts when he puts his hands on it: automatic, correctable | 07 |
| D10 | Working days, Monday–Friday, everywhere: duration, slippage, days to a deadline. Holidays and leave are not counted | 06 |
| D11 | An estimate of hours on a job; and the AI may write it | 07, 09 |
| D12 | Forecasting: counts and history from closed jobs, never a predicted end date | 13, 15, 16 |
| D13 | The AI proposes an estimate of its own, marked «stima dell'AI», editable; who gave it is kept | 07, 09 |
| D14 | Estimates on tasks **and** steps; a task shows its own or the sum of its steps' | 07, 08 |
| D15 | A waiting job past its deadline is not his lateness: it is something to chase, in amber | 07 |
| D16 | A project has a name, a description and an optional deadline; start, end, hours and state are read from its jobs; a job is in at most one project | 14 |
| D17 | The chart: form A (stepped line of closures, with deadlines, waits and moves on its axis) and form C (bars per step) under it when there are enough dated steps | 15 |
| D18 | The theme is saved on the account; light/dark/system stays per device | 01 |
| D19 | Themes: the default, one inspired by Dune, one by Iron Man, one «super futuristico spaziale» | 01–04 |
| D20 | Dune: a full costume — colours, a face for titles and verdicts, textures, ornaments; figures stay mono, AA holds, green/amber/red stay judgement; the app's words do not change | 02 |
| D21 | Themes are worlds of our own, with our own names: no trademark, logo, character or quoted line | 02–04 |
| D22 | The other two are full costumes too, each with its own spec | 03, 04 |
| D23 | Rituals: the status summary, closing the day, recurring jobs | 17, 18 |
| D24 | The hours matter little to him: the days are what he needs | 08 |
| D25 | He will not fill in time: the app must work it out | 08 |
| D26 | Quarter-hour precision; a working day of a fixed number of hours (a setting) | 08 |
| D27 | The day's hours are split in equal parts among the jobs touched that day, marked as estimated («circa»); a duration he states is taken first | 08 |
| D28 | The timer goes: «Avvia», «Stop», the session bar. Sessions already recorded stay and count as stated hours. «Passa a questo / riprendi» leaves the series | 05 |
| D29 | Order: the theme system, Dune, then the other two costumes **straight after**; then the rest | order |
| D30 | From Cattura: questions to his data; find and open without AI; his vocabulary, and the AI asks about recurring abbreviations it notices. Undo: not chosen | 10, 12, 13 |
| D31 | A job is «touched» only by work facts: a step closed or started, the job started, set waiting or closed, a work note, a sentence that says he worked on it, an explicit mark. Not by creating it, moving a deadline, editing title, priority or tags | 08 |
| D32 | One status, «In attesa»: the stored value stays `blocked`; it gains who and since, and reaches the steps | 07 |
| D33 | One model for everything, the best one in use: it stays `claude-opus-5-6` | 09 |
| D34 | Up to thirty real calls to the model per AI implementation session, on invented notes, reported in the artifact | 09–14 |
| D35 | Dune: direction 1, «Monumento» (verdict in wide thin capitals, a black slab, a sun out of frame) | 02 |
| D36 | Fucina: «più spinta» — red and gold beyond the header, more instrument | 03 |
| D37 | Parsec: «più spinta» — a nebula, orbital geometry, console labels | 04 |
| D38 | Names: Verdetto, Erg, Fucina, Parsec | 01–04 |
| D39 | Chase a waiting job on the date he gave, otherwise after three working days (a setting) | 07 |
| D40 | A Saturday or Sunday worked is a worked day with no worked-out hours | 08 |
| D41 | Recurrences: weekly on a fixed day; monthly on a fixed day (next working day if on a weekend); at month's end (last working day); quarterly (first working day); yearly (a date) | 18 |
| D42 | The box is called «Cattura», like the page | 10 |
| D43 | Dictation uses the browser's speech recognition — the audio goes to the browser's maker — with a fixed notice beside the button | 11 |

## Adopted by the planner, reversible

Each is stated in full, with its reason, in § 3 of its spec. Reversing one is the owner's word and
a line here.

| Spec | Choices |
|---|---|
| 01 | A1 `data-world` beside `data-theme` · A2 `data-theme` always stamped · A3 Verdetto is the absence of `data-world` · A4 the account wins over the device · A5 the picker on `/settings` · A6 Erg ships first as colours only · A7 the browser chrome colour from the registry |
| 02 | A8 the person's own words stay Literata, in every world · A9 the sun on Oggi and the sign-in wall only · A10 the direction is pinned: no concept round · A11 costume faces via `next/font`, not preloaded |
| 03 | A12 the primary action is an armour plate in Fucina · A13 a surface may re-map tokens inside itself · A14 the gauge on Oggi only · A15 a chamfer is a pseudo-element, never a clip on the control · A16 night gold is champagne |
| 04 | A17 Parsec rounds · A18 section numbers are CSS counters, hidden from assistive technology · A19 the sky everywhere, the orbits on Oggi and the sign-in wall · A20 Parsec's label face stays mono |
| 05 | A21 `start`/`stop` stay readable · A22 the manual entry is always a note · A23 old timer storage is cleaned at mount · A24 no rules change |
| 06 | A25 «late» and «today» stay calendar facts · A26 «giorni lavorativi» always written out · A27 a holiday is a working day |
| 07 | A28 no backfill · A29 the reason attaches to the move · A30 the waiting chip is neutral · A31 the reason is a visible optional field in forms · A32 start and close are editable by hand · A33 a job created already started records that as its first fact |
| 08 | A34 stated and attributed hours kept apart · A35 a job with stated time gets no share · A36 shares rounded down to the quarter · A37 a job's hours split equally among its steps touched · A38 hours by tag · A39 the `mark` log type · A40 PRODUCT.md principle 4 rewritten · A41 no month-against-month judgement |
| 09 | A42 the AI never deletes or renames · A43 an unsure change is a question · A44 changes lead the review · A45 «pronto» with nobody named has an empty «chi» · A46 an AI estimate leans on closed jobs and says which |
| 10 | A47 ⌘K / Ctrl+K · A48 Enter sends in the box · A49 the box loses its state when closed · A50 the search reads titles only · A51 thirty calls an hour stay |
| 11 | A52 three pictures, 1 MB each · A53 reduction keeps a screenshot legible · A54 no GIF · A55 dictation appends, never sends · A56 no picture and no audio is kept |
| 12 | A57 «recurring» = seen twice on this device · A58 sixty terms · A59 two offers at most · A60 a guess is never saved by itself |
| 13 | A61 seven measures · A62 a reply is a proposal or an answer · A63 default periods are stated · A64 an answer is not stored |
| 14 | A65 no project link in the nav · A66 deleting a project never deletes a job · A67 a project is closed when all its jobs are · A68 no steps, notes or estimate of its own · A69 the AI never moves a job between projects |
| 15 | A70 the time axis is the calendar · A71 undated closures are a baseline · A72 no chart library · A73 two closures for the line, four dated items for the bars · A74 the chart lives on a job's page |
| 16 | A75 a window of two weeks back and six ahead · A76 «fermo» = five working days without a trace · A77 five cases before a usual duration · A78 «Timeline» becomes «Registro» · A79 recently closed jobs stay on the line |
| 17 | A80 the status text speaks of the work, not of him · A81 it starts from Monday · A82 closing the day is never required · A83 hours stated at the close are a note · A84 «first thing tomorrow» is said once |
| 18 | A85 an occurrence is created when the app is opened · A86 weekly means a working day · A87 a yearly date moves off a weekend · A88 editing a routine changes what is to come · A89 the occurrence's title · A90 Cattura does not touch routines |

## Order and dependencies

```
01 theme system ─► 02 Erg ─► 03 Fucina ─► 04 Parsec          (D29: themes first)
05 timer removal ─► 06 working days ─► 07 dated facts ─► 08 worked days
08 ─► 09 Cattura changes ─► 10 the box ─► 11 inputs
                                  10 ─► 12 vocabulary
                            09,10 ─► 13 questions
07,08,09,13 ─► 14 projects ─► 15 progress chart ─► 16 jobs line ─► 17 rituals
06,07,08 ─► 18 recurring
```

Run them in number order. Two orders may be swapped without harm: 11 and 12; 17 and 18.
The themes (01–04) and the rest (05–18) do not depend on each other, but D29 puts the themes
first, and rule R4 then applies from 05 on.

## Shared contracts

A contract is named here once; a spec that uses it writes the same name, signature and file.

| # | Contract | File | Introduced | Used by |
|---|---|---|---|---|
| K1 | `WORLDS`, `WorldId`, `DEFAULT_WORLD`, `WORLD_META`, `readWorld(value): WorldId`, `APPEARANCE_BOOTSTRAP` | `src/lib/worlds.ts` | 01 | 02, 03, 04 |
| K2 | The token names every world defines in both modes: `--ground --panel --sunken --line --line-strong --ink --ink-muted --good --good-field --warn --warn-field --bad --bad-field --inverse-ground --inverse-ink --focus --accent --shadow-panel`. World-private tokens (`--armour*`, `--gold`, `--radius-*`) are declared only by their world | `src/app/globals.css` | 01 (private: 03, 04) | every spec that draws |
| K3 | Component classes `cs-verdict`, `cs-label`, `cs-control`, `cs-ornament`; hooks `data-cs="header|wordmark|nav|verdict|dateline|section|rows|marker|auth|dialog|title|button|field|note"`, `data-size`, `data-variant`, `data-ornament`. **A label is never `font-mono`; a figure always is** | `globals.css`, components | 01 (ornament: 03) | every spec that draws |
| K4 | `UserSettings { userId; world?; remindAfterDays?; workdayMinutes?; vocabulary?; mutedTerms?; updatedAt }`; `useSettings(): SettingsStore`; collection `userSettings/{uid}` | `src/lib/types.ts`, `src/hooks/useSettings.tsx` | 01 | 07, 08, 12 |
| K5 | `Course { startedOn?; closedOn?; waitingFor?; waitingSince?; remindOn?; estimateMinutes?; estimateBy? }` on `Task` and `Step`; `StepStatus` gains `blocked`; the label of `blocked` is «In attesa» | `src/lib/types.ts` | 07 | 08, 09, 13–18 |
| K6 | `Change { id; userId; taskId; stepId?; field; from; to; at; day; reason?; correction?; via }`; collection `changes`; only `correction` may be updated | `src/lib/types.ts`, `firestore.rules` | 07 | 08, 09, 13, 15, 17 |
| K7 | `deriveFacts(before, patch, context): FactEffects`; `readHistory(course, changes, today): HistoryReading`; `isDueToChase(course, today, remindAfterDays)`; in the store, `writeWithFacts(db, userId, target, patch, other, context)` — **the only way a status, a deadline or an estimate is written** | `src/lib/facts.ts`, `src/hooks/useTaskStore.tsx` | 07 | 09, 13, 15, 18 |
| K8 | `WorkFact`; `collectWorkFacts(workLogs, changes)` | `src/lib/worked.ts` | 08 | 13, 16, 17 |
| K9 | `Hours { stated; attributed }`; `Worked { byDay; byTask; byStep; uncovered }`; `buildWorked(facts, workLogs, logDurations, workdayMinutes)`; `workedInScope(worked, inScope)`; `formatHours(hours)`; `useWorked()` — **no page computes an hour total another way** | `src/lib/worked.ts`, `src/hooks/useWorked.ts` | 08 | 09, 13, 14, 16, 17, 18 |
| K10 | `isWorkday`, `workdaysBetween(from, to)`, `workdaysSpan(from, to)`, `addWorkdays(day, n)`, `workdayOnOrAfter`, `workdayOnOrBefore`, `readDue(due, today): DueReading`, `describeDue(due, today)` | `src/lib/workdays.ts` | 06 | 07, 08, 13–18 |
| K11 | `TaskStoreSnapshot` grows by one member per spec that adds a collection: `changes` (07), `projects` (14), `lastClose` (17), `routines` (18). Every member is read from the server and belongs to the account it was read for | `src/hooks/useTaskStore.tsx` | 07 | 14, 17, 18 |
| K12 | `CapturePlan { summary; changes; tasks; additions; logs; unclear }` (+ `projects` in 14); `CaptureChangeDraft`; `normalizeCapturePlan(raw, context, today)`; `CaptureContextPayload` (+ `closed` 09, `focusTaskId` 10, `vocabulary` 12); `buildCapturePayload(tasks, steps, workLogs, worked, …)`; the reply's extra members `terms` (12), `query` (13) | `src/lib/aiCapture.ts`, `src/lib/aiPrompt.ts` | 09 | 10–14 |

Rules shared by more than one spec: `taskOwnedAfter(taskId)` (07; steps use it from 18),
`projectOwnedAfter(projectId)` (14), `validSettings(data)` (01; extended by 07, 08, 12).

## State

| Spec | Size | Model · effort | Status | Production step that remains after the merge |
|---|---|---|---|---|
| [01 theme system](./01-theme-system.md) | L | Opus · medium | to do | Owner: `firebase deploy --only firestore:rules` **before** the merge |
| [02 Erg](./02-erg.md) | M | Fable · medium | to do | — |
| [03 Fucina](./03-fucina.md) | M | Fable · medium | to do | — |
| [04 Parsec](./04-parsec.md) | M | Fable · medium | to do | — |
| [05 timer removal](./05-timer-removal.md) | M | Opus · medium | to do | Owner: stop any session running on the live site before the merge |
| [06 working days](./06-working-days.md) | M | Opus · medium | to do | — |
| [07 dated facts](./07-facts.md) | L | Opus · medium | to do | Owner: rules **before** the merge |
| [08 worked days](./08-worked-days.md) | L | Opus · medium | to do | Owner: rules before the merge |
| [09 Cattura changes](./09-capture-changes.md) | L | Opus · high | to do | Owner: the first real sentence on the live site |
| [10 the box](./10-capture-box.md) | L | Opus · medium | to do | — |
| [11 inputs](./11-capture-inputs.md) | M | Opus · medium | to do | Owner, **in the session**: one sentence dictated with a real microphone |
| [12 vocabulary](./12-vocabulary.md) | M | Opus · medium | to do | Owner: rules before the merge |
| [13 questions](./13-ask.md) | L | Opus · medium | to do | — |
| [14 projects](./14-projects.md) | L | Opus · medium | to do | Owner: rules before the merge |
| [15 progress chart](./15-progress-chart.md) | L | Fable · medium | to do | — |
| [16 jobs line](./16-jobs-line.md) | L | Fable · medium | to do | — |
| [17 rituals](./17-rituals.md) | L | Opus · medium | to do | Owner: rules before the merge |
| [18 recurring](./18-recurring.md) | L | Opus · medium | to do | Owner: rules before the merge |

When a spec is implemented its row leaves this table in the same commit; a production step that
is still to do stays here, alone, until it is done.

## Rules of the series

- **R1 · One spec, one session, one branch, one commit**, with `/implementa <path>`. The session
  implements, verifies, has the work read independently, moves what stays true into the guides
  and **deletes its spec in the same commit**. No spec asks that an earlier one be «retired»: it
  asks that it be merged.
- **R2 · The labels of this series do not enter the code.** `D12`, `A34`, `K9`, `C3`, `R4` and
  the spec numbers belong to these documents; a comment in `src/` says why in its own words.
- **R3 · A spec is followed, not decided.** A doubt it leaves open is a defect of the spec: the
  session stops and asks the owner, and the answer is written here as a decision before the code.
- **R4 · Every screen a spec adds or changes is captured in every world that exists when it is
  implemented**, light and dark — at least its first viewport in each, and in full in Verdetto.
  A world that the change breaks blocks the commit like any anomaly.
- **R5 · Every spec that draws runs with the `impeccable` skill**: the craft floor before the
  first UI edit, the detector once on the changed files, the finish reviewer with the captures,
  the documenter for DESIGN.md told **merge**. Specs 02–04 pin their direction; the others extend
  the established world and run no concept round.
- **R6 · Nothing of the owner's real work in a tracked file**: notes sent to the model in a
  session, seeds, fixtures, test pictures and example sentences are invented (WORKFLOW.md rule 6).
- **R7 · A rules change is deployed by the owner before the merge** unless its spec says the
  order does not matter, and is verified on the live project with a harmless `update`, repeated
  until the answer is stable — never with a delete (AGENTS.md → Tooling traps).
- **R8 · The assets of this folder are temporary.** `assets/worlds-mock.html` is deleted by spec
  04, `assets/progress-sketches.svg` by spec 15.
- **R9 · The session that implements the last spec left deletes this index and the folder**, and
  says in CLAUDE.md that the series is complete.

## Read before the first implementation

`/pianifica rileggi doc/spec/compagno` in a new session: whoever wrote these specs cannot refute
them with fresh eyes.
