/**
 * Domain model primitives for Chronostep.
 */
import type { DayKey } from "./dates";

/**
 * Branded type for IDs so we can tighten contracts later without churn.
 * Currently behaves as a string but highlights semantic intent at call sites.
 */
export type EntityId = string;

/**
 * ISO 8601 timestamps stored as strings to preserve precision during serialization.
 */
export type IsoDateTimeString = string;

export type TaskStatus = "todo" | "in_progress" | "done" | "blocked";

export type TaskPriority = "low" | "medium" | "high";

// Here and on a task `blocked` is read «In attesa»: my part is done, or cannot go on, and somebody
// else has the next move. The stored word is older than that meaning and is kept, so that no
// document had to be rewritten.
export type StepStatus = "todo" | "in_progress" | "done" | "blocked";

// A `mark` says «ci ho lavorato» and nothing else: no text and no duration, until somebody adds one.
// `start` and `stop` are old entries: nothing writes them any more.
export type WorkLogType = "start" | "stop" | "note" | "mark";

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

/**
 * Top-level item that users manipulate. Tracks metadata and progress signals.
 */
export interface Task extends Course {
  id: EntityId;
  userId: EntityId;
  title: string;
  description?: string;
  status: TaskStatus;
  priority?: TaskPriority;
  tags?: string[];
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
  dueDate?: IsoDateTimeString;
}

/**
 * A smaller action under a Task, supporting nested steps and ordering.
 */
export interface Step extends Course {
  id: EntityId;
  userId: EntityId;
  taskId: EntityId;
  parentStepId?: EntityId;
  title: string;
  description?: string;
  status: StepStatus;
  order: number;
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
  dueDate?: IsoDateTimeString;
}

/**
 * Chronological record of notes, marks and old work sessions tied to tasks or steps.
 */
export interface WorkLog {
  id: EntityId;
  userId: EntityId;
  taskId: EntityId;
  stepId?: EntityId;
  message?: string;
  tags: string[];
  type: WorkLogType;
  timestamp: IsoDateTimeString;
  durationMinutes?: number;
}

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

/** What an account has chosen about the app itself. One document per account: its id is the uid. */
export interface UserSettings {
  userId: EntityId;
  /** A WorldId. Kept as a string: a newer build may have written a world this one does not know. */
  world?: string;
  /** Working days of waiting after which something «In attesa» is to be chased. */
  remindAfterDays?: number;
  /** The length of a working day, in whole minutes: what the hours of every day are worked out from. */
  workdayMinutes?: number;
  updatedAt: IsoDateTimeString;
}

/**
 * Every task, step, work log and change of the account, held in memory by useTaskStore.
 * The account's settings are not here: useSettings reads and keeps them.
 */
export type TaskStoreSnapshot = {
  tasks: Task[];
  steps: Step[];
  workLogs: WorkLog[];
  changes: Change[];
};

// Input types strip server-managed fields (id, timestamps, userId) to
// prevent clients from setting values that should be controlled server-side.
type Editable<T> = Omit<T, "id" | "createdAt" | "updatedAt" | "userId">;

/**
 * An update payload distinguishes three intents, and the distinction is the whole point:
 *
 *   { }                       leave every field as it is
 *   { dueDate: "2026-…" }     set the field
 *   { dueDate: null }         CLEAR the field
 *
 * The presence of the KEY decides whether a field is touched — not its value. That is why an
 * optional field widens to `| null` here instead of relying on `undefined`: once a caller has
 * built `{ dueDate: someCondition ? iso : undefined }`, the intent "clear it" is indistinguishable
 * from "never mentioned it" by value alone, and the update silently becomes a no-op.
 *
 * The store reads these payloads with `"field" in input`, so a key explicitly set to `undefined`
 * is honoured as a clear too, and only an absent key means "don't touch".
 */
type UpdatePayload<T> = {
  [K in keyof T]?: undefined extends T[K] ? NonNullable<T[K]> | null : T[K];
};

/**
 * About the change and not about the document: why it was made, and the day it happened when that is
 * not today. Both go to the record it leaves, and are never stored on the task or the step.
 */
type ChangeNote = { reason?: string; day?: DayKey };

export type CreateTaskInput = Editable<Task>;
export type UpdateTaskInput = UpdatePayload<Editable<Task>> & ChangeNote;

export type CreateStepInput = Editable<Step>;
export type UpdateStepInput = UpdatePayload<Editable<Step>> & ChangeNote;

export type CreateWorkLogInput = Editable<WorkLog>;
export type UpdateWorkLogInput = UpdatePayload<Editable<WorkLog>>;
