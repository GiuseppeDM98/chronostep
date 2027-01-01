/**
 * What a change to a task or a step means for its course, and what it leaves in the history.
 *
 * One function decides it for every writer — the dialogs, the inline status menus, the completion
 * cascade, a creation and a confirmed Cattura proposal — so that «closed on» cannot be stamped by
 * one path and forgotten by another.
 */
import { parseHours, type DayKey } from "./dates";
import { dueDayOf, workdaysBetween, workdaysSpan } from "./workdays";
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
  /** What `beginningOf` says of the steps under it: for a task that leaves «Da fare», and for
   *  whatever closes because they all have. */
  begun?: DayKey | null;
};

/**
 * The day work on a task, or on a parent step, began, as the steps under it tell it: the earliest start among those that have left
 * «Da fare».
 *
 * @returns undefined when none has left it; null when one has and nobody knows since when. The work
 *   began no later than that one, on a day that is not known: the earliest of the others would be
 *   too recent, and a duration counted from it too short.
 */
export const beginningOf = (
  steps: Array<{ status: TaskStatus; startedOn?: string | null }>,
): DayKey | null | undefined => {
  const starts = steps
    .filter((step) => step.status !== "todo")
    .map((step) => dueDayOf(step.startedOn ?? undefined));
  if (starts.length === 0) return undefined;
  const known = starts.filter((day): day is DayKey => day !== undefined);
  return known.length < starts.length ? null : known.sort()[0];
};

/** `beginningOf` the steps under a parent step, at every level: a child's own start can be later than its children's. */
export const beginningUnder = (
  parentId: string,
  steps: Array<{ id: string; parentStepId?: string | null; status: TaskStatus; startedOn?: string | null }>,
): DayKey | null | undefined => {
  // A set, so that a `parentStepId` cycle ends. It grows while it is walked, and the walk sees it.
  const under = new Set([parentId]);
  for (const id of under) {
    steps.forEach((step) => {
      if (step.parentStepId === id) under.add(step.id);
    });
  }
  return beginningOf(steps.filter((step) => step.id !== parentId && under.has(step.id)));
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
  const record = (field: Change["field"], from: Change["from"], to: Change["to"], on = day) =>
    changes.push({ field, from, to, day: on, via: context.via, cause: context.cause });

  if (status !== before.status) {
    data.status = status;
    // «Fatto», with the day given beside it in the same form: that is the day of this fact, and of
    // no other one in the patch. A deadline moved today in the same save was moved today. A start
    // corrected while taking the work up again is not the day it was taken up.
    const given =
      status === "done" && differs("closedOn")
        ? patch.closedOn
        : status === "in_progress" && before.status === "todo" && !before.startedOn && differs("startedOn")
        ? patch.startedOn
        : undefined;
    const statusDay = context.day ?? given ?? day;
    record("status", before.status, status, statusDay);
    // Only a move out of «Da fare» is a start. Work already under way when the app began to keep
    // dates has none, and closing it must not say that it took a day. Nor does something begin on
    // the day it is found finished: written down already done, or closed by its last step while it
    // still read «Da fare», unless the steps under it say when they began. Nor does a task whose
    // steps were under way before it was moved.
    const isFoundDone = context.cause !== undefined && status === "done" && !context.begun;
    if (
      before.status === "todo" &&
      STARTS_WORK.includes(status) &&
      !before.startedOn &&
      !isFoundDone &&
      context.begun !== null
    ) {
      data.startedOn =
        context.begun && context.begun < statusDay ? context.begun : statusDay;
    }
    // Back to «Da fare» on the day it started: it had not started, somebody had misclicked.
    if (status === "todo" && before.startedOn === day) data.startedOn = null;
    if (status === "done") data.closedOn = statusDay;
    else if (before.closedOn) data.closedOn = null;
    if (status === "blocked") data.waitingSince = statusDay;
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

  // «Finito venerdì» about work stamped as started on Monday: it had started by Friday. What closes
  // with its steps began when they did: on the day of the close only when they say nothing earlier,
  // and on no day when theirs is not known.
  const startedOn = "startedOn" in data ? data.startedOn : before.startedOn;
  if (data.closedOn && startedOn && data.closedOn < startedOn) {
    const { begun } = context;
    data.startedOn = begun === null ? null : begun && begun < data.closedOn ? begun : data.closedOn;
  }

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
  const remindOn = dueDayOf(course.remindOn);
  if (remindOn) return remindOn <= today;
  const due = dueDayOf(course.dueDate);
  if (due && due <= today) return true;
  return course.waitingSince
    ? workdaysBetween(course.waitingSince, today) >= remindAfterDays
    : false;
};

const WITH_ARTICLE: Record<string, string> = {
  il: "del", lo: "dello", la: "della", i: "dei", gli: "degli", le: "delle",
};

/**
 * «di Rossi», «del fornitore», «dell'ufficio»: whom something waits for, after «in attesa».
 *
 * A phone puts the capital by itself, so «Il fornitore» is an article too; «Lo Presti» and
 * «La Rosa», with a capital on the word after it, are surnames.
 */
export const ofWhom = (who: string): string => {
  const [, article, name] = /^(l['’]|(?:il|lo|la|i|gli|le)\s)\s*(.+)$/i.exec(who) ?? [];
  const isCapital = (text: string) => text[0] !== text[0].toLowerCase();
  if (!article || (isCapital(article) && isCapital(name))) return `di ${who}`;
  const plain = article.trim().toLowerCase();
  return plain.startsWith("l'") || plain.startsWith("l’")
    ? `dell'${name}`
    : `${WITH_ARTICLE[plain]} ${name}`;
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
