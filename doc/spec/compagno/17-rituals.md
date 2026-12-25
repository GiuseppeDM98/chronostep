# 17 · Two rituals: «Punto della situazione» and «Chiudi la giornata»

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 07, 08, 10 (`searchJobs`), 14, 16 (`weekStart`) merged. Unblocks: nothing; 18 does
> not depend on it.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 05–16.

Two moments of an office day have no place in the app, and the owner chose both (D23):

- **Somebody asks «a che punto sei?».** The answer is on five screens: what was closed
  (`closedOn`), what is in progress, what is waiting and for whom, what moved and why
  (`changes`). The Report gives hours per job and three notes
  (`src/app/report/page.tsx`); nothing gives a text he can paste into a message.
- **The day ends.** At six the only thing that changes is the greeting
  (`src/app/page.tsx:26-30`). The hours of the day were split by the app (spec 08) and nobody has
  looked at the split; the day's uncovered remainder (`Worked.uncovered`) is computed and shown
  nowhere; what to start with tomorrow is in his head.

## 2. Goal and criteria

| # | Criterion | Proof |
|---|---|---|
| C1 | «Punto della situazione» opens from Oggi, from a job's page and from a project's page, and writes a plain text — done, in progress, waiting, moved and why — since a day he picks, for everything or for that job or project | `test:report` on `buildStatusReport`; captures |
| C2 | The text is computed by rules from the data: the same data gives the same text; no AI is called | `test:report`; the network log is empty |
| C3 | Hours are left out unless he ticks «Con le ore», and then they read as everywhere else («circa …») | `test:report` |
| C4 | «Copia» puts the text on the clipboard and says so; where the browser refuses, the text is selected and a sentence says to copy it by hand | Browser script with clipboard permission granted and denied |
| C5 | «Chiudi la giornata» is on Oggi all day; it opens a page listing the jobs worked today with the hours each was given, what is uncovered, a way to add a job that left no trace and a way to state the hours of one | Capture; browser writes read back |
| C6 | Stating hours for a job writes a work-log note with that duration on that day, and the others' shares are recomputed on screen | Browser + emulator; the split recomputed by hand |
| C7 | «La prima cosa di domani» can be a job or a line of text; closing saves the day; the next working day Oggi says what was left first and lists it first | Browser with the clock moved one working day; `test:verdicts` on `readToday` |
| C8 | On a Friday the page adds the week: the deadlines that moved and the jobs waiting | `test:verdicts` on `readDayClose`; capture with a Friday clock |
| C9 | A closed day can be reopened and closed again; it is one document per day | Emulator read: one `days` document for that day |
| C10 | Another account cannot read or write a day; the demo account cannot write one | `test:rules` |
| C11 | Nothing obliges him to close a day: an unclosed day changes nothing anywhere | `test:verdicts`: `readToday` with no `days` document is unchanged |

What the owner must see in the artifact: the status text for a week of seeded work, with and
without hours, copied into a plain field to show it survives; the close page on a normal day and
on a Friday; Oggi the morning after.

## 3. Decisions

**The owner's** (2026-12-25): D23 both rituals · D24–D27 the days are the measure, the hours are
worked out and he may correct them · D7 the reason of a move is shown when there is one · D15
waiting is its own state.

**Adopted, reversible:**

- **A80 · The status text is in the app's voice and in the third person of the work**, not of the
  owner: «Revisione del catalogo: chiusa il 15 gennaio». It can be pasted to a manager or kept.
- **A81 · Its default start is the Monday of the current week.**
- **A82 · «Chiudi la giornata» is always offered and never required** (C11); after 16:00 local
  time Oggi's verdict gains one sentence that mentions it.
- **A83 · Hours stated at the close are a note with no text** («Chiusura di giornata» is what the
  log list shows for it), so they are stated hours like any others (spec 08, A34).
- **A84 · «La prima cosa di domani» is advice the app repeats once**, the next working day, and
  then forgets when that job is touched or the day ends.

## 4. The solution

### 4.1 `src/lib/statusReport.ts` (new, pure)

```ts
/**
 * «Punto della situazione»: what happened since a day, as plain text.
 *
 * Rules over the data, no model: the same archive gives the same text. It is written to be
 * pasted somewhere else, so it carries no markup and no figure the reader cannot check.
 */
import { formatDayKey, type DayKey } from "./dates";
import { formatHours, type Worked, workedInScope } from "./worked";
import type { Change, Step, Task } from "./types";

export type StatusReportInput = {
  tasks: Task[];
  steps: Step[];
  changes: Change[];
  worked: Worked;
  since: DayKey;
  today: DayKey;
  withHours: boolean;
  /** When set, only these jobs: one job's page, or a project's jobs. */
  onlyTaskIds?: Set<string>;
};

const dayWords = (day: DayKey) => formatDayKey(day, { day: "numeric", month: "long" });

export const buildStatusReport = (input: StatusReportInput): string => {
  const { since, today, withHours } = input;
  const inScope = (task: Task) => !input.onlyTaskIds || input.onlyTaskIds.has(task.id);
  const tasks = input.tasks.filter(inScope);
  const within = (day?: DayKey) => day !== undefined && day >= since && day <= today;
  const hoursByTask = workedInScope(input.worked, (day) => day >= since && day <= today);
  const hoursOf = (task: Task) => {
    const total = hoursByTask.get(task.id);
    const label = total ? formatHours(total) : "";
    return withHours && label ? ` (${label})` : "";
  };

  const done = tasks.filter((task) => task.status === "done" && within(task.closedOn));
  const stepsDone = (task: Task) =>
    input.steps.filter(
      (step) => step.taskId === task.id && step.status === "done" && within(step.closedOn),
    );
  const inProgress = tasks.filter((task) => task.status === "in_progress");
  const waiting = tasks.filter((task) => task.status === "blocked");
  const taskIds = new Set(tasks.map((task) => task.id));
  const moves = input.changes
    .filter(
      (change) =>
        change.field === "dueDate" &&
        !change.correction &&
        !change.stepId &&
        change.from !== null &&
        change.to !== null &&
        taskIds.has(change.taskId) &&
        within(change.day),
    )
    .sort((a, b) => a.at.localeCompare(b.at));
  const titleOf = new Map(tasks.map((task) => [task.id, task.title]));

  const sections: string[] = [];
  const block = (heading: string, lines: string[]) => {
    if (lines.length > 0) sections.push([heading, ...lines.map((line) => `- ${line}`)].join("\n"));
  };

  block(
    "Fatto",
    done.map((task) => `${task.title}: chiuso il ${dayWords(task.closedOn as DayKey)}${hoursOf(task)}`),
  );
  block(
    "In corso",
    inProgress.map((task) => {
      const all = input.steps.filter((step) => step.taskId === task.id);
      const closed = all.filter((step) => step.status === "done").length;
      const fresh = stepsDone(task).map((step) => step.title);
      const parts = [task.title];
      if (all.length > 0) parts.push(`${closed} step su ${all.length}`);
      if (fresh.length > 0) parts.push(`chiusi in questo periodo: ${fresh.join(", ")}`);
      if (task.dueDate) parts.push(`scadenza ${dayWords(task.dueDate)}`);
      return `${parts.join(" · ")}${hoursOf(task)}`;
    }),
  );
  block(
    "In attesa",
    waiting.map((task) => {
      const who = task.waitingFor ? ` di ${task.waitingFor}` : "";
      const since = task.waitingSince ? ` dal ${dayWords(task.waitingSince)}` : "";
      return `${task.title}: in attesa${who}${since}`;
    }),
  );
  block(
    "Spostato",
    moves.map((change) => {
      const reason = change.reason ? `, ${change.reason}` : "";
      return `${titleOf.get(change.taskId)}: dal ${dayWords(change.from as DayKey)} al ${dayWords(
        change.to as DayKey,
      )}${reason}`;
    }),
  );

  const heading =
    since === today
      ? `Punto della situazione di oggi, ${dayWords(today)}`
      : `Punto della situazione dal ${dayWords(since)} al ${dayWords(today)}`;
  return sections.length === 0
    ? `${heading}\n\nNiente da segnalare in questo periodo.`
    : `${heading}\n\n${sections.join("\n\n")}`;
};
```

### 4.2 `src/components/StatusReportDialog.tsx` (new)

A `Dialog` titled «Punto della situazione». Controls: «Dal» (`DateInput`, default the Monday of
this week via `weekStart`, `max` today) and a checkbox «Con le ore» (visible label). Under them
the text in a `<textarea readOnly>` of twelve rows, mono `text-small`, on `panel` — a textarea so
it can be selected by hand. Footer: «Copia» (primary) and «Chiudi». «Copia» calls
`navigator.clipboard.writeText` inside its click handler; on success the button reads «Copiato»
for two seconds (`aria-live="polite"` line beside it); on refusal the textarea is selected and the
line reads «Non posso copiare da qui: il testo è selezionato, usa Ctrl+C.»

Opened by a quiet button «Punto della situazione» on Oggi (in the verdict's action row), on the
task page and on the project page (beside the title's actions), the last two passing
`onlyTaskIds`.

### 4.3 The day: data

```ts
/** One working day as the person closed it. Its id is `<uid>_<day>`. */
export interface DayClose {
  userId: EntityId;
  day: DayKey;
  closedAt: IsoDateTimeString;
  /** What to start with on the next working day: a job, or a line of text. */
  firstNext?: { taskId?: EntityId; text?: string };
}
```

`firestore.rules`:

```
// One document per account and day, named by both. The id is the ownership, as for userSettings,
// so reading a day that was never closed is allowed and returns nothing.
match /days/{dayId} {
  allow read: if signedIn() && dayId.matches('^' + request.auth.uid + '_[0-9]{4}-[0-9]{2}-[0-9]{2}$');
  allow create, update: if mayWrite() &&
    request.resource.data.userId == request.auth.uid &&
    dayId == request.auth.uid + '_' + request.resource.data.day &&
    request.resource.data.closedAt is string &&
    (request.resource.data.get('firstNext', null) == null || request.resource.data.firstNext is map);
  allow delete: if mayWrite() && dayId.matches('^' + request.auth.uid + '_.*');
}
```

Store: `closeDay(day, firstNext?)` → `setDoc(doc(db, "days", `${uid}_${day}`), …)`;
`reopenDay(day)` → `deleteDoc`. The snapshot gains `lastClose?: DayClose` — the most recent of the
last ten calendar days, read with ten `getDocFromServer` calls in parallel at refresh (ids are
known, no query, no index); a day never closed reads as absent.

### 4.4 `/close` (new page, `max-w-4xl`)

- **Verdict** `readDayClose({ worked, tasks, changes, today, workdayMinutes, closed })`:
  1. No job worked today → «Oggi non risulta niente.», neutral, sparse: «Se hai lavorato a
     qualcosa che non ha lasciato traccia, aggiungilo qui sotto.»
  2. Uncovered ≥ 30 minutes → «Oggi *n* lavori; restano scoperte *circa h*.», neutral.
  3. Otherwise → «Oggi *n* lavori, la giornata è coperta.», good.
  Already closed → the same headline, and the detail opens with «Giornata chiusa alle *hh:mm*.»
  On a Friday the detail gains: «Questa settimana si sono spostate *k* scadenze» and «*w* lavori
  sono in attesa».
- **«Oggi»**: a ruled list of the jobs in `worked.byDay.get(today)`: title (link), `formatHours`
  of its share, and a field «Ore» (`number`, `step="0.25"`, `Field labelHidden`, placeholder
  «le sai?») with «Segna» — which writes `createWorkLog({ taskId, type: "note", tags: [],
  timestamp: logTimestamp(today, now), durationMinutes })`; the list then re-renders from the
  store and the other shares change. A job that already has stated minutes today shows them and
  the field adds to them.
- **«Manca qualcosa?»**: a text field that runs `searchJobs`; choosing a hit writes a `mark` for
  it today (spec 08) and it joins the list.
- **«Domani, per prima cosa»**: the same search field to pick a job, or a free line of text (120
  characters); one of the two.
- **«La settimana»** (Fridays only): two ruled lists — «Scadenze spostate» (job, from, to,
  reason) from this week's `changes`, and «In attesa» (job, whom, since).
- **Footer**: «Chiudi la giornata» (primary) → `closeDay`; once closed, «Riapri» (quiet) and the
  sentence «Puoi ancora correggere: riapri, cambia, richiudi.»
- On a Saturday or Sunday the page works the same; hours are only those stated (spec 08, D40).

### 4.5 Oggi

- The verdict's action row gains a secondary button «Chiudi la giornata» (a link to `/close`),
  hidden for the read-only account.
- `readToday` takes `lastClose` and `nowHour`. When `lastClose.day` is the previous working day
  (`workdayOnOrBefore(shift(today, -1))`) and it has a `firstNext`: the detail opens with «Ieri
  avevi lasciato per prima cosa *titolo*.» (or the free text between «»; «Venerdì» in place of
  «Ieri» on a Monday), and `nextDecisions` puts that job first with sentiment `neutral` — unless
  the job is closed, deleted, or already worked today. When `nowHour >= 16`, today is not closed
  and at least one job was worked today, the detail ends with «Quando hai finito, chiudi la
  giornata.»

## 5. Constraints and traps

- **«A verdict is a checkable claim»**: the status text and the close page print only what the
  store holds; the artifact recounts both by hand.
- **«Never add a write path that skips `ensureCanWrite`»**: `closeDay`, `reopenDay`.
- **«Call these only from a click handler, and catch a refusal»** holds for the clipboard in
  every browser: C4 tests both branches.
- **`dayId.matches` with the uid inside a regular expression**: Firebase uids are alphanumeric;
  the rule is tested with a uid that contains only such characters, and the suite adds a case
  where the id's prefix is another uid.
- **Ten document reads at every refresh** join the five collection reads. They are by id and
  cheap; CLAUDE.md records them beside the known gap on reading everything at each refresh.
- **Two kinds of date**: `DayClose.day` is a day key; `closedAt` is an instant shown with
  `formatInstantTime`.
- **«Neutral vocabulary»**: the status text names jobs, never clients or managers; the names in
  it are the ones the owner typed.
- **The Friday section reads `changes` of the week**, Monday to today, corrections excluded.

## 6. Tests

New suite `npm run test:report` → `tests/statusReport.test.mts` (with `register-hooks`, for the
Italian dates), in `npm test` after `test:jobs`.

| Check | Mutation |
|---|---|
| A fixture week gives the four sections in order, each line as specified; an empty section is omitted; nothing at all → «Niente da segnalare in questo periodo.» | Print empty headings |
| `since === today` changes the heading | — |
| A job closed before `since` is not under «Fatto»; a move flagged as a correction is not under «Spostato»; a step's move is not listed | Ignore `correction` |
| `withHours` false → no parenthesis anywhere; true → «(circa 6h)» after a job with attributed hours and «(2h)» after one with only stated | Always print |
| `onlyTaskIds` keeps one job's lines and its moves only | Filter tasks but not changes |
| Two runs on the same input are identical strings (C2) | — |

`test:verdicts`: `readDayClose`'s three rules, the closed variant, the Friday sentences;
`readToday` with a `lastClose` from the previous working day (Monday reads «Venerdì»), with the
job already worked today (no sentence), with none (unchanged, C11), and the 16:00 sentence.
Mutation: use the previous calendar day.

`test:rules`: alice creates, rewrites and deletes `days/alice_2026-01-12` ✓; reads
`days/alice_2026-01-13` that does not exist ✓; cannot write `days/alice_2026-01-12` with
`day: "2026-01-13"` ✗ nor with `userId: "bob"` ✗; bob cannot read or write it ✗; the demo account
cannot write ✗.

## 7. Verification

**Before** (on the merge of 16): `/` with the clock at 10:00 and at 17:00 — Verdetto light, 1440
and 390; a job's page and a project's page headers.

**After**: `/` at both hours and the morning after a closed day; the dialog with and without
hours; `/close` on a normal day, on a Friday, with nothing worked, and closed — Verdetto and Erg,
light and dark at 1440; `/close` and the dialog at 390.

| Phase | Expected |
|---|---|
| A | Oggi with no closed day reads as after spec 16 (C11) |
| B | Clock on Friday: the week section appears; on Monday morning after a Friday close: «Venerdì avevi lasciato…» |
| C | C1 to C9 |
| D | Client SDK under the test user: a `days` document whose id names another day or another uid is refused |
| E | C10 |
| F | Look: the pairs. Use: «Copia» with the permission granted and denied; hours typed with a comma; a 120-character line for tomorrow; close, reopen, close. Read: the status text of a seeded week checked line by line against the emulator; the close page's split recomputed by hand; an agent that has not read this spec reads the status text alone and says what happened that week |
| G | Emulators and `next dev` stopped by PID |

Impact on who uses the app: two buttons on Oggi, one on the job and project pages; nothing if he
never presses them.

Owner's step, named: **`firebase deploy --only firestore:rules`**, before the merge.

## 8. Rollout

Rules, then merge on «ok, unisci». On the live site: open the status text; close a day; the next
working morning, read Oggi.

## 9. Documentation

- **PRODUCT.md**: Operating Context — the two moments, and the sentence that neither is required;
  Capabilities.
- **`doc/guide/tempo.md`**: the close page as the place where the day's split is seen and
  corrected; A83.
- **`doc/guide/riti.md`** (new): the status text's four sections and what puts a line in each;
  the `days` document and its id; what «first thing tomorrow» does and when it is forgotten.
- **AGENTS.md**: Data model (`days`), Firestore rules (an id that is the ownership), Code
  organization. **WORKFLOW.md § 3** → pages: `/close`. **CLAUDE.md**: Main modules, Tests, Known
  risks (ten reads by id per refresh), «Latest». **DESIGN.md**: the status dialog's read-only
  text area as the one mono block of prose, and why.
- **Draft Release Temp.md** → New Features: the status summary to copy; closing the day.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Sending the status text anywhere | Not planned: he pastes it |
| A weekly close as a page of its own | The Friday section is it; not planned further |
| «Returning after time away» | Not planned in this series: the owner did not choose it; Oggi already lists what is late and what to chase |
| An AI rewording of the status text | Not planned: C2 |

---

`/implementa doc/spec/compagno/17-rituals.md` · Opus · medium · L · a pure text builder, a new
collection with an id-based rule, a page and a change to Oggi's verdict.
