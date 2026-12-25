# 07 · Dated facts: waiting, started, closed, estimated, moved

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 01 (`useSettings`), 05, 06 merged. Unblocks: 08 (worked days read the history),
> 09 (the AI proposes these changes), 14, 15, 16, 17.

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
  «Fermo» (`src/components/controls.tsx:152`), on tasks only (`StepStatus` has three values,
  `types.ts:21`), with no «who» and no «since». `readToday` treats a blocked task past its due
  date as his own lateness (`src/lib/verdicts.ts:169`).
- **There is no estimate** to compare anything with (D11).

## 2. Goal and criteria

Every job and every step knows when it was started and closed, whom it waits for and since when,
what it was estimated at; every change of status, deadline or estimate leaves a dated record. A
waiting job is not the owner's lateness: it comes back as a thing to chase.

| # | Criterion | Proof |
|---|---|---|
| C1 | Setting a task or a step to «Fatto» stamps `closedOn` with today (or the day given), reopening clears it; the first move to «In corso», «In attesa» or «Fatto» stamps `startedOn` if empty | `test:facts` on `deriveFacts`; a browser write read back from the emulator |
| C2 | «In attesa» exists on tasks and on steps, with an optional «chi o che cosa» and an optional «risentire il»; `waitingSince` is stamped; all three are cleared when the status leaves «In attesa» | `test:facts`; `test:rules`; browser write read back |
| C3 | A change of status, due date or estimate and its `changes` record are written together or not at all | Script: with the emulator's rules temporarily refusing `changes`, an `updateTask` that moves a date fails and the task's date is unchanged on the server |
| C4 | Steps and tasks closed by the upward completion cascade get `closedOn` and a record like any other | Browser: close the last open substep; read the parent and the task back |
| C5 | A waiting job past its due date is not counted among the late ones; it is listed as a thing to chase from its `remindOn`, or from the Nth working day of waiting when there is no date (N from settings, default 3) | `test:verdicts` on `readToday`; capture of Oggi with the clock moved |
| C6 | The task page shows its history, newest first, and each due-date move can be marked «Era un errore»; a marked move stops counting in the slippage and in the count of moves | `test:facts` on `readHistory`; browser: mark, read the record back, the sentence changes |
| C7 | A closed job says how long it took in working days, and an open or closed one says how many times and by how much its deadline moved | `test:verdicts` on `readTask` |
| C8 | Deleting a task or a step deletes its `changes` | Browser + emulator read |
| C9 | Another account cannot read, create, flag or delete a `changes` record; the demo account cannot write one; a record cannot be edited except for its `correction` flag | `test:rules`, pairs of the same shape |
| C10 | Documents written before this spec read correctly: no start, no close, no history, and no sentence invents one | `test:verdicts`: a `done` task without `closedOn` says «Chiuso.» and nothing about duration; seed data captured before and after |
| C11 | The stored value of the waiting status is still `blocked`: no document is rewritten | `git grep` finds no migration; the seed's blocked task shows «In attesa» |

What the owner must see in the artifact: a task page with its history and one move marked as an
error; the two dialogs with the waiting fields open; Oggi with one thing to chase; the status chip
and the task list filter reading «In attesa».

## 3. Decisions

**The owner's** (2026-12-25): D5 ready ≠ finished: «In attesa», with whom and since when · D7 the
reason for a move is optional and never asked for · D8 a correction is not a slip: every change is
born a move, and a record can be marked «era un errore» · D9 a job starts when he puts his hands
on it, automatically, and he can correct it · D11, D14 an estimate, on tasks and on steps · D13
who gave the estimate is kept (`me` or `ai`) · D15 a waiting job past its date is something to
chase, in amber, not his lateness · D32 one status, «In attesa»: `blocked` is relabelled, gains
who and since, and reaches the steps · D39 chase on the date he gave, otherwise after three working
days, and the three is a setting.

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
- **A33 · Creating a job already «In corso», «In attesa» or «Fatto» records that status as its
  first fact**, from `todo`.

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
  /** The day work began. Stamped by the first move out of «Da fare»; correctable by hand. */
  startedOn?: DayKey;
  /** The day it was finished. Present exactly while the status is `done`. */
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
  via: "hand" | "capture";
}

export type TaskStoreSnapshot = { tasks: Task[]; steps: Step[]; workLogs: WorkLog[]; changes: Change[] };
```

`DayKey` is imported from `./dates`. `UserSettings` (K4) gains `remindAfterDays?: number`.

### 4.2 `src/lib/facts.ts` (new, pure) — contract K7

```ts
/**
 * What a change to a task or a step means for its course, and what it leaves in the history.
 *
 * One function decides it for every writer — the dialogs, the inline status menus, the completion
 * cascade and a confirmed Cattura proposal — so that «closed on» cannot be stamped by one path and
 * forgotten by another.
 */
import type { DayKey } from "./dates";
import { workdaysBetween, workdaysSpan } from "./workdays";
import type { Change, ChangeField, Course, EstimateSource, TaskStatus } from "./types";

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
};

export type ChangeDraft = Pick<Change, "field" | "from" | "to" | "day" | "via"> & { reason?: string };

export type FactEffects = {
  /** Field values to write on the task or step. `null` clears. Only keys that change are present. */
  data: Record<string, string | number | null>;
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
  const statusChanged = "status" in patch && patch.status !== before.status;
  const dueChanged = "dueDate" in patch && (patch.dueDate ?? null) !== (before.dueDate ?? null);

  if (statusChanged) {
    data.status = status;
    changes.push({ field: "status", from: before.status, to: status, day, via: context.via });
    if (STARTS_WORK.includes(status) && !before.startedOn) data.startedOn = day;
    if (status === "done") data.closedOn = day;
    else if (before.closedOn) data.closedOn = null;
    if (status === "blocked") data.waitingSince = day;
  }

  // The three waiting fields exist only while the status is «In attesa».
  if (status === "blocked") {
    if ("waitingFor" in patch) data.waitingFor = patch.waitingFor?.trim() || null;
    if ("remindOn" in patch) data.remindOn = patch.remindOn ?? null;
  } else if (statusChanged && before.status === "blocked") {
    data.waitingFor = null;
    data.waitingSince = null;
    data.remindOn = null;
  }

  if (dueChanged) {
    data.dueDate = patch.dueDate ?? null;
    changes.push({
      field: "dueDate",
      from: before.dueDate ?? null,
      to: patch.dueDate ?? null,
      day,
      via: context.via,
    });
  }

  if ("estimateMinutes" in patch && (patch.estimateMinutes ?? null) !== (before.estimateMinutes ?? null)) {
    data.estimateMinutes = patch.estimateMinutes ?? null;
    data.estimateBy = patch.estimateMinutes == null ? null : patch.estimateBy ?? "me";
    changes.push({
      field: "estimateMinutes",
      from: before.estimateMinutes ?? null,
      to: patch.estimateMinutes ?? null,
      day,
      via: context.via,
    });
  }

  // A date corrected by hand wins over the one just derived, and is not a fact.
  if ("startedOn" in patch) data.startedOn = patch.startedOn ?? null;
  if ("closedOn" in patch && status === "done") data.closedOn = patch.closedOn ?? day;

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

/** What the history of one task or step adds up to. */
export type HistoryReading = {
  /** The first deadline it was given. */
  firstDue?: DayKey;
  /** How many times the deadline moved, corrections excluded. */
  moves: number;
  /** Working days from the first deadline to the current one. Negative when it moved earlier. */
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
  const ordered = [...changes].sort((a, b) => a.at.localeCompare(b.at));
  const dueMoves = ordered.filter((change) => change.field === "dueDate" && !change.correction);

  // The first deadline: what the first record moved FROM, or what it set when there was none.
  const first = dueMoves[0];
  const firstDue = ((first?.from ?? first?.to) as DayKey | null | undefined) ?? course.dueDate;
  const moves = dueMoves.filter((change) => change.from !== null && change.to !== null).length;
  const slipWorkdays =
    firstDue && course.dueDate && moves > 0 ? workdaysBetween(firstDue, course.dueDate) : 0;

  // A plain loop, not forEach: the open stretch is read after it, and an assignment made inside
  // a callback is one the type checker does not follow.
  let waitingWorkdays = 0;
  let waitingFrom: DayKey | null = null;
  for (const change of ordered) {
    if (change.field !== "status" || change.correction) continue;
    if (change.to === "blocked") {
      waitingFrom = change.day;
    } else if (waitingFrom !== null) {
      waitingWorkdays += Math.max(0, workdaysBetween(waitingFrom, change.day));
      waitingFrom = null;
    }
  }
  if (waitingFrom !== null) waitingWorkdays += Math.max(0, workdaysBetween(waitingFrom, today));

  const durationWorkdays =
    course.startedOn && course.closedOn
      ? Math.max(1, workdaysSpan(course.startedOn, course.closedOn))
      : undefined;

  return { firstDue, moves, slipWorkdays, waitingWorkdays, durationWorkdays };
};

/** Whether a waiting job is due to be chased today. */
export const isDueToChase = (course: CourseState, today: DayKey, remindAfterDays: number): boolean => {
  if (course.status !== "blocked") return false;
  if (course.remindOn) return course.remindOn <= today;
  return course.waitingSince
    ? workdaysBetween(course.waitingSince, today) >= remindAfterDays
    : false;
};
```

### 4.3 `src/hooks/useTaskStore.tsx`

- **Snapshot**: a fourth read, `changes` where `userId == uid`, sorted by `at` descending;
  `toChangeModel`; `defaultState.changes = []`. `toTaskModel` and `toStepModel` read the seven
  `Course` fields (`normalizeDueDate` for the three days).
- **One writer.** A module-level helper replaces the bare `updateDoc` in `updateTask`,
  `updateStep`, `completeAncestorStepsIfReady` and `completeTaskIfReady`:

```ts
/**
 * Apply a change to a task or a step together with the records it leaves, in one batch.
 *
 * Read from the server first: the React snapshot can be a refresh behind, and a stale «before»
 * would record a change that did not happen or miss one that did.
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
  const batch = writeBatch(db);
  batch.update(ref, { ...other, ...effects.data, updatedAt: now.toISOString() });
  effects.changes.forEach((change) => {
    batch.set(doc(collection(db, "changes")), {
      userId,
      taskId: target.kind === "task" ? target.id : stored.taskId,
      stepId: target.kind === "step" ? target.id : null,
      ...change,
      reason: change.reason ?? null,
      correction: false,
      at: now.toISOString(),
    });
  });
  await batch.commit();
};
```

- `UpdateTaskInput` and `UpdateStepInput` gain the `FactPatch` keys (`UpdatePayload` already makes
  optional fields nullable) and, on both, a transient `reason?: string` and `day?: DayKey` that
  are passed to the context and never stored on the document.
- `updateTask(id, input)`: the keys of `FactPatch` present in `input` form the patch; `title`,
  `description`, `priority`, `tags` form `other`. `via: "hand"`.
- `updateStep`: the same, then the existing completion cascade, whose two helpers now call
  `writeWithFacts(…, { status: "done" }, {}, { via: "hand" })` instead of `updateDoc`.
- `createTask` / `createStep`: write the document with `deriveFacts({ status: "todo" }, patch,
  …)`'s data merged in and its records in the same batch (A33). The document id comes from
  `doc(collection(db, …))` so the batch can name it.
- `deleteTask` deletes `changes` where `userId == uid` and `taskId == id` before the task;
  `deleteStepWithChildren` deletes those where `stepId == stepId`. Both through `deleteAll`.
- New: `flagChange(id: string, correction: boolean): Promise<void>` — `ensureCanWrite`, an
  `updateDoc` of that one field, re-read.

### 4.4 `firestore.rules`

```
// A task and its first record are written in one batch, so ownership of the task is read from
// the state AFTER the write.
function taskOwnedAfter(taskId) {
  return taskId is string &&
    existsAfter(/databases/$(database)/documents/tasks/$(taskId)) &&
    getAfter(/databases/$(database)/documents/tasks/$(taskId)).data.userId == request.auth.uid;
}

function validNewChange(data) {
  return data.field in ['status', 'dueDate', 'estimateMinutes'] &&
    data.at is string && data.day is string && data.day.size() == 10 &&
    data.via in ['hand', 'capture'] &&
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
- **`tasks/[id]/page.tsx`**, task dialog and step dialog: `STEP_STATUSES` gains `blocked`. When
  the status control reads «In attesa», two fields appear: «Chi o che cosa aspetti» (text, 200)
  and «Risentire il» (date, optional). A field «Stima (ore)» (`type="number"`, `step="0.25"`,
  `min="0"`, stored as minutes; hint «Facoltativa.») on both dialogs. When a stored due date is
  being changed, a field «Perché si sposta» (text, 500, hint «Facoltativo.») appears under it
  (A31). When `startedOn` or `closedOn` exist, they show as date fields «Iniziato il» and «Chiuso
  il» (A32).
- **Task page, new section «Storia»**, after the work log: a ruled list, newest first, one row per
  record of the task and of its steps: the day (mono), then a sentence —
  «scadenza dal 15 al 20 gennaio», «scadenza fissata al 15 gennaio», «scadenza tolta»,
  «da In corso a In attesa», «stima da 8h a 12h», with « · *step title*» when it is a step's — then
  the reason in `ink-muted`. A due-date row carries a quiet button «Era un errore» (or «Conta di
  nuovo» when flagged), through `useAsyncAction`; a flagged row is `ink-muted` with «errore di
  scrittura» beside it. Hidden for the read-only account. Empty: the section is not rendered.
- **`settings/page.tsx`**: a section «Lavoro» with «Sollecita dopo» (`type="number"`, 1–30,
  default 3) and the words «giorni lavorativi di attesa»; saved through `useSettings().save`.

### 4.6 Verdicts (`src/lib/verdicts.ts`)

- **`readToday`** takes `changes` and `remindAfterDays`. A task or step whose status is `blocked`
  is removed from the four due sets (D15). New set `toChase`: blocked tasks and steps for which
  `isDueToChase`. Sentence, after the «scadono» one: «Aspetti una risposta su *n* cose da
  sollecitare.» / «…su *1* cosa da sollecitare.» (`countRuns`, `warn`). Headline order: late →
  due today → **to chase** («C'è una risposta da sollecitare.» / «Ci sono *n* risposte da
  sollecitare.», `warn`) → nothing open → nothing due. `nextDecisions` appends the `toChase` rows
  after the due-today ones, sentiment `warn`, with a new `NextDecision.waiting?: { for?: string;
  workdays: number }` that the page prints as «in attesa di *chi* da *n* giorni lavorativi» (or
  «in attesa da *n* giorni lavorativi»).
- **`readTask`** takes `changes` and `remindAfterDays`. `blocked`: headline «In attesa di *chi*.»
  or «In attesa.», `neutral`; when `isDueToChase`, «Da sollecitare: aspetti da *n* giorni
  lavorativi.», `warn`. A blocked task is never «In ritardo». Detail gains, from `readHistory`:
  for a closed task with a duration, «Iniziato il *d*, chiuso il *d*: *n* giorni lavorativi.»;
  with `moves ≥ 1`, «La scadenza si è spostata *n* volte, *m* giorni lavorativi in tutto.» (or
  «…di *m* giorni lavorativi» when `moves` is 1; «in anticipo» wording when `slipWorkdays < 0`:
  «…anticipata di *m* giorni lavorativi»); with `waitingWorkdays ≥ 1`, «*n* giorni lavorativi in
  attesa.»
- **`readTaskList`**: «è fermo / sono fermi» becomes «è in attesa / sono in attesa», and the
  figure loses its `bad` sentiment; a blocked task is excluded from `overdue`.

## 5. Constraints and traps

- **«Never test `!== undefined` on an update payload»** (AGENTS.md). `deriveFacts` uses
  `"key" in patch` throughout; the forms send `{ remindOn: undefined }` for an emptied date.
- **«Never add a write path that skips `ensureCanWrite`.»** `flagChange` and every caller of
  `writeWithFacts` pass through it.
- **«Writes re-fetch the snapshot.»** The fourth collection joins `fetchTaskStoreSnapshot`; the
  re-read count per write is unchanged.
- **The completion cascade must not fail the save** (`useTaskStore.tsx:681-698`): it stays inside
  its `try`, and its writes are separate batches from the step's own.
- **A query the rules can prove**: `changes` are read and cascade-deleted with `userId == uid` in
  the query; two equality filters need no composite index.
- **`existsAfter` / `getAfter`** are evaluated against the batch's outcome; `test:rules` must
  include the case «task and record in one batch» *and* «record alone for a task that does not
  exist», or the rule is untested in the half that matters.
- **«Cascade deletes are not transactional»** (CLAUDE.md, known gap): `changes` are deleted
  before the document they belong to, like logs.
- **«A deployed ruleset propagates gradually»**: see § 8.
- **Colour means judgement**: the «In attesa» chip is `ink-muted`; amber appears only where the
  verdict says *chase*.

## 6. Tests

New suite `npm run test:facts` → `tests/facts.test.mts` (with `register-hooks`), added to
`npm test` after `test:verdicts`.

| Check | Mutation |
|---|---|
| `todo → in_progress`: `startedOn = today`, one status record; again `in_progress → done`: `closedOn = today`, `startedOn` untouched | Stamp `startedOn` unconditionally |
| `todo → done` with `day` given: both dates are that day; the record's `day` is that day | Use `context.today` |
| `done → in_progress`: `closedOn` cleared (`null`), `startedOn` kept | Drop the `else if` |
| `→ blocked` with `waitingFor` and `remindOn`: stored, `waitingSince = day`; `blocked → in_progress`: the three cleared | Clear only `waitingFor` |
| `waitingFor` in a patch whose resulting status is not `blocked` writes nothing | Remove the `status === "blocked"` guard |
| Same status in the patch: no record, no `status` key in `data` | Compare with `in` only |
| Due date `2026-01-15 → 2026-01-20` with a reason: one `dueDate` record carrying the reason; with a status change in the same patch, the reason is on the date | Attach to the first record |
| Due date set to the stored value, and `undefined` over `undefined`: no record | Compare `!==` without `?? null` |
| Estimate 480 → 720 by `ai`: record, `estimateBy: "ai"`; cleared: `estimateBy` null | Leave `estimateBy` on clear |
| `startedOn` given by hand with no other change: written, **no record** | Push a record |
| `readHistory`: three moves, one flagged → `moves` 2, `slipWorkdays` from the first deadline to the current; first record `null → day` is not a move; waiting Mon→Thu = 3 plus an open stretch to today; duration Mon–Fri = 5, same-day = 1, Sat–Sat = 1 | Count the flagged one; start waiting at `at` instead of `day` |
| `isDueToChase`: `remindOn` today → true, tomorrow → false; no `remindOn`, waiting 3 workdays with N=3 → true, 2 → false; no `waitingSince` → false; status not blocked → false | `>` instead of `>=` |

`test:verdicts`: C5 (`readToday` excludes blocked from late, lists it in `toChase` on the right
day; headline order late > today > chase), C7, C10 — mutation for each: put blocked back among the
late; say a duration without `closedOn`.

`test:rules`: alice creates a task and its record in one batch ✓; a record alone for a task that
does not exist ✗; bob cannot read, create for alice's task, flag or delete alice's record; alice
flags her own ✓; alice cannot change `to`, `day` or `reason` of her own ✗; a record with `via:
"robot"` or a 501-character reason ✗; the demo account cannot create or flag ✗ and can read ✓;
a step created `blocked` ✓; `remindAfterDays: 0` and `31` ✗, `3` ✓. Mutations: replace
`taskOwnedAfter` with `taskOwned`; drop `hasOnly`; drop `mayWrite()`.

`test:capture`: the source check that every write in the store passes `ensureCanWrite` covers
`flagChange`.

## 7. Verification

**Before** (on the merge of 06): `/`, `/tasks`, `/tasks/preventivo-rossi`, the task dialog, the
step dialog, `/settings`, in Verdetto and Erg, light, 1440; `/` and the task page at 390.

**After**: the same, plus the dialogs with «In attesa» selected, the «Storia» section with three
records (one flagged), Oggi with one thing to chase (clock moved four working days).

| Phase | Expected |
|---|---|
| A | The seeded account opens every screen; its `blocked` task reads «In attesa» (C11); Report, Insights, Timeline identical |
| B | A step set to «In attesa» from its inline menu is stored `blocked` |
| C | C1, C2, C4, C5, C6, C7, C8 in the browser, each read back from the emulator with the client SDK |
| D | With the client SDK under the test user: a `changes` document for a task of another uid is refused; an update of `reason` on one's own is refused |
| E | C9 — `npm run test:rules` |
| F | Look: the pairs in four worlds for the task page (light). Use: tab through the dialog with «In attesa» selected; a long «chi o che cosa» (200 characters) and a decimal estimate (`1,25` and `1.25`) are kept; «Era un errore» answers with its pending state. Read: every new sentence listed with what it counts, and each count recomputed from the emulator's raw documents and a calendar. An agent that has not read this spec says what «In attesa», «Risentire il» and «Era un errore» mean to it. One question for the owner in the artifact if a rule turns out unstated: none is expected |
| G | Emulators and `next dev` stopped by PID; the temporary rules file of C3 removed |

Impact on who uses the app: «Fermo» is called «In attesa» everywhere; a waiting job stops showing
as late; the task page grows a history; two dialogs grow fields.

Owner's step, named: **`firebase deploy --only firestore:rules`**.

## 8. Rollout

1. The owner deploys the rules **before** the merge: the new code writes `changes` and a
   `blocked` step, both refused by the old rules. With the old rules every status or date change
   would fail (C3 makes the failure whole, not silent). There is no safe order the other way.
2. Merge on «ok, unisci».
3. On the live site: move a deadline on a real task, read «Storia»; probe the deny half with a
   second account by an `update` of `correction` on a record id it does not own, repeated until
   the answer is stable (AGENTS.md → Tooling traps); never with a delete.

## 9. Documentation

- **`doc/guide/fatti.md`** (new): the course fields, `deriveFacts` as the one writer, the
  record's shape and the rule that only `correction` changes, A28 (no backfill), A29, A33, how
  `readHistory` counts moves, slippage and waiting, with one worked example on a calendar.
- **AGENTS.md**: Data model (the new fields, `changes`, `StepStatus` with `blocked` and why the
  old note «blockage is a task-level fact» is gone); Rules that are easy to break: «Never write a
  status, a due date or an estimate with a bare `updateDoc`: use `writeWithFacts`»; State and data
  access (four collections).
- **CLAUDE.md**: Load-bearing decisions («A change and its record are one batch»; «The waiting
  status is stored as `blocked`»), Main modules, Tests (`test:facts`, the new rule checks), Known
  risks («Cascade deletes» now names `changes`; «history starts at the release»), «Latest».
- **PRODUCT.md**: Capabilities' domain model; a paragraph «Waiting» under Operating Context.
- **DESIGN.md**: Chips — the «In attesa» glyph and tone; the Read-Only Band's exception list
  gains the «Storia» buttons.
- **`src/lib/types.ts`**: the comment on `StepStatus` that says a step is never blocked is
  replaced.
- **Seeds** (`scripts/seed-emulator.mjs`, `scripts/seed-demo.mjs`): the blocked task gains
  `waitingFor` and `waitingSince`; one task gains two due-date moves; done tasks gain `startedOn`
  and `closedOn`. Invented names only.
- **Draft Release Temp.md** → New Features: waiting with whom and since; history of deadline
  moves; estimates. Breaking Changes: «Fermo» is now «In attesa».

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Which days count as worked, and the hours | 08 |
| Estimate against hours («stimate 8h, circa 11h») | 08 |
| The AI proposing these changes, and estimating | 09 |
| The chart of a job's course | 15 |
| The page of the demo account's real data being refilled with history | The owner's step of SETUP.md § 7, when he next refills it; not required by this spec |

---

`/implementa doc/spec/compagno/07-facts.md` · Opus · medium · L · a new collection with rules, a single
writer threaded through every status and date change, and contracts five later specs read.
