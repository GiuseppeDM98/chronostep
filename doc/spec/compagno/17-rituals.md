# 17 · Two rituals: «Punto della situazione» and «Chiudi la giornata»

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 06, 07, 08, 10 (`searchJobs`), 14, 16 (`weekStart`) merged. Unblocks: nothing. 18,
> then 19, come after it in number order; 18 does not depend on it.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 05–16.

Two moments of an office day have no place in the app, and the owner chose both (D23):

- **Somebody asks «a che punto sei?».** The answer is on five screens: what was closed
  (`closedOn`), what is in progress, what is waiting and for whom, what moved and why
  (`changes`). The Report gives hours per job and three notes
  (`src/app/report/page.tsx`); nothing gives a text he can paste into a message.
- **The day ends.** At six the only thing that changes is the greeting
  (`src/app/page.tsx:26-30`). The hours of the day were split by the app (spec 08) and nobody has
  looked at the split; when the hours he stated fall short of the day, the difference
  (`Worked.uncovered`) is computed and shown nowhere; what to start with tomorrow is in his head.

## 2. Goal and criteria

| # | Criterion | Proof |
|---|---|---|
| C1 | «Punto della situazione» opens from Oggi, from a job's page and from a project's page, and writes a plain text — done, in progress, waiting, moved and why — since a day he picks, for everything or for that job or project. A job still «Da fare» that was worked on in the period is under «In corso»; a waiting job names the steps closed in the period | `test:status` on `buildStatusReport`, compared with the text of § 7 word for word; captures |
| C2 | The text is computed by rules from the data: the same data gives the same text, whatever order it was read in; no AI is called | `test:status`; the network log of the dialog is empty |
| C3 | Hours are left out unless he ticks «Con le ore»; then they are those of the period, to the quarter hour, «circa» when a part was worked out, and the text says which hours they are | `test:status` |
| C4 | «Copia» puts the text on the clipboard and says so; where the browser refuses or has no clipboard, the text is selected and a sentence says to copy it by hand | Browser script: permission granted, denied, `navigator.clipboard` absent |
| C5 | «Chiudi la giornata» is on Oggi all day; it opens a page listing the jobs worked that day with the hours each was given, today's worked-out hours included, what is uncovered (only when every job of the day has stated hours and they fall short of the day), a way to add a job that left no trace and a way to state the hours of one | `test:verdicts` on `readDayClose`; capture; browser writes read back |
| C6 | Stating hours for a job writes a work-log note «Chiusura di giornata» with that duration on that day, and the others' shares are recomputed on screen | Browser + emulator; the split recomputed by hand |
| C7 | «La prima cosa di domani» is a job or a line of text; closing saves it; Oggi repeats it from the first working day after the close until a day has been worked in between, naming the day it was left, and lists that job first without hiding or softening anything late | Browser with the clock moved to the next working day; `test:verdicts` on `readToday` and `nextDecisions` |
| C8 | On a Friday the page adds the week: the deadlines that moved and the jobs waiting | `test:verdicts` on `readDayClose`; capture with a Friday clock |
| C9 | A closed day can be reopened and closed again, and reopening keeps the first thing he had chosen; it is one document per day | Emulator read: one `days` document for that day, `closedAt` null and `firstNext` unchanged after «Riapri» |
| C10 | Another account cannot read or write a day; the demo account cannot write one; a day that is not a date or a line over 120 characters is refused | `test:rules` |
| C11 | Nothing obliges him to close a day: a day left open takes nothing away and is never held against him. The one difference is a sentence on Oggi after 16:00, which the read-only account does not get | `test:verdicts`: `readToday` with no `days` document is unchanged at 15:59 and gains that sentence alone at 16:00 |
| C12 | The close page stays on the day it was opened, past midnight too, and names that day | Browser: opened at 23:58, clock moved to 00:05, hours stated and day closed: both land on the day before |

What the owner must see in the artifact: the status text for a week of seeded work, with and
without hours, copied into a plain field to show it survives; the close page on a normal day and
on a Friday; Oggi the morning after.

## 3. Decisions

**The owner's** (2026-12-25): D23 both rituals · D24–D27 the days are the measure, the hours are
worked out and he may correct them · D7 the reason of a move is shown when there is one · D15
waiting is its own state · D47 every hour is read to the quarter, stated ones included · D49 a
project's moved deadline has its own history, which the status text does not read · D51 the app's
word is «task» · D54 today's worked-out hours stay out of Oggi's week sentence until the day is
over; the close page shows them · D58 a «Da fare» task already
late and untouched in the period is not in the status text: Oggi and «Nel tempo» say it.

**Adopted, reversible:**

- **A80 · The status text is in the app's voice and in the third person of the work**, not of the
  owner: «Revisione del catalogo: chiuso il 15 gennaio». It can be pasted to a manager or kept.
- **A81 · Its default start is the Monday of the current week; on a Monday, the Monday before**,
  because on a Monday the question is about the week just ended.
- **A82 · «Chiudi la giornata» is always offered and never required** (C11); from 16:00 local
  time Oggi's paragraph ends with «Se vuoi, quando hai finito puoi chiudere la giornata.»
- **A83 · Hours stated at the close are a note whose text is «Chiusura di giornata»**, so they are
  stated hours like any others (spec 08, A34) and every list shows where they came from.
- **A84 · «La prima cosa di domani» is advice, not a task.** Oggi repeats it from the first
  working day after the close until a day has been worked in between, and drops it sooner when that
  job is closed, deleted or worked on, or when a later day is closed.
- **A159 · «Uncovered» is a gap he can fill**: it exists only when every job of the day has stated
  hours and their sum is short of the day by a quarter hour or more. What the rounding of equal
  shares leaves over is not a gap and is not said.
- **A160 · A close is remembered for ten calendar days**, the days the store reads. A first thing
  left before a longer absence is not repeated.
- **A161 · The close page belongs to the day it was opened on**; a reload or a new visit after
  midnight opens the new day.
- **A162 · The pasted text explains itself**: a date of another year carries its year, a deadline
  gone by says «passata», the hours say they are the period's, and a text about one job or project
  names it in its first line.
- **A163 · A closed day is read-only until «Riapri»**; reopening keeps the first thing chosen.
- **A163a · A stated duration is added, never replaced, from the close page**; a wrong one is
  corrected on the job's page, where the note is. A duration goes from 1 minute to 12 hours, as in
  a note (spec 08, A116).
- **A163b · With no task in the archive Oggi shows neither button**; the read-only account sees
  «Punto della situazione», which only reads, and not «Chiudi la giornata».
- **A163c · The status text, the Friday week and its waiting list speak of jobs only**: a step
  that waits or a step's moved deadline is read on its job's page.

## 4. The solution

### 4.1 `src/lib/statusReport.ts` (new, pure)

```ts
/**
 * «Punto della situazione»: what happened since a day, as plain text.
 *
 * Rules over the data, no model: the same archive gives the same text. It is written to be
 * pasted somewhere else, so it carries no markup, and it says on its own what a reader without
 * the app could not know: the year of an old date, that a deadline is past, which hours it counts.
 */
import { formatDayKey, withArticle, type DayKey } from "./dates";
import { dueMoves, ofWhom, type DueMove } from "./facts";
import { weekStart } from "./jobs";
import { shiftDay } from "./workdays";
import { formatHours, workedInScope, type Worked } from "./worked";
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
  /** The title of that job or project, for the first line. */
  about?: string;
};

/** This week's Monday; on a Monday, the one before: the question is then about last week. */
export const defaultSince = (today: DayKey): DayKey => {
  const monday = weekStart(today);
  return monday === today ? shiftDay(today, -7) : monday;
};

/**
 * The jobs whose own deadline moved between two days, each with its moves in that period.
 *
 * A job's whole history is folded first and the period is applied after: a move marked as a
 * mistake is folded into the next one, which can fall on another day.
 */
export const movedDeadlines = (
  tasks: Task[],
  changes: Change[],
  from: DayKey,
  to: DayKey,
): Array<{ task: Task; moves: DueMove[] }> =>
  tasks
    .map((task) => ({
      task,
      moves: dueMoves(
        changes.filter((change) => change.taskId === task.id && !change.stepId),
      ).filter((move) => move.day >= from && move.day <= to),
    }))
    .filter(({ moves }) => moves.length > 0)
    .sort(
      (a, b) =>
        a.moves[0].at.localeCompare(b.moves[0].at) || a.task.title.localeCompare(b.task.title),
    );

export const buildStatusReport = (input: StatusReportInput): string => {
  const { since, today, withHours } = input;
  const tasks = input.tasks.filter((task) => !input.onlyTaskIds || input.onlyTaskIds.has(task.id));
  const within = (day?: DayKey) => day !== undefined && day >= since && day <= today;
  const dayWords = (day: DayKey) =>
    formatDayKey(day, {
      day: "numeric",
      month: "long",
      ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" as const }),
    });
  /** Earliest day first, the undated last, then by title: the order of the archive never shows. */
  const byDay = (dayOf: (task: Task) => DayKey | undefined) => (a: Task, b: Task) =>
    (dayOf(a) ?? "9999").localeCompare(dayOf(b) ?? "9999") || a.title.localeCompare(b.title);

  const workedByTask = workedInScope(input.worked, (day) => within(day));
  let hoursShown = false;
  const hoursOf = (task: Task) => {
    const label = withHours ? formatHours(workedByTask.get(task.id)) : "";
    if (!label) return "";
    hoursShown = true;
    return ` (${label})`;
  };
  const stepsOf = (task: Task) =>
    input.steps
      .filter((step) => step.taskId === task.id)
      .sort((a, b) => a.title.localeCompare(b.title));
  const closedNow = (task: Task) =>
    stepsOf(task).filter((step) => step.status === "done" && within(step.closedOn));
  const closedNowWords = (task: Task) => {
    const titles = closedNow(task).map((step) => step.title);
    if (titles.length === 0) return "";
    return ` · ${titles.length === 1 ? "chiuso" : "chiusi"} in questo periodo: ${titles.join(", ")}`;
  };
  const stepCountWords = (task: Task) => {
    const all = stepsOf(task);
    if (all.length === 0) return "";
    const closed = all.filter((step) => step.status === "done").length;
    if (closed === 0) return ` · nessuno step chiuso su ${all.length}`;
    return ` · ${closed} step ${closed === 1 ? "chiuso" : "chiusi"} su ${all.length}`;
  };

  const done = tasks
    .filter((task) => task.status === "done" && within(task.closedOn))
    .sort(byDay((task) => task.closedOn));
  // A job still «Da fare» belongs here as soon as somebody put their hands on it in the period.
  const inProgress = tasks
    .filter(
      (task) =>
        task.status === "in_progress" ||
        (task.status === "todo" && (workedByTask.has(task.id) || closedNow(task).length > 0)),
    )
    .sort(byDay((task) => task.dueDate));
  const waiting = tasks
    .filter((task) => task.status === "blocked")
    .sort(byDay((task) => task.waitingSince));

  const sections: string[] = [];
  const block = (heading: string, lines: string[]) => {
    if (lines.length > 0) sections.push([heading, ...lines.map((line) => `- ${line}`)].join("\n"));
  };

  block(
    "Fatto",
    done.map(
      (task) =>
        `${task.title}: chiuso ${withArticle("il", dayWords(task.closedOn as DayKey))}${hoursOf(task)}`,
    ),
  );
  block(
    "In corso",
    inProgress.map((task) => {
      const due = task.dueDate
        ? ` · scadenza ${dayWords(task.dueDate)}${task.dueDate < today ? ", passata" : ""}`
        : "";
      return `${task.title}${stepCountWords(task)}${closedNowWords(task)}${due}${hoursOf(task)}`;
    }),
  );
  block(
    "In attesa",
    waiting.map((task) => {
      const who = task.waitingFor ? ` ${ofWhom(task.waitingFor)}` : "";
      const from = task.waitingSince ? ` ${withArticle("dal", dayWords(task.waitingSince))}` : "";
      return `${task.title}: in attesa${who}${from}${closedNowWords(task)}${hoursOf(task)}`;
    }),
  );
  block(
    "Spostato",
    movedDeadlines(tasks, input.changes, since, today).flatMap(({ task, moves }) =>
      moves.map(
        (move) =>
          `${task.title}: ${withArticle("dal", dayWords(move.from))} ${withArticle(
            "al",
            dayWords(move.to),
          )}${move.reason ? `, ${move.reason}` : ""}`,
      ),
    ),
  );
  if (hoursShown) sections.push("Le ore sono quelle di questo periodo.");

  const period =
    since === today
      ? `di oggi, ${dayWords(today)}`
      : `${withArticle("dal", dayWords(since))} ${withArticle("al", dayWords(today))}`;
  const heading = `Punto della situazione ${period}${input.about ? ` · ${input.about}` : ""}`;
  return sections.length === 0
    ? `${heading}\n\nNiente da segnalare in questo periodo.`
    : `${heading}\n\n${sections.join("\n\n")}`;
};
```

From spec 07: `withArticle(preposition, date)` in `src/lib/dates.ts` takes the date already written
out («7 gennaio» → «il 7 gennaio», «8 gennaio» → «l'8 gennaio»), so every call goes through
`dayWords`; `ofWhom(who)` in `src/lib/facts.ts` writes «di Rossi» and «del fornitore».

### 4.2 `src/components/StatusReportDialog.tsx` (new)

A `Dialog` titled «Punto della situazione». Props: `open`, `onClose`, `onlyTaskIds?`, `about?`.
Its `today` is the day it was opened on.

- **«Dal»**: `Field` with a `DateInput`, default `defaultSince(today)`, `max` today. While the
  field is empty or holds a day after today, the text is the one of the default start.
- **«Con le ore»**: a checkbox with its visible label, off at every opening.
- **The text**: `<Field label="Testo" labelHidden>` around a plain
  `<textarea readOnly rows={12} data-cs="field">` with its own `ref` and the classes of a text
  control (`w-full border border-line bg-panel px-3 py-2.5 font-prose text-base text-ink`). It is
  Literata because it is sentences, and a textarea because it can be selected by hand.
- **Footer**: «Copia» (primary) and «Chiudi». «Copia» awaits `navigator.clipboard.writeText(text)`
  inside a `try` in its click handler, so that a missing `navigator.clipboard` lands in the same
  `catch` as a refusal. On success the button reads «Copiato» for two seconds and an
  `aria-live="polite"` line beside it says «Copiato.». In the `catch` the textarea is focused and
  selected and the line reads «Non posso copiare da qui: il testo è selezionato, copialo con ⌘C.»
  — «Ctrl C» in place of «⌘C» where the Cattura button says «Ctrl K» (`isApple` of
  `src/components/AppShell.tsx`).

Opened by a quiet button «Punto della situazione»:

| Page | Where | What it passes |
|---|---|---|
| Oggi | The verdict's actions: [Scrivi che cosa è successo, Chiudi la giornata, Punto della situazione]; not rendered while there are no tasks. In Parsec the three stay clear of the orbits from 1100px (their leftmost stroke is about 700px from the content's left edge there): measured on their boxes, as the first was | nothing |
| A task | The verdict's actions: [Ci ho lavorato oggi, Modifica, Punto della situazione, Elimina] | that id, the task's title |
| A project | The verdict's actions: [Aggiungi un task, Modifica, Punto della situazione, Elimina] | the ids of `tasksOfProject`, the project's title |

The read-only account has it on all three: it reads and writes nothing. Where it is the first of the actions
(that account, and Oggi without the two before it) it is pulled back by its own padding, as `OpenCaptureButton` is:
`data-part="lead"` and `-ml-4`.

### 4.3 The day: data

In `src/lib/types.ts`:

```ts
/** One day as the person closed it. Its id is `<uid>_<day>`. */
export interface DayClose {
  userId: EntityId;
  day: DayKey;
  /** When it was closed. Absent while the day is open again after «Riapri». */
  closedAt?: IsoDateTimeString;
  /** What to start with next: a job, or a line of text. Never both. */
  firstNext?: { taskId?: EntityId; text?: string };
}
```

`firestore.rules`:

```
function validDay(data) {
  let first = data.get('firstNext', null);
  let closed = data.get('closedAt', null);
  return data.day is string && data.day.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$') &&
    (closed == null || (closed is string && closed.size() <= 40)) &&
    (first == null || (first is map &&
      first.keys().hasOnly(['taskId', 'text']) &&
      isText(first.get('taskId', null), 200) &&
      isText(first.get('text', null), 120)));
}

// One document per account and day, named by both. The id is the ownership, as for userSettings,
// so reading a day that was never closed is allowed and returns nothing.
match /days/{dayId} {
  allow read: if signedIn() && dayId.matches('^' + request.auth.uid + '_[0-9]{4}-[0-9]{2}-[0-9]{2}$');
  allow create, update: if mayWrite() &&
    ownsResource(request.resource.data) &&
    validDay(request.resource.data) &&
    dayId == request.auth.uid + '_' + request.resource.data.day;
  allow delete: if mayWrite() && dayId.matches('^' + request.auth.uid + '_.*');
}
```

Store (`src/hooks/useTaskStore.tsx`), both through `ensureCanWrite` and followed by
`rereadAfterWrite`:

```ts
closeDay: (day: DayKey, firstNext?: DayClose["firstNext"]) => Promise<void>;
reopenDay: (day: DayKey) => Promise<void>;
```

```ts
// closeDay: Firestore refuses `undefined`, so what is absent is written as null.
await setDoc(doc(db, "days", `${uid}_${day}`), {
  userId: uid,
  day,
  closedAt: new Date().toISOString(),
  firstNext: firstNext
    ? { taskId: firstNext.taskId ?? null, text: firstNext.text ?? null }
    : null,
});
// reopenDay: the first thing chosen stays in the document.
await updateDoc(doc(db, "days", `${uid}_${day}`), { closedAt: null });
```

The snapshot gains `lastClose?: DayClose`: the document of the most recent day, closed or
reopened, among today and the nine days before. `fetchTaskStoreSnapshot` reads them with ten
`getDocFromServer` calls inside its `Promise.all` (the ids are known: no query, no index; a day
never closed reads as absent), and `toDayCloseModel` turns every stored `null` into `undefined`.

### 4.4 `/close` (new page, `max-w-4xl`)

`src/app/close/page.tsx`. It is not in the navigation. The page keeps the day it was opened on
(`const [day] = useState(() => todayKey(new Date()))`) and uses it for everything it reads and
writes. `closing` is `lastClose` when `lastClose.day === day`; the day is closed when
`closing?.closedAt` is present; `canEdit` is `!isReadOnly` and not closed. `isArchiveUnread` (the page is
`ArchiveUnread` alone), `loadError` with «Riprova» and «Leggo i dati…» are shown as on every page; «Leggo i dati…» stays until the settings
have been read or have failed (`useSettings()`), because without the length of the day no hour is
known, and a failed read shows the note `useWorked()` asks every page for (`WorkdayUnreadNote`). Section
headings are `cs-label`; the sections, lists, fields and notes carry their `data-cs` hook.

- **Dateline**: «Chiusura di *venerdì 16 gennaio*». When `todayKey(useNow())` is no longer `day`, a
  note above the verdict: «È passata la mezzanotte: qui «oggi» è ancora *venerdì 16 gennaio*.»
- **Verdict**, in `src/lib/verdicts.ts`:

```ts
export type DayCloseInput = {
  worked: Worked;
  tasks: Task[];
  changes: Change[];
  day: DayKey;
  /** Present while the day is closed. */
  closedAt?: string;
  /** False for a closed day and for the read-only account: nothing on the page can be added. */
  canEdit: boolean;
};

export type DayCloseReading = {
  verdict: Verdict;
  /** The jobs worked that day, by title; `task` is absent when the job was deleted (listed last). */
  jobs: Array<{ taskId: string; task?: Task; hours: Hours }>;
  /** Fridays only, from Monday to `day`; empty on other days. */
  moved: Array<{ task: Task; moves: DueMove[] }>;
  waiting: Task[];
};

export const readDayClose = (input: DayCloseInput): DayCloseReading;
```

  `n` is `jobs.length`; `gap` is `worked.uncovered.get(day) ?? 0`. First match wins:
  1. `n` is 0 → «Oggi non risulta niente.», neutral, sparse; detail, when `canEdit`: «Se hai
     lavorato a qualcosa che non ha lasciato traccia, aggiungilo qui sotto.»
  2. Saturday or Sunday → «Oggi un task.» / «Oggi *n* task.», neutral.
  3. `gap >= QUARTER_MINUTES` → «Oggi un task, *g*.» / «Oggi *n* task, *g*.», neutral, where *g* is
     «restano scoperti *circa 45m*» under an hour, «resta scoperta *circa 1h*» at one hour and
     «restano scoperte *circa 1h 15m*» above, decided on the minutes rounded to the quarter and
     written with `formatHours({ stated: 0, attributed: gap })`.
  4. Otherwise → «Oggi un task, la giornata è coperta.» / «Oggi *n* task, la giornata è
     coperta.», good.

  When the day is closed the detail opens with «Giornata chiusa alle *hh:mm*.»
  (`formatInstantTime`). On a Friday it ends with up to two sentences, each dropped at zero:
  «Questa settimana si è spostata una scadenza.» / «Questa settimana si sono spostate *k*
  scadenze.», where *k* is `moved.length` (`movedDeadlines` from `weekStart(day)` to `day`: a
  deadline moved twice is one deadline), and «Un task è in attesa.» / «*w* task sono in attesa.»,
  where *w* is `waiting.length` (status `blocked`, longest wait first).
- **«Oggi»**: a ruled list of `jobs`, not rendered when empty. Each row: the title as a link (or
  «Task eliminato», with no link and no field) and `formatHours` of its hours. When it has stated
  minutes, «*1h 15m* dette da te» and a link «Correggi» to the job's page, whose work log holds the
  note. When `canEdit`, a field «Ore» (`Field labelHidden`, `TextInput` with
  `inputMode="decimal"`, placeholder «le sai?») and «Segna», which writes
  `createWorkLog({ taskId, type: "note", message: "Chiusura di giornata", tags: [], timestamp,
  durationMinutes })`, where `timestamp` is `logTimestamp(day === todayKey(now) ? undefined : day,
  now)` with `now = new Date()`: the moment itself, or local noon of `day` past midnight. The
  list then renders again from the store and the other shares change. On a job that already has
  stated minutes the field's hint is «Si aggiungono a quelle già dette.»

  The field is text because a number field reads «0,5» as 5 in a browser that is not Italian. It is
  read by `parseHours` of `src/lib/dates.ts` (spec 07), whose answer is whole minutes with no
  bounds; the page sets them:

  | `parseHours(typed)` | What the page does |
  |---|---|
  | `null` (empty) | Writes nothing and says nothing |
  | `undefined` (not a figure), 0, or more than 720 | Writes nothing; beside the field (`Field`'s `error`) «Fra 1 minuto e 12 ore: per esempio 1,25.», as the dialog of a log entry |
  | 1 to 720 | Writes the note with that `durationMinutes` |

- **«Manca qualcosa?»** (when `canEdit`): a `Field` with a `TextInput` that runs `searchJobs` over
  the tasks not already in the list, closed ones included; the hits are buttons, a step with « ·
  *task title*». Choosing one writes `createWorkLog({ taskId, stepId, type: "mark", tags: [],
  timestamp })`, stamped the same way, with `stepId` only for a step, and the job joins
  the list. With two characters or more and no hit: «Nessun task con queste parole nel titolo.»
- **«Domani, per prima cosa»** — «Lunedì, per prima cosa» on a Friday and on a Saturday, when the
  next working day is not tomorrow. When `canEdit`: one `Field` «Un task, o una riga»
  (`TextInput`, `maxLength` 120) that lists the hits of `searchJobs` over the open tasks. Choosing
  a hit keeps its job, a step's hit standing for its job, and shows the title with «Togli»;
  otherwise the trimmed text is the line, and an empty one is nothing. It starts from
  `closing.firstNext`, and is saved only by «Chiudi la giornata». When the day is closed: the title
  or the line, or «Niente.»
- **«La settimana»** (Fridays, when `moved` or `waiting` is not empty): two ruled lists, each left
  out when empty — «Scadenze spostate», one row per job with each of its moves («dal *16 gennaio*
  all'*11 febbraio*», then the reason) and «In attesa» (the job, then «in attesa di Rossi dal
  *14 gennaio*»; «in attesa dal *14 gennaio*» with nobody named). Whom goes through `ofWhom`, a date
  is written out first and then goes through `withArticle`.
- **Footer**, not for the read-only account: «Chiudi la giornata» (primary) → `closeDay(day, …)`.
  Once closed, «Riapri» (quiet) → `reopenDay(day)`, and the sentence «Puoi ancora correggere:
  riapri, cambia, richiudi.» Something done after the close still changes the list; the day stays
  closed.
- «Segna», each hit of «Manca qualcosa?», «Chiudi la giornata» and «Riapri» each run through a
  `useAsyncAction`: disabled while pending, the error beside the control.

### 4.5 Oggi

- The verdict's actions gain «Chiudi la giornata», a secondary button that links to `/close`, in the
  place § 4.2 gives it; not rendered for the read-only account nor while there are no tasks.
- **`readToday`** takes two more members, `lastClose?: DayClose` and `isReadOnly: boolean`;
  `TodayReading` gains `firstThing?: FirstThing`. The hour is read from `now`.

```ts
/** What the person left to start with, for as long as it holds. */
export type FirstThing = { day: DayKey; task?: Task; text?: string };

const readFirstThing = (
  lastClose: DayClose | undefined,
  tasks: Task[],
  worked: Worked,
  today: DayKey,
): FirstThing | undefined => {
  const left = lastClose?.firstNext;
  if (!left || today < addWorkdays(lastClose.day, 1)) return undefined;
  const workedSince = Array.from(worked.byDay.keys()).some(
    (day) => day > lastClose.day && day < today,
  );
  if (workedSince) return undefined;
  if (left.taskId) {
    const task = tasks.find((candidate) => candidate.id === left.taskId);
    if (!task || task.status === "done" || worked.byDay.get(today)?.has(task.id)) return undefined;
    return { day: lastClose.day, task };
  }
  return left.text ? { day: lastClose.day, text: left.text } : undefined;
};
```

  When there is one, the detail opens with «*Ieri* avevi lasciato per prima cosa *titolo*.», or
  «*Ieri* avevi lasciato per prima cosa «*riga*».» for a line of text. It is put in front after the
  headline is chosen, so it also precedes «Restano *n* task aperti senza fretta.» («Resta 1 task aperto senza fretta.»
  with one; without «senza fretta» when something is due by the next working day). The day is
  «Ieri» when it was yesterday, the weekday with a capital («Venerdì») up to six days back, and
  the weekday with its date («Giovedì 8 gennaio») from seven.
  From 16:00, when there is a job worked today, `isReadOnly` is false and today is not closed
  (`lastClose.day` is not today, or its `closedAt` is absent), the detail ends with «Se vuoi,
  quando hai finito puoi chiudere la giornata.»
- **`nextDecisions`** (two groups since 07: `dated`, sorted and cut at `limit`, then `toChase`, which the page
  recognises by `waiting` and puts after the others), after the sort and before it cuts the list (on Oggi the page cuts, at `FIRST_DECISIONS`,
  and counts what it leaves out: the first thing takes no place there and is not counted), puts `reading.firstThing.task` first:

```ts
  const first = reading.firstThing?.task;
  let room = limit;
  if (first) {
    const at = dated.findIndex((decision) => decision.id === `task-${first.id}`);
    if (at >= 0) {
      // Already there because it is late or due: it moves up and keeps its colour.
      dated.unshift(...dated.splice(at, 1));
    } else if (reading.toChaseTasks.some((task) => task.id === first.id)) {
      // To be chased: first of its group, so that the ceiling never cuts it.
      toChase.sort((a, b) => Number(b.id === `task-${first.id}`) - Number(a.id === `task-${first.id}`));
    } else {
      // One put off to a later «Risentire il» says whom it waits for, never that it is late.
      const waiting = first.status === "blocked" ? waitingOf(first, today) : undefined;
      dated.unshift({ ...taskRow(first, "neutral"), waiting });
      // One row more, so that the added one never pushes out something late.
      room += 1;
    }
  }
  return [...dated.slice(0, room), ...toChase.slice(0, CHASE_ROWS)];
```

  The page draws the row `task-<reading.firstThing.task.id>` before every other, whichever group it is in, and
  leaves it out of the cut and of both counts (`leftOut`, `chaseLeftOut`).

  The sentence and the row come from the same `firstThing`, so they appear and go together; a line
  of text has the sentence only.

## 5. Constraints and traps

- **«A verdict is a checkable claim»**: the status text and the close page print only what the
  store holds; the artifact recounts both by hand.
- **«Never add a write path that skips `ensureCanWrite`»**: `closeDay`, `reopenDay`.
- **The clipboard is written only from a click handler, inside a `try`**: browsers refuse it
  elsewhere, and outside a secure context `navigator.clipboard` does not exist. C4 tests the three
  branches.
- **`dayId.matches` with the uid inside a regular expression**: Firebase uids are alphanumeric;
  the rule is tested with a uid that contains only such characters, and the suite adds a case
  where the id's prefix is another uid.
- **`firstNext.taskId` is not checked against its owner by the rules**: it is only ever looked up
  among the caller's own tasks, where a foreign or deleted id finds nothing and the first thing
  falls silent.
- **«Lateness outranks momentum»** (`src/lib/verdicts.ts`, rule 1): the first thing never changes
  the headline, never softens a late row and never takes a late row's place.
- **A waiting job's deadline is not printed in the status text**: it is not his lateness (D15).
- **A job closed before the app kept dates** has no `closedOn` and is not under «Fatto».
- **Two devices**: the last one to close a day replaces its first thing, with no warning.
- **Ten document reads at every refresh** join the five collection reads in one `Promise.all`:
  one refused read fails the whole archive on every screen, which is why the rules go first (§ 8).
  They are by id and cheap; CLAUDE.md records them beside the known gap on reading everything at
  each refresh.
- **Two kinds of date**: `DayClose.day` is a day key; `closedAt` is an instant shown with
  `formatInstantTime`.
- **«Neutral vocabulary»**: the status text names jobs, never clients or managers; the names in
  it are the ones the owner typed.
- **A record of a project's deadline** has a `projectId` and no `taskId`: `movedDeadlines` matches
  on `taskId` and never sees it.

## 6. Tests

New suite `npm run test:status` → `tests/statusReport.test.mts` (with `register-hooks`, for the imports without an extension), in `npm test` after the last suite before `test:capture`, by the order in the
index (after `test:jobs`). Its fixture is the week of § 7.

| Check | Mutation |
|---|---|
| The fixture week gives the first text of § 7, word for word; a section with no line is omitted | Print empty headings |
| Nothing at all → the heading and «Niente da segnalare in questo periodo.» | Return the heading alone |
| `since === today` → «Punto della situazione di oggi, 16 gennaio» | Always «dal … al …» |
| `defaultSince`: Friday 16 January → the 12th; Monday 19 → the 12th; Sunday 18 → the 12th | Return `weekStart(today)` |
| A job closed before `since` is not under «Fatto»; a move flagged as a mistake is folded into the next («dal 16 gennaio all'11 febbraio»); a step's move and a record with a `projectId` are not listed | Read `change.from` and `change.to` of every record |
| A «Da fare» job with a step closed in the period, and one with only a mark, are under «In corso»; an untouched one is nowhere | Keep `in_progress` only |
| A waiting job names the step it closed in the period | Drop `closedNowWords` from «In attesa» |
| Waiting for «il fornitore» → «in attesa del fornitore dal 14 gennaio»; for nobody → «in attesa dal 14 gennaio» | «di » in place of `ofWhom` |
| An untouched «Da fare» job past its deadline is in no section (D58) | Admit a «Da fare» job whose `dueDate` is before today |
| Steps: none closed → «nessuno step chiuso su 2»; one → «1 step chiuso su 2»; three → «3 step chiusi su 5» | Always «chiusi» |
| A deadline before today says «, passata»; a date of 2025 read in 2026 carries «2025» | Drop the comparison with `today` |
| `withHours` gives the second text of § 7; false → no parenthesis and no last line; true with no hour in the period → no last line | Always print the last line |
| `onlyTaskIds` with `about`, for Migrazione listino, keeps that job's lines and no move of another's, and its title ends the heading | Pass every task to `movedDeadlines` |
| The same input with every array reversed gives an identical string (C2) | Drop the sort of «In corso» |

`test:verdicts`:

| Check | Mutation |
|---|---|
| `readDayClose`: no job; one and three jobs covered; three jobs with no stated hour at 480 minutes read «la giornata è coperta»; one job stated at 435, at 420 and at 405 minutes reads «restano scoperti circa 45m», «resta scoperta circa 1h», «restano scoperte circa 1h 15m»; a Saturday reads «Oggi un task.», neutral | Test the gap before the weekend and drop the singular |
| Closed: the detail opens with the time. With `canEdit` false and no job the detail is empty | Ignore `canEdit` |
| Friday: one and two moved deadlines, one and two waiting, none of either; a deadline moved twice counts one; on a Thursday `moved` and `waiting` are empty | Count the moves |
| `readToday`: closed on Friday the 16th → nothing on Saturday and Sunday, «Venerdì avevi lasciato…» on Monday; closed on Thursday, Friday not worked → «Giovedì…» on Monday; closed on Saturday → «Sabato…» on Monday; closed yesterday → «Ieri…»; closed on Thursday the 8th and nothing worked since → «Giovedì 8 gennaio…» on Friday the 16th | Ask for the previous calendar day |
| The first thing falls when a day was worked in between, when its job is closed, deleted or worked today, and when today is closed; a line of text has the sentence and no row | Drop the search for a day worked in between |
| `nextDecisions`: a first thing already late moves to the top, once, still `bad`; one that is not in the list is first and `neutral`, and five late things are all still there | Push it without looking for it; keep the limit at 5 |
| With no `days` document `readToday` at 15:59 equals the reading without the new members; at 16:00 with a job worked today the only difference is the last sentence; none for the read-only account, on a closed day, or with nothing worked | `>` for `>=` |

`test:rules`: alice creates, reopens (`closedAt: null`), rewrites and deletes
`days/alice_2026-01-12` ✓; reads `days/alice_2026-01-13`, which does not exist ✓; cannot write
`days/alice_2026-01-12` with `day: "2026-01-13"` ✗ nor with `userId: "bob"` ✗; cannot write
`days/alice_pippo` with `day: "pippo"` ✗, a `firstNext` that is a string ✗, one with a third key ✗,
a line of 121 characters ✗, one of 120 ✓; bob cannot read, create, update or delete it ✗; the demo
account cannot write its own ✗ and can read it ✓. Mutations: `allow read: if signedIn()`; drop
`dayId ==`; drop `data.day.matches`; drop the 120 of `isText`; `signedIn()` for `mayWrite()`.

## 7. Verification

**The planted week.** The seed writes relative to the real day, so a throwaway script plants, for
an account of its own, this fixed week; the browser clock is set to it. The working day is 8
hours, today is **Friday 16 January 2026**, 17:00.

| Task | State | What happened |
|---|---|---|
| Revisione del catalogo | Fatto | Started on the 7th, closed on Thursday the 15th |
| Archivio 2025 | Fatto | Closed on Thursday the 8th |
| Migrazione listino | In corso, due 23 January | Five steps: «Esportazione» closed on the 8th, «Codici articolo» on Tuesday the 13th, «Prezzi di vendita» on Friday the 16th, two open |
| Manuale d'uso | In corso, due 11 February | On the 15th the deadline went from 16 to 21 January, marked «era un errore», then from 21 January to 11 February, reason «manca il listino»; on the 16th a note of 120 minutes |
| Listino ricambi | Da fare, no deadline | Two steps: «Elenco fornitori» closed on the 16th, one open |
| Preventivo Rossi | In attesa di Rossi | One step, «Base di calcolo», closed on Tuesday the 13th; waiting since Wednesday the 14th |
| Etichette nuove | Da fare, no deadline | Nothing |

Opened from Oggi, the text must read, word for word:

```
Punto della situazione dal 12 gennaio al 16 gennaio

Fatto
- Revisione del catalogo: chiuso il 15 gennaio

In corso
- Migrazione listino · 3 step chiusi su 5 · chiusi in questo periodo: Codici articolo, Prezzi di vendita · scadenza 23 gennaio
- Manuale d'uso · scadenza 11 febbraio
- Listino ricambi · 1 step chiuso su 2 · chiuso in questo periodo: Elenco fornitori

In attesa
- Preventivo Rossi: in attesa di Rossi dal 14 gennaio · chiuso in questo periodo: Base di calcolo

Spostato
- Manuale d'uso: dal 16 gennaio all'11 febbraio, manca il listino
```

With «Con le ore» the same lines end with, in order, «(circa 8h)», «(circa 7h)», «(2h)», «(circa
3h)» and «(circa 12h)», «Spostato» is unchanged and the text closes with «Le ore sono quelle di
questo periodo.» By hand: Tuesday 480 / 2 = 240 each to Migrazione and Preventivo; Wednesday 480 to
Preventivo; Thursday 480 to Revisione; Friday 120 stated to Manuale and 360 / 2 = 180 each to
Migrazione and Listino.

`/close` on that Friday must read: «Oggi 3 task, la giornata è coperta.» · «Questa settimana si è
spostata una scadenza. Un task è in attesa.» · Listino ricambi circa 3h, Manuale d'uso 2h,
Migrazione listino circa 3h. Stating `1` on Listino ricambi: 1h, 2h, circa 5h. Stating `3` on
Migrazione listino: 1h, 2h, 3h and «Oggi 3 task, restano scoperte circa 2h.»

**Before** (on the merge of the spec implemented before this one): `/` on the planted week with
the clock at 10:00 and at 17:00; Migrazione listino's page and a project's page.

**After**: the same four, then `/` on Monday 19 January at 10:00 after the Friday was closed; the
dialog without and with hours; `/close` on Friday, on Thursday the 15th, on Monday the 12th with
nothing worked, and closed. Every one in Verdetto, Erg, Fucina and Parsec, light and dark, first
viewport at 1440; in Verdetto also in full and at 390.

| Phase | Expected |
|---|---|
| A | Oggi at 10:00 with no closed day: the same words as before, plus two buttons (C11). At 17:00 the paragraph gains its last sentence |
| B | Clock on Friday: the week section appears; on Thursday it does not. Closed on Friday with Listino ricambi: nothing on Saturday; on Monday «Venerdì avevi lasciato per prima cosa Listino ricambi.» and its row is first; after «Ci ho lavorato oggi» on it, sentence and row are gone |
| C | C1 to C9 and C12, every text against the ones above, every write read back from the emulator |
| D | Client SDK under the test user: a `days` document whose id names another day or another uid is refused |
| E | C10; the read-only account opens `/close` from the address: verdict and lists, no field and no button |
| F | Look: the pairs, with an overflow probe at 390. Use: «Copia» with the permission granted, denied, and with `navigator.clipboard` removed: «Copiato.» the first time, the text selected and the sentence with the key the other two; `1,25` and `1.25` typed in a browser in `it-IT` and in one in `en-US`: 75 minutes in the emulator all four times and «1h 15m» on the page; `0,1`: 6 minutes in the emulator; `12`: 720; an empty field writes nothing and says nothing; `0`, `-1`, `abc` and `13` write nothing and read «Fra 1 minuto e 12 ore: per esempio 1,25.»; «Dal» emptied: the text of the default start and never «Invalid Date»; a 120-character line for tomorrow; close without a first thing; close, reopen, close: the first thing is still there; a double click on «Segna» writes one note. Read: the status text checked line by line against the emulator; the close page's split recomputed by hand; an agent that has not read this spec reads the status text alone and says what happened that week |
| G | Emulators and `next dev` stopped by PID; the planted account and its script removed |

Impact on who uses the app: two buttons on Oggi, one on the job and project pages, and one sentence
on Oggi from 16:00 on a day with work in it.

Owner's step, named: **`firebase deploy --only firestore:rules`**, before the merge.

## 8. Rollout

1. The owner deploys the rules **before** the merge. The ten reads of `days` are in the same
   `Promise.all` as the rest of the archive: with the old rules they are refused, and every screen,
   not only this page, says it could not read the data. The new rules change nothing for the old
   code.
2. Merge on «ok, unisci».
3. Owner, on the live site, with his own account: open the status text; close a day; the next
   working morning, read Oggi. That another account is refused is held by `test:rules`; it is not
   probed live, where the only other account is the read-only one.

## 9. Documentation

- **PRODUCT.md**: Operating Context — the two moments, and the sentence that neither is required;
  Capabilities.
- **`doc/guide/tempo.md`**: the close page as the place where the day's split is seen and hours are
  added; A83; when a day has uncovered hours (A159).
- **`doc/guide/riti.md`** (new): the status text's four sections and what puts a line in each,
  «Da fare» jobs worked in the period included and untouched ones left out, late or not; which hours it prints; that it reads jobs, not
  steps' waits nor a project's own deadline; the `days` document, its id and what reopening keeps;
  what «first thing tomorrow» does, when it is forgotten, and the ten days (A160).
- **AGENTS.md**: Data model (`days`), Firestore rules (an id that is the ownership), Commands
  (`test:status`), Code organization (`close/page.tsx`, `StatusReportDialog`, `statusReport`).
- **WORKFLOW.md § 3**: the pages list gains `/close`; the suites list gains `test:status`.
  **`scripts/screenshots.mjs`**: `{ path: "/close", name: "chiusura" }`.
- **README.md**: the data model gains `DayClose`; the suites list gains `test:status`.
- **CLAUDE.md**: Main modules, Tests, Known risks (ten reads by id per refresh; two devices closing
  the same day), «Latest». If this is the last spec left in `doc/spec/compagno/`, the commit
  deletes the index and the folder too, and CLAUDE.md says the series is complete (index, rule
  R9).
- **DESIGN.md**: the status dialog — its text is prose in Literata inside a read-only field — and
  the close page among the 4xl screens; the documenter refreshes `.impeccable/design.json`.
- **Draft Release Temp.md** → New Features: the status summary to copy; closing the day.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Sending the status text anywhere | Not planned: he pastes it |
| A weekly close as a page of its own | The Friday section is it; not planned further |
| «Returning after time away» | Not planned in this series: the owner did not choose it; Oggi already lists what is late and what to chase |
| An AI rewording of the status text | Not planned: C2 |
| A project's own deadline, moved or late, in the status text | Not planned: the project's page tells its history (spec 14) |
| Steps that wait, and steps' moved deadlines, in the status text and in the Friday week | Not planned: the job's page shows them (A163c) |
| Closing a day already gone | Not planned: a note with its day and its hours is written on the job's page (spec 08) |

---

`/implementa doc/spec/compagno/17-rituals.md` · Opus · medium · L · a pure text builder, a new
collection with an id-based rule, a page and a change to Oggi's verdict.
