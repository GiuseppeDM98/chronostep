/**
 * Which days a task was worked on, and how many hours that amounts to.
 *
 * Nobody tracks time in this app. A day counts for a task because something dated happened to it
 * that day; the hours of a working day are then shared among the tasks of that day. Two kinds of
 * hours come out and they are kept apart to the last moment: STATED ones, which a person said or
 * the old timer measured, and ATTRIBUTED ones, which this module worked out and which every
 * screen prefixes with «circa».
 */
import { formatMinutes, instantDayKey, parseHours, type DayKey } from "./dates";
import { isWorkday } from "./workdays";
import type { Change, Step, Task, WorkLog } from "./types";

export const DEFAULT_WORKDAY_MINUTES = 480;
export const QUARTER_MINUTES = 15;

/**
 * The length of a working day as a person typed it, in whole minutes; null for an emptied field,
 * which means the default, and undefined for what is refused.
 */
export const parseWorkday = (typed: string): number | null | undefined => {
  const minutes = parseHours(typed);
  if (minutes === null || minutes === undefined) return minutes;
  return minutes >= 60 && minutes <= 960 && minutes % QUARTER_MINUTES === 0 ? minutes : undefined;
};

/** Something dated that happened to a task. */
export type WorkFact = { taskId: string; stepId?: string; day: DayKey };

/** Moving to one of these means work was done; moving back to «Da fare» does not. */
const WORK_STATUSES = new Set(["in_progress", "blocked", "done"]);

export const collectWorkFacts = (workLogs: WorkLog[], changes: Change[]): WorkFact[] => [
  // An entry of the work log is work: a note, a mark, a session of the old timer. Not a `start`
  // alone, which says a session was opened and not that anything was done: its `stop` is the fact.
  ...workLogs
    .filter((log) => log.type !== "start" || Boolean(log.durationMinutes))
    .map((log) => ({
      taskId: log.taskId,
      stepId: log.stepId,
      day: instantDayKey(log.timestamp),
    })),
  // A change with a cause was not made by hand on that task: it was born already started, or it
  // was closed because everything under it was.
  ...changes
    .filter(
      (change) =>
        change.field === "status" &&
        !change.correction &&
        !change.cause &&
        WORK_STATUSES.has(String(change.to)),
    )
    .map((change) => ({ taskId: change.taskId, stepId: change.stepId, day: change.day })),
];

export type Hours = { stated: number; attributed: number };
export type WorkedTotal = Hours & { days: number };

export type Worked = {
  /** day → taskId → hours of that task on that day. A task present with 0 and 0 was still worked. */
  byDay: Map<DayKey, Map<string, Hours>>;
  byTask: Map<string, WorkedTotal>;
  byStep: Map<string, WorkedTotal>;
  /**
   * Working days with at least one fact: the minutes left when every task of the day has stated
   * hours and they do not fill it. 0 as soon as one task has none: the rest of the day is its own,
   * and what rounding leaves over is not time nobody accounts for.
   */
  uncovered: Map<DayKey, number>;
};

const floorToQuarter = (minutes: number) =>
  Math.floor(minutes / QUARTER_MINUTES) * QUARTER_MINUTES;

const bump = (map: Map<string, WorkedTotal>, key: string, hours: Hours) => {
  const current = map.get(key) ?? { stated: 0, attributed: 0, days: 0 };
  map.set(key, {
    stated: current.stated + hours.stated,
    attributed: current.attributed + hours.attributed,
    days: current.days + 1,
  });
};

/**
 * @param logDurations - From `buildTaskActivity` over the COMPLETE log set: the stated minutes.
 * @param workdayMinutes - The length of the person's working day.
 */
export const buildWorked = (
  facts: WorkFact[],
  workLogs: WorkLog[],
  logDurations: Map<string, number>,
  workdayMinutes: number,
): Worked => {
  // What was touched: day → task → the steps touched (possibly none).
  const touched = new Map<DayKey, Map<string, Set<string>>>();
  facts.forEach((fact) => {
    const tasks = touched.get(fact.day) ?? new Map<string, Set<string>>();
    const steps = tasks.get(fact.taskId) ?? new Set<string>();
    if (fact.stepId) steps.add(fact.stepId);
    tasks.set(fact.taskId, steps);
    touched.set(fact.day, tasks);
  });

  // What was stated: minutes per day per task, and per day per step.
  const statedByTask = new Map<string, number>();
  const statedByStep = new Map<string, number>();
  workLogs.forEach((log) => {
    const minutes = logDurations.get(log.id);
    if (!minutes) return;
    const day = instantDayKey(log.timestamp);
    const taskKey = `${day}|${log.taskId}`;
    statedByTask.set(taskKey, (statedByTask.get(taskKey) ?? 0) + minutes);
    if (log.stepId) {
      const stepKey = `${day}|${log.stepId}`;
      statedByStep.set(stepKey, (statedByStep.get(stepKey) ?? 0) + minutes);
    }
  });

  const byDay: Worked["byDay"] = new Map();
  const byTask: Worked["byTask"] = new Map();
  const byStep: Worked["byStep"] = new Map();
  const uncovered: Worked["uncovered"] = new Map();

  touched.forEach((tasks, day) => {
    const taskIds = Array.from(tasks.keys());
    const statedOf = (taskId: string) => statedByTask.get(`${day}|${taskId}`) ?? 0;
    const statedTotal = taskIds.reduce((sum, taskId) => sum + statedOf(taskId), 0);
    const unstated = taskIds.filter((taskId) => statedOf(taskId) === 0);
    const left = isWorkday(day) ? Math.max(0, workdayMinutes - statedTotal) : 0;
    const share = unstated.length > 0 ? floorToQuarter(left / unstated.length) : 0;
    if (isWorkday(day)) uncovered.set(day, unstated.length > 0 ? 0 : left);

    const dayHours = new Map<string, Hours>();
    taskIds.forEach((taskId) => {
      const stated = statedOf(taskId);
      const hours: Hours = { stated, attributed: stated > 0 ? 0 : share };
      dayHours.set(taskId, hours);
      bump(byTask, taskId, hours);

      // One level down, by the same rule: stated first, the rest in equal parts.
      const stepIds = Array.from(tasks.get(taskId) ?? []);
      const stepStated = (stepId: string) => statedByStep.get(`${day}|${stepId}`) ?? 0;
      const stepUnstated = stepIds.filter((stepId) => stepStated(stepId) === 0);
      const stepShare =
        stepUnstated.length > 0 ? floorToQuarter(hours.attributed / stepUnstated.length) : 0;
      stepIds.forEach((stepId) => {
        const statedMinutes = stepStated(stepId);
        bump(byStep, stepId, {
          stated: statedMinutes,
          attributed: statedMinutes > 0 ? 0 : stepShare,
        });
      });
    });
    byDay.set(day, dayHours);
  });

  return { byDay, byTask, byStep, uncovered };
};

export const totalMinutes = (hours: Hours): number => hours.stated + hours.attributed;

/** The minutes a label stands for: to the quarter hour, but a stated five minutes is five, not zero. */
export const shownMinutes = (minutes: number): number =>
  Math.round(minutes / QUARTER_MINUTES) * QUARTER_MINUTES || minutes;

/**
 * Hours as a person reads them: to the quarter hour, and «circa» whenever a part was worked out.
 * Empty when there is nothing to say, so that a caller drops the clause that would carry it.
 */
export const formatHours = (hours?: Hours): string => {
  if (!hours) return "";
  const total = totalMinutes(hours);
  if (total === 0) return "";
  const label = formatMinutes(shownMinutes(total));
  return hours.attributed > 0 ? `circa ${label}` : label;
};

/** Which task on which day a reader is asking about. */
export type WorkedScope = (day: DayKey, taskId: string) => boolean;

/** All a sum over a scope reads. A caller that wants one day can hand over that day alone. */
type WorkedDays = Pick<Worked, "byDay">;

/** Sum the days and hours a predicate keeps, per task. */
export const workedInScope = (
  worked: WorkedDays,
  inScope: WorkedScope,
): Map<string, WorkedTotal> => {
  const totals = new Map<string, WorkedTotal>();
  worked.byDay.forEach((tasks, day) => {
    tasks.forEach((hours, taskId) => {
      if (inScope(day, taskId)) bump(totals, taskId, hours);
    });
  });
  return totals;
};

/**
 * One total over a scope. `days` are DISTINCT days: two tasks worked on the same Monday are one
 * day, which is why this is not the sum of what `workedInScope` returns.
 */
export const totalInScope = (
  worked: WorkedDays,
  inScope: WorkedScope,
): WorkedTotal & { tasks: number } => {
  const taskIds = new Set<string>();
  const total: WorkedTotal = { stated: 0, attributed: 0, days: 0 };
  worked.byDay.forEach((tasks, day) => {
    const kept = Array.from(tasks.entries()).filter(([taskId]) => inScope(day, taskId));
    if (kept.length === 0) return;
    total.days += 1;
    kept.forEach(([taskId, hours]) => {
      taskIds.add(taskId);
      total.stated += hours.stated;
      total.attributed += hours.attributed;
    });
  });
  return { ...total, tasks: taskIds.size };
};

/** The tags of a task on a day: its own, plus those of that day's log entries for it. */
export const tagsOfDay = (
  tasks: Task[],
  workLogs: WorkLog[],
): ((day: DayKey, taskId: string) => Set<string>) => {
  const clean = (tags?: string[]) => (tags ?? []).map((tag) => tag.trim()).filter(Boolean);
  const own = new Map(tasks.map((task) => [task.id, clean(task.tags)]));
  const logged = new Map<string, string[]>();
  workLogs.forEach((log) => {
    const key = `${instantDayKey(log.timestamp)}|${log.taskId}`;
    logged.set(key, [...(logged.get(key) ?? []), ...clean(log.tags)]);
  });
  return (day, taskId) =>
    new Set([...(own.get(taskId) ?? []), ...(logged.get(`${day}|${taskId}`) ?? [])]);
};

/**
 * Days and hours per tag. A task with two tags counts in full under each, so the rows do not add
 * up to the total.
 */
export const workedByTag = (
  worked: WorkedDays,
  tagsOf: (day: DayKey, taskId: string) => Set<string>,
  inScope: WorkedScope = () => true,
): Map<string, WorkedTotal> => {
  const totals = new Map<string, WorkedTotal>();
  worked.byDay.forEach((tasks, day) => {
    const ofDay = new Map<string, Hours>();
    tasks.forEach((hours, taskId) => {
      if (!inScope(day, taskId)) return;
      tagsOf(day, taskId).forEach((tag) => {
        const current = ofDay.get(tag) ?? { stated: 0, attributed: 0 };
        ofDay.set(tag, {
          stated: current.stated + hours.stated,
          attributed: current.attributed + hours.attributed,
        });
      });
    });
    ofDay.forEach((hours, tag) => bump(totals, tag, hours));
  });
  return totals;
};

/**
 * What a task was estimated at: its own figure, or the sum over its first-level steps, each its
 * own or the sum of its children's. A parent and its children are never both counted.
 */
export const estimateOf = (task: Task, steps: Step[]): number | undefined => {
  const mine = steps.filter((step) => step.taskId === task.id);
  const sumOf = (siblings: Step[]): number | undefined => {
    const known = siblings
      .map((step) => step.estimateMinutes ?? sumOf(mine.filter((child) => child.parentStepId === step.id)))
      .filter((minutes) => minutes !== undefined);
    return known.length > 0 ? known.reduce((sum, minutes) => sum + minutes, 0) : undefined;
  };
  return task.estimateMinutes ?? sumOf(mine.filter((step) => !step.parentStepId));
};
