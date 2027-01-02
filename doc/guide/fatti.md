# Facts: what a task and a step know about their own course

Since 2027-01-01 a task and a step know when they were started and closed, whom they wait for and since
when, and what they were estimated at; every change of status, deadline or estimate leaves a dated
record. What a change means is decided in `src/lib/facts.ts`; what a dialog sends, in
`src/lib/courseForm.ts`. Held by `test:facts`, the sentences by `test:verdicts`, the rules by
`test:rules`, the cascade and the writers by `test:capture`, which reads them from the source.

## The fields (`Course` in `src/lib/types.ts`)

| Field | What it is |
|---|---|
| `startedOn`, `closedOn` | Days. Stamped by a change of status, corrected by hand in the dialogs |
| `waitingFor`, `waitingSince`, `remindOn` | Whom or what, since when, the day to chase. They exist only while the status is «In attesa», stored as `blocked` |
| `estimateMinutes`, `estimateBy` | An estimate and who gave it, `me` or `ai` |

The stored word stayed `blocked` when «Fermo» became «In attesa», so no document was rewritten.

## One function decides, two functions write

`deriveFacts(before, patch, context)` says what a change does to the fields and which records it
leaves. In the store, `writeWithFacts` applies it to something that exists and `createWithFacts` to
something new, document and records in one batch: together or not at all. **No status, deadline or estimate is
written in any other way**: a bare `updateDoc` would close a task without its day, and no backfill
will ever give it one.

- **A start is stamped by a move out of «Da fare»**, when there is none. Not by any other move: work
  under way before the history began has no start, and closing it must not say that it took a day.
  Not for something written down already «Fatto»: nobody knows when it began. What its last step closes
  while it still reads «Da fare» has one only if the steps under it say when they began.
- **Back to «Da fare» on the day it started, the start goes**: it was a misclick. On another day it stays.
- **A step past «Da fare» gives its task a start**, at any change of its status, when the task is still «Da fare» and has
  none. The task's status does not move and no record is left.
- **That start is the day of the first of its steps** (`beginningOf`, asked of the steps as they are
  stored), a start the person gave a step included. **When one of them is past «Da fare» with no start,
  the task gets none**: it began on a day nobody knows, and the day of the next move would make it
  read shorter than it was. The same when it is the task itself that is moved out of «Da fare».
  «Iniziato il» gives it one by hand.
- **The cascade** closes a parent step when its last open child is set to «Fatto», and the task when no step of its
  is open — and only then: retitling or moving a step closes nothing. It never closes what is «In
  attesa». From a proposal of Cattura it runs after everything else is written, and leaves alone what the
  proposal gives a status and what the person refused there ([cattura.md](./cattura.md)). The day is the day of that step, or a later one if another piece closed later: a task
  does not end before its own steps. What was still «Da fare» with no start takes the start of the first of them, at any
  level under it, or none when one has no date.
- **The day given beside a status** is the day of that record alone: «Chiuso il» with «Fatto»; «Iniziato
  il» with a move from «Da fare» to «In corso», when there was no start yet. A
  deadline moved in the same save was moved on the day of the save. `context.day`, which the dialogs never
  send, is one day for the whole change: Cattura sends it, when the notes say the thing was not today.
- **Of all these fields a dialog sends only what was touched**, the status and the deadline included. The writer compares
  with what is stored now, so a form left open while another window moved the deadline would move it
  back and record a change that nobody made. Cattura sends what differs from the state it showed, and nothing of a
  row whose task or step has changed since. A field that exists only in one status brings the status
  with it.

## The record (`Change`, collection `changes`)

`field`, `from`, `to`, `at` (when it was written), `day` (when it happened), `reason`; `via` says by
whose hand (`hand`, `capture`, `routine`) and `cause` is there when nobody made the change by itself:
`created` came with the document, `cascade` closed what stood above a step. A new task or step leaves
as first records its status, when it is not «Da fare», its deadline and its estimate. The reason goes to the deadline's move when a change has one,
otherwise to the status.

**A record is never edited, but for `correction`** («Era un errore» in «Storia»); the rules refuse
everything else. Marking a record changes the sentences of the history, not the status nor a date; on a status it
also takes back the day of work that record made ([tempo.md](./tempo.md)).

**No backfill.** What was closed before 2027-01-01 has no dates, and no sentence makes one up.

## Reading the history

- **`dueMoves` folds a marked record into the next one**, and giving a deadline or taking it away is not a move. Always give it
  all the records of one task or one step and filter by period what comes out: a record left out
  breaks the chain.
- **`waitingStretches`** gives the waits; one interrupted by a marked record is one wait.
- **`readHistory`** adds them up in working days.
- **`readTask` measures a deadline against today only while the task is open.** Of a closed one it says
  when it closed and how long it took, and its page writes «scadenza» beside the day,
  never «scade». It calls «Non è ancora partito.» only a task «Da fare» with
  no start and no step past «Da fare»: what was under way before the history began has no start.

A worked example, January 2026 (the 15th is a Thursday). The deadline goes 15 → 20 → 22 → 27.

| Marked as a mistake | Moves | Working days |
|---|---|---|
| none | 3 | 8 (16, 19, 20, 21, 22, 23, 26, 27) |
| the first, or the second | 2 | 8 |
| the last | 2 | 5: it still stands at the 22nd for the count |

## When to chase

What waits is never late, whatever its date says: it is in none of the lists of Oggi that count
lateness, and its page shows no red. It is **to be chased** (`isDueToChase`), in amber:

- with «Risentire il», from that day, which decides alone, also when the deadline has passed;
- without, from the first of its deadline and N working days of waiting. N is «Sollecita dopo» in the
  settings, 3 when nobody set it or the settings could not be read.

Oggi lists at most five rows to chase, after the late and due ones and outside their cut; a line says
how many are left out. What is due or past due and was put off to a later «Risentire il» is not
listed: a sentence of the paragraph says it is there and until when. A waiting step of a closed task
is not chased. A step «In attesa» is not «il prossimo» of its task, and neither is a parent left with
nothing but waiting children. Changing whom one waits for is the same wait: no record, and the same
`waitingSince`.

`ofWhom` writes «di Rossi», «del fornitore», «dell'ufficio». A capital on the article alone («Il
fornitore») is the phone's; with a capital on the next word too («Lo Presti») it is a surname.

## Traps

- **The rules read the task after the batch** (`taskOwnedAfter`, with `getAfter`): with `get`, a
  task and its first record written together are refused.
- **A query on `changes` must carry `userId`**, the deletes' too: the rules read a record by its owner
  alone and cannot prove a query without it.
- **To verify a deny rule on `changes`, probe with an `update` of `correction`**: one of `updatedAt` is
  refused to everybody and proves nothing.
- **The fourth read joins the archive's `Promise.all`**: with the rules of before, no page loads. The rules are
  deployed before the code.
- **A year of five digits, or of two**, passes the date field. The dialogs of a task, of a step and of a log entry refuse
  both (`isReadable` in `courseForm.ts`), and in Cattura one holds «Scrivi in archivio», in any date of a proposal; for a document that holds one of five, `dueDayOf` makes it no day.

## Known limits

- A task still «Da fare» with a step under way or done before the history began, or written down
  already «Fatto», gets no start by itself: its duration waits for «Iniziato il». A start typed later on
  that step reaches the task at the next change of status of the task or of one of its steps, but one back to «Da fare».
- A task written down already «In corso» starts that day, also when a step is written with it as «Fatto».
- A task «In attesa» since before the history, with no deadline and no «Risentire il», is never to be
  chased: nobody knows since when it waits. Give it a «Risentire il», or take it to «In corso» and back (through «Da fare» it
  would start today).
- With no connection a change to a task or a step fails with a sentence, since it reads before it writes
  (only the renumbering of the siblings, sent after a step is saved, waits);
  a new task, step or log entry waits in memory. The steps Cattura adds to a task that exists, and its changes, fail too.
- A start already given does not move back when a later step states an earlier day, unless the steps close
  the task, or a parent step, on a day before that start: it then takes the earliest start of theirs, or
  none when one of theirs is not known. Nor does it go when
  the step that gave it is put back to «Da fare»: after a misclick it is emptied by hand.
- A parent step closed by children of unknown start while «Da fare» has none either, and counts as one of unknown start:
  a task that had none by then gets none, until the parent too is given a day by hand.
- A start emptied by hand on a task «Da fare» comes back at the next change of status of a dated step.
- A parent step moved out of «Da fare» by hand starts that day, whatever its children say.
- The cascade asks the children of a parent step, not what is under them: a parent can close over a grandchild left
  open under a closed child. The task stays open, because it asks every step.
- Two windows that change the same task at the same instant can leave a record with the older «before».
- A tab open on the code of before writes statuses and deadlines with no facts, and deletes a task
  leaving its records behind, until it is reloaded.
- Every change adds a record that every refresh reads: with 2 000 of them, on the emulators, changing a step's status
  went from 79 to 222 ms (median of ten, 2027-01-01).
- The sentence of a task counts its own moves and waits; those of its steps show only in «Storia».
- With more than five things to chase, steps come first: one left out is not findable from «Vai ai
  task», which lists tasks alone. The step is on its task's page.
- «Risentire il» is the only way to say «ho sollecitato»: there is no gesture for it, and
  `waitingSince` is not corrected by hand.
