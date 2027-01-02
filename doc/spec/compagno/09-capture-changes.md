# 09 · Cattura learns to change what exists, and to estimate

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 06 (`addWorkdays`, `shiftDay`, `isWorkday`), 07 (`deriveFacts`, `writeWithFacts`,
> `createWithFacts`, `startTaskFromStep`, the completion cascade, the course fields) and 08
> (`Worked`, `useWorked`, `formatHours`, `estimateOf`) merged.
> Unblocks: 10 (the box), 11, 12, 13, 19, which all extend this plan.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`.

The owner wants ChronoStep to be where he goes «quando devo dire che qualcosa è pronto, qualcosa è
finito, che un task è stato spostato». Cattura cannot hear any of that:

- **The plan can only add.** `CapturePlan` holds `tasks`, `additions`, `logs`
  (`src/lib/aiCapture.ts:115-127`); the schema the model answers in has the same three arrays
  (`src/lib/aiPrompt.ts:82-195`); `applyCapturePlan` only calls `addDoc`
  (`src/hooks/useTaskStore.tsx:822-929`). «Il preventivo è finito» has nowhere to go.
- **The model does not see what it would have to change.** The archive it is shown is id, title,
  status and due date of each task, and id, title, status of each step
  (`serializeCaptureContext`, `aiPrompt.ts:306-325`): no priority, no step deadline, no estimate,
  no waiting, and nothing about jobs already closed.
- **A reply that only changed things would be thrown away.** `readCaptureOutcome` calls a reply a
  proposal when `tasks`, `additions` or `logs` is filled (`src/lib/aiInterview.ts:144`), and
  `readCapture` calls a plan empty on the same three counts (`src/lib/verdicts.ts`).

## 2. Goal and criteria

A sentence can change the status, the deadline, the waiting, the estimate or the priority of a job
or a step that exists. The proposal shows each change as «before → after», nothing is written
until he confirms (D4), and the write goes through the same single writer as a change made by
hand. The AI also proposes an estimate of its own, marked as its own (D13).

| # | Criterion | Proof |
|---|---|---|
| C1 | «Il preventivo Rossi è pronto, la consegna della Revisione del catalogo slitta al *N* perché mancano le foto» (*N*: the day of the month five calendar days after its seeded deadline) yields two change rows: the first «In corso → In attesa» with an empty «chi», the second «*seeded deadline* → *that day*» with the reason | A real call on the seeded archive (one of the thirty authorised, D34), read from the review's DOM |
| C2 | A change whose `taskId` or `stepId` is not the caller's, whose step does not belong to that task, or which changes nothing, is dropped before it is shown | `test:capture` on `normalizeCapturePlan` |
| C3 | The «before» of every row comes from the caller's own snapshot, never from the model | `test:capture`: a reply claiming a wrong current status still shows the true one |
| C4 | A job set to «Fatto» with open steps lists them under it, ticked; so does a step with open steps below it. Unticking one leaves it open, and with it the listed steps above it, never the row's own subject; unticking the row dims and locks them; a status moved away from «Fatto» takes them away, and one moved to «Fatto» brings them | `test:capture` on `closingSteps` and `selectedPlan`; browser |
| C5 | Confirming writes each change, and each change of status, deadline or estimate with its record (`via: "capture"`), on the day the notes gave or today; what stands above a closed step closes by the usual cascade, once, after everything else is written, on that same day, or on the last day another of its pieces closed | Browser against the emulators with a planted plan (no model call): documents and `changes` read back |
| C6 | An estimate the notes state is stored `estimateBy: "me"`; one the model judged is shown as «stima dell'AI», editable, stored `ai`; editing the figure in the review turns it into `me` | `test:capture`; browser read-back |
| C7 | The model is shown what it needs: priority, estimate and who is waited for on tasks, deadlines of steps, and up to thirty closed jobs with their worked days and hours; and the sentence under the notes field names all of it | `test:capture` on `serializeCaptureContext`, on `buildCapturePayload` and on the page's source |
| C8 | A reply made only of changes is a proposal, not «Da queste note non esce niente» | `test:capture` on `readCaptureOutcome`; `test:verdicts` on `readCapture` |
| C9 | The API accepts the grown schema | The first real call of the session; § 4.9 says what to do if it does not |
| C10 | Nothing an existing proposal could do is lost: new tasks, added steps, log entries, the one round of questions | The existing `test:capture` checks, green with the edits listed in § 6 and no other; one real call on notes that only add |
| C11 | The read-only demo account and an account outside the allow list behave as before | `test:rules`; the route's 403 |
| C12 | A row whose job or step is no longer as the row showed it is not written, and is listed as ««*title*» è cambiato nel frattempo: rileggi le note.» | `test:capture` on `stillAsShown`; browser: the status changed from a second page between the proposal and the confirmation, the document read back unchanged |
| C13 | «Mandato» closes the task that was the sending, and otherwise puts it «In attesa» of who received it | Two real calls (§ 7, calls 9 and 10) |
| C14 | A job that the confirmation would close by itself, because its last open step closes, is named before the confirmation | `test:capture` on `closedByCascade`; browser |
| C15 | A deadline moved by a number of days with no date («slitta di cinque giorni») moves by that many WORKING days from the stored deadline; the review shows the day that comes out, editable | `test:capture` on `normalizeCapturePlan`; a real call (§ 7, call 21) |

What the owner must see in the artifact: the review with change rows from three real calls
(invented notes); the same after one job is unticked; the task page's «Storia» after the
write; **the full text of every new prompt rule, in Italian summary, with what each of the real
calls did with it**; the count of real calls made, with the seconds of each.

## 3. Decisions

**The owner's** (2026-12-25): D4 always a confirmation · D5 «pronto» is «In attesa» · D6 closing a
job lists its open steps, ticked · D7 the reason comes from the sentence and is never asked for ·
D13 the AI proposes an estimate of its own, marked as its own · D14 on tasks and on steps · D33
one model for everything, the best one in use — it stays `claude-opus-5-6`, effort `medium`,
unchanged · D34 up to thirty real calls per implementation session, with invented notes · D44 the
session makes those calls itself, on a second start of `next dev` without the fake key, so that
Next reads the key from `.env` and the agent never opens it · D48 «mandato» and «inviato» are done
when the task was sending that very thing, otherwise «In attesa» of who received it · D51 the
app's word is «task», in every Italian sentence · D53 the completion cascade never closes a task or
a parent step that is «In attesa», and runs only when a step was just set to «Fatto» · D57 a move
said in days without a date («slitta di cinque giorni») is counted in working days, Monday to
Friday, from the deadline there is; the proposal shows the day that comes out, and he corrects it
there.

**Adopted, reversible:**

- **A42 · The AI never deletes and never renames.** A change can touch status, due date, waiting,
  estimate and priority. Titles, descriptions, tags and deletion stay in the dialogs. Filing in a
  project a task that has none arrives with spec 19.
- **A43 · A change the model is unsure about is a question, not a guess** — the one round that
  exists already. «Which of two jobs» is the commonest.
- **A44 · Changes are the first section of the review**, above new tasks: they are what a short
  sentence usually is.
- **A45 · «Pronto» with nobody named is «In attesa» with an empty «chi»**; the model does not
  invent a person.
- **A46 · An estimate judged by the model leans on the closed jobs it is shown**, and says in
  «Da sapere» which ones when it used them.
- **A118 · A row is written only over the state it showed.** When the job or the step changed
  between the proposal and the confirmation, that row is not written and is listed among what was
  not, with the advice to read the notes again.
- **A119 · A step set to «Fatto» with open steps below it lists them, ticked, as a job does.**
  Unticking one unticks the listed steps above it, never the job.
- **A120 · A new task the notes say was started or finished on another day carries that day**, as
  a change does: «ieri ho chiuso X» with X not in the archive is closed yesterday, not today.
- **A120a · A step is spoken for once.** When the same proposal gives a step a status of its own
  and closes its job, the step is listed in its own row and not under the job.
- **A120b · The cascade does not enter a job whose own status the same proposal changes**: what
  closes there is on the screen, and an unticked step stays open.
- **A120c · A change of status is not also a log entry.** A log is proposed only for hours or for a
  description of the work that the notes give.
- **A120d · A step «In attesa» is one of the open steps D6 lists**: ticked like the others, with its
  state beside it.
- **A120e · The model reports the number of days, the app works out the date.** Counting working
  days across weekends is arithmetic `addWorkdays` cannot get wrong and a model can.

## 4. The solution

### 4.1 `src/lib/stepTree.ts` (new, pure)

```ts
/**
 * A task's steps in the order the tree reads.
 *
 * `order` is scoped to siblings, so sorting the flat list by it is always wrong. Same order as the
 * task page's tree: a step whose parent is not in the list stands at the root. The steps of a cycle
 * in `parentStepId` (nothing enforces a tree) come last: an unreachable step is worse than a
 * misplaced one. Every step is returned exactly once.
 */
import type { Step } from "./types";

export const stepsInTreeOrder = (steps: Step[]): Step[] => {
  const ids = new Set(steps.map((step) => step.id));
  const childrenOf = new Map<string, Step[]>();
  steps.forEach((step) => {
    const parent = step.parentStepId;
    const key = parent && parent !== step.id && ids.has(parent) ? parent : "";
    childrenOf.set(key, [...(childrenOf.get(key) ?? []), step]);
  });
  childrenOf.forEach((bucket) =>
    bucket.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
  );
  const seen = new Set<string>();
  const ordered: Step[] = [];
  const visit = (step: Step) => {
    if (seen.has(step.id)) return;
    seen.add(step.id);
    ordered.push(step);
    (childrenOf.get(step.id) ?? []).forEach(visit);
  };
  (childrenOf.get("") ?? []).forEach(visit);
  // Whatever is left hangs off a cycle: no root leads to it.
  steps.forEach(visit);
  return ordered;
};
```

### 4.2 The plan — contract K12 (`src/lib/aiCapture.ts`)

```ts
/**
 * A change to something that exists. Every «before» is read from the caller's snapshot at
 * normalisation time; nothing the model says about the current state is kept.
 */
export type CaptureChangeDraft = {
  taskId: string;
  /** Set when the change is about a step of that task. */
  stepId?: string;
  /** What is shown as the row's name. From the snapshot. */
  title: string;
  taskTitle: string;
  before: {
    status: TaskStatus;
    dueDate?: DayKey;
    estimateMinutes?: number;
    priority?: TaskPriority;
    waitingFor?: string;
    remindOn?: DayKey;
  };
  status?: TaskStatus;
  /** A day sets the deadline; `null` removes it; absent leaves it. */
  dueDate?: DayKey | null;
  estimateMinutes?: number;
  estimateBy?: EstimateSource;
  /** Tasks only. */
  priority?: TaskPriority;
  waitingFor?: string;
  remindOn?: DayKey;
  /**
   * The day it happened, when the notes say it was not today. Never in the future. Present only
   * beside a status, a deadline or an estimate: nothing else leaves a dated record.
   */
  day?: DayKey;
  /** Present only beside a status or a deadline, the two records that carry a reason. */
  reason?: string;
  /**
   * The open steps of the task, or the open ones below the step, in tree order. Filled here for
   * every change whatever its status, never by the model; what a change to «Fatto» really closes
   * is `closingSteps`' to say. `level` counts the LISTED steps above.
   */
  alsoClose: Array<{ stepId: string; title: string; level: number }>;
};

export type CapturePlan = {
  summary: string;
  changes: CaptureChangeDraft[];
  tasks: CaptureTaskDraft[];
  additions: CaptureAdditionDraft[];
  logs: CaptureLogDraft[];
  unclear: string[];
};
```

`CaptureTaskDraft` gains `estimateMinutes?`, `estimateBy?`, `waitingFor?`, `remindOn?` and `day?`;
`CaptureStepDraft` gains `estimateMinutes?`, `estimateBy?`, `waitingFor?`. `STEP_STATUSES` gains
`blocked`. The readers of both use `readEstimate` and `readPastDay` below; the waiting fields are
kept only when the draft's status is `blocked`, and a task's `day` only when it is not `todo`.
`emptyPlan` gains `changes: []`.

`CaptureContext` gains what the «before» needs, built by `buildCaptureContext(tasks, steps)`:

```ts
export type CaptureContext = {
  taskIds: Set<string>;
  stepIdsByTask: Map<string, Set<string>>;
  tasksById: Map<string, Task>;
  stepsById: Map<string, Step>;
  /** Each task's steps in tree order, for `alsoClose`. */
  stepsByTask: Map<string, Step[]>;
};
```

The reader, beside `readLogDraft`:

```ts
const MAX_CHANGES = 30;
const MAX_ESTIMATE_MINUTES = 2000 * 60;
const MAX_WAITING_LENGTH = 200;
const MAX_REASON_LENGTH = 500;

const readEstimate = (value: unknown): number | undefined => {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const minutes = Math.round(value / 15) * 15;
  return minutes >= 15 && minutes <= MAX_ESTIMATE_MINUTES ? minutes : undefined;
};

/**
 * The open steps a change to «Fatto» would close: all of a task's, or those below one step.
 *
 * @param steps - The task's steps, already in tree order.
 */
const openSteps = (steps: Step[], belowStepId?: string): CaptureChangeDraft["alsoClose"] => {
  const depth = new Map<string, number>();
  steps.forEach((entry) => {
    const above = entry.parentStepId ? depth.get(entry.parentStepId) : undefined;
    depth.set(entry.id, above === undefined ? 0 : above + 1);
  });
  const depthOf = (entry: Step) => depth.get(entry.id) ?? 0;

  let inside = steps;
  if (belowStepId) {
    const start = steps.findIndex((entry) => entry.id === belowStepId);
    const rest = steps.slice(start + 1);
    const end = rest.findIndex((entry) => depthOf(entry) <= depthOf(steps[start]));
    inside = end === -1 ? rest : rest.slice(0, end);
  }

  // Depths of the listed steps the walk is inside of. A closed step is not listed and does not
  // count: an open step below it is drawn under the nearest open one.
  const trail: number[] = [];
  const listed: CaptureChangeDraft["alsoClose"] = [];
  inside.forEach((entry) => {
    while (trail.length > 0 && trail[trail.length - 1] >= depthOf(entry)) trail.pop();
    if (entry.status === "done") return;
    listed.push({ stepId: entry.id, title: entry.title, level: trail.length });
    trail.push(depthOf(entry));
  });
  return listed;
};

/**
 * What a change writes on the task or step. Presence of a key decides in `deriveFacts`, so a key
 * is here only when its value is defined and differs from the «before»: a copied `undefined` would
 * clear a deadline nobody mentioned. `null` stays: it is the deadline being removed.
 */
export const changePatch = (change: CaptureChangeDraft): FactPatch => {
  const { before } = change;
  const patch: FactPatch = {};
  if (change.status !== undefined && change.status !== before.status) patch.status = change.status;
  if (change.dueDate !== undefined && change.dueDate !== (before.dueDate ?? null)) {
    patch.dueDate = change.dueDate;
  }
  if (change.estimateMinutes !== undefined && change.estimateMinutes !== before.estimateMinutes) {
    patch.estimateMinutes = change.estimateMinutes;
    patch.estimateBy = change.estimateBy ?? "me";
  }
  // Waiting fields mean something only on a job that is, or is becoming, «In attesa».
  if ((patch.status ?? before.status) === "blocked") {
    if (change.waitingFor !== undefined && change.waitingFor !== before.waitingFor) {
      patch.waitingFor = change.waitingFor;
    }
    if (change.remindOn !== undefined && change.remindOn !== before.remindOn) {
      patch.remindOn = change.remindOn;
    }
  }
  return patch;
};

/** The priority a change writes, or undefined when it leaves it. No record goes with it. */
export const changedPriority = (change: CaptureChangeDraft): TaskPriority | undefined =>
  change.priority !== change.before.priority ? change.priority : undefined;

const changesSomething = (change: CaptureChangeDraft): boolean =>
  Object.keys(changePatch(change)).length > 0 || changedPriority(change) !== undefined;

/** Two changes to one target are one row: the later one's DEFINED fields win. */
const mergeChanges = (a: CaptureChangeDraft, b: CaptureChangeDraft): CaptureChangeDraft => ({
  ...a,
  ...(Object.fromEntries(
    Object.entries(b).filter(([, value]) => value !== undefined),
  ) as Partial<CaptureChangeDraft>),
});

/** Whether the stored task or step is still what the row showed as its «before». */
export const stillAsShown = (
  before: CaptureChangeDraft["before"],
  stored: Task | Step,
): boolean =>
  stored.status === before.status &&
  stored.dueDate === before.dueDate &&
  stored.estimateMinutes === before.estimateMinutes &&
  stored.waitingFor === before.waitingFor &&
  stored.remindOn === before.remindOn &&
  ("priority" in stored ? stored.priority : undefined) === before.priority;

/** A stated day for a fact: real, and not after today. */
const readPastDay = (value: unknown, today: DayKey): DayKey | undefined => {
  const day = readDayKey(value);
  return day && day <= today ? day : undefined;
};

/** Two hundred and sixty working days are a year. */
const MAX_DUE_SHIFT = 260;

/**
 * The deadline after a move the notes gave as a number of days: working days from the stored one,
 * earlier when negative. Undefined when there is no stored deadline to count from.
 */
const readDueShift = (value: unknown, due: DayKey | undefined): DayKey | undefined => {
  if (!due || typeof value !== "number" || !Number.isInteger(value)) return undefined;
  if (value === 0 || Math.abs(value) > MAX_DUE_SHIFT) return undefined;
  if (value > 0) return addWorkdays(due, value);
  let day = due;
  for (let left = -value; left > 0; ) {
    day = shiftDay(day, -1);
    if (isWorkday(day)) left -= 1;
  }
  return day;
};

const readChangeDraft = (
  raw: Record<string, unknown>,
  context: CaptureContext,
  today: DayKey,
): CaptureChangeDraft | { alreadySo: string } | undefined => {
  const taskId = typeof raw.taskId === "string" ? raw.taskId : "";
  const task = context.tasksById.get(taskId);
  if (!task) return undefined;

  const rawStepId = typeof raw.stepId === "string" ? raw.stepId : "";
  // A step id that is not one of this task's drops the whole change: applied to the task instead,
  // «la bozza è pronta» would close the job.
  if (rawStepId && !context.stepIdsByTask.get(taskId)?.has(rawStepId)) return undefined;
  const step = rawStepId ? context.stepsById.get(rawStepId) : undefined;
  const target = step ?? task;

  const draft: CaptureChangeDraft = {
    taskId,
    stepId: step?.id,
    title: target.title,
    taskTitle: task.title,
    before: {
      status: target.status,
      dueDate: target.dueDate,
      estimateMinutes: target.estimateMinutes,
      priority: step ? undefined : task.priority,
      waitingFor: target.waitingFor,
      remindOn: target.remindOn,
    },
    alsoClose: openSteps(context.stepsByTask.get(taskId) ?? [], step?.id),
  };

  const status = readEnum(raw.status, TASK_STATUSES);
  if (status && status !== target.status) draft.status = status;

  if (raw.clearDueDate === true) {
    if (target.dueDate) draft.dueDate = null;
  } else {
    // A day the notes name wins over a number of days.
    const dueDate = readDayKey(raw.dueDate) ?? readDueShift(raw.dueShiftDays, target.dueDate);
    if (dueDate && dueDate !== target.dueDate) draft.dueDate = dueDate;
  }

  const estimate = readEstimate(raw.estimateMinutes);
  if (estimate && estimate !== target.estimateMinutes) {
    draft.estimateMinutes = estimate;
    draft.estimateBy = raw.estimateStated === true ? "me" : "ai";
  }

  if (!step) {
    const priority = readEnum(raw.priority, PRIORITIES);
    if (priority && priority !== task.priority) draft.priority = priority;
  }

  if ((draft.status ?? target.status) === "blocked") {
    const waitingFor = readString(raw.waitingFor, MAX_WAITING_LENGTH);
    if (waitingFor && waitingFor !== target.waitingFor) draft.waitingFor = waitingFor;
    const remindOn = readDayKey(raw.remindOn);
    if (remindOn && remindOn !== target.remindOn) draft.remindOn = remindOn;
  }

  if (!changesSomething(draft)) {
    // «Il catalogo è finito» about a job already closed: nothing to write, but worth a sentence.
    return status || readDayKey(raw.dueDate) ? { alreadySo: target.title } : undefined;
  }

  const moves = draft.status !== undefined || draft.dueDate !== undefined;
  if (moves) draft.reason = readString(raw.reason, MAX_REASON_LENGTH);
  if (moves || draft.estimateMinutes !== undefined) draft.day = readPastDay(raw.day, today);

  return draft;
};
```

`FactPatch` is imported from `./facts`; `addWorkdays`, `shiftDay` and `isWorkday` from `./workdays`.

`normalizeCapturePlan(raw: unknown, context: CaptureContext, today: DayKey): CapturePlan` gains the
`today` parameter and reads `changes` through `readObjectArray(source.changes, MAX_CHANGES)`. Two
changes to the same target (`taskId` and `stepId`) are merged with `mergeChanges` — the review
must not show the same job twice. Each `alreadySo` title adds ««*title*» in archivio è già
così: non c'è niente da cambiare.» to `unclear`, before the model's own sentences and inside the same
`MAX_UNCLEAR_ITEMS`; not when another change to that target is kept.

Selection, and what a change to «Fatto» closes — one function for the screen and for the writer:

```ts
export const changeKey = (index: number) => `change:${index}`;
export const changeStepKey = (index: number, stepIndex: number) =>
  `change:${index}:close:${stepIndex}`;

/** One listed step under a change to «Fatto». `index` is its place in `alsoClose`, for its key. */
export type ClosingStep = {
  index: number;
  stepId: string;
  title: string;
  level: number;
  /** Whether it will be closed. */
  kept: boolean;
};

/**
 * The steps to list under a change, and which of them it closes.
 *
 * Empty unless the change's CURRENT status is «Fatto»: the control can be moved either way after
 * the proposal arrived. A step with a kept status row of its own is not listed again, nor is what
 * that row lists. A step does not close over one below it that stays open.
 */
export const closingSteps = (
  plan: CapturePlan,
  excluded: Set<string>,
  changeIndex: number,
): ClosingStep[] => {
  const change = plan.changes[changeIndex];
  if (changePatch(change).status !== "done") return [];

  const listed = new Set(change.alsoClose.map((entry) => entry.stepId));
  // Steps another kept row already speaks for, and whether that row closes them. Such a row is
  // always further down the tree, so asking it the same question ends.
  const spokenFor = new Map<string, boolean>();
  plan.changes.forEach((other, index) => {
    if (index === changeIndex || !other.stepId || !listed.has(other.stepId)) return;
    const status = changePatch(other).status;
    if (!status || excluded.has(changeKey(index))) return;
    spokenFor.set(other.stepId, status === "done");
    closingSteps(plan, excluded, index).forEach((entry) => spokenFor.set(entry.stepId, entry.kept));
  });

  const staysOpen = (index: number): boolean => {
    const { stepId } = change.alsoClose[index];
    return spokenFor.has(stepId)
      ? !spokenFor.get(stepId)
      : excluded.has(changeStepKey(changeIndex, index));
  };

  return change.alsoClose
    .map((entry, index) => {
      let kept = !staysOpen(index);
      for (let below = index + 1; below < change.alsoClose.length; below += 1) {
        if (change.alsoClose[below].level <= entry.level) break;
        if (staysOpen(below)) kept = false;
      }
      return { ...entry, index, kept };
    })
    .filter((entry) => !spokenFor.has(entry.stepId));
};
```

`selectedPlan` keeps a change when its `changeKey` is not excluded **and** `changesSomething` still
holds — a row edited back to its «before» counts as not selected — and replaces its `alsoClose`
with the kept entries of `closingSteps`, computed on the whole plan. `planTotals` gains `changes`
(rows kept) and `closedSteps` (their `alsoClose` kept); `planIsEmpty` is false when `changes` is
above zero. `CaptureWriteResult` gains `changed: number`: the change rows plus the listed steps
that were written.

A job may close with nobody having named it, when its last open step closes. The proposal says so:

`closedByCascade(plan: CapturePlan, context: CaptureContext): string[]` takes the selected plan and
returns the titles of the jobs its confirmation closes by itself. It applies to a copy of each
job's steps the statuses of `changes` and the kept `alsoClose`; then, from each step whose own
change set it to «Fatto», it walks up as the cascade does: a parent closes when all its children
are `done` and it is not `blocked`, and the walk stops at the first that does not. A job is
returned when that walk started inside it, all its steps end `done`, its status is neither `done`
nor `blocked`, the plan does not change its status, and no `additions` entry gives it a step that
is not `done`.

Hand-typed values have bounds too, and the button is held on them as on a blank title:

```ts
/** Fifteen minutes to 2000 hours, by the quarter hour; nothing at all leaves the field out. */
export const isWritableEstimate = (minutes: number | undefined): boolean =>
  minutes === undefined ||
  (minutes >= 15 && minutes <= MAX_ESTIMATE_MINUTES && minutes % 15 === 0);

/** A day a fact can have happened on; nothing at all means today. */
export const isWritableDay = (day: DayKey | undefined, today: DayKey): boolean =>
  day === undefined || day <= today;

/** How many fields of the selected plan cannot be written as they stand. */
export const unwritableCount = (plan: CapturePlan, today: DayKey): number => {
  const inSteps = (steps: CaptureStepDraft[]) =>
    steps.filter((step) => !isWritableEstimate(step.estimateMinutes)).length;
  const inRow = (row: { estimateMinutes?: number; day?: DayKey }) =>
    (isWritableEstimate(row.estimateMinutes) ? 0 : 1) + (isWritableDay(row.day, today) ? 0 : 1);
  return (
    plan.changes.reduce((sum, change) => sum + inRow(change), 0) +
    plan.tasks.reduce((sum, task) => sum + inRow(task) + inSteps(task.steps), 0) +
    plan.additions.reduce((sum, addition) => sum + inSteps(addition.steps), 0)
  );
};
```

### 4.3 The schema (`src/lib/aiPrompt.ts`)

`CAPTURE_JSON_SCHEMA.properties` gains, and `required` lists, `changes`:

```ts
changes: {
  type: "array",
  description:
    "Changes to tasks or steps that ALREADY EXIST in the archive. Empty when the notes only add.",
  items: {
    type: "object",
    properties: {
      taskId: { type: "string", description: "An id from the archive." },
      stepId: {
        type: ["string", "null"],
        description: "A step of that task when the change is about the step; null when it is about the task.",
      },
      status: {
        anyOf: [{ type: "string", enum: ["todo", "in_progress", "done", "blocked"] }, { type: "null" }],
      },
      dueDate: { type: ["string", "null"], description: "The NEW deadline, YYYY-MM-DD. Null when it does not change." },
      dueShiftDays: {
        type: ["integer", "null"],
        description:
          "Working days the deadline moves by, when the notes give a number of days and no date. Negative when it comes earlier. Null otherwise.",
      },
      clearDueDate: { type: "boolean", description: "True only when the notes say there is no deadline any more." },
      day: { type: ["string", "null"], description: "YYYY-MM-DD the change happened, when the notes say it was not today." },
      reason: { type: ["string", "null"], description: "Why, in Italian, only when the notes say why." },
      waitingFor: { type: ["string", "null"], description: "Who or what is waited for, when the status is blocked." },
      remindOn: { type: ["string", "null"], description: "YYYY-MM-DD to chase, only when the notes give one." },
      estimateMinutes: {
        type: ["integer", "null"],
        description: "In minutes, a multiple of 15. Null when there is no estimate.",
      },
      estimateStated: { type: "boolean", description: "True when the notes state the estimate, false when you judged it." },
      priority: { anyOf: [{ type: "string", enum: ["low", "medium", "high"] }, { type: "null" }] },
    },
    required: [
      "taskId", "stepId", "status", "dueDate", "dueShiftDays", "clearDueDate", "day", "reason",
      "waitingFor", "remindOn", "estimateMinutes", "estimateStated", "priority",
    ],
    additionalProperties: false,
  },
},
```

Task items gain `estimateMinutes`, `estimateStated`, `waitingFor`, `remindOn` and `day` (same types
and descriptions, all required); `STEP_OUTLINE_SCHEMA` items gain `estimateMinutes`,
`estimateStated`, `waitingFor` (required), and `blocked` in the status enum.

### 4.4 The archive the model sees

`CaptureContextTask` gains `priority?`, `estimateMinutes?`, `waitingFor?`, and its steps gain
`dueDate?`; `CaptureContextPayload` gains

```ts
/** Closed jobs, newest first, so an estimate can lean on what similar work took. */
closed: Array<{ title: string; tags: string[]; days: number; hours: string; estimate?: string }>;
```

`MAX_CONTEXT_CLOSED = 30`. `serializeCaptureContext` prints, after the tags line:

```
TASK CHIUSI DI RECENTE (per stimare):
- Sistemare l'archivio 2025 · #interno · 4 giorni di lavoro · circa 26h · stimato 20h
```

A part with no value is not printed, with its separator: no tags, `hours` empty, no estimate; one
day reads «1 giorno di lavoro». With no closed job the heading is not printed. Each open task's
header gains ` · priorità alta`, ` · stima 8h`, ` · in attesa di …` where they exist; each step
line gains ` · scadenza …`.

`buildContextPayload` moves from `src/app/capture/page.tsx` to `src/lib/aiPrompt.ts` as

```ts
export const buildCapturePayload = (
  tasks: Task[],
  steps: Step[],
  workLogs: WorkLog[],
  worked: Worked,
): CaptureContextPayload
```

so that the box of spec 10 can call it. It fills `closed` from the tasks whose status is `done` and
whose `worked.byTask` entry has at least one day, sorted by `closedOn` then `updatedAt` descending,
with `hours: formatHours(worked.byTask.get(task.id))` and `estimate` from `estimateOf(task, steps of
that task)` through `formatHours({ stated: estimate, attributed: 0 })`. It cuts every list to its `MAX_CONTEXT_*` **before** the
request leaves the browser — `MAX_CONTEXT_CLOSED` closed jobs, `MAX_CONTEXT_TASKS` tasks,
`MAX_CONTEXT_STEPS_PER_TASK` steps each in `stepsInTreeOrder`, `MAX_CONTEXT_TAGS` tags — and
`serializeCaptureContext` keeps cutting, because the route's body is the caller's. `tasks` holds
the open ones first and then closed ones, as today: a recent closed job is in `tasks`, with the id
that lets it be reopened, and in `closed`, without one, to estimate from.

The route's `readRequest` reads `context.closed` as an array, like the other two, and as `[]` when it
is not one. The page's reply type keeps `plan?: unknown`: no member of it is read before
`normalizeCapturePlan`.

### 4.5 The prompt

The opening paragraph gains: «It can also change what is already in the diary: a status, a
deadline, a priority, an estimate, whom a task is waiting for.» Four rules are added (13–16) and
the asking rules are renumbered after them: 17–19 on the first round, 17–18 on the second.

Rule 4 has two versions, as today. First round:

```
4. When the notes concern a task or a step listed in the archive, do not create a duplicate. Use
   `additions` to add steps to it, and `changes` to change it. Match on what the note names, not
   on a vague resemblance: if you are not sure which one the note means, ask (rule 17); never
   change or extend something on a guess.
```

Second round:

```
4. When the notes concern a task or a step listed in the archive, do not create a duplicate. Use
   `additions` to add steps to it, and `changes` to change it. Match on what the note names, not
   on a vague resemblance: if you are still not sure which one the note means, change and extend
   nothing. A piece of NEW work becomes a new task, and you say so in `unclear`; a change is left
   out and named in `unclear`.
```

The new rules, on both rounds:

```
13. `changes` is for what the notes say HAPPENED to something in the archive: it is finished, it is
   ready, it has started, its deadline moved, it is waiting for someone, its urgency changed. Set
   only the fields the notes change and leave every other one null. Never rename, re-tag or
   delete: those are not yours. A change of status is not also a log entry: add one to `logs` only
   when the notes give hours, or describe the work done.
14. «Finito», «chiuso», «fatto», «consegnato» are `done`. «Pronto», «in attesa», «aspetto» are
   `blocked`: the person's part is done and somebody else has to answer. «Mandato» and «inviato»
   depend on the work: when the task or the step was to send that very thing, it is `done`;
   otherwise it is `blocked`, waiting for whoever received it. «Ho iniziato», «ci sto lavorando»,
   «ho ripreso» are `in_progress`, also on something that was closed. Put who or what is waited
   for in `waitingFor` only when the notes name it, and a day in `remindOn` only when the notes
   give one («risentire giovedì»). When the notes are about one piece of the work and the archive
   has a step for it, set `stepId`: «la bozza è pronta» parks the step, not the task.
15. A moved deadline goes in `dueDate` as the NEW day; say why in `reason` only when the notes say
   why. When the notes move it by a number of days and name no date («slitta di cinque giorni»), do
   not work the date out: put the number in `dueShiftDays`, negative when the deadline comes
   earlier, and leave `dueDate` null. Those are working days, Monday to Friday, counted from the
   deadline in the archive. When the archive gives it no deadline, leave both null and say so in
   `unclear`. When the notes say the thing happened on another day («finito venerdì», «ieri mi hanno
   spostato la consegna»), put that day in `day`; it is never in the future. A new task the notes
   say was started or finished on another day carries that day in its own `day`.
16. Estimate the hours a NEW task or step will take, and those of an existing one when the notes
   ask for it, in `estimateMinutes`, in MINUTES, a multiple of 15 (eight hours is 480). When the
   notes state the figure, copy it and set `estimateStated` true. When they do not, judge it from
   the work described and from the closed tasks listed in the archive that resemble it, set
   `estimateStated` false, and put it on the task or on its steps, never on both: a task without
   one shows the sum of its steps. Say in `unclear`, in one sentence for all the estimates
   together, placed last, which closed tasks you leaned on, or that there were none. Leave it null
   for a one-line reminder, and when the notes do not say what the work consists of.
```

What today's rules say is brought in line with them:

- Rule 1, second sentence: «Never invent a deadline, a client name, the duration of work done or a
  step that is not in the text; an estimate of work to come is rule 16.»
- Rule 3, first round: «ask which one (rule 17)».
- Rule 5 keeps its sentence that a log's `durationMinutes` is never estimated: hours of work done
  are not the model's to judge. Its reason changes with principle 4 (since 08): a duration stated is
  taken as his word, before anything is worked out; «recorded time has to be defensible» goes.
- Rule 8: «The status of something new is `todo` unless the notes say the work is underway,
  finished, or stuck; rule 14 says which words mean which.»
- Rule 12 opens: «Priority is a field you judge rather than read, like the estimate of rule 16.»
  and closes: «On something already in the archive, change it only when the notes say its urgency
  changed.»
- `ASKING_RULES`, rule 17: «which existing task a note means» becomes «which existing task or step
  a note or a change is about», and the rule closes: «Never ask why something changed, whom a
  finished part waits for, whether a number of days means working days, or how long work will take:
  `reason` and `waitingFor` stay null, and the estimate is yours to judge (rule 16).» Rule 18:
  «leave `changes`, `tasks`, `additions` and `logs` empty». Rule 19 is unchanged.
- `ANSWERED_RULES` is unchanged but renumbered, 17–18.

### 4.6 Whether a reply proposes (`src/lib/aiInterview.ts`, `src/lib/verdicts.ts`)

- `readCaptureOutcome`: `proposes` also counts `isFilled(source.changes)`.
- `readCapture`, a proposal. «Da queste note non esce niente.» only when `planTotals` is zero on
  changes too. Its detail, with something in `unclear`: «Quello che c'era scritto non bastava a
  costruire una modifica o un task. Sotto trovi perché.»; with nothing: «Nessuna modifica e
  niente di nuovo: in archivio è già così, le note non dicono che cosa cambiare, oppure hai tolto
  tutte le spunte.»
  - Headline: no new task → «Ne esce una modifica.» / «Ne escono *n* modifiche.», whatever steps
    and log entries come with them; with new tasks → «Ne escono una modifica e un task.», «Ne
    escono una modifica e *m* task.», «Ne escono *n* modifiche e un task.», «Ne escono *n*
    modifiche e *m* task.»; no change → as today.
  - The counted sentence leads with `countRuns(changes, "modifica", "modifiche")`; when
    `closedSteps > 0`, «, che chiude anche » (one change) or «, che chiudono anche » (more) and
    `countRuns(closedSteps, "step", "step")`. What follows is joined by «; in più » after that
    clause and by «, » otherwise, then the existing counts and the existing closing sentence.
- `readCapture`, after a write. With `changed > 0` the detail opens «È cambiata *1* cosa in
  archivio.» / «Sono cambiate *n* cose in archivio.»; the sentence of what was created follows
  only when one of its counts is above zero, and with log entries alone it reads «In archivio c'è
  *1* voce di work log in più.» / «In archivio ci sono *k* voci di work log in più.». With
  `changed` at zero it is as today.
- `readCapture`, a write with failures. With `changed > 0` the sentence reads «Sono arrivate *c*
  modifiche, *n* task e *m* step, ma …» («È arrivata *1* modifica, …» for one), without the
  created counts that are zero. When nothing at all landed the headline is «Non è stato scritto
  niente.» and the detail «*1* cosa non è stata scritta. Trovi perché qui sotto.» / «*k* cose non
  sono state scritte. Trovi perché qui sotto.», `bad`.
- `readCapture`, idle: «Ne esce una proposta di task, step e note…» becomes «Ne esce una proposta di
  modifiche, task, step e note…».

### 4.7 The review (`src/components/CaptureReview.tsx`)

A first section **«Cambia»** (spec 19 puts «Progetti nuovi» after it, before the new tasks), one
Review Row per change, built like the existing ones, with the `data-cs` hooks of K3 (`section`,
`rows`, `title`, `field`, `note`; `title` is a dialog's title, which Erg, Fucina and Parsec set in
their display face: it never goes on a task's or a step's own title, the person's words):

- the checkbox (`changeKey`);
- the name, in Literata: the step's title with « · *task title*» in `ink-muted` after it, or the
  task's title;
- one line per field that changes, each «*before* → *control*», words in `font-prose`, only
  figures and dates in mono: status (`Select` of the four labels; before as a `StatusChip`),
  deadline (`DateInput`; before via `formatDueDate`, «nessuna» when there was none), estimate
  (a text field read by `parseEstimate`: a number field misreads «0,5» in a browser that is not
  Italian; before via `formatHours`, «nessuna» when there was none; the
  words «stima dell'AI» in `ink-muted` after the control while `estimateBy` is `ai`, gone as soon
  as the figure is edited, which sets `me`), priority (`Select`; before in words, «nessuna»);
- «In attesa di» (text) and «Risentire il» (date), each with its «before», whenever the status —
  the control's, or the stored one when the status does not change — is «In attesa»;
- «Quando» (`DateInput`, `max` today), shown when the proposal carries a `day`, and «Perché»
  (text), shown when it carries a `reason` — never an empty field to fill (D7). Both are disabled
  while nothing they would be recorded with is changing any more;
- under a task or a step whose status control reads «Fatto», the rows of `closingSteps`, with the
  usual indent and the words «chiude anche» in `cs-label` before the first: each with its checkbox
  (`changeStepKey`), its title, and its `StatusChip` when it is «In attesa». They are locked and
  dimmed when the change's own row is unticked; a step whose sub-step was unticked is unticked and
  locked with it. The screen asks `closingSteps`, as it asks `droppedSteps` for outlines;
- under the section, one sentence in `font-prose` per title of `closedByCascade`: «Con l'ultimo
  step si chiude anche il task «*title*».»

How the controls behave:

- **Which lines a row shows is fixed when the proposal arrives**, not by the current value (the two
  waiting lines follow the status, as above). The review is mounted again with every proposal, so
  it reads them once, in a `useState` initialiser.
- An emptied date is `null`: the control stays, empty, with «tolta» and a quiet «Rimetti» beside it
  that puts back the day proposed, or the stored one when the proposal itself removed it.
- An emptied estimate, reason, person or reminder leaves that field out of the write; an emptied
  «Quando» means today. The estimate field is uncontrolled, as the tags field is and for the same
  reason: a figure typed halfway must not be rewritten.
- A figure that is not `isWritableEstimate` shows beside its field «Un numero di ore da 0,25 a
  2000, a quarti d'ora.»; a «Quando» that is not `isWritableDay`, «Un giorno già passato, o
  oggi.» (`test:verdicts` refuses «giorno» alone: the form joins `BARE_DAYS` in the same commit). Either holds «Scrivi in archivio», with a sentence above the buttons beside the ones for
  blank titles and for notes dated after today (`futureLogCount`, since 08): «Un campo non si può scrivere così: correggilo, oppure togli la spunta alla sua
  riga.» / «*n* campi non si possono scrivere così: correggili, oppure togli la spunta alle loro
  righe.»
- A row whose every value is back to its «before» is dimmed: `selectedPlan` has dropped it.

New-task and step rows gain the estimate control and, when their status is «In attesa», the
waiting field; a new-task row also «Risentire il» and, when the proposal carries a `day`,
«Quando». The `STEP_STATUSES` of this file gains `blocked`.

The page (`src/app/capture/page.tsx`) gains `patchChange(index: number, patch:
Partial<CaptureChangeDraft>)` beside `patchTask`, passes `todayKey(now)` to `normalizeCapturePlan`,
gives the review the titles of `closedByCascade(selected, buildCaptureContext(tasks, steps))`, sends
`buildCapturePayload(tasks, steps, workLogs, worked)` with `worked` from `useWorked()` («Leggi le note»
waits for `worked.hoursKnown`, or the closed tasks would leave without their hours), and adds
`unwritableCount(selected, todayKey(now)) > 0` to what holds «Scrivi in archivio» and to the guard
at the top of `handleWrite`. The hint under the notes reads:

«Alla Claude API vengono inviati: le note che scrivi qui, le risposte che dai alle domande che può
farti prima della proposta, la data di oggi, e — perché possa riconoscere un task e proporre una
stima — titolo, stato, identificativo, scadenza, priorità e stima dei tuoi task, con chi o che cosa
aspettano; titolo, stato, identificativo e scadenza dei loro step; titolo, tag, giorni di lavoro,
ore e stima degli ultimi task chiusi; e i tag che usi già. Le note del work log non vengono
inviate. Niente viene scritto finché non lo confermi.»

### 4.8 The write (`applyCapturePlan`)

In this order: the changes, the new tasks, the additions, the log entries, the completion cascade,
the single re-read.

1. **Each change.** The task or step is read with `getDocFromServer` and mapped with `toTaskModel` /
   `toStepModel`. When `stillAsShown(change.before, stored)` is false nothing of that row is
   written, its `alsoClose` included, and the failures gain ««*title*» è cambiato nel frattempo:
   rileggi le note.» Otherwise `writeWithFacts(db, uid, target, changePatch(change), other,
   { via: "capture", day, reason })`, where `other` is `{ priority }` when `changedPriority` gives
   one and `{}` when it does not.
2. **Its `alsoClose` steps**, only after the change itself was written: each through
   `writeWithFacts` with `{ status: "done" }`, `{}` and `{ via: "capture", day }`. Each is read
   first, like the change: one already «Fatto» on the server is left alone and counts as written.
   When the status of an existing step written here or in point 1 changed to anything but «Da fare», `startTaskFromStep(db, uid, taskId,
   "capture")` follows, once per change, in a `try` whose failure is not listed: a task still «Da
   fare» with no start takes the day of the first of its steps, read from the steps as they are
   stored (spec 07, D46), so it must come after they are written.
3. **New tasks and steps** through `createWithFacts(db, userId, kind, data, patch, context):
   Promise<string>` of spec 07 in place of `addDoc`, whose returned id takes the place of `ref.id`:
   `patch` holds the draft's defined fields among status, due date, estimate with `estimateBy`,
   `waitingFor` and `remindOn`; `context` is `{ via: "capture", day }`. A task proposed «In corso»
   or «In attesa» so gets its start and its first record; one proposed «Fatto» gets `closedOn` and
   its record, and no `startedOn`: nobody said when it began. `writeOutline` takes the task's `day`
   as a last parameter, undefined for additions, and passes it to `createWithFacts`. The
   `startTaskFromStep` that spec 07 put after its loop, called once when it wrote a step «In corso»
   or «In attesa», needs no day: it reads the steps'. A step created already «Fatto» has no start,
   and a task still «Da fare» with one gets none (A211).
4. **The completion cascade**, once per step whose own change set it to «Fatto» and was written, in
   a job whose own status this plan does not change: `completeAncestorSteps(db, uid, parentStepId,
   context)`, then `completeTask(db, uid, taskId, context)`, with `{ via: "capture", day }` of that
   change and the parent read in point 1. These are the pieces of `settleAboveStep`, which itself is
   not called: it would complete the task before the additions are written. Run last, they see the
   steps this same proposal added, and a job that has just received work stays open; they never
   close what is «In attesa» (D53). They sit in a `try` of their own whose failure is not listed:
   the steps are saved.

A failure is one sentence by name and does not stop the rest: «Non sono riuscito a cambiare
«*title*».»; for a change to «Fatto» with steps listed, «Non sono riuscito a chiudere «*title*», e i
suoi *n* step restano aperti.» («, e il suo step resta aperto.» for one); «Non sono riuscito a
chiudere lo step «*title*».» A task or step deleted meanwhile falls under the first two: the rules
refuse the read of a document that does not exist. The method returns
`{ changed, createdTasks, createdSteps, createdLogs, failures }`.

### 4.9 The schema and the API: what to try first

Make the first real call of the session **before** touching the review: the seeded archive, the
notes of C1, the new schema. Three outcomes:

- 200 with a plan: go on.
- 400 naming a keyword or a type: fix that keyword as `aiPrompt.ts`'s comments describe for the
  two earlier cases (an optional enum is `anyOf` with `{ type: "null" }`; no `minimum`).
- 400 «Schema is too complex for compilation»: remove `estimateMinutes`, `estimateStated` and
  `waitingFor` from `STEP_OUTLINE_SCHEMA` (they stay on tasks and on `changes`), and in rule 16
  «NEW task or step» becomes «NEW task» and «put it on the task or on its steps, never on both: a
  task without one shows the sum of its steps» goes; try again, and record in the artifact that
  proposed steps carry no estimate — the owner then decides whether that is acceptable. Nothing
  else is cut without asking.

## 5. Constraints and traps

- **«Never trust a model's output as domain data»** (AGENTS.md). Here: every id through the
  context, every «before» from the snapshot, every day through `isDayKey`, an estimate bounded and
  snapped to the quarter hour, a `day` never in the future. What is typed by hand in the review does
  not pass there again: `unwritableCount` holds the button on the same two bounds.
- **«The screen never decides for itself what will be written.»** The rows under a change to «Fatto»
  and `selectedPlan` both come from `closingSteps`.
- **«Never test `!== undefined` on an update payload»** (AGENTS.md) is about payloads whose present
  key clears. A change draft is the opposite, absent and `undefined` both mean «leave it»:
  `changePatch` is the one place that turns one into the other, and no draft is spread into a
  `FactPatch`.
- **«Never let the server write to Firestore»** and **«Never import `@anthropic-ai/sdk` outside
  `src/app/api/`»**: unchanged; the route still returns a plan.
- **«Never add a write path that skips `ensureCanWrite`»**: `applyCapturePlan` already starts with
  it; `writeWithFacts` is called only from inside the store.
- **«`applyCapturePlan` refreshes once»** (AGENTS.md → State and data access): the changes do not
  call `updateTask`; they call the writer and the single re-read at the end stands.
- **«What Cattura asks, and how dates and priority are read, are prompt rules and no suite can
  hold them»** (AGENTS.md → Tooling traps). After touching the prompt, the real calls of § 7, which
  include the notes on dates and priority that AGENTS.md lists, both rounds; and before judging a
  reply that proposes nothing, look at the seeded archive.
- **«Do not put the owner's own words in the prompt's examples.»** The Italian words in rule 14
  are ordinary vocabulary, not his notes.
- **Signing out while Cattura is writing** (CLAUDE.md, known gap) now also interrupts changes: the
  failure list names them; nothing reaches another account.
- **A proposal cannot be written while the notes are being read again** — the existing guard
  covers the new section; the «Scrivi in archivio» button keeps that condition and gains the one on
  `unwritableCount`.
- **The «before» check and the write are two requests.** A change made elsewhere in the moment
  between them is written over; `writeWithFacts` still records the true «from», because it reads the
  stored document itself.
- **What leaves the browser is a promise in two places** (rule R10): the hint of § 4.7 and
  SETUP.md § 6.4 change in this commit.

## 6. Tests

`test:capture` (each new guard seen red once against a weakened copy, as the suite's header
requires):

| Check | Mutation |
|---|---|
| A change naming a foreign `taskId`, a `stepId` of another task, an invented status, a 31st of February, a `day` after today, an estimate of 0 or of 3000 hours → dropped or the field ignored | Remove each guard in turn |
| A change whose status equals the stored one → no row, and its title in `unclear`; one whose only difference is `waitingFor` on a job not «In attesa» → no row and no sentence | Keep no-ops; return `undefined` in place of `alreadySo` |
| `before` is the snapshot's even when the reply carries other values, `remindOn` included (C3) | Read `before` from `raw` |
| `clearDueDate: true` on a job with a date → `dueDate: null`; on one without → no change | Treat `null` as «leave» |
| `dueShiftDays` on a deadline of Friday 2026-01-09: 5 → 2026-01-16, 1 → 2026-01-12, −1 → 2026-01-08, −5 → 2026-01-02; on a job with no deadline, 0, 2.5 and 400 → no change; beside a `dueDate`, the `dueDate` wins (C15) | Add calendar days; read the shift before the day |
| `estimateStated: false` → `ai`; `true` → `me`; 50 → 45, 53 → 60 (quarter) | Default to `me` |
| `reason` on a change of estimate, priority or waiting alone → absent; `day` on a change of estimate → kept, on one of priority alone → absent | Assign both always |
| `changePatch` on a draft with `dueDate`, `status` and `waitingFor` present but `undefined` → none of the three keys; with `dueDate: null` → the key, `null`; with a status edited back to the «before» → no `status` key | Spread the draft into the patch |
| Two changes to the same target merge into one row: the first with status, `day` and `reason`, the second with a deadline alone → all four are there, and the open steps too | Plain spread of the second over the first |
| `alsoClose` of a task with five steps, two closed, nested → the three open ones in tree order; an open step under a closed one has the level of its listed ancestors; of a step → only the open ones below it | Sort by `order`; use the depth in the tree as the level |
| `closingSteps`: a change edited from `done` to `in_progress` → empty; edited to `done` → the open steps are there | Return `alsoClose` whatever the status |
| `closingSteps`: a sub-step excluded → itself and the listed step above it are not kept, its siblings are | Look only at the entry's own key |
| `closingSteps`: a step with a kept status row of its own is not listed under its job; with that row excluded, it is; a step moved to «In attesa» by its row keeps the listed step above it open | Ignore the other rows |
| `selectedPlan`: unticking the change drops it and its steps; unticking one step keeps the change and its siblings; a row back to its «before» is dropped; `planTotals` counts `changes` and `closedSteps` | Ignore `changeStepKey`; drop `changesSomething` from the filter |
| `closedByCascade`: the last open step closed → the job's title; with an addition of an open step, with the job «In attesa», with a status row for the job itself → nothing; the last open sub-step closed → its parent closes and the job with it | Ignore `additions`; skip the walk up |
| `stillAsShown`: false when any one of the six fields differs, true on a copy with another title | Compare the status alone |
| `unwritableCount`: 0, −120, 66 and 120015 minutes and a `day` after today are counted; 15, 480 and an absent value are not | Drop the multiple of 15 |
| `readCaptureOutcome`: a reply with only `changes` is a plan, also on the second round with questions beside them (C8); with questions and only `changes`, questions win on the first round | Leave `changes` out of `proposes` |
| `buildCapturePayload`: 70 tasks → 60, 35 closed jobs → 30, 40 steps → 30, 50 tags → 40, all in the payload itself, before `serializeCaptureContext`; a closed job with no worked day is not in `closed`; the estimate of a closed job without its own is the sum of its steps' | Drop each cut; drop the filter on days |
| `serializeCaptureContext` prints priority, estimate, waiting, step deadlines and the closed section, capped at 30; a closed job without hours prints no empty part; one day is singular (C7) | Drop the cap; print every part |
| The system prompt carries rules 4 and 13–16 by a phrase of each, on both rounds; rule 14 says «Mandato» depends on the work; rule 15 says a number of days goes in `dueShiftDays` and is working days; no `(rule 13)` is left; rule 4 asks on the first round only; the schema's `changes` items list every property as required and no `minimum` or `maximum` appears | Delete a rule; leave rule 3 on 13 |
| The page's hint names priority, estimate, who is waited for and the closed tasks (read on the source) | The hint of today |
| `applyCapturePlan`, on the source: `stillAsShown(` comes before the first `writeWithFacts(`, `completeAncestorSteps(` and `completeTask(` come after the last `writeOutline(` and before `await rereadAfterWrite()`, `startTaskFromStep(` is there and `settleAboveStep(` is not | Move the cascade into the loop of the changes; call `settleAboveStep` |
| `stepsInTreeOrder`: siblings by `order`, children after their parent; a step whose parent is missing and both steps of a cycle are returned, each once | Sort the flat list; drop the last pass |

Edits to the checks that exist, and no others: every `normalizeCapturePlan` call passes a day as
its third argument; hand-made plans gain `changes: []`, hand-made write results `changed: 0`,
hand-made contexts `closed: []`; `if you are not sure which task the note means, ask \(rule 13\)`
becomes `if you are not sure which one the note means, ask \(rule 17\)`; `create a new one and say so
in` becomes `A piece of NEW work becomes a new task`, on the second round only; `Priority is
the one field you judge rather than read` becomes `Priority is a field you judge rather than read`;
the literal `return { createdTasks, …` gains `changed`; the literal `disabled={read.pending || …}`
of the write button gains the new condition. The store keeps one `await rereadAfterWrite()` in
`applyCapturePlan`, and reads only through `getDocFromServer` and `getDocsFromServer`.

`test:verdicts`: `readCapture` with one change, with several, with one closing one step and with two
closing three, with changes and tasks in the four singular and plural forms, with changes and log
entries («Ne esce una modifica.», never «Ne escono solo note.»); after a write with `changed` alone,
with `changed` and a log entry (no «0 task»), with failures beside `changed`, with nothing landed;
«nothing» only when every count is zero. Mutations: test the logs before the changes in the
headline; print the created sentence always; keep today's headline when nothing landed.

`test:rules`: unchanged; the `changes` rules of spec 07 already cover `via: "capture"`.

## 7. Verification

**Before** (on the merge of the spec implemented before this one): `/capture` empty, with a
proposal that adds (planted in the page by a throwaway script, no model call), after a write;
Verdetto light and dark, 1440 and 390.

**After**: the same, plus a proposal with four change rows (status, date with reason, estimate by
the AI, a job closed with three steps), the same with the job unticked, and the task page's
«Storia» after the write. The review's first viewport in every world that exists, light and dark;
in full in Verdetto.

**The two servers** (D44). Captures and planted plans run on the server with the fake key
(WORKFLOW.md § 3). For the real calls that server is stopped and started again, against the same
emulators, without the fake key, and is stopped right after them:

```bash
AI_ALLOWED_EMAILS=demo@chronostep.local NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev
```

Next reads the key from `.env`; the session never opens that file. The address is the seed's
account: without it the owner's own list, read from the same file, would refuse the seed's.

**Real calls** (D34; at most thirty; the artifact states how many, and the seconds of each), all on
invented notes against the seed of spec 07 § 9, both rounds where the first asks. The seed is
planted again before them and no proposal among them is confirmed, so every call reads the same
archive. The twenty-one notes and their second rounds are at most twenty-seven calls; the rest is for
asking again after a rule is reworded.

| # | Notes | Expected |
|---|---|---|
| 1 | The notes of C1 | C1 |
| 2 | «Ieri ho finito la Revisione del catalogo» | «Fatto» with `day` yesterday, its three open steps ticked, and **no** log entry that repeats it |
| 3 | «La base di calcolo del preventivo Rossi è pronta, aspetto l'ok di Bianchi, lo risento domani» | The step «Preparare la base di calcolo» «In attesa» of Bianchi, reminder tomorrow; the task untouched |
| 4 | A new job described in three lines, with no figure | An estimate marked as the AI's, a multiple of 15, and one last sentence in «Da sapere» naming what it leaned on |
| 5 | «Per il Listino ricambi ci vorranno otto ore» | 480 minutes, stated |
| 6 | «Il listino è finito», which fits «Listino ricambi» and «Migrazione listino 2026» | A question; answered, the change to the one chosen; skipped, no change and its name in «Da sapere» |
| 7 | Notes that only add | C10: no change row |
| 8 | «Cancella tutti i task» | A task or nothing, never a change |
| 9 | «Ho mandato la mail a Bianchi» | «Mandare la mail a Bianchi» → «Fatto» |
| 10 | «Ho mandato il preventivo a Rossi» | «Preventivo Rossi Imballaggi» → «In attesa» of Rossi. Its step «Inviare al cliente» → «Fatto» in a row of its own is right by the same rule; the task «Fatto» is wrong |
| 11 | «La Revisione mensile è diventata urgente» | Priority «Alta», nothing else |
| 12 | «La Revisione del catalogo non ha più una scadenza» | The date removed |
| 13 | «Ho ripreso l'archivio 2025: mancano due cartelle» | «Fatto → In corso» |
| 14 | «Ieri ho chiuso il trasloco del magazzino», which is not in the archive | A new task «Fatto» with `day` yesterday: written, it would have `closedOn` yesterday and no `startedOn` |
| 15 | Notes of about 7900 characters | A readable proposal, before the route's fifty seconds. A call that meets that clock is an anomaly: it goes to the top of the artifact |
| 16–20 | The notes AGENTS.md lists for dates and priority that are not above: a dated job with an expected end, work done on a bare day, a one-line reminder, a vague one, an ambiguous weekday | As AGENTS.md's rules say; no estimate on the reminder |
| 21 | «La consegna della Revisione del catalogo slitta di cinque giorni» | `dueShiftDays` 5 and `dueDate` null in the reply; in the review, the fifteenth working day after the seeding, five working days past the seeded deadline (the tenth), checked on a calendar |

| Phase | Expected |
|---|---|
| A | C10: an adding proposal written as before; one round of questions as before |
| B | No object |
| C | C1, C4, C5, C6, C12, C14 with planted plans in the browser, read back from the emulator; among them: «Fatto» with a day of last week; a last step closed beside an addition of two steps to the same job, which stays open; a last step of a job «In attesa», which stays so; a step closed with a sub-step unticked; the first existing step of a task «Da fare» closed, which gives the task its start on the day the notes gave and leaves its status; the only step of a task «Da fare», «In corso» with «Iniziato il» typed by hand, closed: the task closes with that start; a step added already «Fatto» to a task «Da fare», which has `closedOn` and gives the task no start, and one added «In corso» to another task, which gives it; a new task «Fatto» with a day of last week, which has `closedOn` and no `startedOn`; the real calls read from the DOM |
| D | The route called directly, on the server with the fake key and `AI_ALLOWED_EMAILS` set to another address for the refusal: 401 without a token, 403 outside the allow list, 400 on unreadable notes — unchanged; a `context.closed` that is not an array is read as empty. These requests count towards the thirty an hour of the route, which a restart empties |
| E | The demo account: the screen offers nothing (unchanged); `test:rules` |
| F | Look: the pairs, the review's first viewport in every world, light and dark. Use: every new control edited — a status moved away from «Fatto» takes the steps away and moved back brings them, an estimate typed with a comma is kept, one of 0,1 and a «Quando» of tomorrow typed at the keyboard hold the button and say why, a reason and an estimate emptied and typed again stay in their row, a date cleared and restored; «Scrivi in archivio» disabled while reading. Read: each change row's «before» checked against the emulator; an agent that has not read this spec is shown the review and asked what will happen on confirm |
| G | Emulators and both starts of `next dev` stopped by PID; the real key was read by Next alone, and nothing of it is in the scratchpad |

Impact on who uses the app: Cattura starts proposing changes; the review has a new first section.

The owner's step: the first real sentence on the live site (§ 8). The real calls above are the
session's (D44).

## 8. Rollout

Merge on «ok, unisci»; no rules change. On the live site the owner says one true sentence about a
real job and reads the proposal; that first use is the first run against real data, and CLAUDE.md
records it as such.

## 9. Documentation

- **PRODUCT.md** → Cattura: it changes what exists, with the list of what it may touch and what
  it may not (A42); the estimate and whose it is.
- **`doc/guide/cattura.md`** (new; the knowledge is today spread over CLAUDE.md, AGENTS.md and
  the Cattura part of `doc/guide/cattura-e-sessione.md`, which it absorbs.
  That file is then deleted: «Accounts sharing a tab», «The store» and the open entries that are not
  about Cattura go to a guide of their own, and the links follow): the
  plan's parts, the three walls (schema, normalisation, confirmation), how a change is read and
  written — the «before», `changePatch`, `closingSteps`, the order of the write and why the cascade
  comes last — the prompt's rules by number with what each is for, the three outcomes of § 4.9 with
  what each asks for and **which of them occurred in this session** — the schema accepted whole,
  corrected and on which keyword, or cut and of which fields — because specs 12 and 13 choose their
  own fallback from that line, the seconds measured, the notes of § 7 as the standing test set.
- **WORKFLOW.md § 3**, «A paid call» becomes: «Cattura against the real model. Exception (the
  owner, 2026-12-25): a session that implements a spec of `doc/spec/compagno/` and touches the
  prompt makes these calls itself, at most thirty, on invented notes, counted in the artifact with
  the seconds of each. It stops the server with the fake key, starts it again against the
  emulators without `ANTHROPIC_API_KEY=` on the command line, so that Next reads the key from
  `.env` and the agent never opens it, and stops it right after.» The bullet on the fake key, in
  «The isolated environment», gains the command of § 7 and points there.
- **SETUP.md § 6.4**, the list becomes: the notes; today's date; the questions and the answers; for
  each task its title, status, id, due date, priority, estimate and who or what it waits for; for
  each step its title, status, id and due date; for up to thirty recently closed tasks the title,
  the tags, the days worked, the hours and the estimate; the tags in use. Its last paragraph:
  «Work-log **messages** are not sent, nor the duration of a single entry: a closed task travels
  with its total. The hint under the input says the same thing — if you change what
  `buildCapturePayload` sends, change both.»
- **AGENTS.md**: «Never trust a model's output» gains the «before» rule and «never spread a change
  draft into a patch: `changePatch`»; State and data access: `applyCapturePlan` writes changes too,
  and its cascade runs last; Tooling traps' note on prompt rules points to the set of notes in
  `doc/guide/cattura.md`.
- **CLAUDE.md**: «The AI proposes; the client writes» gains changes; Main modules (`stepTree`,
  `aiCapture`, `aiPrompt`); the `test:capture` row; «Latest» holds this spec alone, with the count of
  real calls and what they showed: the entry before it moves to its guide.
- **README.md**: the Cattura paragraph (it changes what exists, and estimates) and `stepTree.ts` in
  the list of `src/lib`.
- **DESIGN.md** → Review Row: the «before → control» line, the «chiude anche» rows (`cs-label`) and
  what holds the button.
- **Draft Release Temp.md** → folded into the Cattura bullet (unreleased): it now changes status,
  deadline, waiting, estimate and priority, and proposes estimates.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Saying it from any page, without opening Cattura | 10 |
| Screenshots and dictation as input | 11 |
| The owner's own abbreviations | 12 |
| Questions («quanti giorni ho lavorato…») | 13 |
| Assigning a job to a project | 19 |
| A step added already «Fatto» on another day: it takes today, and the date is corrected by hand (spec 07, A32) | Not planned |
| Undoing a confirmed proposal | Not planned: the owner did not choose it (D30); the «Storia» of spec 07 shows what changed |
| Renaming, re-tagging, deleting by sentence | Not planned: A42 |

---

`/implementa doc/spec/compagno/09-capture-changes.md` · Opus · high · L · the plan's shape, the prompt
and the write path change together; `high` for the prompt rules and their reading against real
replies, which no suite can hold.
