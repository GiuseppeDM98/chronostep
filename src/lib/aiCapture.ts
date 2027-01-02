/**
 * The capture plan: what the model is allowed to propose, and how that proposal is made safe.
 *
 * The AI never writes anything. It returns a PLAN — changes to what exists, new tasks, steps to hang
 * under them, steps for a task that already exists, notes for the work log — and every one of those items is written by
 * the client afterwards, through the ordinary store, under the ordinary Firestore rules. This
 * module is the seam between the two: it holds the plan's shape, and it is where a raw model
 * response becomes something the app is willing to act on.
 *
 * These decisions are load-bearing.
 *
 * **Nesting is an outline, not a tree.** A step carries a `level` (0, 1, 2) and its parent is the
 * nearest preceding step one level shallower — exactly how a person writes an indented list. A
 * recursive JSON schema would have expressed the same thing, but a flat array with a depth number
 * cannot come back malformed in a way that loses a step: a level that jumps from 0 to 2 is clamped
 * to 1 and the step stays. `resolveOutline` turns the outline into parent links and sibling orders.
 *
 * **A reference to a task the caller does not own is dropped, not written.** The Firestore rules
 * would reject such a write anyway — but only after the user pressed the button, as a failure with
 * no explanation. Checking it here means the proposal on screen is the proposal that can be
 * written.
 *
 * **What a change starts from is read here, from the caller's own snapshot.** Nothing the model says
 * about the current state is kept: «In corso → In attesa» is a promise about the archive, and a model
 * that misread it would promise something false.
 *
 * **Every bound in this file has a reason outside it.** Titles are capped at the length the
 * Firestore rules accept, durations at the twelve hours `insights.ts` treats as the longest
 * defensible session. A limit invented here would eventually contradict one enforced elsewhere.
 */
import { isReadable } from "./courseForm";
import { dayKeyToLocalDate, localDayKey, type DayKey } from "./dates";
import type { FactPatch } from "./facts";
import { stepsInTreeOrder } from "./stepTree";
import type { EstimateSource, Step, StepStatus, Task, TaskPriority, TaskStatus } from "./types";
import { addWorkdays, dueDayOf, isWorkday, shiftDay } from "./workdays";

export { logTimestamp } from "./dates";

// ─── Bounds ──────────────────────────────────────────────────────────────────

/** `validNewTask` / `validNewStep` in firestore.rules reject a title longer than this. */
const MAX_TITLE_LENGTH = 500;
/** The rules allow 20000; this is the length past which a description stops being one. */
const MAX_DESCRIPTION_LENGTH = 4000;
const MAX_TAGS = 8;
const MAX_TAG_LENGTH = 40;
/** Deepest level a step may sit at. Three levels is already more than the UI numbers comfortably. */
const MAX_STEP_LEVEL = 2;
const MAX_TASKS = 20;
const MAX_STEPS_PER_GROUP = 40;
const MAX_LOGS = 30;
/** `MAX_PAIRED_SESSION_MINUTES` in insights.ts: above this a span stops being one sitting. */
const MAX_DURATION_MINUTES = 12 * 60;
const MAX_SUMMARY_LENGTH = 400;
const MAX_UNCLEAR_ITEMS = 6;
const MAX_CHANGES = 30;
/** The bounds of `parseEstimate` in facts.ts: a quarter of an hour to 2000 hours. */
const MIN_ESTIMATE_MINUTES = 15;
const MAX_ESTIMATE_MINUTES = 2000 * 60;
/** The lengths of the same two fields in the dialogs (`CourseFields`). */
const MAX_WAITING_LENGTH = 200;
const MAX_REASON_LENGTH = 500;
/** Two hundred and sixty working days are a year. */
const MAX_DUE_SHIFT = 260;

const TASK_STATUSES: TaskStatus[] = ["todo", "in_progress", "done", "blocked"];
const STEP_STATUSES: StepStatus[] = ["todo", "in_progress", "done", "blocked"];
const PRIORITIES: TaskPriority[] = ["low", "medium", "high"];

// ─── The plan ────────────────────────────────────────────────────────────────

/** One step of an outline. `level` 0 is a top-level step; deeper levels nest under what precedes. */
export type CaptureStepDraft = {
  title: string;
  description?: string;
  status: StepStatus;
  dueDate?: DayKey;
  estimateMinutes?: number;
  estimateBy?: EstimateSource;
  /** Kept only when the step is proposed «In attesa». */
  waitingFor?: string;
  level: number;
};

export type CaptureTaskDraft = {
  /**
   * A handle for this proposed task, so a note in the same plan can point at it before it exists.
   *
   * Deliberately not an array index. The list is filtered twice between the model's answer and the
   * write — once for titleless entries, once for what the user unticks — and every filter shifts
   * indices under whatever was still holding one. A handle survives both: a note whose task is gone
   * simply fails to find it.
   */
  ref: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority?: TaskPriority;
  tags: string[];
  dueDate?: DayKey;
  estimateMinutes?: number;
  estimateBy?: EstimateSource;
  /** This and `remindOn` are kept only when the task is proposed «In attesa». */
  waitingFor?: string;
  remindOn?: DayKey;
  /** The day it was started or finished, when the notes say it was not today. Never on a task «Da fare». */
  day?: DayKey;
  steps: CaptureStepDraft[];
};

/** Steps to add under a task that already exists. `taskId` is always one of the caller's own. */
export type CaptureAdditionDraft = {
  taskId: string;
  steps: CaptureStepDraft[];
};

/**
 * A work-log entry.
 *
 * Always a `note`, never a `start` or a `stop`: those are old entries, made by hand or by the timer
 * the app once had, and nothing in the app writes them any more. A note carrying
 * an explicit `durationMinutes` says "I worked this long", which is a claim the user makes and
 * confirms — and it counts as stated hours, taken before anything is worked out, which is why
 * the review screen never writes one without showing it first.
 *
 * It hangs off exactly one of two things: `taskId`, a task that already exists, or `taskRef`, a
 * task this same plan is about to create. The second case is the one that made the feature worth
 * having — "ieri due ore sulla revisione del catalogo" is a sentence about work done on something
 * that is not in the diary yet, and requiring the task to pre-exist meant those two hours were
 * quietly dropped on the floor at the exact moment the user was trying to record them.
 */
export type CaptureLogDraft = {
  taskId?: string;
  /** `ref` of a task in the same plan's `tasks`. Mutually exclusive with `taskId`. */
  taskRef?: string;
  stepId?: string;
  message: string;
  tags: string[];
  durationMinutes?: number;
  /** The local day the note belongs to. Turned into an instant only at write time. */
  dayKey?: DayKey;
};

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
  /** The steps above this one, when the change is about a step: none of them closes while it is open. */
  above?: string[];
};

export type CapturePlan = {
  /** One sentence, in Italian, saying what the model understood. Not a verdict — a receipt. */
  summary: string;
  changes: CaptureChangeDraft[];
  tasks: CaptureTaskDraft[];
  additions: CaptureAdditionDraft[];
  logs: CaptureLogDraft[];
  /**
   * What the person should know before confirming: what the notes did not say clearly enough to
   * act on, and was left out, and what was set on an assumption — a date given as expected is set
   * and named here as an estimate. Then what the model's own estimates lean on; and first, in the
   * app's words, what is already as the notes say. Shown under the proposal; never written to the
   * archive.
   */
  unclear: string[];
  /**
   * Ids of the tasks and steps whose proposed status the person refused, or that were left open in
   * the list of what closes. Only `selectedPlan` sets it, on what is about to be written: the
   * cascade would close them over their children.
   */
  staysOpen?: string[];
};

/** What the model is allowed to point at: the caller's own tasks and their steps, as they stand. */
export type CaptureContext = {
  taskIds: Set<string>;
  stepIdsByTask: Map<string, Set<string>>;
  tasksById: Map<string, Task>;
  stepsById: Map<string, Step>;
  /** Each task's steps in tree order, for `alsoClose`. */
  stepsByTask: Map<string, Step[]>;
};

export const emptyPlan = (): CapturePlan => ({
  summary: "",
  changes: [],
  tasks: [],
  additions: [],
  logs: [],
  unclear: [],
});

/** Build the context from a snapshot. The only source of "which ids are mine", and of every «before». */
export const buildCaptureContext = (tasks: Task[], steps: Step[]): CaptureContext => {
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const owned = steps.filter((step) => tasksById.has(step.taskId));
  const stepsByTask = new Map<string, Step[]>();
  owned.forEach((step) => {
    stepsByTask.set(step.taskId, [...(stepsByTask.get(step.taskId) ?? []), step]);
  });
  stepsByTask.forEach((mine, taskId) => stepsByTask.set(taskId, stepsInTreeOrder(mine)));
  return {
    taskIds: new Set(tasksById.keys()),
    stepIdsByTask: new Map(
      Array.from(stepsByTask, ([taskId, mine]) => [taskId, new Set(mine.map((step) => step.id))]),
    ),
    tasksById,
    stepsById: new Map(owned.map((step) => [step.id, step])),
    stepsByTask,
  };
};

// ─── Field-level normalization ───────────────────────────────────────────────

const readString = (value: unknown, maxLength: number): string | undefined => {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  // Truncated rather than rejected: an over-long title is still the right title, and dropping the
  // whole item over its length would lose work the user can see in their own notes.
  return trimmed.slice(0, maxLength);
};

const readEnum = <T extends string>(value: unknown, allowed: T[]): T | undefined =>
  typeof value === "string" && (allowed as string[]).includes(value) ? (value as T) : undefined;

const readTags = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const kept: string[] = [];
  // Compared case-insensitively but stored as written: tags are the user's own vocabulary, so
  // "Rossi" and "rossi" are one tag and the first spelling is the one that survives.
  const seen = new Set<string>();
  value.forEach((entry) => {
    const tag = readString(entry, MAX_TAG_LENGTH);
    if (!tag || seen.has(tag.toLowerCase())) return;
    seen.add(tag.toLowerCase());
    kept.push(tag);
  });
  return kept.slice(0, MAX_TAGS);
};

/**
 * A day key that denotes a real day.
 *
 * The pattern alone accepts "2026-02-31". Round-tripping through a local Date rejects it: an
 * impossible day rolls over into March and comes back as a different key.
 */
export const isDayKey = (value: unknown): value is DayKey => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return localDayKey(dayKeyToLocalDate(value)) === value;
};

const readDayKey = (value: unknown): DayKey | undefined => (isDayKey(value) ? value : undefined);

const readDuration = (value: unknown): number | undefined => {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const minutes = Math.round(value);
  if (minutes < 1 || minutes > MAX_DURATION_MINUTES) return undefined;
  return minutes;
};

const readEstimate = (value: unknown): number | undefined => {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const minutes = Math.round(value / 15) * 15;
  return minutes >= MIN_ESTIMATE_MINUTES && minutes <= MAX_ESTIMATE_MINUTES ? minutes : undefined;
};

/** An estimate with who gave it: the person, when the notes state the figure, or the model. */
const readEstimateFields = (
  raw: Record<string, unknown>,
): Pick<CaptureTaskDraft, "estimateMinutes" | "estimateBy"> => {
  const estimateMinutes = readEstimate(raw.estimateMinutes);
  return estimateMinutes === undefined
    ? {}
    : { estimateMinutes, estimateBy: raw.estimateStated === true ? "me" : "ai" };
};

/** A stated day for a fact: real, and not after today. */
const readPastDay = (value: unknown, today: DayKey): DayKey | undefined => {
  const day = readDayKey(value);
  return day && day <= today ? day : undefined;
};

// ─── Item-level normalization ────────────────────────────────────────────────

/**
 * Read an outline, and settle its levels here and nowhere else.
 *
 * A level is clamped against the level of the step BEFORE it, not just into 0..2 — an outline
 * cannot jump from 0 to 2, and the model does occasionally try. Doing it once, at the boundary,
 * is what keeps the three readers of `level` in agreement: `outlineRows` draws the indent,
 * `keepSelectedSteps` decides what a descendant is, and `resolveOutline` assigns parents. They used
 * to disagree, because only the last of the three clamped, and the cost was precise: a plan whose
 * levels went [1, 1] rendered as a parent and its child, but unticking the parent kept the child —
 * which was then written as a top-level step under a heading the user had explicitly refused.
 *
 * `resolveOutline` still clamps. It is now a net rather than the rule.
 */
const readStepDrafts = (value: unknown): CaptureStepDraft[] => {
  if (!Array.isArray(value)) return [];
  const drafts: CaptureStepDraft[] = [];
  // The level of the last step actually kept: a step dropped for having no title is not an
  // ancestor of anything, so it cannot deepen the outline.
  let previousLevel = -1;

  value.slice(0, MAX_STEPS_PER_GROUP).forEach((entry) => {
    if (typeof entry !== "object" || entry === null) return;
    const raw = entry as Record<string, unknown>;
    const title = readString(raw.title, MAX_TITLE_LENGTH);
    // A step with no title cannot be written: the Firestore rules require a non-empty one.
    if (!title) return;

    const claimed = typeof raw.level === "number" && Number.isFinite(raw.level) ? raw.level : 0;
    const level = Math.max(
      0,
      Math.min(Math.round(claimed), previousLevel + 1, MAX_STEP_LEVEL),
    );
    previousLevel = level;

    const status = readEnum(raw.status, STEP_STATUSES) ?? "todo";
    drafts.push({
      title,
      description: readString(raw.description, MAX_DESCRIPTION_LENGTH),
      status,
      dueDate: readDayKey(raw.dueDate),
      ...readEstimateFields(raw),
      waitingFor: status === "blocked" ? readString(raw.waitingFor, MAX_WAITING_LENGTH) : undefined,
      level,
    });
  });
  return drafts;
};

/** The handle a proposed task carries, derived from its position in the model's own answer. */
const taskRefFor = (modelIndex: number) => `t${modelIndex}`;

const readTaskDraft = (
  raw: Record<string, unknown>,
  modelIndex: number,
  today: DayKey,
): CaptureTaskDraft | undefined => {
  const title = readString(raw.title, MAX_TITLE_LENGTH);
  if (!title) return undefined;
  const status = readEnum(raw.status, TASK_STATUSES) ?? "todo";
  const isWaiting = status === "blocked";
  return {
    ref: taskRefFor(modelIndex),
    title,
    description: readString(raw.description, MAX_DESCRIPTION_LENGTH),
    status,
    priority: readEnum(raw.priority, PRIORITIES),
    tags: readTags(raw.tags),
    dueDate: readDayKey(raw.dueDate),
    ...readEstimateFields(raw),
    waitingFor: isWaiting ? readString(raw.waitingFor, MAX_WAITING_LENGTH) : undefined,
    remindOn: isWaiting ? readDayKey(raw.remindOn) : undefined,
    day: status === "todo" ? undefined : readPastDay(raw.day, today),
    steps: readStepDrafts(raw.steps),
  };
};

const readAdditionDraft = (
  raw: Record<string, unknown>,
  context: CaptureContext,
): CaptureAdditionDraft | undefined => {
  const taskId = typeof raw.taskId === "string" ? raw.taskId : "";
  // The whole point of this check: a plan that names someone else's task is not a plan this app
  // will offer to write.
  if (!context.taskIds.has(taskId)) return undefined;
  const steps = readStepDrafts(raw.steps);
  if (steps.length === 0) return undefined;
  return { taskId, steps };
};

const readLogDraft = (
  raw: Record<string, unknown>,
  context: CaptureContext,
  proposedRefs: Set<string>,
): CaptureLogDraft | undefined => {
  const message = readString(raw.message, MAX_DESCRIPTION_LENGTH);
  if (!message) return undefined;

  const common = {
    message,
    tags: readTags(raw.tags),
    durationMinutes: readDuration(raw.durationMinutes),
    dayKey: readDayKey(raw.dayKey),
  };

  // An existing task wins: a note that names one is about that one, whatever else it also carries.
  const taskId = typeof raw.taskId === "string" ? raw.taskId : "";
  if (context.taskIds.has(taskId)) {
    // A step id that belongs to another task loses the step, not the note: the note is still true
    // about the task.
    const stepId = typeof raw.stepId === "string" ? raw.stepId : undefined;
    const ownedStep = stepId && context.stepIdsByTask.get(taskId)?.has(stepId) ? stepId : undefined;
    return { taskId, stepId: ownedStep, ...common };
  }

  // Otherwise a task from this same plan, by the position it held in the model's own answer. A
  // proposal that survived normalisation still holds that ref; one that was dropped does not, and
  // the note goes with it rather than attaching itself to whatever took its place.
  const index = typeof raw.newTaskIndex === "number" ? Math.round(raw.newTaskIndex) : -1;
  const ref = taskRefFor(index);
  if (index >= 0 && proposedRefs.has(ref)) {
    // No `stepId`: the steps of a task that does not exist yet have no ids to point at.
    return { taskRef: ref, ...common };
  }

  return undefined;
};

/** The entries of an array field, capped and stripped of anything that is not an object. */
const readObjectArray = (value: unknown, limit: number): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value
        .slice(0, limit)
        .filter(
          (entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null,
        )
    : [];

// ─── Changes to what exists ──────────────────────────────────────────────────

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
    // Blank is a field left empty, not a name taken away.
    const waitingFor = change.waitingFor?.trim();
    if (waitingFor && waitingFor !== before.waitingFor) patch.waitingFor = waitingFor;
    if (change.remindOn !== undefined && change.remindOn !== before.remindOn) {
      patch.remindOn = change.remindOn;
    }
  }
  return patch;
};

/** The priority a change writes, or undefined when it leaves it. No record goes with it. */
export const changedPriority = (change: CaptureChangeDraft): TaskPriority | undefined =>
  change.priority !== change.before.priority ? change.priority : undefined;

/** Whether a change still says something else from what is stored: edited back, it does not. */
export const changesSomething = (change: CaptureChangeDraft): boolean =>
  Object.keys(changePatch(change)).length > 0 || changedPriority(change) !== undefined;

/** Whether a change leaves a record a stated day would be the day of. */
export const isDatedChange = (change: CaptureChangeDraft): boolean => {
  const patch = changePatch(change);
  return "status" in patch || "dueDate" in patch || "estimateMinutes" in patch;
};

/** Whether a change leaves a record that carries a reason: an estimate's does not. */
export const isReasonedChange = (change: CaptureChangeDraft): boolean => {
  const patch = changePatch(change);
  return "status" in patch || "dueDate" in patch;
};

/** What a change is about: a task, or a step of it. */
const targetKey = ({ taskId, stepId }: Pick<CaptureChangeDraft, "taskId" | "stepId">) =>
  `${taskId}|${stepId ?? ""}`;

/**
 * The changes in the order they can be written in without one of them undoing what another showed.
 *
 * First what moves no status: a step whose deadline alone changes can also be closed by the row of
 * its task, and once closed it is no longer as its own row showed it. Then the steps, then the
 * tasks, because a task that leaves «Da fare» takes its start from the steps that began before it.
 */
export const writingOrder = (changes: CaptureChangeDraft[]): CaptureChangeDraft[] => {
  const rank = (change: CaptureChangeDraft) =>
    changePatch(change).status === undefined ? 0 : change.stepId ? 1 : 2;
  return [...changes].sort((a, b) => rank(a) - rank(b));
};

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

/**
 * The deadline after a move the notes gave as a number of days: working days from the stored one,
 * earlier when negative. Undefined when there is no stored deadline to count from.
 */
const readDueShift = (value: unknown, stored: string | undefined): DayKey | undefined => {
  const due = dueDayOf(stored);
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

/** The steps above one, from its parent up. */
const stepsAbove = (step: Step, context: CaptureContext): string[] => {
  const above: string[] = [];
  let parent = step.parentStepId;
  // `includes` ends a `parentStepId` cycle.
  while (parent && parent !== step.id && !above.includes(parent)) {
    above.push(parent);
    parent = context.stepsById.get(parent)?.parentStepId;
  }
  return above;
};

/** One entry of the reply, with whether it names a state the thing is then in: «è finito», «scade il 20». */
type ReadChange = { change: CaptureChangeDraft; namesState: boolean };

/**
 * One entry, field by field, against the caller's snapshot. What its fields mean together is
 * `settleChange`'s to say, once every entry about the same target has been read.
 */
const readChangeDraft = (
  raw: Record<string, unknown>,
  context: CaptureContext,
  today: DayKey,
): ReadChange | undefined => {
  const taskId = typeof raw.taskId === "string" ? raw.taskId : "";
  const task = context.tasksById.get(taskId);
  if (!task) return undefined;

  const rawStepId = typeof raw.stepId === "string" ? raw.stepId : "";
  // A step id that is not one of this task's drops the whole change: applied to the task instead,
  // «la bozza è pronta» would close the job.
  if (rawStepId && !context.stepIdsByTask.get(taskId)?.has(rawStepId)) return undefined;
  const step = rawStepId ? context.stepsById.get(rawStepId) : undefined;
  const target = step ?? task;

  const change: CaptureChangeDraft = {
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
    reason: readString(raw.reason, MAX_REASON_LENGTH),
    day: readPastDay(raw.day, today),
    alsoClose: openSteps(context.stepsByTask.get(taskId) ?? [], step?.id),
    above: step ? stepsAbove(step, context) : undefined,
  };

  const status = readEnum(raw.status, TASK_STATUSES);
  if (status && status !== target.status) change.status = status;

  // A day the notes name wins over a number of days, and a new deadline over one taken away: both in
  // one entry contradict each other, and only the day would be lost without a trace on the screen.
  const dueDate = readDayKey(raw.dueDate) ?? readDueShift(raw.dueShiftDays, target.dueDate);
  if (dueDate && dueDate !== target.dueDate) change.dueDate = dueDate;
  else if (raw.clearDueDate === true && target.dueDate) change.dueDate = null;

  const estimate = readEstimateFields(raw);
  if (estimate.estimateMinutes !== target.estimateMinutes) Object.assign(change, estimate);

  if (!step) {
    const priority = readEnum(raw.priority, PRIORITIES);
    if (priority && priority !== task.priority) change.priority = priority;
  }

  const waitingFor = readString(raw.waitingFor, MAX_WAITING_LENGTH);
  if (waitingFor !== target.waitingFor) change.waitingFor = waitingFor;
  const remindOn = readDayKey(raw.remindOn);
  if (remindOn !== target.remindOn) change.remindOn = remindOn;

  return { change, namesState: status !== undefined || readDayKey(raw.dueDate) !== undefined };
};

/**
 * Two changes to one target are one row: the later one's DEFINED fields win, but for a deadline taken
 * away over a new one, as within one entry.
 */
const mergeChanges = (a: CaptureChangeDraft, b: CaptureChangeDraft): CaptureChangeDraft => ({
  ...a,
  ...(Object.fromEntries(
    Object.entries(b).filter(([, value]) => value !== undefined),
  ) as Partial<CaptureChangeDraft>),
  ...(a.dueDate && b.dueDate === null ? { dueDate: a.dueDate } : {}),
});

/**
 * Keep of a change only the fields its others allow: whom it waits for while it waits, a reason and
 * a day beside a record that carries them. Undefined when nothing of what is stored would change.
 */
const settleChange = (read: CaptureChangeDraft): CaptureChangeDraft | undefined => {
  const isWaiting = (read.status ?? read.before.status) === "blocked";
  const change = {
    ...read,
    waitingFor: isWaiting ? read.waitingFor : undefined,
    remindOn: isWaiting ? read.remindOn : undefined,
  };
  if (!changesSomething(change)) return undefined;
  return {
    ...change,
    reason: isReasonedChange(change) ? change.reason : undefined,
    day: isDatedChange(change) ? change.day : undefined,
  };
};

/** The changes of a reply, one row per target, and a sentence for each thing that is already so. */
const readChanges = (
  value: unknown,
  context: CaptureContext,
  today: DayKey,
): { changes: CaptureChangeDraft[]; alreadySo: string[] } => {
  // Merged before what they mean together is judged: «in attesa» in one entry and «di Rossi» in the
  // next are one change, and the second alone would mean nothing. Each field has already been held
  // against the archive: an entry that repeats what is stored does not undo the one before it.
  const byTarget = new Map<string, ReadChange>();
  readObjectArray(value, MAX_CHANGES).forEach((raw) => {
    const read = readChangeDraft(raw, context, today);
    if (!read) return;
    const key = targetKey(read.change);
    const earlier = byTarget.get(key);
    byTarget.set(
      key,
      earlier
        ? {
            change: mergeChanges(earlier.change, read.change),
            namesState: earlier.namesState || read.namesState,
          }
        : read,
    );
  });

  const changes: CaptureChangeDraft[] = [];
  const alreadySo: string[] = [];
  byTarget.forEach(({ change, namesState }) => {
    const settled = settleChange(change);
    if (settled) changes.push(settled);
    // «Il catalogo è finito» about a job already closed: nothing to write, but worth a sentence.
    else if (namesState) {
      alreadySo.push(`«${change.title}» in archivio è già così: non c'è niente da cambiare.`);
    }
  });
  return { changes, alreadySo };
};

/**
 * Turn a raw model response into a plan this app is willing to act on.
 *
 * Nothing here trusts the input: every field is re-read, every enum is re-checked, every id is
 * verified against what the caller actually owns, and anything unusable is dropped rather than
 * repaired into a guess. A malformed response therefore yields a smaller plan, never a wrong one.
 *
 * @param raw - Whatever came back from the model, already JSON-parsed.
 * @param context - The caller's own tasks and steps, from `buildCaptureContext`.
 * @param today - The day the notes were read on: nothing that happened is dated after it.
 */
export const normalizeCapturePlan = (
  raw: unknown,
  context: CaptureContext,
  today: DayKey,
): CapturePlan => {
  if (typeof raw !== "object" || raw === null) return emptyPlan();
  const source = raw as Record<string, unknown>;

  // Tasks first: a note may point at one of them, and it can only do so once they are known.
  const tasks = readObjectArray(source.tasks, MAX_TASKS)
    .map((entry, index) => readTaskDraft(entry, index, today))
    .filter((draft): draft is CaptureTaskDraft => draft !== undefined);
  const proposedRefs = new Set(tasks.map((task) => task.ref));
  const { changes, alreadySo } = readChanges(source.changes, context, today);
  const unclear = (Array.isArray(source.unclear) ? source.unclear : [])
    .map((entry) => readString(entry, MAX_SUMMARY_LENGTH))
    .filter((entry): entry is string => entry !== undefined);

  return {
    summary: readString(source.summary, MAX_SUMMARY_LENGTH) ?? "",
    changes,
    tasks,
    additions: readObjectArray(source.additions, MAX_TASKS)
      .map((entry) => readAdditionDraft(entry, context))
      .filter((draft): draft is CaptureAdditionDraft => draft !== undefined),
    logs: readObjectArray(source.logs, MAX_LOGS)
      .map((entry) => readLogDraft(entry, context, proposedRefs))
      .filter((draft): draft is CaptureLogDraft => draft !== undefined),
    unclear: [...alreadySo, ...unclear].slice(0, MAX_UNCLEAR_ITEMS),
  };
};

// ─── Outline → parent links and sibling orders ───────────────────────────────

export type ResolvedStep = {
  draft: CaptureStepDraft;
  /** Index into the same resolved array, or null for a top-level step. */
  parentIndex: number | null;
  /** `order` as the store expects it: scoped to siblings, first child is 1. */
  order: number;
};

/**
 * Resolve an outline into parent links and sibling-scoped orders.
 *
 * @param drafts - Steps in document order, each carrying its own level.
 * @param rootStartOrder - The order the first top-level step takes. Pass 1 for a new task; pass
 *   `max(existing sibling order) + 1` when appending to a task that already has steps, so the new
 *   ones land after them instead of colliding.
 *
 * A level deeper than "one below the previous step" is impossible in an outline, so it is clamped
 * rather than rejected: the model occasionally skips a level, and the step it describes is still
 * wanted. `order` is per parent because that is what `order` means everywhere else in this app —
 * sorting a flat step list by it is always wrong.
 */
export const resolveOutline = (
  drafts: CaptureStepDraft[],
  rootStartOrder = 1,
): ResolvedStep[] => {
  const resolved: ResolvedStep[] = [];
  // Index of the most recent step at each level, so `ancestors[level - 1]` is the current parent.
  const ancestors: number[] = [];
  const nextOrderByParent = new Map<number | null, number>();

  drafts.forEach((draft, index) => {
    const level = Math.min(draft.level, ancestors.length, MAX_STEP_LEVEL);
    ancestors.length = level;
    const parentIndex = level === 0 ? null : ancestors[level - 1];

    const firstOrder = parentIndex === null ? rootStartOrder : 1;
    const order = nextOrderByParent.get(parentIndex) ?? firstOrder;
    nextOrderByParent.set(parentIndex, order + 1);

    resolved.push({ draft: { ...draft, level }, parentIndex, order });
    ancestors[level] = index;
  });

  return resolved;
};

/** How a proposed step is presented: its position in the outline and how deep it sits. */
export type OutlineRow = { numbering: string; level: number };

/**
 * The "1", "1.1", "2" gutter the task screen already uses, computed for a proposed outline.
 *
 * Always numbered from 1, even for steps that will be appended after existing ones: this labels the
 * shape of the proposal on screen, not the position it will end up occupying.
 */
export const outlineRows = (drafts: CaptureStepDraft[]): OutlineRow[] => {
  const labelByIndex = new Map<number, string>();
  return resolveOutline(drafts).map(({ draft, parentIndex, order }, index) => {
    const prefix = parentIndex === null ? "" : `${labelByIndex.get(parentIndex)}.`;
    const numbering = `${prefix}${order}`;
    labelByIndex.set(index, numbering);
    return { numbering, level: draft.level };
  });
};

// ─── Selection ───────────────────────────────────────────────────────────────

/**
 * Stable keys for the review screen's include/exclude toggles.
 *
 * Positional rather than content-based: two proposed steps can legitimately carry the same title,
 * and a key that collided would hide one behind the other's checkbox.
 */
export const taskKey = (taskIndex: number) => `task:${taskIndex}`;
export const taskStepKey = (taskIndex: number, stepIndex: number) =>
  `task:${taskIndex}:step:${stepIndex}`;
export const additionKey = (additionIndex: number) => `add:${additionIndex}`;
export const additionStepKey = (additionIndex: number, stepIndex: number) =>
  `add:${additionIndex}:step:${stepIndex}`;
export const logKey = (logIndex: number) => `log:${logIndex}`;
export const changeKey = (index: number) => `change:${index}`;
export const changeStepKey = (index: number, stepIndex: number) =>
  `change:${index}:close:${stepIndex}`;

/**
 * For each step, whether it will be left out of the write.
 *
 * Excluding a parent has to take its children with it: writing an orphaned substep would attach it
 * to whatever step happened to precede it instead — silently, and under a heading the user
 * explicitly refused.
 *
 * Exported because the review screen needs the SAME answer, row by row, in order to grey out and
 * lock the children of a step that has been unticked. Deriving that on screen from the row's own
 * checkbox alone let the two drift: a substep stayed ticked, upright and editable while it had
 * already been removed from what would be written.
 */
export const droppedSteps = (
  steps: CaptureStepDraft[],
  isExcluded: (stepIndex: number) => boolean,
): boolean[] => {
  const dropped: boolean[] = [];
  let prunedAbove: number | null = null;

  steps.forEach((step, index) => {
    if (prunedAbove !== null && step.level > prunedAbove) {
      dropped.push(true);
      return;
    }
    prunedAbove = null;
    if (isExcluded(index)) {
      prunedAbove = step.level;
      dropped.push(true);
      return;
    }
    dropped.push(false);
  });

  return dropped;
};

const keepSelectedSteps = (
  steps: CaptureStepDraft[],
  isExcluded: (stepIndex: number) => boolean,
): CaptureStepDraft[] => {
  const dropped = droppedSteps(steps, isExcluded);
  return steps.filter((_, index) => !dropped[index]);
};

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
 * the proposal arrived. A step with a kept row of its own that gives it a status, or says whom it waits
 * for, is not listed again, nor is what that row lists. A step does not close over one below it that stays open.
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
  // What stands above a step that its own row leaves open, or opens again: a closed step is not
  // listed, and only its row says that it will not be closed any more.
  const heldOpen = new Set<string>();
  plan.changes.forEach((other, index) => {
    if (index === changeIndex || !other.stepId) return;
    const patch = changePatch(other);
    // Whom it waits for is said only of what goes on waiting: closed, it would lose the name.
    const isWaiting = "waitingFor" in patch || "remindOn" in patch;
    const status = patch.status ?? (isWaiting ? "blocked" : undefined);
    if (!status || excluded.has(changeKey(index))) return;
    if (status !== "done") other.above?.forEach((stepId) => heldOpen.add(stepId));
    if (!listed.has(other.stepId)) return;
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
      let kept = !staysOpen(index) && !heldOpen.has(entry.stepId);
      for (let below = index + 1; below < change.alsoClose.length; below += 1) {
        if (change.alsoClose[below].level <= entry.level) break;
        if (staysOpen(below)) kept = false;
      }
      return { ...entry, index, kept };
    })
    .filter((entry) => !spokenFor.has(entry.stepId));
};

/**
 * What the person's no keeps as it is: whatever status a row proposed, taken out with its tick or put
 * back from its control, and a listed step left open. Written down because the plan that reaches the
 * writer no longer has those rows, and a closing below would close them. What another kept row
 * closes is not among them, nor is what a row taken out only listed: the list goes with its row.
 */
const refusedClosings = (plan: CapturePlan, excluded: Set<string>): string[] => {
  const closed = new Set<string>();
  const refused = new Set<string>();
  plan.changes.forEach((change, index) => {
    const isOut = excluded.has(changeKey(index));
    const { status } = changePatch(change);
    // On the draft only if the reply proposed one: put back, it repeats the stored status. And a no
    // about something already closed keeps nothing open.
    const isRefused = change.status !== undefined && (isOut || status === undefined);
    const id = change.stepId ?? change.taskId;
    if (isRefused && change.before.status !== "done") refused.add(id);
    if (status === "done" && !isOut) closed.add(id);
    // A tick taken away stands also when the row has moved off «Fatto» since, and its list is gone.
    change.alsoClose.forEach((entry, entryIndex) => {
      if (excluded.has(changeStepKey(index, entryIndex))) refused.add(entry.stepId);
    });
    closingSteps(plan, excluded, index).forEach((entry) => {
      if (!entry.kept) refused.add(entry.stepId);
      else if (!isOut) closed.add(entry.stepId);
    });
  });
  return Array.from(refused).filter((id) => !closed.has(id));
};

/**
 * Project a plan through the user's exclusions: what is actually going to be written.
 *
 * @param plan - The proposal as edited on screen.
 * @param excluded - Keys from `taskKey` / `taskStepKey` / `additionKey` / `additionStepKey` / `logKey`
 *   / `changeKey` / `changeStepKey`.
 */
export const selectedPlan = (plan: CapturePlan, excluded: Set<string>): CapturePlan => {
  const tasks = plan.tasks
    .map((task, taskIndex) => ({
      ...task,
      steps: keepSelectedSteps(task.steps, (stepIndex) =>
        excluded.has(taskStepKey(taskIndex, stepIndex)),
      ),
    }))
    .filter((_, taskIndex) => !excluded.has(taskKey(taskIndex)));

  // A note attached to a proposed task goes with it. Left behind, it would be a note about
  // something that is never going to exist — and there would be nothing to file it under.
  const keptRefs = new Set(tasks.map((task) => task.ref));

  return {
    summary: plan.summary,
    unclear: plan.unclear,
    staysOpen: refusedClosings(plan, excluded),
    changes: plan.changes
      .map((change, changeIndex) => ({
        ...change,
        alsoClose: closingSteps(plan, excluded, changeIndex)
          .filter((entry) => entry.kept)
          .map(({ stepId, title, level }) => ({ stepId, title, level })),
      }))
      // A row edited back to what is stored is not a change any more.
      .filter((change, changeIndex) => !excluded.has(changeKey(changeIndex)) && changesSomething(change)),
    tasks,
    additions: plan.additions
      .map((addition, additionIndex) => ({
        ...addition,
        steps: keepSelectedSteps(addition.steps, (stepIndex) =>
          excluded.has(additionStepKey(additionIndex, stepIndex)),
        ),
      }))
      .filter(
        (addition, additionIndex) =>
          !excluded.has(additionKey(additionIndex)) && addition.steps.length > 0,
      ),
    logs: plan.logs
      .filter((_, logIndex) => !excluded.has(logKey(logIndex)))
      .filter((log) => !log.taskRef || keptRefs.has(log.taskRef)),
  };
};

/**
 * What actually landed when a plan was written, and what did not.
 *
 * Lives here rather than in the store because the verdict engine reads it too, and a type that
 * both a hook and a pure module need belongs under neither of them.
 */
export type CaptureWriteResult = {
  /** Things that existed and were changed: the rows of the proposal, and the steps closed with them. */
  changed: number;
  createdTasks: number;
  createdSteps: number;
  createdLogs: number;
  /** One sentence per item that failed. Empty when the whole plan landed. */
  failures: string[];
};

export type PlanTotals = {
  /** Rows that change something that exists. */
  changes: number;
  /** Open steps those rows close with them. */
  closedSteps: number;
  tasks: number;
  steps: number;
  logs: number;
  /** Minutes the plan would add to the report. Zero when no note claims a duration. */
  minutes: number;
};

/** What a plan amounts to, for the verdict and for the confirmation copy. */
export const planTotals = (plan: CapturePlan): PlanTotals => ({
  changes: plan.changes.length,
  closedSteps: plan.changes
    .filter((change) => changePatch(change).status === "done")
    .reduce((sum, change) => sum + change.alsoClose.length, 0),
  tasks: plan.tasks.length,
  steps:
    plan.tasks.reduce((sum, task) => sum + task.steps.length, 0) +
    plan.additions.reduce((sum, addition) => sum + addition.steps.length, 0),
  logs: plan.logs.length,
  minutes: plan.logs.reduce((sum, log) => sum + (log.durationMinutes ?? 0), 0),
});

export const planIsEmpty = (plan: CapturePlan): boolean => {
  const totals = planTotals(plan);
  return totals.changes === 0 && totals.tasks === 0 && totals.steps === 0 && totals.logs === 0;
};

/**
 * The titles of the tasks a confirmation would close with nobody having named them, because the last
 * open step closes. The store's cascade decides it again on what is stored then: this is the same
 * walk over the snapshot, so that the person is told before and not after.
 *
 * @param plan - The selected plan, from `selectedPlan`.
 */
export const closedByCascade = (plan: CapturePlan, context: CaptureContext): string[] => {
  const staysOpen = plan.staysOpen ?? [];
  const closes = (task: Task): boolean => {
    if (task.status === "done" || task.status === "blocked" || staysOpen.includes(task.id)) return false;
    const mine = plan.changes.filter((change) => change.taskId === task.id);
    if (mine.some((change) => !change.stepId && changePatch(change).status !== undefined)) return false;
    const addsOpenSteps = plan.additions.some(
      (addition) =>
        addition.taskId === task.id && addition.steps.some((step) => step.status !== "done"),
    );
    if (addsOpenSteps) return false;

    const steps = context.stepsByTask.get(task.id) ?? [];
    const statusOf = new Map(steps.map((step) => [step.id, step.status]));
    // Steps the proposal gives a status of their own, or the person left open: that one stands.
    const settled = new Set<string>(staysOpen);
    const closedByHand: string[] = [];
    mine.forEach((change) => {
      const { status } = changePatch(change);
      if (!change.stepId || !status) return;
      statusOf.set(change.stepId, status);
      settled.add(change.stepId);
      if (status !== "done") return;
      closedByHand.push(change.stepId);
      change.alsoClose.forEach((entry) => statusOf.set(entry.stepId, "done"));
    });
    if (closedByHand.length === 0) return false;

    const parentOf = new Map(steps.map((step) => [step.id, step.parentStepId]));
    closedByHand.forEach((stepId) => {
      // `visited` ends a `parentStepId` cycle, as in the store.
      const visited = new Set<string>();
      let above = parentOf.get(stepId);
      while (above && statusOf.has(above) && !visited.has(above)) {
        visited.add(above);
        if (statusOf.get(above) === "blocked" || settled.has(above)) return;
        const parent = above;
        const isDone = steps
          .filter((step) => step.parentStepId === parent)
          .every((step) => statusOf.get(step.id) === "done");
        if (!isDone) return;
        statusOf.set(parent, "done");
        above = parentOf.get(parent);
      }
    });
    return steps.every((step) => statusOf.get(step.id) === "done");
  };
  return Array.from(context.tasksById.values()).filter(closes).map((task) => task.title);
};

/**
 * How many rows of this plan carry a title that is empty after trimming.
 *
 * The model cannot produce one — `readStepDrafts` and `readTaskDraft` drop a titleless row — but
 * the review screen can: its title fields are ordinary text inputs, and clearing one is a natural
 * way to say "I don't want this". `validNewTask` and `validNewStep` in `firestore.rules` require a
 * title of non-zero length, so such a row is refused at the very last moment, after the rest of the
 * plan has already been written and the proposal has been cleared. Counting them beforehand is what
 * lets the screen stop instead of apologise.
 */
export const blankTitleCount = (plan: CapturePlan): number => {
  const isBlank = (title: string) => title.trim().length === 0;
  const inSteps = (steps: CaptureStepDraft[]) =>
    steps.filter((step) => isBlank(step.title)).length;

  return (
    plan.tasks.filter((task) => isBlank(task.title)).length +
    plan.tasks.reduce((sum, task) => sum + inSteps(task.steps), 0) +
    plan.additions.reduce((sum, addition) => sum + inSteps(addition.steps), 0)
  );
};

/**
 * How many notes of this plan are dated after today.
 *
 * A note is work already done, and its day counts as a day worked on its task: dated tomorrow it
 * would fill a day that has not come. The model can misread a date and the review can be mistyped,
 * so the screen holds the button as it does for a blank title.
 */
export const futureLogCount = (plan: CapturePlan, today: DayKey): number =>
  plan.logs.filter((log) => log.dayKey !== undefined && isReadable(log.dayKey) && log.dayKey > today).length;

/**
 * How many dates of this plan carry a year nobody can have meant: see `isReadable`.
 *
 * «26» typed for 2026 would file a note in 1926, a day worked there, and leave a deadline late by
 * centuries.
 */
export const unreadableDateCount = (plan: CapturePlan): number =>
  [
    ...plan.tasks.flatMap((task) => [task.dueDate, ...task.steps.map((step) => step.dueDate)]),
    ...plan.additions.flatMap((addition) => addition.steps.map((step) => step.dueDate)),
    ...plan.logs.map((log) => log.dayKey),
    ...plan.changes.flatMap((change) => {
      const { dueDate, remindOn } = changePatch(change);
      return [dueDate ?? undefined, remindOn ?? undefined];
    }),
    ...plan.tasks.filter((task) => task.status === "blocked").map((task) => task.remindOn),
    ...statedDays(plan),
  ].filter((day) => day !== undefined && !isReadable(day)).length;

/**
 * How many notes claim a length no entry can have, by the limits the dialog of an entry has too.
 *
 * The field's `min` and `max` stop nothing here, the button sends no form; and stated minutes are
 * taken before anything is worked out, so «5000» would empty the day of every other task.
 */
export const impossibleDurationCount = (plan: CapturePlan): number =>
  plan.logs.filter(({ durationMinutes }) => durationMinutes !== undefined && !isPossibleDuration(durationMinutes)).length;

export const isPossibleDuration = (minutes: number): boolean => minutes >= 1 && minutes <= MAX_DURATION_MINUTES;

/** Fifteen minutes to 2000 hours, by the quarter hour; nothing at all leaves the field out. */
export const isWritableEstimate = (minutes: number | undefined): boolean =>
  minutes === undefined ||
  (minutes >= MIN_ESTIMATE_MINUTES && minutes <= MAX_ESTIMATE_MINUTES && minutes % 15 === 0);

/** A day a fact can have happened on; nothing at all means today. */
export const isWritableDay = (day: DayKey | undefined, today: DayKey): boolean =>
  day === undefined || day <= today;

/** The days a plan says things happened on, of the rows that will use them. */
const statedDays = (plan: CapturePlan): DayKey[] =>
  [
    ...plan.changes.filter(isDatedChange).map((change) => change.day),
    ...plan.tasks.filter((task) => task.status !== "todo").map((task) => task.day),
  ].filter((day) => day !== undefined);

/**
 * How many fields of the selected plan cannot be written as they stand: an estimate out of its
 * bounds, a day that has not come. A year nobody can have meant is `unreadableDateCount`'s to say.
 */
export const unwritableCount = (plan: CapturePlan, today: DayKey): number => {
  const estimates = [
    ...plan.changes,
    ...plan.tasks,
    ...plan.tasks.flatMap((task) => task.steps),
    ...plan.additions.flatMap((addition) => addition.steps),
  ].filter((row) => !isWritableEstimate(row.estimateMinutes));
  return (
    estimates.length +
    statedDays(plan).filter((day) => isReadable(day) && !isWritableDay(day, today)).length
  );
};
