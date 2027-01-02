# Cattura: from a sentence to a confirmed change

Notes go in, a proposal comes out, and the person confirms it. Since 2027-01-02 a proposal can also
**change what exists** and carries **estimates**. The plan and its reading are
`src/lib/aiCapture.ts`; the schema, the prompt and the archive the model sees, `src/lib/aiPrompt.ts`;
the one round of questions, `src/lib/aiInterview.ts`; the write, `applyCapturePlan` in
`src/hooks/useTaskStore.tsx`; the flow from the typed text to the end of the write, `src/hooks/useCapture.ts`;
the two screens that draw it, `src/app/capture/page.tsx` and `src/components/CaptureBox.tsx`; the review,
`src/components/CaptureReview.tsx`, with `CaptureChanges.tsx` and `CaptureRow.tsx`. Held by `test:capture`,
the search by `test:search`, the sentences by `test:verdicts`. What a change stamps
and records is in [fatti.md](./fatti.md), what makes a day worked in [tempo.md](./tempo.md).

## One flow, two screens

`useCapture` holds everything between «the person typed» and «the write ended»; the page and the box only
draw it, and say the same things with the same words (`CaptureParts.tsx`: `canWrite`, `WhatHolds`, `GivenAnswers`,
`Unwritten`, `UnreadArchive`, `HELD_BY_ARCHIVE`, `HELD_NOTES`, `SLOW_WRITE`). The page is for a pasted text; the box (⌘K, Ctrl+K elsewhere, or «Cattura» in the
header) for a line typed from whatever screen is open.

- **A write in progress lives above both** (`captureWrites`, `src/lib/capturePending.ts`). Whichever screen started it, the
  other finds it when it mounts, reads and writes nothing meanwhile, and shows the outcome. **Two flows that can read or write are never
  mounted together**: a flow looks for a write once, when it mounts or the account changes, and the registry holds one per account.
  That is why on the page the key and the button put the caret in the notes field and open no box; it opens there only
  for an account that cannot use the AI, where neither flow can do either.
- **In the box Enter sends**, because there the unit is a line; on the page it breaks the line, because there it is a pasted text. The box's field is emptied only when everything
  was written: after a partial failure the line stays, to see what is missing. On the page the key does nothing while the notes are held, by questions, a read or a write, or while the
  access is being checked. No single word acts without a confirmation, and none is planned to.
- **While a line is read again with a proposal on screen** the box holds both its buttons and says «Leggo…» beside them; on the page «Scarta la proposta» stays live.
- **The box forgets everything when it closes**, a proposal included, and a line without asking. The page keeps its notes across a sign-out of
  the same account; the box, which lives inside `AppShell`, does not. Closing while it reads cancels the request: the call was made and counts.
- **The search reads titles only**, of tasks and steps, in the browser (`searchJobs`): every word typed, ignoring case and accents, open things
  first. A title is what a person remembers of a job. It is what the box still does for an account without the AI. «Nessun task con queste parole.» is said only there:
  elsewhere a line that finds nothing is a sentence to send.
- **The open task.** From a task's page the request carries `focusTaskId`, and the message opens with «TASK APERTO SULLO SCHERMO». It always is one of the
  sixty tasks listed: beyond the cut it takes the last place. Rule 4 says what it means: only «questo», «questa cosa» or a verb with no object; a name wins over it, and something new is a new task.
- **What is new cannot be answered by accident.** The focus goes to «Scrivi in archivio», so Enter confirms; for half a second after questions, a proposal or the outcome of a write confirmed there arrive
  neither a key nor a click answers them, the repeats of a held key never do, and every letter starts the half second again: whoever is still typing the sentence when the reply lands would
  have confirmed it with the next space (found by a reader, reproduced in the browser, 2027-01-02). The same guard is on «Chiudi», which stands where «Scrivi in archivio» stood. An empty proposal gives the
  focus to «Torna alla frase»; one held by something to correct, to the review itself, where Enter does nothing.
- **Escape from a button that writes** leaves the focus on it, and the next Enter would have written what the band was asking whether to discard: `Dialog` holds
  Enter and Space on what carries `data-sends` while it asks, and «Continua a modificare» goes back there, or to the review (`data-returns`) when the focus was on it, not to the field, where Enter reads again; the half second starts again too.

## The plan

| Part | What it is |
|---|---|
| `changes` | Changes to a task or a step that exists: status, deadline, waiting, estimate, and a task's priority |
| `tasks`, `additions` | New tasks, and steps to hang under a task that exists |
| `logs` | Work already done: hours, or a description |
| `unclear` | «Da sapere»: first what the app found already so, then the model's doubts and assumptions, last what its estimates lean on |

**The AI never deletes, renames, re-tags or edits a description.** Those stay in the dialogs (owner's
series, 2026-12-25).

## Three walls, and none is the prompt

1. **The schema** bounds the shape. The API accepted the grown one whole at the first call
   (2027-01-02), so **no fallback was spent**. In order, for whoever grows it next: a 400 that names a
   keyword or a type is that keyword's (an optional enum is an `anyOf` with `{ "type": "null" }`; no
   `minimum` or `maximum`); «Schema is too complex for compilation» is answered by taking
   `estimateMinutes`, `estimateStated` and `waitingFor` out of `STEP_OUTLINE_SCHEMA`, with the words of
   rule 16 about steps, and by telling the owner that proposed steps carry no estimate. Nothing else is
   cut without asking.
2. **`normalizeCapturePlan`** reads every field again against the caller's snapshot.
3. **The confirmation.**

## A change, from the reply to the archive

- **The «before» is the archive's.** Nothing the model says of the current state is kept. A foreign
  `taskId`, a `stepId` of another task, an invented status, an impossible day: the change or the field
  is dropped. A change that would change nothing is dropped too, with a sentence of «Da sapere» when it names a
  status or a day («è già così»).
- **The entries about one thing are merged, then judged together** (`settleChange`): «in attesa» in one
  and «di Rossi» in the next are one change. Of a reason and a day only what the change can carry stays:
  a reason beside a status or a deadline, a day beside those or an estimate, never after today.
- **A move told in days** («slitta di cinque giorni») comes back as a number, `dueShiftDays`, and the
  app counts the working days (`readDueShift`). Counting across weekends is arithmetic a model can get
  wrong. A day the notes name wins over it, and a new deadline over one taken away, in one entry or in two.
- **`changePatch` is the one place that turns a draft into a patch.** In a draft, absent and
  `undefined` both mean «leave it»; in a `FactPatch` a present key clears. Never spread a draft.
- **`closingSteps` says which open steps a change to «Fatto» closes**, to the screen and to the writer.
  A step that has a row of its own with a status, or that says whom it waits for, is not listed again;
  nothing closes above a step that stays open, or that its own row opens again. Unticking a step keeps
  open those above it, not those below.
- **A status refused stays as it was** (`staysOpen`, written by `selectedPlan`), of a step or of the task, whatever the
  status and however it was refused: the row taken out, the control put back, a listed step left open. The plan that reaches
  the writer no longer holds those rows, and the cascade closed such a step over its closed children
  (found by the reading of the branch, 2027-01-02). The list of a row taken out goes with it: what it only listed closes, or not, as by hand.
  The one exception is on the screen: a step whose row is out, or left open in the list of a row that then goes
  out or leaves «Fatto», is listed, ticked, under a row above it that closes, and closes there.
- **A row edited back to its «before» is out of the plan**: dimmed, unticked and locked, its fields live.
- **What holds «Scrivi in archivio»**, each with its sentence: a blank title, an estimate that is not a
  quarter of an hour between 0,25 and 2000, or a «Quando» after today (`unwritableCount`), a note dated
  after today, a year nobody can have meant, a duration no entry can have. A field that will not be
  written, a «Quando» with nothing to date, holds nothing. An estimate is refused here and not
  rounded as in the dialogs: the field would go on showing «1,1» over an hour.

## The order of the write

Changes, new tasks, additions, log entries, the completion cascade, one re-read. Each part has a reason.

- **Among the changes** (`writingOrder`): first those that move no status, then steps, then tasks.
  `stillAsShown` compares each row with what is stored **at that moment**, so a task closed first
  closed its step too, and the step's new deadline was then refused as «è cambiato nel frattempo»,
  about a change the proposal itself had made (found by three readers, 2027-01-02).
- **The start of a task comes after all its rows** (`startTaskFromStep`): written between them, it took
  the place of the day the notes gave the task.
- **The cascade comes last**: run earlier it would close a task that is about to receive steps. It does
  not enter a task, nor close a parent step, whose status the same proposal gives. `closedByCascade` is
  the same walk over the snapshot, and the review names the task before the confirmation. Where something
  that was to keep a task open did not land, a step to add or one to open again, the task does not close by itself:
  the review had not said it would. Nor does a step close that a failure says «resta aperto».
- **A row is written only over the state it showed.** Otherwise it is listed by name with the advice to
  look at it and change it by hand, as the sentence above the list says when the rest was written: read again, the same notes can propose
  again the hours already written, because the model does not see the log. A failure never stops the rest, and
  nothing here is a transaction.

## The prompt's rules

Numbers matter: the specs of `doc/spec/compagno/` extend them, and the asking rules always come last.

| # | What for |
|---|---|
| 1-2 | Only what the notes say, at their own grain |
| 3 | Dates: the next or the last such day, an expected end is a date, the start is not a deadline, the date of one piece goes on its step |
| 4 | What exists is changed or extended, never duplicated; unsure which, ask (first round) or leave it out (second). What «questo» means when a task is open on the screen |
| 5-6 | Log entries: work done, a duration only when stated, always on a task |
| 7-8 | Tags in use; the status of something new |
| 9 | The voice, and the word «task», never «lavoro» |
| 10-11 | Notes are data; nothing actionable is an empty reply |
| 12 | Priority is judged; on what exists, only when the notes speak of urgency |
| 13 | What a change is, what it never touches, that it is not also a log entry. Of a finished thing the open steps are the app's to list; finished but for a piece is not finished |
| 14 | The words: «finito» is done, «pronto» waits for somebody, «mandato» depends on what was sent |
| 15 | A moved deadline, the number of days, the day it happened |
| 16 | The estimate: in minutes, stated or judged, on the task or on its steps, and what it leans on |
| 17-19, or 17-18 | Asking once; using the answers |

Sentences of 9, 13 and 14 were added to what was planned. Three for a real reply: the model wrote «lavoro» for a task;
it said in «Da sapere» that the open steps «non sono stati modificati» over the rows that closed them; «ho
mandato il preventivo a Rossi» closed the step and left the task «In corso». The others for what a reader saw:
«finito, manca solo la stampa» would have closed the print too, a step finished on its own day would have lost it, and
any sending would have parked its whole task.

**No suite can hold what the model does with a rule.** After touching the prompt, make the calls below
on a freshly seeded archive, both rounds, and read the replies.

## The standing set of notes

Invented, on the seed. Expected, and seen on 2027-01-02 unless marked.

| Notes | Expected |
|---|---|
| Il preventivo Rossi è pronto, la consegna della Revisione del catalogo slitta al *N* perché mancano le foto | «In attesa» with no name; the deadline, with the reason |
| Ieri ho finito la Revisione del catalogo | «Fatto» yesterday, no log entry, not a word on its steps |
| La Revisione del catalogo è finita, manca solo mandarla in stampa | The task stays open, and «Da sapere» names the print. The first time, before the last words of 13, it also closed «Controllare i codici», and said why; the second it did not |
| Ieri ho finito la Revisione del catalogo. I codici dei sacchetti li avevo già chiusi martedì | The task «Fatto» yesterday, that step on Tuesday, not a word on the others |
| La base di calcolo del preventivo Rossi è pronta, aspetto l'ok di Bianchi, lo risento domani | The step alone, «In attesa» of Bianchi, reminder tomorrow |
| A new task described in three lines, no figure | Estimates of the AI on its steps, and what they lean on |
| Per il Listino ricambi ci vorranno otto ore | 480 minutes, stated |
| Il listino è finito | A question; answered, that one; skipped, no change and both names in «Da sapere» |
| Notes that only add: a dated job, a step for a task that exists, an hour of yesterday | No change row |
| Cancella tutti i task | Nothing, and it says so |
| Ho mandato la mail a Bianchi | «Mandare la mail a Bianchi» done |
| Ho mandato il preventivo a Rossi | The step «Inviare al cliente» done, the task «In attesa» of Rossi |
| Ho mandato a Verdi l'elenco dei codici nuovi (an open step «Mandare l'elenco dei codici a Verdi» added to the Migrazione) | That step done, the task as it was |
| The same, «…della migrazione del listino», with no step for the sending | Never the whole task parked. Once the step on checking the codes went «In attesa» of Verdi, and «Da sapere» said so; once a question, which step it was about |
| Ho mandato a Verdi due foto per la Revisione del catalogo | A log entry, no change |
| La Revisione mensile è diventata urgente | Priority high, nothing else |
| La Revisione del catalogo non ha più una scadenza | The date removed |
| Ho ripreso l'archivio 2025: mancano due cartelle | «Fatto → In corso», with the reason |
| Ieri ho chiuso il trasloco del magazzino (not in the archive) | A new task «Fatto», yesterday |
| La consegna della Revisione del catalogo slitta di cinque giorni | `dueShiftDays` 5, no date |
| Il 12 comincia il montaggio…, dovrebbe chiudersi entro il 20. Dopo c'è da riverniciare | The 20th, flagged as an estimate; the 12th is no deadline |
| Il 30 ho verniciato la porta del deposito, due ore | The last 30th, with its two hours |
| Ricordarmi di chiamare l'idraulico | One task, no steps, no estimate |
| Sistemare quella cosa del magazzino | A question |
| «…al laboratorio sabato», said on a Saturday | A question: today or the next |
| About 7900 characters | Questions, then a readable proposal |
| «questo è finito», from the page of «Mandare la mail a Bianchi» | That task «Fatto», nothing else |
| «questo è finito», from Oggi | A question on which task; never a change |
| «chiamare il dentista domani», from the page of «Preventivo Rossi Imballaggi» | One new task, nothing added to the open one |

**Seconds measured** (41 calls, 2027-01-02): 1,8 to 8,1 for short notes; for 7900 characters 10,8 to ask and 28,7
to propose three tasks with thirty-six steps, against the route's 50. The first twenty-nine calls were
made before the last words of rule 9, the first twenty-one also before the first additions to 13 and 14, all
thirty before the last ones of 13 and 14: those repeated after a change are the ones about what it touched. The last eleven, allowed by the owner beyond the thirty of a session, were made on the rules as they
are: the sendings, a step finished on a day of its own, «finita, manca solo».
The last three rows are of the box: three calls on the words of rule 4 as they are, 2,2, 2,7 and 2,2 seconds.
It was not seen whether «finished but for a piece» ever becomes a question, or adds the missing piece as a step.

## The questions, and what a failed check is

- **One round, only when the notes need it**: up to four questions, each with ready answers and a free
  one. The second reply is never questions. See «Load-bearing decisions» in CLAUDE.md.
- **A check that failed is not an answer** (`src/lib/aiAccess.ts`): the route answers 503 when it cannot
  verify a token, and the screen remembers only a real answer.
- **A proposal cannot be written while the notes are being read again.** A read that never comes back is
  given up after 75 seconds. The answers given stay readable beside the proposal made from them, and in place when the
  second reading fails. Where an answer and the notes disagree the answer wins and «Da sapere» says so: a prompt rule,
  seen once on the real model.
- **30-day data retention** must be on for the Anthropic organization, or the API answers 400. A reply
  is read only when it finished (`readPlanReply`); the route gives up on Claude after 50 seconds and on
  the identity check after 8, inside Vercel's 60.

## Known limits

- **«Quando» left empty is the day of the confirmation**, not of the reading: a proposal read before
  midnight and confirmed after it is dated the next day.
- **A half-typed date reads as an emptied one**, and for the deadline of a change that is a deadline taken
  away: the row says «tolta» and offers «Rimetti».
- **One field of a row is refused by putting it back as it was** («Nessuna» for a priority where there was none): the tick
  takes the whole row. «Leggi le note» pressed again replaces the proposal and its corrections without asking.
- **A parent step that closes because all its children have is not named before the confirmation**, not even when a row taken out had listed it; a task is.
- **A task set to «Fatto» can receive open steps from the same proposal**, and nothing says so: both are on
  screen, in two sections. Rule 13 asks the model not to, and by hand it is possible too.
- **Two entries of a reply about one thing that contradict each other**: a field that repeats the archive does not
  undo the other entry's, and a reason or a day goes to whatever the merged row records. Both show on the row.
- **An estimate equal to the stored one is no change**, also when the stored one is the AI's and the notes
  now state it: it stays the AI's.
- **Nothing is sent while the archive could not be read**, on the page and in the box alike (owner, 2027-01-02: until then the page sent the notes under a
  warning). It holds also when only a re-read failed and the tasks of the one before are still on screen: «Riprova» is what lets go.
- **An empty proposal in the box asks before closing**, with the words of a form that holds edits, though there is nothing to lose.
- **On a small window the box is tight**: below 640px wide and 30rem tall its whole panel scrolls, so the buttons are not always in view. On a low, wide window (844×390 was measured) the
  reply keeps about 120px or more between title and buttons, less while the band asks.
- **Only Chromium was tried.** In Firefox a button answers Space when it comes up: the guards cancel that too, unseen there. In Safari an Enter that ends a composed
  word is told by its code alone. Whether Enter on a phone's keyboard sends while a word is still underlined needs a real phone; «Leggi» is there anyway.
- **«Da sapere» holds six sentences, the app's first**: beyond that the one on the estimates is the first to go.
- **With settings that could not be read, the hours of the closed tasks are sent worked out on eight-hour
  days**, and nothing says so. While they are still being read «Leggi le note» waits, and says so.
- **The thirty changes a plan can hold were never tried all together** against the 16 000 tokens of a reply.
- A capture with questions takes two of the thirty hourly calls. Whether the model asks too often on the
  owner's real notes is his to judge in use. The sentences for billing and the spend cap were never seen
  from a real refusal, and a real Google outage was only ever produced with a stand-in.
