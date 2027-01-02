# Series «compagno» — index

Planned on 2026-12-25 with the owner, at commit `0e5b4a2`, and re-read the same day against the
code, before the first implementation. Nineteen specs, one per implementation session, each run
with `/implementa <path>`. This file holds what the specs share: the owner's words, the
decisions, the order, the contracts, the state, the rules of the series.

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
| D34 | Up to thirty real calls to the model per AI implementation session, on invented notes, reported in the artifact | 09–13, 19 |
| D35 | Dune: direction 1, «Monumento» (verdict in wide thin capitals, a black slab, a sun out of frame) | 02 |
| D36 | Fucina: «più spinta» — red and gold beyond the header, more instrument | 03 |
| D37 | Parsec: «più spinta» — a nebula, orbital geometry, console labels | 04 |
| D38 | Names: Verdetto, Erg, Fucina, Parsec | 01–04 |
| D39 | Chase a waiting job on the date he gave, otherwise after three working days (a setting) | 07 |
| D40 | A Saturday or Sunday worked is a worked day with no worked-out hours | 08 |
| D41 | Recurrences: weekly on a fixed day; monthly on a fixed day (next working day if on a weekend); at month's end (last working day); quarterly (first working day); yearly (a date) | 18 |
| D42 | The box is called «Cattura», like the page | 10 |
| D43 | Dictation uses the browser's speech recognition — the audio goes to the browser's maker — with a fixed notice beside the button | 11 |

Asked and answered in the re-reading of the series, 2026-12-25:

| # | Decision | Specs |
|---|---|---|
| D44 | The real calls of D34 are made by the session: it restarts `next dev` without the fake key, so that Next reads the key from `.env` and the agent never opens it, and stops it right after; every other phase runs on the fake key. WORKFLOW.md § 3 gains the exception, written by spec 09 | 09–13, 19 |
| D45 | The header always has two rows: brand and controls above, the navigation on a row of its own, which scrolls sideways when it does not fit (below 640px the row above breaks once: A124e) | 01, 10, 16 |
| D46 | A step that leaves «Da fare», or changes status once past it, gives its task a start date when the task is still «Da fare» and has none; the task's status does not change. Restated on 2027-01-01: the date is that of the first of its steps, and there is none when one of them was under way, or done, with no date | 07 |
| D47 | Every hour figure is read to the quarter hour, stated ones and single entries included (72 minutes read «1h 15m»); a total rounds the sum of its minutes, so rows and total may differ | 08 |
| D48 | «Mandato»: done when the task was the sending itself; otherwise «In attesa» of whoever received it | 09 |
| D49 | A project's moved deadline is kept in its history, like a task's | 14, 15 |
| D50 | Oggi shows a project's deadline among what is due or late | 14 |
| D51 | The app's word is «task», everywhere: no Italian sentence calls a task «lavoro». «Giorni di lavoro», «giorni lavorativi» and the settings section «Lavoro» stay | every spec that writes Italian |
| D52 | A recurring task's new occurrence is created even when the one before is still open, and says so | 18 |
| D53 | The completion cascade never closes a task or a parent step that is «In attesa», and runs only when a step was just set to «Fatto» | 07, 09 |
| D54 | Today's worked-out hours do not enter Oggi's week sentence until the day is over; the day already counts as a worked day, and the day's close shows them | 08, 17 |
| D55 | The page of spec 16 is «Nel tempo» in the navigation: Oggi · Task · Nel tempo · Registro · Report · Insights · Cattura | 16 |
| D56 | Spec 14 is cut in two: 14 keeps the data, every rule, the store, the page, the list, Oggi and the history of a project's deadline; a new spec 19 brings projects into Cattura and into the questions, after 18 | 14, 19 |
| D57 | A move told to Cattura in days, with no date («slitta di cinque giorni»), is counted in working days; the proposal shows the day that comes out | 09 |
| D58 | «Punto della situazione» names only what moved in the period: a task still «Da fare», late and untouched, is said by Oggi and «Nel tempo», not by the text he sends | 17 |
| D59 | A waiting task that has «Risentire il» is chased from that date, also when its deadline has passed; without one, from the first of its due date and the Nth working day of waiting | 07 |

Asked on the test page of 08 and answered, 2027-01-02:

| # | Decision | Specs |
|---|---|---|
| D60 | In the paragraph of Insights the month before comes last: named before it, «il giorno più affollato è stato il 1» reads as a day of that month | 08 |
| D61 | The sign-in screen says «Un diario operativo: task, step annidati e i giorni di lavoro che ci hai messo.»: hours that are mostly worked out are not «il tempo che ci hai messo davvero» | 08 |
| D62 | Insights names «Il tag con più ore», no longer «Il grosso è andato su»: the heaviest tag is often not most of the hours. | 08 |

## Adopted by the planner, reversible

Each is stated in full, with its reason, in § 3 of its spec, and, once that is implemented and
deleted, in its guide or in `git log -- doc/spec/compagno/`. Reversing one is the owner's word and
a line here. A1–A90 were adopted while planning; A91 on, in the re-reading of 2026-12-25, mostly
where a spec was silent about a case.

| Spec | Choices |
|---|---|
| 01 | A1 `data-world` beside `data-theme` · A2 `data-theme` always stamped · A3 Verdetto is the absence of `data-world` · A4 the account wins over the device, once per successful read · A5 the picker on `/settings` · A6 Erg ships first as colours only · A7 the browser chrome colour from the registry · A91 below 640px «Impostazioni» is an icon · A91a `/settings` says where the theme is kept, in five ways · A92 a save that has waited twenty seconds says so · A93 the device remembers whose world it holds · A94 the person's own words that are mono today stay mono |
| 02 | A8 the person's own words never take a costume's face or its capitals · A9 the sun on Oggi and the sign-in wall only · A10 the direction is pinned: no concept round · A11 costume faces via `next/font`, not preloaded; the fallback `next/font` generates is kept out by naming the face in the stylesheet (A173) · A95 from 1200px the home verdict is at least 22.5rem tall · A96 a sentence of the app that quotes a word of the person's dresses it like itself · A96a the strong rules reach every ruled list · A96b below 768px the header keeps Verdetto's tracking, and its links stand closer · adopted while implementing (2026-12-30; in full in `doc/guide/temi.md`, «A costume» and «Erg»): A173 the stylesheet names a costume's face by its family and does not read the variable of `next/font` · A174 Erg's labels are 0.75rem from 640px; below it 0.6875rem at half the tracking, with controls untracked; the label buttons of a row have half the tracking at every width · A175 on a screen of ordinary density small labels and controls take a 0.03em stroke of their own colour; the verdict's full stop takes 0.13em everywhere · A176 an ornament that runs past the window is cut by the app's root, never by a clip on `<html>` and `<body>` · A177 the tags under a decision on Oggi are set as data, in every world: `NextDecision.tags`, the first two drawn by `TagList` · A178 below 640px the controls of a step row take a line of their own and «Modifica», «Elimina» keep their own width, going to a second line when they do not fit; their fixed box holds from 640px · A179 below 640px «Modifica», «Elimina» of a step row and of a work-log entry are always shown; from 640px on hover or focus (owner, 2026-12-30) |
| 03 | (in full in `doc/guide/temi.md`, «A costume» and «Fucina») A12 the primary action is an armour plate in Fucina · A13 a surface may re-map tokens inside itself, its own surfaces included · A14 the gauge on Oggi only · A15 a chamfer is a pseudo-element, never a clip on the control · A16 night gold is champagne · A97 the two bare buttons of the unsaved-edits band stay rectangles · A97a from 1100px the home verdict is at least 21rem tall · A97b notes stay square · adopted while implementing (2026-12-30): A180 below 640px the nav links stand closer, so the last shows whole at 390 · A181 a plate's edge runs along its two cut corners, which the mock left open · A182 a due date set as data in a task's dateline keeps 0.75rem · A183 inside the header selected text is `armour-ink` on `armour-line` · A184 a long tag in a verdict breaks · A185 in forced colours the verdict gets a real border back · asked of the owner on the test page (2026-12-30): A186 the gauge has no thick arc and no hand, nothing that points at a value · A187 a dialog opens with the focus on the field that asks for it with `autoFocus`, in every world, and a held Enter counts once there |
| 04 | (in full in `doc/guide/temi.md`, «Parsec» and «Lessons a costume leaves») A17 Parsec rounds, a control's radius being 1.25rem · A18 section numbers are CSS counters, hidden from assistive technology · A19 the sky everywhere, the orbits on Oggi from 1100px and on the sign-in wall from 1360px · A20 Parsec's label face stays mono · A98 a control drawn outside the shared components carries `data-cs="compact"` · A99 a day of the register is `data-cs="day"`, not a section · A99a the calendar's cells and the picker's cards stay square · A99b from 1100px the home verdict is at least 19rem tall · asked of the owner while implementing (2026-12-31): A188 the orbits and the horizon follow the mock's composition, measured from the window and not from the verdict block: the orbits half out of frame and behind the header, the horizon one shallow arc with no end curling into view · A189 the stars are eighteen points in the two margins beside the column, never behind the text, so a window without margins has none (owner, 2026-12-31, after first keeping them over the whole page) · A190 «Continua a modificare» in a dialog's unsaved-edits band wears the primary action's ring · adopted while implementing (2026-12-31): A195 a section headed by a date is `day` and takes no number, the month over the calendar of Insights as a day of Timeline (the owner left the remedy to the session) · A191 the root clips sideways only from 1100px, so below it the horizon is a masked curve that stops a scrollbar's width short of the window · A192 a dialog's panel is `overflow: auto`, so that a very low window still reaches its foot · A193 the gap of a marker's ring follows the row's wash under the pointer · A194 in forced colours the verdict block gets its bottom rule back |
| 05 | (in full in AGENTS.md, «Data model», and in the code) A21 `start`/`stop` stay readable · A22 the manual entry is always a note · A23 old timer storage is cleaned at mount, and those lines stay · A24 no rules change · A100 the log list stays as it is · A101 the empty log names the control that fills it · A102 the empty Insights asks for hours, not sessions |
| 06 | (in full in `doc/guide/giorni.md`) A25 «late» and «today» stay calendar facts · A26 «giorni lavorativi» always written out · A27 a holiday is a working day · A103 «giorni lavorativi» is a distance, «giorni di lavoro» the days he worked · A103a a row's due phrase stays one mono readout · A103b the decision rows of Oggi go side by side from 1024px · adopted while implementing (2027-01-01): A196 `workdaysBetween` multiplies whole weeks and walks only the rest · A197 a due date that cannot be placed, an unreadable one or a year of five digits, has no colour and no distance (`dueDayOf`) · A198 in «Nelle prossime tre settimane» a title has a floor of 8rem, and on a narrow phone the phrase goes under it · asked of the owner on the test page (2027-01-01), who left the remedy to the session: A199 «Da qui si riparte» goes from the oldest deadline and a click shows what did not fit · A200 the quiet list is «Il resto», holds nothing late or due today nor anything the decisions show, puts first what is due within five working days, a step's deadline included, and shows the date · A201 «senza fretta» is not said with a deadline by the next working day · A202 the two breakdowns of Insights say «ore di sempre» |
| 07 | (most of it in full in `doc/guide/fatti.md`; A30, A31, A107, A108, A111a, A111b and A111c in the code) A28 no backfill · A29 the reason attaches to the move · A30 the waiting chip is neutral · A31 the reason is a visible optional field in forms · A32 start and close are editable by hand · A33 creating records status, deadline and estimate as first facts · A104 back to «Da fare» on the day it started clears the start · A105 with no «Risentire il», a waiting task is chased from its due date or after the working days of the setting · A106 a step «In attesa» is not «il prossimo» · A107 «Nuovo task» has the waiting fields and the estimate · A108 «Iniziato il» and «Chiuso il» show even when empty; inverted or future dates are refused · A109 every row of «Storia» can be marked «Era un errore» · A110 what is to be chased has its own five rows on Oggi · A111 changing whom one waits for is the same wait · A111a a step's row says whom it waits for and since when · A111b «Non è ancora partito.» is not said of a task that has a start · A111c «Stima (ore)» is a text field · A111d «in attesa di» contracts with a leading article · A111e a task born «Fatto» has a close and no start · A111f a waiting thing whose deadline has come while he asked not to hear of it yet is said in Oggi's paragraph, not in its headline · adopted while implementing (2027-01-01): A203 what the cascade closes while it is still «Da fare» gets a close and no start (restated by A213) · A204 the cascade's day is the last day one of the pieces closed · A205 the day given beside a status («Chiuso il»; «Iniziato il» from «Da fare» to «In corso») dates that record alone · A206 a dialog sends only what was touched, status and deadline included · A207 a start given by hand to a step is the one its task takes · A208 a line under the list says how many things to chase were left out · A209 an article with the phone's capital is still an article · asked of the owner on the test page (2027-01-01), who left the remedy to the session: A210 a closed task is not measured against today; how far from its deadline it closed is said by spec 15, of a task with a chart, and by nothing before · A211 a task's start is that of the first of its steps when it is given, and is left empty when one was past «Da fare» with no date, also when the task itself is moved · adopted with those two: A212 «Non è ancora partito.» is said only of a task «Da fare» with no start and no step past «Da fare» · A213 a start, also one typed by hand, later than the day its steps close it gives way to the earliest start of theirs, or to none when one is not known (A108 stays for a close stated by hand); a parent step still «Da fare» closed by its steps takes their earliest start (restates A203) |
| 08 | (most of it in full in `doc/guide/tempo.md`; A40 in PRODUCT.md, A114 and A217 in DESIGN.md, A117a, A218 and A219 in the code) A34 stated and attributed hours kept apart · A35 a job with stated time gets no share · A36 shares rounded down to the quarter · A37 a job's hours split equally among its steps touched · A38 hours by tag, a job with two tags counting in full under each · A39 the `mark` log type · A40 PRODUCT.md principle 4 rewritten: stated hours are his word, shown to the quarter like the rest · A41 no month-against-month judgement · A112 a step set «In attesa» counts as work · A113 a `start` alone is not a fact · A114 the register shows every worked day · A115 the length of the working day applies to the whole history · A116 a duration typed by hand goes from 1 minute to 12 hours · A117 in the six months of Insights the bar is the worked days · A117a the empty Insights asks for a worked day · adopted while implementing (2027-01-02): A214 a task is over its estimate only when the two figures read differ · A215 a note of Cattura dated after today holds «Scrivi in archivio» · A216 before the settings are read a dash says «ore non ancora lette», never «nessuna ora» · A217 the hours of a row, «circa» included, are one mono readout · A218 a row of the Report shows the tags its filter goes by: the task's and those of its days in view, the filtered one first; `buildTaskTagSummary`, which ranked those of the entries, is gone · A219 in the paragraph of Insights the tags level at the top, as they are read, are named together up to three; with more, the sentence is not there |
| 09 | (most of it in full in `doc/guide/cattura.md`, A44 in the order of the review, A119–A120e in the code) A42 the AI never deletes or renames · A43 an unsure change is a question · A44 changes lead the review · A45 «pronto» with nobody named has an empty «chi» · A46 an AI estimate leans on closed jobs and says which · A118 a row is written only over the state it showed · A119 a step set to «Fatto» with open steps below it lists them, ticked · A120 a new task the notes date carries that day · A120a a step is spoken for once · A120b the cascade does not enter a job whose own status the same proposal changes · A120c a change of status is not also a log entry · A120d a step «In attesa» is one of the open steps a closing lists · A120e a move told in days comes back from the model as a number, and the app counts the date · adopted while implementing (2027-01-02): A220 the changes of a proposal are written in an order: what moves no status, then steps, then tasks, so that no row is refused for what another has done · A221 a task takes its start after all the rows of a proposal · A222 the cascade does not close a parent step whose own status the same proposal changes: A120b, for a step · A223 a step whose row says whom it waits for, or when to chase, is spoken for as if it had a status: it stays out of the steps its task closes, and open (widens A120a and A120d) · A224 nothing closes above a step that the same proposal opens again · A225 in the review an estimate that is not a quarter of an hour is refused, not rounded as in the dialogs · A226 a row edited back to what is stored is unticked and locked, its fields live · A227 a priority proposed where there was none can be refused alone, with «Nessuna» · A228 the things changed are counted once each, also when a step has its own row and closes with its task · asked of the owner (2027-01-02): A229 a row not written says «è cambiato nel frattempo: guardalo e cambialo a mano», in place of «rileggi le note»: read again, the same notes can propose again the hours already written · from the reading of the branch (2027-01-02): A230 a status the person refused stays as it was, of a step or of the task, whatever it was and however refused, also when everything below it closes, unless another kept row lists it, ticked: A120b covers what the proposal changes, this what was refused · A231 a task does not close by itself when a step to add that is not «Fatto», or a change to another status, was not written; nor does a step that a failure says stays open · A232 in a reply a new deadline wins over `clearDueDate` |
| 10 | (most of it in full in `doc/guide/cattura.md`, «One flow, two screens»; A48, A51, A123, A124d in the code, A124e in DESIGN.md) A47 ⌘K / Ctrl+K · A48 Enter sends in the box · A49 the box loses its state when closed · A50 the search reads titles only · A51 thirty calls an hour stay · A121 on `/capture` the key and the button put the caret in the notes field · A122 the open task is meant only by «questo» or a verb with no object · A123 one line in the box says what is sent · A124 the field is emptied only when everything was written · A124a closing the box while it reads cancels the request · A124b «Scrivi in archivio» ignores a held key and the first half second · A124c «Nessun task con queste parole.» only where the AI is not available · A124d on a phone Enter sends too · A124e below 640px the header's top row breaks once, after «Cattura» · adopted while implementing (2027-01-02): A233 the half second holds clicks too, starts again at every letter typed, and covers every button of the foot, also when questions or the outcome of a write confirmed there arrive, or the dialog gives the focus back (widens A124b) · A234 a proposal held by something to correct gives the focus to the review, not to «Torna alla frase», which would throw it away · A235 nothing is sent while the archive could not be read, from the box or from the page (owner, 2027-01-02, asked on the test page) · A236 while the unsaved-edits band asks, Enter and Space do nothing on a control that sends or writes, and «Continua a modificare» goes back to the last control of that kind, field or review that held the focus · A237 the second click of a double click that opens a dialog does nothing in it · A238 in Parsec a verdict in a dialog closes with a rule · A239 under 640px wide and 30rem tall a dialog scrolls whole · A240 while a letter is being composed out of several keys a dialog takes none, Escape included · A241 while a line is read again the box holds «Torna alla frase» too · A242 with results under a text with no line break the hint adds «Freccia giù per scegliere» (owner, 2027-01-02, asked on the test page), and with one highlighted it says «Invio per aprire» |
| 11 | A52 three pictures, 1 MB each · A53 reduction keeps a screenshot legible · A54 no GIF · A55 dictation appends, never sends · A56 ChronoStep never keeps audio or pictures · A125 with text on the clipboard, only the text is pasted · A126 reading waits for the dictation to stop · A127 pictures stay as long as the text they go with · A128 a strip too long to be read is refused, not shrunk · A129 the two buttons follow the field · A130 of several files, the first that fit are attached · A130a dictated words are never cut · A130b with pictures attached, the timeout sentence names them |
| 12 | A57 «recurring» = met twice on this device · A58 sixty terms · A59 two offers at most · A60 a guess is never saved by itself · A131 with the settings unread a request leaves without the vocabulary and says so · A132 an abbreviation he explained in an answer is offered at once · A133 a full list refuses and never drops · A134 an abbreviation read only in a picture is not offered · A135 «Come parli» is read-only for the demo account · A136 the offers outlive the proposal · A137 twice means in two different notes · A137a «Chiedimelo di nuovo» acts at once · A137b Enter in an offer's field adds the term · A137c the fallback when the API refuses the grown schema |
| 13 | A61 seven measures · A62 a reply is a proposal or an answer · A63 default periods are stated; what is due starts from what is already late · A64 an answer is not stored · A138 a duration answers only about tasks the question names · A139 a named task and no period means its whole history · A140 «Un'altra domanda» keeps the text and selects it · A141 what is open or waiting is read today · A141a what nobody recorded is said, not filled in · A141b the archive the model sees says whom a step waits for · A141c what was told and could not be read is not replaced by an answer |
| 14 | A65 no project link in the nav · A66 deleting a project never deletes a job · A67 a project is closed when it has at least one job and all its jobs are closed · A68 no steps, notes or estimate of its own; the one history it keeps is its deadline's · A142 an empty project's row stays under every filter · A144 on Oggi, a project past its deadline that only waits on others has a sentence of its own · A145 a project's estimate is held only against the hours of the jobs that have one · A147 «Task» is the active nav entry on a project's page · A147a with a project and no task, the list says «Non c'è ancora nessun task.» |
| 15 | A70 the time axis is the calendar · A71 undated closures are a baseline · A72 no chart library · A73 two dated closures for the line, four started items for the bars · A74 the chart lives on a job's page and on a project's · A148 a closed job without two dated closures has no section · A149 «Andamento» runs the full width, under the description · A150 a bar's title stands above its bar · A151 a wait is hatched · A152 the sentence never repeats the verdict · A153 the dashed line is «in tutto» · A153a only a current deadline has a past · A153b every step at every level is an item · A153c the points are one Tab stop and the bars another · A153d the chart is at most 720px wide |
| 16 | A75 a window of nine weeks: this one, two before, six after · A76 five working days without a worked day put a job under «Senza tracce» · A77 five cases before a usual duration · A78 «Timeline» becomes «Registro» in the nav, its route unchanged · A79 recently closed jobs stay on the line · A154 a week is crowded from three deadlines · A155 late projects, late steps and jobs to chase have their own rule in the verdict · A156 the drawing's odd cases · A157 the line turns into words below 768px · A158 one Tab stop per row · A158a a usual duration includes the days spent waiting · A158b a job «In corso» with no start is counted in one sentence |
| 17 | A80 the status text speaks of the work, not of him · A81 it starts from Monday; on a Monday, from the one before · A82 closing the day is never required · A83 hours stated at the close are a note «Chiusura di giornata» · A84 «first thing tomorrow» is repeated until a day has been worked · A159 «uncovered» is a gap he can fill · A160 a close is remembered for ten calendar days · A161 the close page belongs to the day it was opened on · A162 the pasted text explains itself · A163 a closed day is read-only until «Riapri» · A163a a stated duration is added, never replaced · A163b with no task Oggi shows neither button · A163c the status text speaks of jobs, not of steps · A163d a job «In corso» or «In attesa» is in the text even when nothing touched it in the period |
| 18 | A85 an occurrence is created when the app is opened · A86 weekly means a working day · A87 a yearly date moves off a weekend · A88 editing a routine changes what is to come · A89 the occurrence's title · A90 Cattura does not touch routines · A164 a routine created or resumed on a day of its cadence creates that day's occurrence · A165 three closed occurrences are enough to say what the others took · A166 occurrences stay out of the usual durations by tag · A167 «settimana del» names the Monday · A168 a recurrence told to Cattura becomes one job · A169 a changed cadence counts from the day after · A170 a new routine's dialog opens on «settimana», «lunedì» · A170a what could not be created is also said above «Ricorrenti» |
| 19 | A69 the AI never moves a job between projects; it can file one that has none · A143 a proposed project left with no job is not written · A146 «che cosa scade» lists projects' deadlines too · A147b a reply that proposes only projects proposes nothing · A147c when a question names both tasks and a project, the tasks win · A147d a question about a project is a question about named tasks |
| index | A171 the order of every page that several specs add to («Page order», below) · A172 the route of «Nel tempo» is `/over-time`; the modules stay `jobs.ts` and `JobLine` |

## Order and dependencies

```
01 theme system ─► 02 Erg ─► 03 Fucina ─► 04 Parsec          (D29: themes first)
05 timer removal ─► 06 working days ─► 07 dated facts ─► 08 worked days
06,07,08 ─► 09 Cattura changes ─► 10 the box ─► 11 inputs
                            01,07,10 ─► 12 vocabulary
                   06,07,08,09,10,12 ─► 13 questions
06,07,08 ─► 14 projects ─► 15 progress chart ─► 16 over time ─► 17 rituals
                                         13 ─► 16      10 ─► 17
06,07,08,16 ─► 18 recurring
09,10,12,13,14 ─► 19 projects in Cattura
```

Run them in number order. Two orders may be swapped without harm: 11 and 12; 17 and 18. A spec
that names its «before» says «on the merge of the spec implemented before this one», never a
number, so that a swap does not make it false.
The themes (01–04) and the rest (05–19) do not depend on each other in their logic, but D29 puts
the themes first: the two-row header of D45 is built by 01, the settings store of K4 too, and
rule R4 then applies from 05 on.

`npm test` at the end of the series, in this order: `test:dates` (with `workdays`) →
`test:insights` → `test:verdicts` → `test:themes` → `test:facts` → `test:worked` → `test:search`
→ `test:ask` → `test:projects` → `test:progress` → `test:jobs` → `test:status` → `test:routines`
→ `test:capture` → `test:rules`. A spec that adds a suite places it by this list.

## Shared contracts

A contract is named here once; a spec that uses it writes the same name, signature and file. The
full signature, with its types, is in § 4 of the spec that introduces it, or, once that is implemented and
deleted, in the file of the column «File».

| # | Contract | File | Introduced | Used by |
|---|---|---|---|---|
| K1 | `WORLDS`, `WorldId`, `DEFAULT_WORLD`, `WORLD_META`, `readWorld(value): WorldId`, `APPEARANCE_BOOTSTRAP`, `readDeviceWorld(read, thisTab): DeviceWorld`, `worldAfterRead(input): WorldId`, `whereWorldIsKept(input): WorldKept` | `src/lib/worlds.ts` | 01 | 02, 03, 04 |
| K2 | The token names every world defines in both modes: `--ground --panel --sunken --line --line-strong --ink --ink-muted --good --good-field --warn --warn-field --bad --bad-field --inverse-ground --inverse-ink --focus --accent --shadow-panel --scrim`. World-private tokens are declared only by their world: Fucina `--armour --armour-ink --armour-muted --armour-line --armour-sunken --gold --chamfer --notch`; Parsec `--radius-control --radius-field --radius-panel --ring-gap` | `src/app/globals.css` | 01 (private: 03, 04) | every spec that draws |
| K3 | Component classes `cs-verdict`, `cs-label`, `cs-control`, `cs-ornament` (03); hooks `data-cs="header|wordmark|nav|verdict|dateline|section|rows|marker|auth|dialog|title|button|field|note"`, `compact` and `day` (04), `data-size`, `data-variant`, `data-ornament`, `data-part` (`stop`, the verdict's full stop, from 02; an ornament's parts, `lit` and `body`, from 04); `WorldOrnament` (03), whose rules name the place as well as the drawing. **A label is never `font-mono`; a figure set as data always is** (a date or a number written into a label or into the verdict takes that sentence's face). Words over a list take `cs-label`; hints and keys take `cs-control`; a sentence takes `font-prose`; only the figure or the date inside them is `font-mono`. The person's own words never take a costume's face or its capitals (A8, A94). A `section` is numbered in Parsec and ticked in Fucina: the hook goes only on a block whose heading is a visible `h2.cs-label` (a block headed by a date, a day of the register or the month of the Insights calendar, is `day`), or the count skips a number. A `marker` carries its judgement colour as text beside its fill (`bg-bad text-bad`): Parsec rings it in `currentColor`. The filled one of two bare buttons carries `data-variant="primary"` beside `compact` | `globals.css`, components | 01 (ornament: 03; `compact`, `day`: 04) | every spec that draws |
| K4 | `UserSettings { userId; world?; remindAfterDays?; workdayMinutes?; vocabulary?; mutedTerms?; updatedAt }`; `useSettings(): SettingsStore` — `settings`, `isLoaded`, `loadError`, `canSave`, `retry()`, `save(patch)`, which takes the patch into `settings` when it succeeds, `addToList(field, entry)`, and from 12 `revise(change)`; collection `userSettings/{uid}`. A list is changed with `addToList` or `revise`, never with `save` | `src/lib/types.ts`, `src/hooks/useSettings.tsx` | 01 (`revise`: 12) | 07, 08, 12, 16, 17 |
| K5 | `Course { startedOn?; closedOn?; waitingFor?; waitingSince?; remindOn?; estimateMinutes?; estimateBy? }` on `Task` and `Step`; `StepStatus` gains `blocked`; the label of `blocked` is «In attesa» | `src/lib/types.ts` | 07 | 08, 09, 13–19 |
| K6 | `Change { id; userId; taskId; stepId?; field; from; to; at; day; reason?; correction?; via: "hand" \| "capture" \| "routine"; cause?: "created" \| "cascade" }`; from 14 `taskId?` and `projectId?`, exactly one of the two; collection `changes`; only `correction` may be updated | `src/lib/types.ts`, `firestore.rules` | 07 (projects: 14) | 08, 09, 13, 14, 15, 17, 18 |
| K7 | `deriveFacts(before, patch, context): FactEffects`; `beginningOf(steps): DayKey \| null \| undefined`; `creationRecords(userId, taskId, stepId, patch, context)`; `dueMoves(changes): DueMove[]`; `waitingStretches(changes, today): WaitingStretch[]`; `readHistory(course, changes, today): HistoryReading`; `isDueToChase(course, today, remindAfterDays)`; `ofWhom(who)`; `parseEstimate(typed)`. The fields of the dialogs: `CourseForm`, `readCourseForm`, `shownCourseFields` (`src/lib/courseForm.ts`) and `CourseFields.tsx`. In the store: `writeWithFacts(db, userId, target, patch, other, context)`, `createWithFacts(db, userId, kind, data, patch, context): Promise<string>`, `startTaskFromStep(db, userId, taskId, via)`, `completeAncestorSteps`, `completeTask`, `settleAboveStep`, `flagChange(id, correction)` — **the only way a status, a deadline or an estimate is written**; from 14 the target may be a project. `ChangeHistory`, the «Storia» of a task and of a project | `src/lib/facts.ts`, `src/hooks/useTaskStore.tsx`, `src/components/ChangeHistory.tsx` | 07 | 08, 09, 13, 14, 15, 17, 18, 19 |
| K8 | `WorkFact`; `collectWorkFacts(workLogs, changes)` | `src/lib/worked.ts` | 08 | only through K9 |
| K9 | `Hours { stated; attributed }`; `WorkedTotal`; `Worked { byDay; byTask; byStep; uncovered }`; `buildWorked(facts, workLogs, logDurations, workdayMinutes)`; `WorkedScope = (day, taskId) => boolean`; `workedInScope(worked, inScope)`; `totalInScope(worked, inScope)`; `tagsOfDay(tasks, workLogs)`; `workedByTag(worked, tagsOf, inScope?)`; `estimateOf(task, steps)`; `totalMinutes(hours)`; `shownMinutes(minutes)`; `formatHours(hours?)`; `parseWorkday(typed)`; `useWorked(): Worked & { workdayUnread; hoursKnown }` — **no page computes an hour total another way**. In a sentence `hoursRuns`, `workedRuns` (`verdicts.ts`); in a row `HoursLabel`, `HoursOrDash`; `WorkdayUnreadNote` on every page that prints hours. The form of a log entry: `LogForm`, `readLogForm`, `isStepFixed` (`src/lib/logForm.ts`); a refusal beside a field: `Field`'s `error` | `src/lib/worked.ts`, `src/hooks/useWorked.ts`, components | 08 | 09, 13–19 |
| K10 | `isWorkday`, `workdaysBetween(from, to)`, `workdaysSpan(from, to)`, `addWorkdays(day, n)`, which only goes forward, `shiftDay(day, days)`, `workdayOnOrAfter`, `workdayOnOrBefore`, `dueDayOf(stored)`, through which a stored due date goes before it is compared with today or its distance is counted, `readDue(due, today): DueReading`, `describeDue(due, today)`. In `dates.ts`: `beforeDay(preposition, day)` for the word before a date set as a figure, `withArticle(preposition, date)` for a whole string, `parseHours(typed): number \| null \| undefined`, whose bounds are the caller's (07); `hoursText(minutes)`, its inverse (08); `logTimestamp(dayKey, now)` (moved there by 08) | `src/lib/workdays.ts`, `src/lib/dates.ts` | 06 (`dates.ts`: 07, 08) | 07–09, 13–19 |
| K11 | `TaskStoreSnapshot` grows by one member per spec that adds a collection: `changes` (07), `projects` (14), `lastClose` (17, from the collection `days`), `routines` (18). Every member is read from the server, in the one `Promise.all` of the archive, and belongs to the account it was read for | `src/hooks/useTaskStore.tsx` | 07 | 14, 17, 18 |
| K12 | `CapturePlan { summary; changes; tasks; additions; logs; unclear; staysOpen? }` (+ `projects` in 19), `staysOpen` written by `selectedPlan` alone and read by `closedByCascade` and the store, which take the plan that comes out of it; `CaptureChangeDraft`; `normalizeCapturePlan(raw, context, today)`; `changePatch`, `changesSomething`, `changedPriority`, `isDatedChange`, `isReasonedChange`, `closingSteps`, `writingOrder`, `stillAsShown`, `unwritableCount`, `closedByCascade`; `stepsInTreeOrder` (`src/lib/stepTree.ts`); `writeChange` in the store, where the one `writeWithFacts` of a change is; the review's «Cambia» is `CaptureChanges.tsx`, its pieces `CaptureRow.tsx`; `CaptureContextPayload` (+ `closed` 09, `focusTaskId` 10, `vocabulary` 12, `projects` 19); `buildCapturePayload(tasks, steps, workLogs, worked, focusTaskId?, vocabulary?, projects?)`, its arguments added in this order by 10, 12 and 19, cut to the `MAX_CONTEXT_*` limits before sending; the reply's extra members `terms` (12) and `query` (13). Prompt rules: 13 changes, 14 what the words mean, 15 a moved deadline, 16 the estimate (09); 17 the vocabulary (12); 18 questions (13); 19 projects (19); the rules on asking always come last and are renumbered by whoever adds one | `src/lib/aiCapture.ts`, `src/lib/aiPrompt.ts` | 09 | 10–13, 19 |
| K13 | `CaptureFlow`; `useCapture(options?: CaptureOptions)`; `captureWrites`; `CaptureBox({ onClose, focusTaskId })`; `useCaptureBox()`; `OpenCaptureButton`; `searchJobs(query, tasks, steps, limit = 6): SearchHit[]`; `isSearchable(query)`; `Dialog`'s `initialFocusRef`, `data-sends`, what it holds back while it asks whether to discard and gives the focus back to, and `data-returns`, a place to read from that gets it back too, and `onFocusReturned`, called when it does; `Button`'s `compact`; `AppShell`'s `focusTaskId` and `onCapture`, `isApple`; `CaptureReview`'s `narrow`; what page and box say with the same words, `canWrite`, `WhatHolds`, `GivenAnswers`, `Unwritten`, `UnreadArchive`, `HELD_BY_ARCHIVE`, `HELD_NOTES`, `SLOW_WRITE`. `CaptureFlow` gains `images` and `dictation` (11), `termOffers` (12), `answer` (13) | `src/hooks/useCapture.ts`, `src/lib/capturePending.ts`, `src/components/CaptureBox.tsx`, `src/components/CaptureParts.tsx`, `src/components/AppShell.tsx`, `src/lib/search.ts`, `src/components/Dialog.tsx`, `src/components/controls.tsx` | 10 | 11, 12, 13, 17, 19 |
| K14 | `Query`; `readQuery(raw, owned: OwnedIds, today): Query \| "unsupported" \| null`; `tasksInScope(query, tasks)`; `dueItems(tasks, steps, from, to): DueItem[]`; `computeAnswer(query, data)`; `readQuestion(raw, unclear, data)`; `describeScope(query, tasks, today)`; `proposesWriting(raw)`; the component `DiaryAnswer` | `src/lib/ask.ts`, `src/lib/aiInterview.ts` | 13 | 16 (`dueItems`), 19 |
| K15 | `Project`; `ProjectCourse`; `readProjectCourse(project, tasks, steps, worked, today)`; `waitsOnly(course)`; `OpenProject`; `openProjects(projects, tasks, steps, worked, today)` | `src/lib/types.ts`, `src/lib/projects.ts` | 14 | 15, 16, 17, 19 |
| K16 | `weekStart(day)`; `typicalDurations(tasks)` | `src/lib/jobs.ts` | 16 | 17, 18 |

Rules shared by more than one spec: `taskOwnedAfter(taskId)` (07; steps use it from 18),
`projectOwnedAfter(projectId)` (14), `validSettings(data)` (01; extended by 07, 08, 12),
`validNewChange(data)` (07; a project as its target from 14). `Verdict.tsx` exports `Runs` for a
`Run[]` outside a verdict (07; used by 15 and 16).

## State

Every spec was re-read on 2026-12-25 against the code of that day: one reader per spec and one
across them, every finding checked on the code before it was taken, every doubt asked. The
column says how many findings were taken and how many choices the spec gained.

| Spec | Size | Model · effort | Status | The owner's steps, and when |
|---|---|---|---|---|
| 04 Parsec | — | — | in production since 2026-12-31 (merge `68167b3`); the session saw the live sign-in wall in Parsec, light and dark (`doc/guide/temi.md`, «In production») | **Still to do**, the owner's: as the public demo account (whose choice stays on the device) or his own, choose each of the four worlds once, in both modes, then Verdetto again. When he says it is done this row leaves, and the guide says what he answered |
| 08 worked days | — | — | in production since 2027-01-02 (merge `b5a0a94`), the rules deployed by the owner before it (`doc/guide/tempo.md`) | To do: the owner with his own account, because these are writes on his data: mark a task he worked on, read its days and the week sentence on Oggi, set the length of his day. The mark going through shows that the new rules are live. Then this row leaves and «Latest» in CLAUDE.md says what he answered |
| 09 Cattura changes | — | — | in production since 2027-01-02 (merge `04009f9`), with no rules change (`doc/guide/cattura.md`) | To do: the owner says to Cattura, on the live site, one true sentence about a real task and reads the proposal. It is its first run on real data: then this row leaves and «Latest» in CLAUDE.md says what he answered |
| 10 the box | — | — | implemented 2027-01-02, not in production: it goes there when the owner says «ok, unisci»; no rules change (`doc/guide/cattura.md`, «One flow, two screens») | To do after the merge, the session's: on the live site, signed out, the sign-in wall as it was. The owner's, signed in: ⌘K on Oggi, find a task, open it. Then this row leaves and «Latest» in CLAUDE.md says what he answered |
| [11 inputs](./11-capture-inputs.md) | M | Opus · medium | to do · re-read: 22 findings, 8 choices | **In the session**: one sentence dictated with a real microphone. After the merge: one real screenshot pasted on the live site |
| [12 vocabulary](./12-vocabulary.md) | M | Opus · medium | to do · re-read: 21 findings, 10 choices | **Before** the merge: the rules |
| [13 questions](./13-ask.md) | L | Opus · medium | to do · re-read: 30 findings, 7 choices | — |
| [14 projects](./14-projects.md) | L | Opus · medium | to do · re-read: 31 findings and 10 choices, shared with 19 | **Before** the merge, and only in that order: the rules |
| [15 progress chart](./15-progress-chart.md) | L | Fable · medium | to do · re-read: 26 findings, 10 choices | — |
| [16 over time](./16-jobs-line.md) | L | Fable · medium | to do · re-read: 23 findings, 7 choices | — |
| [17 rituals](./17-rituals.md) | L | Opus · medium | to do · re-read: 28 findings, 9 choices | **Before** the merge: the rules. After it: close a day on the live site and read Oggi the next working morning |
| [18 recurring](./18-recurring.md) | L | Opus · medium | to do · re-read: 30 findings, 8 choices | **Before** the merge: the rules. After it: create a weekly routine for today on the live site |
| [19 projects in Cattura](./19-projects-capture.md) | M | Opus · medium | to do · cut from 14 in the re-reading (D56) | — |

When a spec is implemented its row leaves this table in the same commit; an owner's step that is
still to do stays here, alone, until it is done. Wherever a rules change is deployed before a
merge it is not a courtesy: a new collection of the archive is read in its one `Promise.all`, so with
the old rules the new code cannot load any screen. `userSettings` is read apart: there only the
settings fail.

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
  A world that the change breaks blocks the commit like any anomaly. New headers, lists, fields
  and notes carry the `data-cs` hook of K3: without it no costume dresses them; a control drawn
  outside `Button` and `controls.tsx` carries `data-cs="compact"`.
- **R5 · Every spec that draws runs with the `impeccable` skill**: the craft floor before the
  first UI edit, the detector once on the changed files, the finish reviewer with the captures,
  the documenter for DESIGN.md told **merge**. Specs 02–04 pin their direction; the others extend
  the established world and run no concept round.
- **R6 · Nothing of the owner's real work in a tracked file**: notes sent to the model in a
  session, seeds, fixtures, test pictures and example sentences are invented (WORKFLOW.md rule 6).
- **R7 · A rules change is deployed by the owner before the merge** unless its spec says the
  order does not matter, and is verified on the live project with a harmless `update`, repeated
  until the answer is stable — never with a delete (AGENTS.md → Tooling traps).
- **R8 · The asset of this folder is temporary.** `assets/progress-sketches.svg` is deleted by spec 15.
- **R9 · The session that implements the last spec left deletes this index and the folder**, and
  says in CLAUDE.md that the series is complete. It also takes the pictures of README.md again from
  the seed (`doc/screenshots/`): they show the header of August, and each spec moves it further. Specs 17, 18 and 19 all carry the instruction,
  because any of them may be the last.
- **R10 · A spec that sends the model something new** (a field of the archive, a picture, the
  vocabulary, the projects) updates in the same commit the sentence under the notes field of
  Cattura, the line under the field of its box and the list of SETUP.md § 6.4, which promise «this and nothing else».
- **R11 · CLAUDE.md does not grow with the series.** «Latest» holds the current spec only: the
  session moves the entry before it into a guide or deletes it. CLAUDE.md ends each session no
  longer than it began, except for «Main modules» and «Tests».
- **R12 · Lists that name every suite, route or component are updated by whoever adds one.** A
  new suite: WORKFLOW.md § 3, AGENTS.md → Commands, README.md and CLAUDE.md → Tests. A new
  route: `scripts/screenshots.mjs` and the page list of WORKFLOW.md § 3. A new data shape:
  README.md. A new component: the documenter refreshes `.impeccable/design.json`. A file that calls
  `useWorked()` joins the list in `tests/worked.test.mts`; the list of `WorkdayUnreadNote` there holds
  only the pages that **print** hours.

- **R13 · The real-call server is one** (D34, D44). Every phase of a verification runs on the
  server of WORKFLOW.md § 3, started with the fake key and with `AI_ALLOWED_EMAILS` naming the
  seed's account, so that `.env` does not decide who is let in:
  `ANTHROPIC_API_KEY=sk-ant-fake AI_ALLOWED_EMAILS=demo@chronostep.local NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev`.
  For the real calls alone the session stops it and starts the same command without
  `ANTHROPIC_API_KEY=…`: Next reads the key from `.env`, which the session never opens. It stops
  that server right after the last call, writes down the seconds of each call, and reports their
  number in the artifact — thirty at most per session, on invented notes. Specs 09–13 and 19 make
  real calls; no other spec does.

## Page order

Several specs add to the same page; none of them owns its order. This is the order at the end
of the series, and a spec places what it adds by it.

| Page | Top to bottom |
|---|---|
| Header (D45) | Row 1: brand · «Cattura» with its key (10) · mode · «Impostazioni» · e-mail · «Esci»; below 640px, from spec 10 on, it breaks once after «Cattura». Row 2: Oggi · Task · Nel tempo (16) · Registro · Report · Insights · Cattura |
| Oggi | Errors (the read, the recurring tasks) · the verdict with [Scrivi che cosa è successo (10), Chiudi la giornata (17), Punto della situazione (17)] · the decisions · the rest |
| A task | Title · one line «in *progetto* · ricorrente: …» (14, 18) · the verdict with [Ci ho lavorato oggi (08), Modifica, Punto della situazione (17), Elimina] · description · «Andamento», full width (15) · Step beside Work log · «Storia», full width (07) |
| A project (14) | Title · the verdict with [Aggiungi un task, Modifica, Punto della situazione (17), Elimina] · description · «Andamento» (15) · its tasks · «Storia» |
| Task list | Projects by title (14) · «Senza progetto» (14) · «Ricorrenti» (18), which no filter touches |
| Impostazioni | Modalità · Tema (01) · Lavoro (07, 08) · Come parli (12) |
| A proposal of Cattura | «Cambia» (09) · «Progetti nuovi» (19) · the new tasks · the additions · the log · «Da sapere» · the buttons · «Parole nuove» (12) |
| An answer of Cattura (13) | The verdict, which is the answer · its rows · the sentence that says what was counted · «Un'altra domanda» · «Parole nuove» (12) |

In the box the buttons stand in the dialog's footer: «Parole nuove» is then the last block of the body.

## Re-read on 2026-12-25

`/pianifica rileggi doc/spec/compagno` was run in a new session, on the code at `d385b49`:
eighteen readers, one per spec, and one across them; every finding checked on the code before it
was taken; sixteen questions asked and answered (D44–D59); spec 14 cut in two (D56). The series
is re-read again only if it changes shape — a spec rewritten or added. 01, 02 and 03 are in
production since 2026-12-30; the owner looked at Erg and at Fucina behind the sign-in on the live
site: «tutto ok» (2026-12-31; `doc/guide/temi.md`, «In production»). 04 is in production since
2026-12-31 and closes the themes; what is left of it, the owner's look behind the sign-in, is in «State» above. The specs of 02, 03 and 04
were deleted in the commits that implemented them (`git log -- doc/spec/compagno/02-erg.md`,
`git log -- doc/spec/compagno/03-fucina.md`, `git log -- doc/spec/compagno/04-parsec.md`), and those of 05, in production since 2027-01-01
(merge `f93b400`), of 06, in production since 2027-01-01 (merge `930bb86`), and of 07, in production since 2027-01-01 (merge `1b2f85e`; tried by the owner on the live site the same day, «È andata bene»), in their own (`git log -- doc/spec/compagno/05-timer-removal.md`,
`06-working-days.md`, `07-facts.md`), and that of 08, in production since 2027-01-02 (merge `b5a0a94`), in its own
(`08-worked-days.md`), and that of 09, in production since 2027-01-02 (merge `04009f9`), in its own (`09-capture-changes.md`), and that of 10, implemented on 2027-01-02, in its own (`10-capture-box.md`); the next step is `/implementa doc/spec/compagno/11-capture-inputs.md`.
