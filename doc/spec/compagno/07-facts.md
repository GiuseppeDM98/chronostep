# 07 · Dated facts: waiting, started, closed, estimated, moved

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 01 (`useSettings`), 05, 06 merged. Unblocks: 08 (worked days read the history),
> 09 (the AI proposes these changes), 13–18.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`.

- **A job has three dates and none of them is «when».** `Task` and `Step` carry `createdAt`,
  `updatedAt` and `dueDate` (`src/lib/types.ts:31-59`). `updatedAt` moves on any edit
  (`src/hooks/useTaskStore.tsx:530`), so when a job was finished is not recorded anywhere, nor
  when it was started.
- **Moving a deadline destroys the old one.** `updateTask` writes `dueDate` over the stored value
  (`useTaskStore.tsx:536`). «Di quanto è slittato» cannot be answered.
- **«Ready» has no state.** The owner: «pronto» and «finito» are two moments (D5) — ready means
  *my part is done and I am waiting for someone*. The only stuck state is `blocked`, labelled
  «Fermo» (`src/components/controls.tsx:160`), on tasks only (`StepStatus` has three values,
  `types.ts:21`), with no «who» and no «since». `readToday` treats a blocked task past its due
  date as his own lateness (`src/lib/verdicts.ts:175`).
- **There is no estimate** to compare anything with (D11).

## 2. Goal and criteria

Every job and every step knows when it was started and closed, whom it waits for and since when,
what it was estimated at; every change of status, deadline or estimate leaves a dated record. A
waiting job is not the owner's lateness: it comes back as a thing to chase.

| # | Criterion | Proof |
|---|---|---|
| C1 | Setting a task or a step to «Fatto» stamps `closedOn` with today (or the day given), reopening clears it. A move out of «Da fare» stamps `startedOn` if empty; a move from any other status never does, and neither does creating something already «Fatto». Going back to «Da fare» on the day it started clears `startedOn` | `test:facts` on `deriveFacts`; a browser write read back from the emulator |
| C2 | «In attesa» exists on tasks and on steps, with an optional «chi o che cosa» and an optional «risentire il»; `waitingSince` is stamped; all three are cleared when the status leaves «In attesa» | `test:facts`; `test:rules`; browser write read back |
| C3 | A change of status, due date or estimate and its `changes` record are written together or not at all, at creation too | Script: with the emulator's rules temporarily refusing only the `create` of `changes`, an `updateTask` that moves a date fails and the task's date is unchanged on the server; a `createTask` with a due date fails and no task is there |
| C4 | When a write sets a step to «Fatto», the parents and the task it completes are closed on the same day, with `closedOn` and a record marked `cause: "cascade"`. A parent or a task «In attesa» is never closed this way, and a write that sets no step to «Fatto» closes nothing | Browser: close the last open substep; read the parent and the task back. The same under a task «In attesa»: it stays. Retitle a closed step under a task whose steps are all closed: nothing moves |
| C4a | A step that leaves «Da fare» gives its task `startedOn` when the task is still «Da fare» and has none; the task's status stays and no record is left | Browser write read back |
| C5 | A waiting task or step past its due date is never counted among the late ones nor shown in red. It is listed, in amber, as a thing to chase from its `remindOn`, even when the due date has passed; without one, from the first of its due date and the Nth working day of waiting (N from settings, default 3) | `test:facts` on `isDueToChase`; `test:verdicts` on `readToday`; capture of Oggi with the clock moved |
| C6 | The task page shows its history, newest first, and each row can be marked «Era un errore»; a marked move is folded into the next one and stops counting in the slippage and in the count of moves | `test:facts` on `dueMoves`, `waitingStretches`, `readHistory`; browser: mark, read the record back, the sentence changes |
| C7 | A closed task whose start is known says how long it took in working days, and an open or closed one says how many times and by how much its deadline moved | `test:verdicts` on `readTask` |
| C8 | Deleting a task or a step deletes its `changes` | Browser + emulator read |
| C9 | Another account cannot read, create, flag or delete a `changes` record; the demo account cannot write one; a record cannot be edited except for its `correction` flag | `test:rules`, pairs of the same shape |
| C10 | Documents written before this spec read correctly: no start, no close, no history, and no sentence invents one | `test:verdicts`: a `done` task without `closedOn` says «Chiuso.» and nothing about duration; a waiting one without `waitingSince` states no count. `test:facts`: a task already «In corso» without a start gets none when it closes. `archivio-2025` of the seed, which has no dates, captured before and after |
| C11 | The stored value of the waiting status is still `blocked`: no document is rewritten | `git grep` finds no migration; the seed's blocked task shows «In attesa» |

What the owner must see in the artifact: a task page with its history and one move marked as an
error; the three dialogs with the waiting fields open; Oggi with one thing to chase; the status chip
and the task list filter reading «In attesa».

## 3. Decisions

**The owner's** (2026-12-25): D5 ready ≠ finished: «In attesa», with whom and since when · D7 the
reason for a move is optional and never asked for · D8 a correction is not a slip: every change is
born a move, and a record can be marked «era un errore» · D9 a job starts when he puts his hands
on it, automatically, and he can correct it · D11, D14 an estimate, on tasks and on steps · D13
who gave the estimate is kept (`me` or `ai`) · D15 a waiting job past its date is something to
chase, in amber, not his lateness · D32 one status, «In attesa»: `blocked` is relabelled, gains
who and since, and reaches the steps · D39 chase on the date he gave, otherwise after three working
days, and the three is a setting · D46 a step that leaves «Da fare» gives its task a start date when
the task is still «Da fare» and has none; the task's status does not change · D51 the app's word is
«task» · D53 the completion cascade never closes what is «In attesa», and runs only when a step was
just set to «Fatto» · D59 what waits and has a «Risentire il» is chased from that day, even when its
due date has passed; without one, from the first of its due date and the Nth working day of waiting.

**Adopted, reversible:**

- **A28 · No backfill.** A job closed before this spec has no `closedOn`; nothing is derived from
  `updatedAt`, which moves on any edit. The history starts on the day of the release.
- **A29 · The reason attaches to the due-date move when a change has one, otherwise to the status
  change.** «Slitta al 20 perché manca il listino» explains the date.
- **A30 · The waiting chip is neutral (`ink-muted`) with its own glyph** — two bars. Waiting is
  not a failure; it turns amber on Oggi only when it is time to chase.
- **A31 · In the manual forms the reason is a visible optional field** that appears when a stored
  due date is being changed. It is never required and never focused. D7's «never asked» is about
  the AI and about blocking the save.
- **A32 · `startedOn` and `closedOn` are editable by hand** on the task and step dialogs, and such
  an edit is not a fact: it writes no record.
- **A33 · Creating a task or a step records its status (when it is not «Da fare»), its deadline and
  its estimate as its first facts**, from an empty «Da fare», marked `cause: "created"`. Created
  «In corso» or «In attesa», it has left «Da fare» like any other: it is stamped with a start, and
  D46 applies to its task. Created «Fatto», A111e.
- **A104 · Back to «Da fare» on the day it started, `startedOn` is cleared**: it was a misclick. On
  another day it stays. A start that a step gave to its task stays when the step goes back; it is
  corrected by hand.
- **A105 · Without «Risentire il», the due date itself is a day to chase.** It covers the waits begun
  before this spec, which have no `waitingSince`.
- **A106 · A step «In attesa» is not «il prossimo».** When nothing else is open, the sentence is
  not said.
- **A107 · «Nuovo task» has the waiting fields and the estimate** of the edit dialog.
- **A108 · «Iniziato il» shows whenever the status is not «Da fare» or a start is there, «Chiuso il»
  whenever it is «Fatto», empty ones included**, so that a missing date can be given. The dialog
  refuses a close before the start and a day after today. When the app itself stamped a start later
  than the close the person states, the start takes the day of the close.
- **A109 · Every row of «Storia» can be marked «Era un errore»**, not only the deadline moves. The
  mark is about the history: it changes neither the status nor a stamped date.
- **A110 · What is to be chased has its own five rows on Oggi**, after the five of what is late or
  due, so that five late things do not hide it. A waiting step of a closed task is not chased.
- **A111 · Changing whom one waits for, while the status stays «In attesa», is the same wait**:
  `waitingSince` stays and no record is left.
- **A111a · A step's row says whom it waits for and since when**, beside its due date.
- **A111b · «Non è ancora partito.» is not said of a task that has a start date**: it reads
  «In corso.».
- **A111c · «Stima (ore)» is a text field with a decimal keypad**, read by the app, comma or point,
  to the quarter hour, from 0,25 to 2000. A number field hands over an empty value for what the
  browser's language does not accept, and an empty value clears the estimate. 0 is refused.
- **A111d · «In attesa di» contracts with a leading article**: «in attesa del fornitore».
- **A111e · Something created already «Fatto» has a close and no start**: `closedOn` is today or the
  day given, `startedOn` stays empty, and a step so created gives no start to its task. Nobody knows
  when it began, and no sentence says so; «Iniziato il» is there to fill in.
- **A111f · What waits, is due or past due, and has a later «Risentire il» is said, not listed**: it is
  neither among what is due nor among what is to be chased, the headline of Oggi stays the one the
  rest gives, and one sentence of the paragraph says it is there and until when.

## 4. The solution

### 4.1 Types — contracts K5 and K6 (`src/lib/types.ts`)

```ts
export type StepStatus = "todo" | "in_progress" | "done" | "blocked";

/** Who gave an estimate: the person, or the AI in a proposal the person confirmed. */
export type EstimateSource = "me" | "ai";

/**
 * What a task and a step both know about their own course. Every field is a calendar day or a
 * plain value; none is an instant.
 */
export interface Course {
  /** The day work began. Stamped by the move out of «Da fare»; correctable by hand. */
  startedOn?: DayKey;
  /** The day it was finished. Never there while the status is not `done`. */
  closedOn?: DayKey;
  /** Whom or what it waits for. Meaningful only while the status is `blocked` («In attesa»). */
  waitingFor?: string;
  waitingSince?: DayKey;
  /** The day to chase, when the person gave one. */
  remindOn?: DayKey;
  estimateMinutes?: number;
  estimateBy?: EstimateSource;
}
export interface Task extends Course { /* existing fields */ }
export interface Step extends Course { /* existing fields */ }

export type ChangeField = "status" | "dueDate" | "estimateMinutes";

/**
 * One dated fact about a task or a step: its status, its deadline or its estimate changed.
 * Written in the same batch as the change it records, and never edited afterwards except for
 * `correction`.
 */
export interface Change {
  id: EntityId;
  userId: EntityId;
  taskId: EntityId;
  /** Set when the fact is about a step of that task. */
  stepId?: EntityId;
  field: ChangeField;
  from: string | number | null;
  to: string | number | null;
  /** When it was recorded. */
  at: IsoDateTimeString;
  /** The day it happened: the day recorded, or the day the person stated («finito venerdì»). */
  day: DayKey;
  reason?: string;
  /** True when the person marked it «era un errore»: a typo, not something that happened. */
  correction?: boolean;
  /** Who wrote it: a form or a menu, a confirmed Cattura proposal, a recurring task. */
  via: "hand" | "capture" | "routine";
  /**
   * Set when nobody made this change by itself: `created` came with the document, `cascade` closed
   * what stood above a step just closed.
   */
  cause?: "created" | "cascade";
}

export type TaskStoreSnapshot = { tasks: Task[]; steps: Step[]; workLogs: WorkLog[]; changes: Change[] };
```

`DayKey` is imported from `./dates`. `UserSettings` (K4) gains `remindAfterDays?: number`. Nothing
writes `via: "routine"` before spec 18: it is in the type and in the rule from here, so that they
are written once. Every reader of `changes` groups by `taskId`, and tells a task's own records from
its steps' by `stepId`.

### 4.2 `src/lib/facts.ts` (new, pure) — contract K7

```ts
/**
 * What a change to a task or a step means for its course, and what it leaves in the history.
 *
 * One function decides it for every writer — the dialogs, the inline status menus, the completion
 * cascade, a creation and a confirmed Cattura proposal — so that «closed on» cannot be stamped by
 * one path and forgotten by another.
 */
import { parseHours, type DayKey } from "./dates";
import { workdaysBetween, workdaysSpan } from "./workdays";
import type { Change, Course, EstimateSource, TaskStatus } from "./types";

export const DEFAULT_REMIND_AFTER_DAYS = 3;

export type CourseState = Course & { status: TaskStatus; dueDate?: DayKey };

/** The keys a caller may set. Presence of a key decides, as in every update payload here. */
export type FactPatch = {
  status?: TaskStatus;
  dueDate?: DayKey | null;
  estimateMinutes?: number | null;
  estimateBy?: EstimateSource;
  waitingFor?: string | null;
  remindOn?: DayKey | null;
  /** Corrections by hand. They write no record. */
  startedOn?: DayKey | null;
  closedOn?: DayKey | null;
};

export type FactContext = {
  today: DayKey;
  /** The day the fact happened, when it is not today. */
  day?: DayKey;
  reason?: string;
  via: Change["via"];
  cause?: Change["cause"];
};

export type ChangeDraft = Pick<Change, "field" | "from" | "to" | "day" | "reason" | "via" | "cause">;

export type FactEffects = {
  /** Field values to write on the task or step. `null` clears. Only keys that change are present. */
  data: {
    status?: TaskStatus;
    dueDate?: DayKey | null;
    startedOn?: DayKey | null;
    closedOn?: DayKey | null;
    waitingFor?: string | null;
    waitingSince?: DayKey | null;
    remindOn?: DayKey | null;
    estimateMinutes?: number | null;
    estimateBy?: EstimateSource | null;
  };
  changes: ChangeDraft[];
};

const STARTS_WORK: TaskStatus[] = ["in_progress", "blocked", "done"];

export const deriveFacts = (
  before: CourseState,
  patch: FactPatch,
  context: FactContext,
): FactEffects => {
  const day = context.day ?? context.today;
  const data: FactEffects["data"] = {};
  const changes: ChangeDraft[] = [];
  const status = patch.status ?? before.status;

  // A form sends every key it has, so a key counts only when its value is not the stored one.
  const differs = (key: Exclude<keyof FactPatch, "estimateBy">) =>
    key in patch && (patch[key] ?? null) !== (before[key] ?? null);
  const record = (field: Change["field"], from: Change["from"], to: Change["to"]) =>
    changes.push({ field, from, to, day, via: context.via, cause: context.cause });

  if (status !== before.status) {
    data.status = status;
    record("status", before.status, status);
    // Only a move out of «Da fare» is a start. Work already under way when the app began to keep
    // dates has none, and closing it must not say that it took a day; nor must writing down
    // something that was already finished.
    const bornDone = context.cause === "created" && status === "done";
    if (
      before.status === "todo" &&
      STARTS_WORK.includes(status) &&
      !before.startedOn &&
      !bornDone
    ) {
      data.startedOn = day;
    }
    // Back to «Da fare» on the day it started: it had not started, somebody had misclicked.
    if (status === "todo" && before.startedOn === day) data.startedOn = null;
    if (status === "done") data.closedOn = day;
    else if (before.closedOn) data.closedOn = null;
    if (status === "blocked") data.waitingSince = day;
  }

  // The three waiting fields exist only while the status is «In attesa».
  if (status === "blocked") {
    if (differs("waitingFor")) data.waitingFor = patch.waitingFor?.trim() || null;
    if (differs("remindOn")) data.remindOn = patch.remindOn ?? null;
  } else if (before.status === "blocked") {
    data.waitingFor = null;
    data.waitingSince = null;
    data.remindOn = null;
  }

  if (differs("dueDate")) {
    data.dueDate = patch.dueDate ?? null;
    record("dueDate", before.dueDate ?? null, patch.dueDate ?? null);
  }

  if (differs("estimateMinutes")) {
    data.estimateMinutes = patch.estimateMinutes ?? null;
    data.estimateBy = patch.estimateMinutes == null ? null : patch.estimateBy ?? "me";
    record("estimateMinutes", before.estimateMinutes ?? null, patch.estimateMinutes ?? null);
  }

  // A date corrected by hand wins over the one just derived, and is not a fact.
  if (differs("startedOn")) data.startedOn = patch.startedOn ?? null;
  if (differs("closedOn") && status === "done") data.closedOn = patch.closedOn ?? null;

  // «Finito venerdì» about work stamped as started on Monday: it had started by Friday.
  const startedOn = "startedOn" in data ? data.startedOn : before.startedOn;
  if (data.closedOn && startedOn && data.closedOn < startedOn) data.startedOn = data.closedOn;

  // The reason explains the move when there is one, otherwise the change of status.
  const reason = context.reason?.trim();
  if (reason) {
    const explained =
      changes.find((change) => change.field === "dueDate") ??
      changes.find((change) => change.field === "status");
    if (explained) explained.reason = reason.slice(0, 500);
  }

  return { data, changes };
};

/** A record as it is stored, but for `at`, which the writer adds. Firestore refuses `undefined`. */
export type ChangeRecord = Omit<Change, "id" | "at" | "stepId" | "reason" | "cause"> & {
  stepId: string | null;
  reason: string | null;
  cause: Change["cause"] | null;
};

export const toChangeRecord = (
  userId: string,
  taskId: string,
  stepId: string | null,
  change: ChangeDraft,
): ChangeRecord => ({
  userId,
  taskId,
  stepId,
  ...change,
  reason: change.reason ?? null,
  cause: change.cause ?? null,
  correction: false,
});

/**
 * The course fields and the first records of a task or a step that is being created.
 *
 * It is read as a change from an empty «Da fare», and every record says `created`: a job written
 * down when it was already under way is not work done on the day it was written down.
 *
 * Something created already «Fatto» gets its close and no start: nobody knows when it began.
 *
 * @param stepId - The step's id, or null when what is created is a task.
 */
export const creationRecords = (
  userId: string,
  taskId: string,
  stepId: string | null,
  patch: FactPatch,
  context: FactContext,
): { data: FactEffects["data"]; records: ChangeRecord[] } => {
  const effects = deriveFacts({ status: "todo" }, patch, { ...context, cause: "created" });
  return {
    data: { status: patch.status ?? "todo", dueDate: null, ...effects.data },
    records: effects.changes.map((change) => toChangeRecord(userId, taskId, stepId, change)),
  };
};

/** One field's records, oldest first. */
const recordsOf = (changes: Change[], field: Change["field"]): Change[] =>
  changes
    .filter((change) => change.field === field)
    .sort((a, b) => a.at.localeCompare(b.at));

export type DueMove = { from: DayKey; to: DayKey; day: DayKey; at: string; reason?: string };

/**
 * The times a deadline really moved, oldest first.
 *
 * A record marked «era un errore» is folded into the next one: 15 → 25 by mistake, then 25 → 20,
 * is one move, 15 → 20. What ends where it began is not a move, and neither is giving a deadline
 * to something that had none, or taking it away.
 *
 * @param changes - The records of ONE task or ONE step, any order. Filter by period afterwards:
 *   a record left out breaks the chain.
 */
export const dueMoves = (changes: Change[]): DueMove[] => {
  const records = recordsOf(changes, "dueDate");
  const moves: DueMove[] = [];
  let standing = (records[0]?.from ?? null) as DayKey | null;
  for (const change of records) {
    if (change.correction) continue;
    const to = change.to as DayKey | null;
    if (standing !== null && to !== null && to !== standing) {
      moves.push({ from: standing, to, day: change.day, at: change.at, reason: change.reason });
    }
    standing = to;
  }
  return moves;
};

export type WaitingStretch = { from: DayKey; to: DayKey; open: boolean };

/**
 * The stretches spent «In attesa», oldest first; the last one is open when the wait still goes on.
 *
 * Marked records are skipped, so a wait interrupted by a mistake is one wait. A stretch that would
 * end before it began — closed with an earlier day — is left out.
 *
 * @param changes - The records of ONE task or ONE step, any order.
 */
export const waitingStretches = (changes: Change[], today: DayKey): WaitingStretch[] => {
  const records = recordsOf(changes, "status");
  const stretches: WaitingStretch[] = [];
  let from: DayKey | null = null;
  for (const change of records) {
    if (change.correction) continue;
    if (change.to === "blocked") {
      from = from ?? change.day;
    } else if (from !== null) {
      stretches.push({ from, to: change.day, open: false });
      from = null;
    }
  }
  if (from !== null) {
    // The last record holds the status of now, marked or not.
    const last = records[records.length - 1];
    const open = last.to === "blocked";
    stretches.push({ from, to: open ? today : last.day, open });
  }
  return stretches.filter((stretch) => stretch.from <= stretch.to);
};

/** What the history of one task or step adds up to. */
export type HistoryReading = {
  /** The first deadline it was given, mistakes excluded. */
  firstDue?: DayKey;
  /** How many times the deadline moved. */
  moves: number;
  /** Working days the moves add up to. Negative when the deadline came earlier. */
  slipWorkdays: number;
  /** Working days spent «In attesa», open stretch included. */
  waitingWorkdays: number;
  /** Working days from start to close, both included; at least 1. Absent until both are known. */
  durationWorkdays?: number;
};

/**
 * @param changes - The records of ONE task or ONE step (filter by `stepId` first), any order.
 */
export const readHistory = (
  course: CourseState,
  changes: Change[],
  today: DayKey,
): HistoryReading => {
  const records = recordsOf(changes, "dueDate");
  const firstSet = records.find((change) => !change.correction && change.to !== null);
  const moves = dueMoves(changes);
  return {
    firstDue: (records[0]?.from ?? firstSet?.to ?? course.dueDate) as DayKey | undefined,
    moves: moves.length,
    slipWorkdays: moves.reduce((sum, move) => sum + workdaysBetween(move.from, move.to), 0),
    waitingWorkdays: waitingStretches(changes, today).reduce(
      (sum, stretch) => sum + workdaysBetween(stretch.from, stretch.to),
      0,
    ),
    durationWorkdays:
      course.startedOn && course.closedOn && course.startedOn <= course.closedOn
        ? Math.max(1, workdaysSpan(course.startedOn, course.closedOn))
        : undefined,
  };
};

/**
 * Whether something «In attesa» is to be chased today. The day the person gave decides alone, also
 * past the due date: they have already chased, and said when to do it again. Without one, it is the
 * first of the due date and `remindAfterDays` working days of waiting.
 */
export const isDueToChase = (
  course: CourseState,
  today: DayKey,
  remindAfterDays: number,
): boolean => {
  if (course.status !== "blocked") return false;
  if (course.remindOn) return course.remindOn <= today;
  if (course.dueDate && course.dueDate <= today) return true;
  return course.waitingSince
    ? workdaysBetween(course.waitingSince, today) >= remindAfterDays
    : false;
};

const WITH_ARTICLE: Record<string, string> = {
  il: "del", lo: "dello", la: "della", i: "dei", gli: "degli", le: "delle",
};

/** «di Rossi», «del fornitore», «dell'ufficio»: whom something waits for, after «in attesa». */
export const ofWhom = (who: string): string => {
  const elided = /^l['’]\s*(.+)$/.exec(who);
  if (elided) return `dell'${elided[1]}`;
  const article = /^(il|lo|la|i|gli|le)\s+(.+)$/.exec(who);
  return article ? `${WITH_ARTICLE[article[1]]} ${article[2]}` : `di ${who}`;
};

const MIN_ESTIMATE_MINUTES = 15;
const MAX_ESTIMATE_MINUTES = 2000 * 60;

/**
 * An estimate typed in hours → minutes, to the quarter hour.
 *
 * @returns null for an empty field, undefined for what is not between 0,25 and 2000 hours.
 */
export const parseEstimate = (typed: string): number | null | undefined => {
  const minutes = parseHours(typed);
  if (minutes === null || minutes === undefined) return minutes;
  return minutes >= MIN_ESTIMATE_MINUTES && minutes <= MAX_ESTIMATE_MINUTES
    ? Math.round(minutes / 15) * 15
    : undefined;
};
```

`src/lib/dates.ts` gains three pure functions, which later specs use for the same words:

```ts
export type DayPreposition = "il" | "dal" | "al" | "del";

const ELIDED: Record<DayPreposition, string> = {
  il: "l'", dal: "dall'", al: "all'", del: "dell'",
};

/** Eight and eleven are the two days of the month whose name starts with a vowel. */
const joined = (preposition: DayPreposition, dayOfMonth: number): string =>
  dayOfMonth === 8 || dayOfMonth === 11 ? ELIDED[preposition] : `${preposition} `;

/**
 * The Italian word before a day, with the space or the apostrophe that joins it: «il » before the
 * 7th, «l'» before the 8th, «dall'» before the 11th. For a caller that sets the number apart.
 */
export const beforeDay = (preposition: DayPreposition, day: DayKey): string =>
  joined(preposition, Number(day.slice(8, 10)));

/** The same word joined to a date already written out: «7 gennaio» → «dal 7 gennaio». */
export const withArticle = (preposition: DayPreposition, date: string): string =>
  `${joined(preposition, parseInt(date, 10))}${date}`;

/**
 * Hours typed by a person → whole minutes. Comma and point both work. It sets no limit and rounds
 * to nothing but the minute: what is too little or too much is for the caller to say.
 *
 * @returns null for an empty field, undefined for what is not a number of hours, a sign included.
 */
export const parseHours = (typed: string): number | null | undefined => {
  const value = typed.trim().replace(",", ".");
  if (value === "") return null;
  return /^(\d+\.?\d*|\.\d+)$/.test(value) ? Math.round(Number(value) * 60) : undefined;
};
```

`beforeDay` gives the word alone, for prose in front of a day whose number is a mono figure
(`dayRuns`, § 4.6); `withArticle` gives a whole string, for text with one face, such as one to be
copied. The three outcomes of `parseHours` are a contract: a number of minutes, 0 included; `null`,
the field is empty; `undefined`, it cannot be read. Its callers add their own limits: an estimate
through `parseEstimate`, in `facts.ts`, 0,25 to 2000 hours; 08 and 17 those of a duration and of a day.

`creationRecords` speaks of tasks and steps, and `taskId` is required. Spec 14 adds a last parameter,
`projectId: string | null = null`, and widens `ChangeRecord` and `toChangeRecord` to a project's
records.

### 4.3 `src/hooks/useTaskStore.tsx`

- **Snapshot**: a fourth read, `changes` where `userId == uid`, sorted by `at` descending;
  `changesCollection`; `toChangeModel` (`from` and `to` default to `null`; `stepId`, `reason` and
  `cause` to `undefined`); `defaultState.changes = []`. `toTaskModel` and `toStepModel` read the
  seven `Course` fields (`normalizeDueDate` for the four days).
- **One writer for what exists, one for what is created.** Two module-level helpers replace the
  bare `updateDoc` in `updateTask`, `updateStep` and the completion cascade, and the bare `addDoc`
  of tasks and steps in `createTask`, `createStep`, the task loop of `applyCapturePlan` and
  `writeOutline`:

```ts
/**
 * Apply a change to a task or a step together with the records it leaves, in one batch.
 *
 * Read from the server first: the React snapshot can be a refresh behind, and a stale «before»
 * would record a change that did not happen or miss one that did. Another window can still write
 * between this read and the commit; the record then carries the older «before».
 */
const writeWithFacts = async (
  db: Firestore,
  userId: string,
  target: { kind: "task"; id: string } | { kind: "step"; id: string },
  patch: FactPatch,
  other: Record<string, unknown>,
  context: Omit<FactContext, "today">,
): Promise<void> => {
  const ref = doc(db, target.kind === "task" ? "tasks" : "steps", target.id);
  const snapshot = await getDocFromServer(ref);
  if (!snapshot.exists()) throw new Error("Questo elemento non esiste più.");
  const stored = snapshot.data();
  const before: CourseState = {
    status: stored.status,
    dueDate: normalizeDueDate(stored.dueDate),
    startedOn: stored.startedOn ?? undefined,
    closedOn: stored.closedOn ?? undefined,
    waitingFor: stored.waitingFor ?? undefined,
    waitingSince: stored.waitingSince ?? undefined,
    remindOn: stored.remindOn ?? undefined,
    estimateMinutes: stored.estimateMinutes ?? undefined,
    estimateBy: stored.estimateBy ?? undefined,
  };
  const now = new Date();
  const effects = deriveFacts(before, patch, { ...context, today: todayKey(now) });
  const taskId = target.kind === "task" ? target.id : (stored.taskId as string);
  const stepId = target.kind === "step" ? target.id : null;
  const batch = writeBatch(db);
  batch.update(ref, { ...other, ...effects.data, updatedAt: now.toISOString() });
  effects.changes.forEach((change) => {
    batch.set(doc(changesCollection(db)), {
      ...toChangeRecord(userId, taskId, stepId, change),
      at: now.toISOString(),
    });
  });
  await batch.commit();
};

/**
 * Create a task or a step together with its first records, in one batch.
 *
 * @param data - Every field that is not a fact; a step's names its `taskId`. It may carry its own
 *   `createdAt` and `updatedAt`: the documents of one proposal share one instant.
 * @returns The new document's id.
 */
const createWithFacts = async (
  db: Firestore,
  userId: string,
  kind: "task" | "step",
  data: Record<string, unknown>,
  patch: FactPatch,
  context: Omit<FactContext, "today">,
): Promise<string> => {
  const now = new Date();
  const at = now.toISOString();
  const ref = doc(collection(db, kind === "task" ? "tasks" : "steps"));
  const taskId = kind === "task" ? ref.id : (data.taskId as string);
  const created = creationRecords(userId, taskId, kind === "step" ? ref.id : null, patch, {
    ...context,
    today: todayKey(now),
  });
  const batch = writeBatch(db);
  batch.set(ref, { createdAt: at, updatedAt: at, ...data, ...created.data, userId });
  created.records.forEach((record) => {
    batch.set(doc(changesCollection(db)), { ...record, at });
  });
  await batch.commit();
  return ref.id;
};
```

- **What a step's change does above it** is module-level too: `updateStep` calls `settleAboveStep`,
  and from spec 09 `applyCapturePlan` calls the same pieces in its own order.
  `completeAncestorSteps(db, userId, parentStepId, context)` and
  `completeTask(db, userId, taskId, context)`, both `Promise<void>`, are today's two callbacks moved
  out of the hook, with two changes: they write through
  `writeWithFacts(…, { status: "done" }, {}, { ...context, cause: "cascade" })`, and they stop at a
  parent step or a task whose status is `blocked`.

```ts
/**
 * A task still «Da fare» has begun when one of its steps has: it takes that day as its start. Its
 * status is the person's to change, and the date is not a fact, so no record is left.
 */
const startTaskFromStep = async (
  db: Firestore,
  userId: string,
  taskId: string,
  context: Omit<FactContext, "today">,
): Promise<void> => {
  const snapshot = await getDocFromServer(doc(db, "tasks", taskId));
  if (!snapshot.exists()) return;
  const task = snapshot.data();
  if (task.status !== "todo" || task.startedOn) return;
  const startedOn = context.day ?? todayKey();
  await writeWithFacts(db, userId, { kind: "task", id: taskId }, { startedOn }, {}, context);
};

/**
 * What a step's change of status does to what stands above it, on the day and by the hand of that
 * change. The start comes first: the last step closed in one move both starts its task and
 * completes it.
 */
const settleAboveStep = async (
  db: Firestore,
  userId: string,
  step: { taskId: string; parentStepId?: string },
  moved: { from: StepStatus; to: StepStatus },
  context: Omit<FactContext, "today">,
): Promise<void> => {
  if (moved.from === moved.to) return;
  const above = { via: context.via, day: context.day };
  if (moved.from === "todo") await startTaskFromStep(db, userId, step.taskId, above);
  if (moved.to !== "done") return;
  await completeAncestorSteps(db, userId, step.parentStepId, above);
  await completeTask(db, userId, step.taskId, above);
};
```

- `UpdateTaskInput` and `UpdateStepInput` gain the `FactPatch` keys (`UpdatePayload` already makes
  optional fields nullable) and, on both, a transient `reason?: string` and `day?: DayKey` that
  are passed to the context and never stored on the document.
- `updateTask(id, input)`: the keys of `FactPatch` present in `input` form the patch; `title`,
  `description`, `priority`, `tags` form `other`. `via: "hand"`.
- `updateStep`: the same, with `title`, `description`, `order` and `parentStepId` in `other`; then,
  inside the existing `try`, `settleAboveStep` with the step's parent after the write, the status
  read before it and the one asked for (the same status when `input` has none). A step moved under
  another parent completes nothing by itself.
- `createTask` / `createStep`: `createWithFacts` with `{ via: "hand" }`. After a step created
  «In corso» or «In attesa», `startTaskFromStep`, in a `try` whose failure is not the save's.
- `applyCapturePlan` (task loop) and `writeOutline`: `createWithFacts` with `{ via: "capture" }` and
  the plan's one instant as `createdAt` and `updatedAt`; the returned id takes the place of
  `ref.id`. After its loop, `writeOutline` calls `startTaskFromStep` once when it wrote a step
  «In corso» or «In attesa»; a failure there is not listed. Their failures and sentences are unchanged.
- `deleteTask` deletes `changes` where `userId == uid` and `taskId == id` before the steps and the
  task; `deleteStepWithChildren`, which gains the `userId` parameter, deletes those where
  `userId == uid` and `stepId` is the step's. Both through `deleteAll`.
- New: `flagChange(id: string, correction: boolean): Promise<void>` — `ensureCanWrite`, an
  `updateDoc` of that one field, `await rereadAfterWrite()`.

### 4.4 `firestore.rules`

```
// A task and its first record are written in one batch, so ownership of the task is read from
// the state AFTER the write.
function taskOwnedAfter(taskId) {
  return taskId is string &&
    existsAfter(/databases/$(database)/documents/tasks/$(taskId)) &&
    getAfter(/databases/$(database)/documents/tasks/$(taskId)).data.userId == request.auth.uid;
}

// One end of a change: a status, a day, a number of minutes, or nothing.
function validChangeEnd(value) {
  return value is number || isText(value, 40);
}

function validNewChange(data) {
  return data.field in ['status', 'dueDate', 'estimateMinutes'] &&
    validChangeEnd(data.get('from', null)) && validChangeEnd(data.get('to', null)) &&
    data.at is string && data.day is string && data.day.size() == 10 &&
    data.via in ['hand', 'capture', 'routine'] &&
    data.get('cause', null) in [null, 'created', 'cascade'] &&
    data.correction == false &&
    isText(data.get('reason', null), 500) &&
    (data.get('stepId', null) == null || data.stepId is string);
}

match /changes/{changeId} {
  allow read: if ownsResource(resource.data);
  allow delete: if mayWrite() && ownsResource(resource.data);
  allow create: if mayWrite() &&
                   ownsResource(request.resource.data) &&
                   taskOwnedAfter(request.resource.data.taskId) &&
                   validNewChange(request.resource.data);
  // History is a record: the one thing that may change is whether it was a mistake.
  allow update: if mayWrite() &&
                   ownsResource(resource.data) &&
                   request.resource.data.diff(resource.data).affectedKeys().hasOnly(['correction']) &&
                   request.resource.data.correction is bool;
}
```

`validNewStep`'s status list gains `'blocked'`. `validNewTask` and `validNewStep` gain
`isText(data.get('waitingFor', null), 200)` and
`(data.get('estimateMinutes', null) == null || data.estimateMinutes is number)`.
`validSettings` gains
`(data.get('remindAfterDays', null) == null || (data.remindAfterDays is int && data.remindAfterDays >= 1 && data.remindAfterDays <= 30))`.

### 4.5 Screens

- **`controls.tsx`**: `TASK_STATUS_LABELS.blocked` becomes «In attesa»; `STEP_STATUS_LABELS` gains
  `blocked: "In attesa"`; `STATUS_TONE.blocked` becomes `text-ink-muted`; the `blocked` glyph
  becomes two vertical bars inside the square (`<path d="M4.5 3.5v5M7.5 3.5v5">`).
- **`tasks/page.tsx`**: the filter «Fermi» reads «In attesa».
- **Three dialogs** — «Nuovo task» in `tasks/page.tsx`, the task dialog and the step dialog in
  `tasks/[id]/page.tsx` — share the fields below. `STEP_STATUSES` of `tasks/[id]/page.tsx` gains
  `blocked`, which also feeds the inline menu and the step filter.
  - When the status control reads «In attesa»: «Chi o che cosa aspetti» (text, 200) and «Risentire
    il» (date), both with the hint «Facoltativo.». They are sent only then.
  - «Stima (ore)» (`TextInput`, `inputMode="decimal"`, hint «Facoltativa.»), shown with a comma and
    read by `parseEstimate`; `undefined` keeps the dialog open with «Scrivi le ore in cifre, da 0,25 a
    2000: per esempio 1,25.»
  - Only when editing, while a stored due date is being changed: «Perché si sposta» (text, 500,
    hint «Facoltativo.») under it (A31). It goes to the context as `reason`.
  - Only when editing: «Iniziato il» when the form's status is not «Da fare» or a start is stored;
    «Chiuso il» when the form's status is «Fatto» (A32, A108). A shown field is always sent, empty
    ones as `null`: `deriveFacts` counts it only when it differs from the stored value. Two dates
    that are the wrong way round keep the dialog open with «La chiusura viene prima dell'inizio.»;
    a day after today with «Una data d'inizio o di chiusura non può essere nel futuro.»
  - These refusals are an `ErrorNote` at the top of the form, and nothing is written.
    `hasUnsavedChanges` of each dialog covers the new fields it shows.
- **A step's row**: when it is «In attesa», the line under its title that holds the due date also
  holds `waitingRuns` (§ 4.6), in `font-prose text-tiny text-ink-muted`.
- **«Storia»** is a component, `src/components/ChangeHistory.tsx`, which spec 14 mounts on a
  project's page too:

```tsx
type ChangeHistoryProps = {
  /** The records of what the page is about, any order. */
  changes: Change[];
  /** The titles of the steps those records name; a record of the page's own subject needs none. */
  stepTitles?: Map<string, string>;
  today: DayKey;
  /** Leaves the button out; the section stays. */
  isReadOnly: boolean;
  onFlag: (id: string, correction: boolean) => Promise<void>;
};
```

  It renders nothing without records; otherwise a `<section data-cs="section">` with the `cs-label`
  heading «Storia» and a ruled list (`data-cs="rows"`), newest first by `at`. A row: `day` (mono,
  `formatDayKey` with day, short month and year), then `readChange` (§ 4.6) in `font-prose`, then
  « · *step title*» when it is a step's, then the reason in `ink-muted`. Each row carries a quiet
  button «Era un errore» («Conta di nuovo» when marked), `cs-control`, through `useAsyncAction`; its
  failure is an `ErrorNote` above the list. A marked row is `ink-muted`, with «segnato come errore»
  beside it.
- **Task page**: `ChangeHistory` full width, after the grid that holds Step and Work log, with the
  records of the task and of its steps (`change.taskId === id`) and `onFlag={flagChange}`.
- **`settings/page.tsx`**: a section «Lavoro», after «Tema», with «Sollecita dopo» (`type="number"`,
  integers 1–30, showing 3 when nothing is stored), the words «giorni lavorativi di attesa» and a
  button «Salva», off while the figure is not an integer from 1 to 30 or is the stored one;
  `useSettings().save({ remindAfterDays })` through `useAsyncAction`, a failure in an `ErrorNote`.
  Hidden when `!canSave`; disabled until `isLoaded` and while `loadError` is set. The detail of
  `readSettings` on a read error is «Il tema è quello di questo dispositivo: non so se sul tuo account
  ce n'è un altro.» while the account's theme is not known (`isWorldKnown`), and not for the demo account. Oggi and the task page then use the default.

### 4.6 Verdicts (`src/lib/verdicts.ts`)

Oggi and the task page pass `remindAfterDays: settings.remindAfterDays ?? DEFAULT_REMIND_AFTER_DAYS`;
`TodayInput` and `TaskInput` take it as an optional field with that same default.

- **`readToday`**. A task or step whose status is `blocked` is removed from the four due sets (D15).
  `TodayReading` gains `toChaseTasks: Task[]` and `toChaseSteps: Step[]`: those for which
  `isDueToChase`, without the steps of a closed task. Sentence, after the «scadono» one: «Aspetti
  una risposta su *n* cose da sollecitare.» / «…su *1* cosa da sollecitare.» (`countRuns`, `warn`),
  absent at zero. Right after it, on the `blocked` tasks and steps (not those of a closed task) with
  `dueDate <= today` and `remindOn > today`, whatever the headline (A111f): «*1* cosa in attesa ha la
  scadenza arrivata o passata: la risenti il *20* gennaio.» / «*n* cose in attesa hanno la scadenza
  arrivata o passata: la prima la risenti il *20* gennaio.», with `countRuns`, no sentiment, and the
  earliest `remindOn` through `dayRuns("il", …)` and `yearOrMonth` («l'*8* gennaio»); absent at zero.
  Headline order: late → due today → **to chase** («C'è una risposta da
  sollecitare.» / «Ci sono *n* risposte da sollecitare.», `warn`) → nothing open → nothing due.
- **`nextDecisions`**: `limit` holds the late and due rows as today, sorted from the oldest deadline;
  after them, outside that sort, come at most five rows to chase, a ceiling of their own because Oggi
  passes no limit for the first group (its test passes `Number.POSITIVE_INFINITY` and six to chase),
  steps first, sentiment `warn`, with a new `NextDecision.waiting?: Waiting`, its
  `workdays` counted from `waitingSince` to `todayKey(now)` and absent without a `waitingSince`. Such
  a row prints `waitingRuns(decision.waiting, "warn")` in the place of its due phrase, in
  `font-prose text-tiny text-warn`: «in attesa di *chi* da *n* giorni lavorativi».
  The page cuts the late and due rows itself and counts what it leaves out («Altre *n* cose sono scadute o
  scadono oggi.», `FIRST_DECISIONS`): the rows to chase stay out of that cut and of that count.
  `Verdict.tsx` exports `Runs` (`{ runs: Run[] }`), which draws a list of runs; `RunSpan`, which draws one, stays
  private to that file. The rows and «Storia» use `Runs`.
- **Words shared by the screens**, in `verdicts.ts`:

```ts
/** «dal 15», «all'8 gennaio», «il 3 febbraio 2027»: the numbers in the mono face, the rest prose. */
const dayRuns = (
  preposition: DayPreposition,
  day: DayKey,
  upTo: "day" | "month" | "year",
): Run[] => {
  const runs = [text(beforeDay(preposition, day)), figure(String(Number(day.slice(8, 10))))];
  if (upTo !== "day") runs.push(text(` ${formatDayKey(day, { month: "long" })}`));
  if (upTo === "year") runs.push(text(" "), figure(day.slice(0, 4)));
  return runs;
};

/** The year is said only when it is not this one, or when two days are in different years. */
const yearOrMonth = (days: DayKey[], today: DayKey): "month" | "year" =>
  days.every((day) => day.slice(0, 4) === today.slice(0, 4)) ? "month" : "year";

/** One record of the history, as a sentence. `labels` are the words of the status chips. */
export const readChange = (
  change: Change,
  today: DayKey,
  labels: Record<TaskStatus, string>,
): Run[] => {
  if (change.field === "status") {
    const after = `«${labels[change.to as TaskStatus]}»`;
    return change.cause === "created"
      ? [text(`creato ${after}`)]
      : [text(`da «${labels[change.from as TaskStatus]}» a ${after}`)];
  }
  if (change.field === "estimateMinutes") {
    if (change.to === null) return [text("stima tolta")];
    const after = figure(formatMinutes(Number(change.to)));
    return change.from === null
      ? [text("stima fissata a "), after]
      : [text("stima da "), figure(formatMinutes(Number(change.from))), text(" a "), after];
  }
  if (change.to === null) return [text("scadenza tolta")];
  const to = change.to as DayKey;
  if (change.from === null) {
    return [text("scadenza fissata "), ...dayRuns("al", to, yearOrMonth([to], today))];
  }
  const from = change.from as DayKey;
  const upTo = yearOrMonth([from, to], today);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return [
    text("scadenza "),
    ...dayRuns("dal", from, sameMonth ? "day" : upTo),
    text(" "),
    ...dayRuns("al", to, upTo),
  ];
};

/** Whom something «In attesa» waits for, and for how long. Either half can be unknown. */
export type Waiting = { for?: string; workdays?: number };

export const waitingRuns = (waiting: Waiting, sentiment?: Sentiment): Run[] => [
  text(waiting.for ? `in attesa ${ofWhom(waiting.for)}` : "in attesa"),
  ...(waiting.workdays
    ? [text(" da "), ...countRuns(waiting.workdays, "giorno lavorativo", "giorni lavorativi", sentiment)]
    : []),
];
```

- **`readTask`** takes `changes?: Change[]` (default `[]`) and reads `readHistory` on the records with
  this `taskId` and no `stepId`.
  - Headline of a `blocked` task: «In attesa di *chi*.» (`ofWhom`) or «In attesa.», `neutral`; when
    `isDueToChase`, «Da sollecitare: aspetti da *n* giorni lavorativi.» («da 1 giorno lavorativo»),
    `warn`, and «Da sollecitare.» when `waitingSince` is missing or the count is 0. It is never «In
    ritardo»: the sentence on a due date that has passed keeps its words and loses its `bad`.
  - «Non è ancora partito.» also needs `!task.startedOn` (A111b).
  - `firstUnfinishedInTreeOrder` returns a step only when it is neither `done` nor `blocked` and none
    of its direct children is unfinished (A106): a parent left with nothing but waiting children is
    waiting too.
  - The detail gains, after the due-date sentence and in this order, each absent when it has
    nothing to say, with `countRuns` for every count and «giorno lavorativo» in the singular:
    1. to chase, with a «chi»: «In attesa di *chi*.»
    2. closed: «Iniziato il *d*, chiuso il *d*: *n* giorni lavorativi.»; without a duration but with
       `closedOn`, «Chiuso il *d*.»; days through `dayRuns("il", …)`, with the year by
       `yearOrMonth`.
    3. `moves ≥ 1`, by the table below.
    4. `waitingWorkdays ≥ 1`: «*n* giorni lavorativi in attesa.», left out when the headline already
       says the same count.

| `moves` | `slipWorkdays` | Sentence |
|---|---|---|
| 1 | > 0 | «La scadenza si è spostata *1* volta, di *m* giorni lavorativi.» |
| ≥ 2 | > 0 | «La scadenza si è spostata *n* volte, di *m* giorni lavorativi in tutto.» |
| 1 | < 0 | «La scadenza si è spostata *1* volta, anticipata di *m* giorni lavorativi.» |
| ≥ 2 | < 0 | «La scadenza si è spostata *n* volte, anticipata di *m* giorni lavorativi in tutto.» |
| ≥ 2 | 0, and `firstDue` is the due date | «La scadenza si è spostata *n* volte ed è tornata dov'era.» |
| ≥ 1 | 0 otherwise (Friday to Sunday) | «La scadenza si è spostata *1* volta.» / «…*n* volte.» |

- **`readTaskList`**: «è fermo / sono fermi» becomes «è in attesa / sono in attesa», and the
  figure loses its `bad` sentiment; a blocked task is excluded from `overdue`.

## 5. Constraints and traps

- **«Never test `!== undefined` on an update payload»** (AGENTS.md). `deriveFacts` asks
  whether the key is there and whether its value differs from the stored one; the forms send
  `{ remindOn: null }` for an emptied date.
- **«Never add a write path that skips `ensureCanWrite`.»** `flagChange` and every caller of
  `writeWithFacts` and `createWithFacts` pass through it.
- **«Writes re-fetch the snapshot.»** The fourth collection joins the `Promise.all` of
  `fetchTaskStoreSnapshot`: one refused read fails the four of them, which is why the rules go
  first (§ 8). The re-reads per write are unchanged.
- **The completion cascade must not fail the save** (`useTaskStore.tsx:681-698`): `settleAboveStep`
  stays inside the `try`, and its writes are separate batches from the step's own.
- **`addDoc` is not used for a task or a step any more.** `applyCapturePlan` and `writeOutline` write
  status and deadline too: left on `addDoc`, a task proposed «Fatto» has no close and no history,
  and no backfill will give it one (A28).
- **A query the rules can prove**: `changes` are read and cascade-deleted with `userId == uid` in
  the query; two equality filters need no composite index.
- **`existsAfter` / `getAfter`** are evaluated against the batch's outcome; `test:rules` must
  include the case «task and record in one batch» *and* «record alone for a task that does not
  exist», or the rule is untested in the half that matters.
- **«Cascade deletes are not transactional»** (CLAUDE.md, known gap): `changes` are deleted
  before the document they belong to, like logs.
- **Fold first, filter after.** A reader that wants the moves of one period calls `dueMoves` on all
  the records of the task and filters what comes out.
- **«A deployed ruleset propagates gradually»**: see § 8.
- **Colour means judgement**: the «In attesa» chip is `ink-muted`; amber appears only where the
  verdict says *chase*.

## 6. Tests

New suite `npm run test:facts` → `tests/facts.test.mts` (with `register-hooks`), added to
`npm test` after `test:themes`.

| Check | Mutation |
|---|---|
| `todo → in_progress`: `startedOn = today`, one status record; again `in_progress → done`: `closedOn = today`, `startedOn` untouched | Drop `!before.startedOn` and the test on `todo` |
| `in_progress → done` and `blocked → done` with no stored start: `closedOn` only, no `startedOn` key | Drop `before.status === "todo"` |
| `in_progress → todo` with `startedOn` today: `null`; with `startedOn` yesterday: no key | Clear it whatever the day |
| `todo → done` with `day` given: both dates are that day; the record's `day` is that day | Use `context.today` |
| Started Monday 12, then `done` with `day` Friday 9: `closedOn` and `startedOn` are both the 9th | Drop the comparison of the two dates |
| `done → in_progress`: `closedOn` cleared (`null`), `startedOn` kept | Drop the `else if` |
| `→ blocked` with `waitingFor` and `remindOn`: stored, `waitingSince = day`; `blocked → in_progress`: the three cleared; a new `waitingFor` on a task that stays `blocked`: no `waitingSince` key, no record | Clear only `waitingFor` |
| `waitingFor` in a patch whose resulting status is not `blocked` writes nothing | Remove the `status === "blocked"` guard |
| Same status in the patch: no record, no `status` key in `data` | Compare with `in` only |
| Due date `2026-01-15 → 2026-01-20` with a reason: one `dueDate` record carrying the reason; with a status change in the same patch, the reason is on the date | Attach to the first record |
| Due date set to the stored value, and `undefined` over `undefined`: no record | Compare `!==` without `?? null` |
| Estimate 480 → 720 by `ai`: record, `estimateBy: "ai"`; cleared: `estimateBy` null | Leave `estimateBy` on clear |
| `startedOn` given by hand with no other change: written, **no record** | Push a record |
| The dialog's empty keys: `todo → in_progress` with `startedOn: null` is stamped; `done` without `closedOn`, patch `closedOn: null`: `data` empty; `done` with `closedOn`, patch `null`: cleared | `differs` without the comparison with `before` |
| `creationRecords` of a task «In attesa» with a due date and an estimate: three records, all `cause: "created"`, `reason` and `stepId` null; `data` holds status, `startedOn`, `waitingSince`. «Da fare» with nothing else: no record, `data` is `{ status: "todo", dueDate: null }` | Drop `cause: "created"` |
| `creationRecords` of something «Fatto»: `closedOn` is the day given, no `startedOn` key, one record; with `startedOn` in the patch, it is written; «In corso»: `startedOn` is the day. `todo → done` of something that exists stamps both | Drop `!bornDone` |
| A context with `cause: "cascade"`, `day` and `via: "capture"`: the record carries all three | Leave `cause` out of the record |
| `dueMoves`: 15 → 25 marked, 25 → 20 → one move, 15 → 20; 15 Jan → 15 Feb marked, then back to 15 Jan → none; `null → 15`, `15 → null`, `null → 30` → none; records given newest first → the same answers | Take each move's `from` from its own record |
| `waitingStretches`: Mon 5 → Thu 8 is one closed stretch; blocked Mon 5, `done` Wed 7 marked, blocked again Thu 8 → one open stretch from Mon 5 to today; blocked Mon 12, `done` recorded with `day` Fri 9 → none | Start again at the second `blocked` |
| `readHistory` on 15 → 20 → 22 → 27 January 2026: nothing marked, `moves` 3 and `slipWorkdays` 8; the first or the second marked, 2 and 8; the last marked, 2 and 5; `firstDue` the 15th in all four. 15 Jan → 15 Feb marked, then back: 0 and 0 | Count the marked one |
| `readHistory`: waiting Mon → Thu = 3 plus an open stretch to today; duration Mon–Fri = 5, same day = 1, Sat–Sat = 1, close before start or a date missing → `undefined` | Start waiting at `at` instead of `day` |
| `isDueToChase`: `remindOn` today → true, tomorrow → false; no `remindOn`, waiting 3 workdays with N=3 → true, 2 → false; no `waitingSince` → false; due today, or last week, with `remindOn` next week → false; due last week with neither `remindOn` nor `waitingSince` → true; due next week, waiting 3 workdays → true; status not blocked → false | `>` instead of `>=`; put the line on `dueDate` before the one on `remindOn`; drop it |
| `ofWhom`: «di Rossi», «del fornitore», «dello studio legale», «dell'ufficio», «di Lo Presti» | Match the article in any case |
| `beforeDay` on the 1st, 8th, 11th and 18th: «il », «l'», «l'», «il »; «dal », «dall'», «dall'», «dal »; «al », «all'», «all'», «al ». `withArticle`: «il 7 gennaio», «l'8 gennaio», «dall'11 gennaio», «al 18 gennaio», «dell'8 gennaio», «del 9 gennaio» | Test `dayOfMonth === 8` alone |
| `parseHours`: «1,25» and «1.25» → 75, «1,3» → 78, «,5» → 30, «0» → 0, «2001» → 120060, «» → null, «abc», «-1», «1,2,3» → undefined | Drop the `replace` |
| `parseEstimate`: «1,25» → 75, «1,3» → 75, «» → null, «0», «0,1», «2001», «abc» → undefined | Drop the lower limit |

`test:verdicts`:

| Check | Mutation |
|---|---|
| `readToday` leaves `blocked` out of late and due, and lists it in `toChaseTasks` / `toChaseSteps` on the right day (C5); a waiting step of a closed task is in neither | Put `blocked` back among the late |
| Headline order late > today > chase > nothing due; one waiting task due today, with no «Risentire il», and nothing else: «C'è una risposta da sollecitare.», `warn`, never «Oggi non scade niente.» | Move the chase rule after «nothing due» |
| A111f, today 14 January 2026. One waiting task due today with `remindOn` the 20th, nothing else: headline «Oggi non scade niente.», `toChaseTasks` and `dueTodayTasks` empty, and the paragraph holds «1 cosa in attesa ha la scadenza arrivata o passata: la risenti il 20 gennaio.», with no `warn` or `bad` run. With a waiting step due last week and `remindOn` 8 February: «2 cose in attesa hanno la scadenza arrivata o passata: la prima la risenti il 20 gennaio.»; that step alone: «…la risenti l'8 febbraio.» On the 20th the sentence no longer counts the task, which is in `toChaseTasks` | Drop the sentence; take the latest `remindOn` |
| `nextDecisions` with six late things and one to chase: five late rows, then the one to chase, with `waiting` | Cut the whole list at `limit` |
| `nextDecisions` with no limit, six late things and six to chase: the six late, then five to chase | Use `limit` for the second group too |
| `readTask` of a task «In attesa»: «In attesa.», `neutral`; with a «chi», «In attesa di Rossi.»; to chase, «Da sollecitare: aspetti da 4 giorni lavorativi.», `warn`; with only `remindOn` and no `waitingSince`, «Da sollecitare.»; past its due date with `remindOn` next week, «In attesa.»; past its due date, no run of the detail is `bad` | Count from a missing `waitingSince`; leave `bad` on the due clause |
| `waitingRuns`: «in attesa di Rossi da 4 giorni lavorativi», «in attesa del fornitore da 1 giorno lavorativo», and «in attesa» with a count of 0 or none | Print the zero |
| The next step skips one «In attesa»; with only that one left, inside a parent «In corso», there is no `nextStep` | Return the parent |
| A `todo` task with `startedOn` and no closed step reads «In corso.»; without it «Non è ancora partito.» | Drop `!task.startedOn` |
| C7: each row of the table of § 4.6; «Iniziato l'8 gennaio, chiuso il 9 gennaio: 2 giorni lavorativi.»; «1 giorno lavorativo» | Print the clause at zero |
| C10: a `done` task without `closedOn` says «Chiuso.» and no duration; with `closedOn` alone, «Chiuso il *d*.» | Say a duration without `startedOn` |
| `readChange`: «scadenza dal 15 al 20 gennaio», «scadenza dall'11 gennaio all'8 febbraio», «scadenza dal 28 dicembre 2025 al 7 gennaio 2026», «scadenza fissata all'8 gennaio», «scadenza tolta», «da «In corso» a «In attesa»», «creato «In corso»», «stima da 8h a 12h», «stima fissata a 8h», «stima tolta» | Never print the year |
| `readTaskList`: a waiting task past its date is not «già scaduto»; «1 è in attesa.» with no `bad` | Keep `blocked` in `overdue` |

The check «un task bloccato è cattiva notizia, non neutra» (`tests/verdicts.test.mts:352`) is
replaced by the `readTask` one above.

`test:rules`, each refusal beside the same write accepted:

| Check | Mutation |
|---|---|
| alice creates a task and its record in one batch ✓, a step and its record in one batch ✓; a record alone for a task that does not exist ✗ | Replace `taskOwnedAfter` with `taskOwned`; for the last, drop it |
| bob cannot read, flag or delete alice's record, nor create one for alice's task ✗; alice can ✓ | `allow read: if signedIn()`; drop `ownsResource` from `update` and from `delete` |
| alice flags her own ✓; she cannot change `to`, `day` or `reason` ✗ | Drop `hasOnly` |
| `via` «hand», «capture», «routine» ✓, «robot» ✗; `cause` null, «created», «cascade» ✓, «robot» ✗; a reason of 501 characters, a `to` of 41, `correction: true` at creation ✗ | Remove the matching line of `validNewChange`, one at a time |
| The app's own queries on `changes` pass: by `userId`; by `userId` and `taskId`; by `userId` and `stepId`; the delete of what they return | `allow delete: if false` |
| The demo account cannot create or flag ✗ and can read its own ✓ | Drop `mayWrite()` |
| A step created `blocked` ✓; a `waitingFor` of 201 characters ✗ on a task and on a step | Take `'blocked'` out of `validNewStep`; drop the `waitingFor` line |
| `remindAfterDays` 0, 31 and 2.5 ✗, 3 ✓ | Drop the line from `validSettings` |

`test:capture`, in the check «una rilettura fallita non fa risultare fallita la scrittura…»:

- the literal counts of `await rereadAfterWrite();`, `getDocFromServer(` and `getDocsFromServer(` are
  replaced by two properties: the store holds no `getDocs(` and no `getDoc(`; and every
  `useCallback` of the store whose body writes (`addDoc(`, `updateDoc(`, `deleteDoc(`,
  `writeBatch(`, `deleteAll(`, `deleteStepWithChildren(`, `writeWithFacts(`, `createWithFacts(`)
  contains `ensureCanWrite()` and `await rereadAfterWrite()`. The test first asserts that it found
  `flagChange` among them. Mutations: remove either call from `flagChange`;
- its anchor `await updateDoc(doc(db, "steps", id), data);` becomes `await writeWithFacts(` inside
  `updateStep`, and what must sit in the `try` after it is `settleAboveStep(`. Mutation: move the
  call out of the `try`;
- a new check, from the source: `completeAncestorSteps` and `completeTask` stop at `blocked`, and in
  `settleAboveStep` `if (moved.to !== "done") return;` comes before both. Mutation: delete the line.

## 7. Verification

**Data**: the seed of § 9, in the before too: the old code ignores the fields and the collection it
does not know.

**Before** (on the merge of the spec implemented before this one): `/`, `/tasks`, `/tasks` with the
filter «Fermi», `/tasks/preventivo-rossi`, `/tasks/contratto-fornitore`, `/tasks/archivio-2025`, the
«Nuovo task», task and step dialogs, `/settings`. In full in Verdetto light at 1440 and 390, the
three dialogs included; the first viewport in the four worlds, light and dark, at 1440 (R4).

**After**: the same, plus, at the same widths and in the same worlds: `/tasks/revisione-catalogo` with
«Storia» and one move marked; the three dialogs with «In attesa» selected; Oggi with the clock on the
second working day after the seeding, where «Revisione contratto fornitore» is to be chased; the
same Oggi with every late or same-day due date emptied by the script, where the headline is «C'è una
risposta da sollecitare.»

| Phase | Expected |
|---|---|
| A | The seeded account opens every screen; its `blocked` task reads «In attesa» (C11); Report, Insights, Timeline identical but for the word and glyph of the waiting status; `archivio-2025` still says «Chiuso.» and no duration (C10) |
| B | A step set to «In attesa» from its inline menu is stored `blocked` |
| C | C1, C2, C4, C4a, C5, C6, C7, C8 in the browser, each read back from the emulator with the client SDK. A task proposed by Cattura as «Fatto», with a step «In corso», is written through a planted plan (no model call): dates and records are there, `via: "capture"`, `cause: "created"`, and the task has a close and no start. `contratto-fornitore` with its due date passed and «Risentire il» two working days ahead is not on the list of Oggi until that day, and the paragraph says «1 cosa in attesa ha la scadenza arrivata o passata: la risenti il *d*.» `revisione-catalogo` says «La scadenza si è spostata 2 volte, di 7 giorni lavorativi in tutto.»; its first move marked, «…1 volta, di 7 giorni lavorativi.» |
| C (C3) | With the emulator's rules refusing the `create` of `changes`: the move of a date and the creation of a task with a date both fail with a sentence, and the server holds neither. With rules that refuse its `read` too, every page shows the read error: what § 8 says of the old rules |
| D | With the client SDK under the test user: a `changes` document for a task of another uid is refused; an update of `reason` on one's own is refused |
| E | C9 — `npm run test:rules`, the two equality queries included: no composite index is asked for |
| F | Look: the pairs. Use: tab through the dialog with «In attesa» selected; a long «chi o che cosa» (200 characters) is kept; an estimate typed with real keys as `1,25` and as `1.25` is stored as 75 minutes in Chromium with locale `it-IT` and with `en-US`, and `0` is refused; a close before the start and a day after today are refused, with nothing written; closing a dialog with only the reason typed asks before discarding; «Era un errore» answers with its pending state. Read: every new sentence listed with what it counts, and each count recomputed from the emulator's raw documents and a calendar. An agent that has not read this spec says what «In attesa», «Risentire il» and «Era un errore» mean to it. Measure: the time from a change of status to the new screen, before and after, with 2 000 planted records |
| G | Emulators and `next dev` stopped by PID; the temporary rules file of C3, the planted plan and the planted records removed |

Impact on who uses the app: «Fermo» is called «In attesa» everywhere; a waiting job stops showing
as late and comes back in amber; the task page grows a history; three dialogs grow fields; retitling
or moving a step no longer closes what stands above it.

Owner's steps, named: **`firebase deploy --only firestore:rules`** before the merge, and the first
move of a deadline on the live site (§ 8).

## 8. Rollout

1. The owner deploys the rules **before** the merge. The read of `changes` joins the `Promise.all` of
   `fetchTaskStoreSnapshot`: with the old rules it is refused, the reads stand or fall together, and
   the whole archive fails to load on every page. The new rules only widen what the old ones allow,
   so the code on the site keeps working under them.
2. Merge on «ok, unisci».
3. Owner, on the live site: move a deadline on a task of his own and read «Storia»; mark it «Era un
   errore» afterwards if it was only a trial. That a second account is refused is held by
   `test:rules`; it is not probed live, where the only other account is the read-only one.

A tab still open on the old code after the merge writes statuses and dates with no facts, and deletes
a task leaving its `changes` behind; it ends at the first reload.

## 9. Documentation

- **`doc/guide/fatti.md`** (new): the course fields, `deriveFacts` as the one place that decides them,
  `writeWithFacts` and `createWithFacts` as the two writers, the record's shape (`via`, `cause`) and
  the rule that only `correction` changes; when a start is stamped and when it is not (something
  written down already «Fatto» has none), the start a step gives its task, what the cascade closes;
  when what waits is to be chased («the day given decides alone; without one, the first of the due
  date and the working days of the setting») and what Oggi says of it until then; A28 (no backfill), A29, A33, A104; how
  `dueMoves` folds a marked record, `waitingStretches` and `readHistory`, with one worked example on a
  calendar.
- **AGENTS.md**: Data model (the new fields, `changes`, `StepStatus` with `blocked` in place of the
  sentence that drops it); Rules that are easy to break: «Never write a status, a due date or an
  estimate with a bare `updateDoc` or `addDoc`: use `writeWithFacts` or `createWithFacts`», and
  «Never count a deadline's moves from the raw records: `dueMoves` on all of them, then filter»;
  State and data access (four collections in one read; setting a step to «Fatto» completes the
  parent and the task unless they are «In attesa», and no other edit does); Code organization
  (`facts` in `src/lib/` and in `tests/`, `ChangeHistory`); Commands (`test:facts`). The headers of
  `tests/register-hooks.mjs` and `tests/ts-resolve-hook.mjs` name the new suite.
- **CLAUDE.md**: Load-bearing decisions («A change and its record are one batch»; «The waiting
  status is stored as `blocked`»; «Only a move out of «Da fare» is a start»), Main modules, Tests
  (`test:facts`, the new rule checks and their count), Known risks («Cascade deletes» names
  `changes`; «history starts at the release»; «two windows changing the same task at once can leave a
  record with the older «before»»; every change adds a record that each refresh reads; the entry on
  a lost confirmation concerns only work-log entries, the one `addDoc` left), «Latest». «Latest»
  holds this session alone, and the file ends no longer than it began, Main modules and Tests aside
  (R11).
- **README.md**: Data model (`Course`, `Change`, `Step.status` with `blocked`), Checks (`test:facts`,
  the count of `test:rules`), Structure (`facts.ts`, `ChangeHistory.tsx`).
- **WORKFLOW.md § 3**: «Unit and rules tests» gains `test:facts` after `test:themes`.
- **SETUP.md** §§ 7.1 and 7.4: `mayWrite()` holds on every collection; the demo's diary has a history.
- **PRODUCT.md**: Capabilities' domain model; a paragraph «Waiting» under Operating Context.
- **DESIGN.md**: «Behind Red» loses «blocked»; the token `status-chip-blocked` becomes `ink-muted`;
  the four status glyphs are «empty square, half-filled, solid, two bars»; Chips — the «In attesa»
  glyph and tone. The Read-Only Band needs no exception: «Storia» shows no button to that account.
  `.impeccable/design.json` follows, through the documenter.
- **`src/lib/types.ts`**: the comment on `StepStatus` that says a step is never blocked is
  replaced. `src/components/controls.tsx`: the comment above `StatusGlyph` says «two bars».
- **`scripts/seed-demo.mjs`**: the blocked task gains `waitingFor` and `waitingSince`; one task gains
  two due-date moves; the closed tasks gain `startedOn` and `closedOn`, but for one. `--replace`
  also wipes `changes`, first; `changes` are written after `tasks`, in the shape `validNewChange`
  accepts. Invented names only.
- **`scripts/seed-emulator.mjs`**: the list below. It is the seed of the whole series: a later spec
  that needs something else adds it to the script and says so.
- **Draft Release Temp.md** → New Features: waiting with whom and since; history of deadline
  moves; estimates; what a waiting task looks like on Oggi. Breaking Changes: «Fermo» is now «In
  attesa»; editing a step that was already closed no longer closes its task.

What the emulator's seed gains, all relative to the day it runs. *W(n)* is the nth working day before
today, *F(n)* the nth after; the script computes both by walking the days. Each date below that comes
from a change of status has its `changes` record, `via: "hand"`, at noon of that day.

| Id · title | What it holds |
|---|---|
| `revisione-catalogo` · «Revisione del catalogo» | «In corso», started W(8), due F(10). Two moves: F(3) → F(6) on W(4), reason «manca il listino»; F(6) → F(10) on W(2). Five steps, two closed and three open: «Raccogliere le schede prodotto», «Fatto», W(8) to W(5); «Controllare i codici», «In corso» since W(5), and under it «Codici delle scatole», «Fatto», W(5) to W(1), and «Codici dei sacchetti», «Da fare»; «Mandare in stampa», «Da fare» |
| `listino-ricambi` · «Listino ricambi» | «Da fare», no due date. With `migrazione-listino` it makes «il listino» ambiguous |
| `revisione-mensile` · «Revisione mensile» | «Da fare», no due date, no priority |
| `etichette-magazzino` · «Etichette magazzino» | «Fatto», W(30) to W(26): 5 working days; estimate 16h, his; a note of 120 minutes on W(29) |
| `scheda-scatole` · «Scheda tecnica scatole» | «Fatto», W(22) to W(20): 3 working days; estimate 8h, his; a note of 90 minutes on W(21) |
| `ordine-pallet` · «Ordine pallet» | «Fatto», W(15) to W(8): 8 working days; estimate 24h, by the AI; a note of 180 minutes on W(14) |
| `contratto-fornitore` (there already) | Gains `waitingFor` «lo studio legale» and `waitingSince` W(2), from «In corso»; no `startedOn` |
| `archivio-2025` (there already) | Stays «Fatto» with neither date and no record: a task closed before the history began |
| W(1), the last working day | Exactly three tasks touched, 120 minutes stated in all: `migrazione-listino` by a note of 120 minutes, `preventivo-rossi` by `log-nota` (moved to this day, no duration), `revisione-catalogo` by «Codici delle scatole» |
| The last Saturday before today | A note with no duration on `migrazione-listino` |

Every entry of the seed's `sessions` whose day is W(1) or that Saturday moves, minutes and all, to
W(3): those two days hold only what the table says, whatever day the seed runs on. A day of 480
minutes then gives 180 to each of the two tasks of W(1) with no stated time.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Which days count as worked, and the hours | 08 |
| Estimate against hours («stimate 8h, circa 11h») | 08 |
| The AI proposing these changes, and estimating | 09 |
| The chart of a job's course | 15 |
| A step proposed «In attesa»: Cattura's plan, its review menu (`CaptureReview.tsx`) and its prompt | 09 |
| What a marked status record changes in the days and hours worked, and the words that say so | 08 |
| Deadline moves of a project | 14 |
| A gesture «ho sollecitato», and `waitingSince` corrected by hand | Not planned: after chasing, a later «Risentire il» takes the task off the list until that day |
| A due date taken away and given again later counted as a move | Not planned: `dueMoves` counts from one date to another |
| The estimate outside the dialogs and «Storia» | 08 |
| The live demo account refilled with a history | The owner's step of SETUP.md § 7, when he next refills it; not required by this spec |

---

`/implementa doc/spec/compagno/07-facts.md` · Opus · medium · L · a new collection with rules, a
writer threaded through every status and date change, and contracts every later spec from 08 reads.
