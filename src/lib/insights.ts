/**
 * The minutes somebody STATED, and a few rollups of steps and notes.
 *
 * No total a person reads comes from here: days and hours are `worked.ts`, which takes from this
 * module what each log entry states and works out the rest. An entry carries its minutes in one of
 * two ways, and they must never both count.
 *
 *   - An explicit `durationMinutes`: a note that states its minutes, or a `stop` written by the
 *     timer the app once had.
 *   - A `start` log paired with a later `stop` log without a duration, as old entries have. Nothing
 *     in the app writes either type any more; what is recorded still counts.
 *
 * Pairing is the delicate part, and three separate bugs lived in it: sessions were keyed by task
 * alone (so two steps of the same task overwrote each other), a `stop` carrying an explicit
 * duration did not close its session (so a stale `start` stayed open and later paired with an
 * unrelated `stop`, counting the same hours twice), and a forgotten `stop` could pair days later
 * and report a single session of 40 hours.
 */
import type { Step, Task, WorkLog } from "./types";

export type StepSummary = {
  total: number;
  done: number;
};

/**
 * Aggregate step counts per task for progress display.
 *
 * @param steps - Array of steps to aggregate
 * @returns Map of taskId to { total, done } counts
 */
export const buildStepsByTask = (steps: Step[]) => {
  const map = new Map<string, StepSummary>();
  steps.forEach((step) => {
    const current = map.get(step.taskId) ?? { total: 0, done: 0 };
    map.set(step.taskId, {
      total: current.total + 1,
      done: current.done + (step.status === "done" ? 1 : 0),
    });
  });
  return map;
};

export type TaskActivitySummary = {
  totalMinutes: number;
};

export type TaskActivityResult = {
  logDurations: Map<string, number>;
  taskActivity: Map<string, TaskActivitySummary>;
};

/**
 * A `start` that stays open longer than this is treated as a forgotten stop and abandoned, exactly
 * as an unpaired `start` already was. Without the cap, one missed stop silently attributes every
 * hour up to the next unrelated stop — days, sometimes — to a single session, and that one number
 * then dominates every total of its day.
 *
 * Twelve hours is above any plausible single sitting and below an overnight gap.
 */
const MAX_PAIRED_SESSION_MINUTES = 12 * 60;

/** Sessions are per task AND per step: two steps of one task can be timed one after the other. */
const sessionKey = (log: WorkLog) => `${log.taskId}::${log.stepId ?? ""}`;

/**
 * Whether an entry has minutes only through its pair, so that it must stay on its step.
 *
 * True of a `start` or a `stop` with no duration of its own: moved to another step, either one
 * leaves its pair, and the minutes that pair had can go out of every total without a word. An entry
 * that states its own duration can move, and so can a type that pairs with nothing. Asked by
 * `isStepFixed` (`logForm.ts`), for the dialog that edits an entry.
 */
export const isBoundToItsStep = (log: WorkLog): boolean =>
  (log.type === "start" || log.type === "stop") && typeof log.durationMinutes !== "number";

/**
 * The minutes each entry states, by its own duration or by its pair.
 *
 * @param workLogs - Work logs to process. Pass the COMPLETE set: pairing a filtered set drops any
 *   session whose start and stop fall on opposite sides of the filter. Narrow afterwards, using
 *   the returned per-log durations.
 * @returns Per-log durations in minutes, and per-task rollups.
 *
 * Durations are clamped to a minimum of 1 minute so a short session still registers.
 */
export const buildTaskActivity = (workLogs: WorkLog[]): TaskActivityResult => {
  // Ascending, so a start is always seen before the stop that closes it.
  const sortedLogs = [...workLogs].sort(
    (a, b) => new Date(a.timestamp).valueOf() - new Date(b.timestamp).valueOf(),
  );
  const logDurations = new Map<string, number>();
  const taskActivity = new Map<string, TaskActivitySummary>();
  const openSessions = new Map<string, number>();

  sortedLogs.forEach((log) => {
    const timestampMs = new Date(log.timestamp).valueOf();
    const entry = taskActivity.get(log.taskId) ?? { totalMinutes: 0 };

    const key = sessionKey(log);
    // A stop closes its session whatever else it does. The old timer wrote a stop that ALSO carried
    // durationMinutes; if that stop did not close the session, a manual start would stay open and
    // pair with some later stop, billing the same stretch of time twice.
    const openedAtMs = openSessions.get(key);
    if (log.type === "stop") {
      openSessions.delete(key);
    }

    if (typeof log.durationMinutes === "number") {
      const bounded = Math.max(1, Math.round(log.durationMinutes));
      logDurations.set(log.id, bounded);
      entry.totalMinutes += bounded;
    } else if (log.type === "start") {
      openSessions.set(key, timestampMs);
    } else if (log.type === "stop" && openedAtMs !== undefined) {
      const elapsedMinutes = Math.round((timestampMs - openedAtMs) / 60000);
      // A negative span means the clock moved backwards between the two logs; an over-long one
      // means the stop was never pressed. Neither is a session, so neither is counted.
      if (elapsedMinutes >= 0 && elapsedMinutes <= MAX_PAIRED_SESSION_MINUTES) {
        const duration = Math.max(1, elapsedMinutes);
        logDurations.set(log.id, duration);
        entry.totalMinutes += duration;
      }
    }

    taskActivity.set(log.taskId, entry);
  });

  return { logDurations, taskActivity };
};

/**
 * The newest texts of each task's entries, each once: what the Report shows under a row.
 *
 * @param workLogs - The entries in scope, already filtered.
 * @param limit - How many texts per task at most.
 */
export const highlightsByTask = (workLogs: WorkLog[], limit = 3): Map<string, string[]> => {
  const highlightsOf = new Map<string, string[]>();
  [...workLogs]
    .sort((a, b) => new Date(b.timestamp).valueOf() - new Date(a.timestamp).valueOf())
    .forEach((log) => {
      const trimmed = log.message?.trim();
      if (!trimmed) return;
      const highlights = highlightsOf.get(log.taskId) ?? [];
      if (highlights.includes(trimmed) || highlights.length >= limit) return;
      highlights.push(trimmed);
      highlightsOf.set(log.taskId, highlights);
    });
  return highlightsOf;
};

/**
 * Safely retrieve step summary for a task, with fallback.
 *
 * @param map - Step summary map from buildStepsByTask
 * @param taskId - Task ID to look up
 * @returns StepSummary with { total: 0, done: 0 } if task has no steps
 */
export const getTaskStepSummary = (
  map: Map<string, StepSummary>,
  taskId: string,
): StepSummary => map.get(taskId) ?? { total: 0, done: 0 };

/**
 * Format priority value for display.
 *
 * @param priority - Optional priority value
 * @returns Capitalized priority string or "Nessuna priorità" for undefined
 */
export const describePriority = (priority?: Task["priority"]) => {
  if (!priority) return "Nessuna priorità";
  const labels: Record<NonNullable<Task["priority"]>, string> = {
    low: "Bassa",
    medium: "Media",
    high: "Alta",
  };
  return labels[priority];
};
