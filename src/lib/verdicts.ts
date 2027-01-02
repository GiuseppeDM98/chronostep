/**
 * The verdict engine.
 *
 * Every screen in ChronoStep opens with a sentence that states how things actually stand, then a
 * short paragraph that backs it with figures. This module computes both from the data. Nothing
 * here is written for a screen: the UI renders whatever the rules conclude.
 *
 * Three rules govern the whole file, and they are the difference between a verdict and a slogan.
 *
 * 1. **A verdict must be able to deliver bad news.** Lateness outranks momentum: a user who has
 *    logged hours today while three things are overdue is told about the three things. A rule set
 *    that cannot reach an unflattering conclusion is decoration.
 * 2. **A verdict states only what the data supports.** Where the figures are too thin to judge,
 *    the verdict says so (`isSparse`) and the screen offers guidance instead of a reading. A brand
 *    new account and a quiet month are ordinary states here, not edge cases.
 * 3. **A figure stated in the paragraph is never also drawn as a tile.** The paragraph IS the
 *    readout, which is why the runs carry their own judgement colour.
 *
 * Ordering matters: the rules are evaluated top to bottom and the first match wins, so the sequence
 * of the `if`s in each builder is the editorial priority of the screen.
 */
import {
  planIsEmpty,
  planTotals,
  type CapturePlan,
  type CaptureWriteResult,
  type PlanTotals,
} from "./aiCapture";
import {
  aOrAd,
  beforeDay,
  dayKeyToLocalDate,
  dueDateKey,
  formatDayKey,
  formatMonthKey,
  todayKey,
  type DayKey,
  type DayPreposition,
} from "./dates";
import { DEFAULT_REMIND_AFTER_DAYS, isDueToChase, ofWhom, readHistory } from "./facts";
import type { Change, Step, Task, TaskStatus, WorkLog } from "./types";
import {
  estimateOf,
  formatHours,
  shownMinutes,
  tagsOfDay,
  totalInScope,
  totalMinutes,
  workedByTag,
  type Hours,
  type Worked,
  type WorkedScope,
  type WorkedTotal,
} from "./worked";
import { dueDayOf, readDue, shiftDay, workdaysBetween, type DueReading } from "./workdays";
import type { WorldKept } from "./worlds";

export type Sentiment = "good" | "warn" | "bad" | "neutral";

/**
 * One run of the supporting paragraph. `figure` runs are set in the mono face and may carry a
 * judgement colour; everything else is prose in the serif.
 */
export type Run =
  | { kind: "text"; text: string }
  /** A number, a duration, a percentage, a tag: set in the mono face. Never a word. */
  | { kind: "figure"; text: string; sentiment?: Sentiment }
  /** Prose that carries judgement — "oggi", "in ritardo". Serif face, judgement colour. */
  | { kind: "emphasis"; text: string; sentiment?: Sentiment }
  /** The room of a sentence that is not being said just now: drawn invisible, and never read. */
  | { kind: "gap"; text: string };

export type Verdict = {
  /** One sentence, ending in a full stop. The renderer paints that stop in `sentiment`. */
  headline: string;
  sentiment: Sentiment;
  detail: Run[];
  /** True when the data cannot support a judgement; the screen shows guidance instead. */
  isSparse: boolean;
};

/** A decision the user could take next, with what it costs. */
export type NextDecision = {
  id: string;
  label: string;
  /** Where a step sits: a sentence about the work, drawn as prose. */
  context?: string;
  /** A task's tags, as typed. Not folded into `context`: a tag is set as data, a sentence is not. */
  tags?: string[];
  /** What it has taken so far; absent when it was never worked on. */
  hours?: Hours;
  /** The due day, normalised. Undefined when there is none: `describeDue` takes two real days. */
  due?: DayKey;
  /** Set on a row to chase, and drawn in the place of its due phrase: whom it waits for, how long. */
  waiting?: Waiting;
  sentiment: Sentiment;
  href: string;
};

const text = (value: string): Run => ({ kind: "text", text: value });
const figure = (value: string, sentiment?: Sentiment): Run => ({
  kind: "figure",
  text: value,
  sentiment,
});
const emphasis = (value: string, sentiment?: Sentiment): Run => ({
  kind: "emphasis",
  text: value,
  sentiment,
});

/** «sabato»: what a sentence names when the working days to or from that day are none. */
const weekdayOf = (day: DayKey) => formatDayKey(day, { weekday: "long" });

/** Italian counts: `step` and `task` do not inflect, `giorno` and `cosa` do. */
const count = (value: number, singular: string, plural: string) =>
  `${value} ${value === 1 ? singular : plural}`;

/**
 * A counted quantity as TWO runs: the number in the mono face, the noun in prose.
 *
 * Pushing "5 task aperti" through `figure()` set the whole phrase in monospace, which is the
 * "mono as costume" the craft floor refuses and a contradiction of this design's own rule that the
 * two faces separate the instrument from the human voice.
 */
export const countRuns = (
  value: number,
  singular: string,
  plural: string,
  sentiment?: Sentiment,
): Run[] => [figure(String(value), sentiment), text(` ${value === 1 ? singular : plural}`)];

/** Hours inside a sentence: the word «circa» in prose, the figure in mono. Empty when there are none. */
export const hoursRuns = (hours?: Hours, sentiment?: Sentiment): Run[] => {
  const label = formatHours(hours);
  if (!label) return [];
  return label.startsWith("circa ")
    ? [text("circa "), figure(label.slice(6), sentiment)]
    : [figure(label, sentiment)];
};

/** A clause that carries hours, with the words that open it: dropped whole when there are none. */
const hoursClause = (opening: string, hours?: Hours): Run[] => {
  const runs = hoursRuns(hours);
  return runs.length > 0 ? [text(opening), ...runs] : [];
};

/** «3 giorni di lavoro, circa 7h 30m»; the days alone when they carry no hours. */
export const workedRuns = ({ days, ...hours }: WorkedTotal): Run[] => [
  ...countRuns(days, "giorno di lavoro", "giorni di lavoro"),
  ...hoursClause(", ", hours),
];

/** An estimate as a figure: somebody's word, so never «circa». */
const estimateRun = (minutes: number): Run => figure(formatHours({ stated: minutes, attributed: 0 }));

// ─── Words shared by the screens ─────────────────────────────────────────────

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
    const after = estimateRun(Number(change.to));
    return change.from === null
      ? [text("stima fissata a "), after]
      : [text("stima da "), estimateRun(Number(change.from)), text(" a "), after];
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

export const waitingOf = (item: Task | Step, today: DayKey): Waiting => ({
  for: item.waitingFor,
  workdays: item.waitingSince ? workdaysBetween(item.waitingSince, today) : undefined,
});

/** «in attesa di Rossi da 4 giorni lavorativi». Not a word about the days on the day it began. */
export const waitingRuns = (waiting: Waiting, sentiment?: Sentiment): Run[] => [
  text(waiting.for ? `in attesa ${ofWhom(waiting.for)}` : "in attesa"),
  ...(waiting.workdays
    ? [text(" da "), ...countRuns(waiting.workdays, "giorno lavorativo", "giorni lavorativi", sentiment)]
    : []),
];

// ─── Oggi ────────────────────────────────────────────────────────────────────

export type TodayInput = {
  tasks: Task[];
  steps: Step[];
  worked: Worked;
  now: Date;
  /** Working days of waiting before something «In attesa» is to be chased. */
  remindAfterDays?: number;
};

export type TodayReading = {
  verdict: Verdict;
  overdueTasks: Task[];
  overdueSteps: Step[];
  dueTodayTasks: Task[];
  dueTodaySteps: Step[];
  /** What waits for somebody and is to be chased today. In none of the four lists above. */
  toChaseTasks: Task[];
  toChaseSteps: Step[];
  /** What was worked on from this Monday to today. Its hours leave out the share of today. */
  week: { tasks: number; days: number; hours: Hours };
};

export const readToday = (input: TodayInput): TodayReading => {
  const { tasks, steps, worked, now, remindAfterDays = DEFAULT_REMIND_AFTER_DAYS } = input;
  const today = todayKey(now);

  const activeTasks = tasks.filter((task) => task.status !== "done");
  const activeSteps = steps.filter((step) => step.status !== "done");

  // Late and due today are facts of the calendar: something due on Saturday and read on Sunday is
  // late, though no working day has gone by. Only the distance is said in working days.
  const isOverdue = (item: Task | Step) => {
    const due = dueDayOf(item.dueDate);
    return due !== undefined && due < today;
  };
  const isDueToday = (item: Task | Step) => dueDayOf(item.dueDate) === today;

  // What waits for somebody else is not this person's lateness, whatever its date says: it comes
  // back as a thing to chase, on the day that is for.
  const isMine = (item: Task | Step) => item.status !== "blocked";
  const overdueTasks = activeTasks.filter((task) => isMine(task) && isOverdue(task));
  const overdueSteps = activeSteps.filter((step) => isMine(step) && isOverdue(step));
  const dueTodayTasks = activeTasks.filter((task) => isMine(task) && isDueToday(task));
  const dueTodaySteps = activeSteps.filter((step) => isMine(step) && isDueToday(step));

  // Nobody is chased for a step of a task that is closed.
  const closedTaskIds = new Set(tasks.filter((task) => task.status === "done").map((task) => task.id));
  const waitingTasks = activeTasks.filter((task) => !isMine(task));
  const waitingSteps = activeSteps.filter((step) => !isMine(step) && !closedTaskIds.has(step.taskId));
  const isToChase = (item: Task | Step) => isDueToChase(item, today, remindAfterDays);
  const toChaseTasks = waitingTasks.filter(isToChase);
  const toChaseSteps = waitingSteps.filter(isToChase);
  // Due or past due, but the person has said when to hear of it again. Not listed; said, so that
  // «Oggi non scade niente.» never hides it.
  const putOffUntil = [...waitingTasks, ...waitingSteps]
    .filter((item) => {
      const due = dueDayOf(item.dueDate);
      return due !== undefined && due <= today && item.remindOn !== undefined && item.remindOn > today;
    })
    .map((item) => item.remindOn as DayKey)
    .sort();

  const monday = shiftDay(today, -((dayKeyToLocalDate(today).getDay() + 6) % 7));
  const inWeek = totalInScope(worked, (day) => day >= monday && day <= today);
  // Today's share assumes a whole day, and at nine in the morning there has not been one. Today is
  // a worked day already; its worked-out hours join the week tomorrow. Hours he stated are his word.
  const ofToday = totalInScope(worked, (day) => day === today);
  const week = {
    tasks: inWeek.tasks,
    days: inWeek.days,
    hours: { stated: inWeek.stated, attributed: inWeek.attributed - ofToday.attributed },
  };

  const overdueCount = overdueTasks.length + overdueSteps.length;
  const dueCount = dueTodayTasks.length + dueTodaySteps.length;
  const chaseCount = toChaseTasks.length + toChaseSteps.length;

  const reading = {
    overdueTasks,
    overdueSteps,
    dueTodayTasks,
    dueTodaySteps,
    toChaseTasks,
    toChaseSteps,
    week,
  };

  // Nothing to judge yet.
  if (tasks.length === 0) {
    return {
      ...reading,
      verdict: {
        headline: "Non c'è ancora niente qui.",
        sentiment: "neutral",
        isSparse: true,
        detail: [
          text(
            "Crea il primo task: bastano un titolo e, se serve, una scadenza. Gli step e le note si aggiungono dopo, quando servono.",
          ),
        ],
      },
    };
  }

  const detail: Run[] = [];

  if (overdueCount > 0) {
    detail.push(text("Hai "));
    detail.push(...countRuns(overdueCount, "cosa scaduta", "cose scadute", "bad"));
    const oldest = [...overdueTasks, ...overdueSteps]
      .map((item) => dueDateKey(item.dueDate as string))
      .sort()[0];
    const late = workdaysBetween(oldest, today);
    detail.push(text(", la più vecchia da "));
    detail.push(
      ...(late === 0
        ? [emphasis(weekdayOf(oldest), "bad")]
        : countRuns(late, "giorno lavorativo", "giorni lavorativi", "bad")),
    );
    detail.push(text(". "));
  }

  if (dueCount > 0) {
    // Only what is due is named: «0 task» says nothing. One thing alone takes the singular, as
    // the headline does; anything more, of one kind or of both, the plural.
    detail.push(text(dueCount === 1 ? "Oggi scade " : "Oggi scadono "));
    if (dueTodayTasks.length > 0) {
      detail.push(...countRuns(dueTodayTasks.length, "task", "task", "warn"));
    }
    if (dueTodaySteps.length > 0) {
      if (dueTodayTasks.length > 0) detail.push(text(" e "));
      detail.push(...countRuns(dueTodaySteps.length, "step", "step", "warn"));
    }
    detail.push(text(". "));
  }

  if (chaseCount > 0) {
    detail.push(text("Aspetti una risposta su "));
    detail.push(...countRuns(chaseCount, "cosa da sollecitare", "cose da sollecitare", "warn"));
    detail.push(text(". "));
  }

  if (putOffUntil.length > 0) {
    const first = putOffUntil[0];
    detail.push(...countRuns(putOffUntil.length, "cosa in attesa ha", "cose in attesa hanno"));
    detail.push(
      text(
        putOffUntil.length === 1
          ? " la scadenza arrivata o passata: la risenti "
          : " la scadenza arrivata o passata: la prima la risenti ",
      ),
    );
    detail.push(...dayRuns("il", first, yearOrMonth([first], today)));
    detail.push(text(". "));
  }

  if (week.days > 0) {
    detail.push(text("Questa settimana hai messo mano a "), ...countRuns(week.tasks, "task", "task"));
    detail.push(text(" in "), ...countRuns(week.days, "giorno di lavoro", "giorni di lavoro"));
    detail.push(...hoursClause(", per ", week.hours), text("."));
  }

  // Priority order IS the editorial judgement: being late outranks being busy.
  let headline: string;
  let sentiment: Sentiment;
  if (overdueCount > 0) {
    headline =
      overdueCount === 1 ? "Sei in ritardo su una cosa." : `Sei in ritardo su ${overdueCount} cose.`;
    sentiment = "bad";
  } else if (dueCount > 0) {
    headline =
      dueCount === 1 ? "Oggi scade una cosa." : `Oggi scadono ${dueCount} cose.`;
    sentiment = "warn";
  } else if (chaseCount > 0) {
    headline =
      chaseCount === 1
        ? "C'è una risposta da sollecitare."
        : `Ci sono ${chaseCount} risposte da sollecitare.`;
    sentiment = "warn";
  } else if (activeTasks.length === 0) {
    headline = "Non hai niente di aperto.";
    sentiment = "good";
  } else {
    headline = "Oggi non scade niente.";
    sentiment = "good";
    // «Senza fretta» is not said of a desk where something is due by the next working day.
    const isCalm = ![...activeTasks, ...activeSteps].some((item) => {
      const due = dueDayOf(item.dueDate);
      return due !== undefined && workdaysBetween(today, due) <= 1;
    });
    detail.unshift(
      text(activeTasks.length === 1 ? "Resta " : "Restano "),
      ...countRuns(activeTasks.length, "task aperto", "task aperti"),
      text(isCalm ? " senza fretta. " : ". "),
    );
  }

  return { ...reading, verdict: { headline, sentiment, detail, isSparse: false } };
};

/**
 * The work the user could pick up next, in the order the screen should offer it.
 *
 * Deliberately short and deliberately not "everything": a list of every open item is the thing the
 * verdict exists to replace. First what is late or due today, the oldest deadline on top, so that
 * the thing the paragraph calls «la più vecchia» is always on the list, whatever the limit cuts; on
 * the same day a step comes before a task. Then what is to be chased, steps first, with a ceiling
 * of its own that `limit` does not touch: five late things must not hide the answer one waits for.
 */
export type DecisionContext = {
  stepsById: Map<string, Step>;
  tasksById: Map<string, Task>;
  /** A decision states what it has taken so far. */
  worked: Pick<Worked, "byTask" | "byStep">;
};

/** How many rows to chase the list holds at most. */
const CHASE_ROWS = 5;

export const nextDecisions = (
  reading: TodayReading,
  context: DecisionContext,
  now: Date,
  limit = 5,
): NextDecision[] => {
  const { stepsById, tasksById, worked } = context;
  const today = todayKey(now);
  const taskRow = (task: Task, sentiment: Sentiment): NextDecision => ({
    id: `task-${task.id}`,
    label: task.title,
    tags: task.tags?.length ? task.tags : undefined,
    hours: worked.byTask.get(task.id),
    due: dueDayOf(task.dueDate),
    sentiment,
    href: `/tasks/${task.id}`,
  });

  const stepRow = (step: Step, sentiment: Sentiment): NextDecision => {
    const parent = step.parentStepId ? stepsById.get(step.parentStepId) : undefined;
    const task = tasksById.get(step.taskId);
    return {
      id: `step-${step.id}`,
      label: step.title,
      context: [parent ? `sotto ${parent.title}` : undefined, task ? task.title : undefined]
        .filter(Boolean)
        .join(" · "),
      hours: worked.byStep.get(step.id),
      due: dueDayOf(step.dueDate),
      sentiment,
      href: `/tasks/${step.taskId}`,
    };
  };

  const dated = [
    ...reading.overdueSteps.map((step) => stepRow(step, "bad")),
    ...reading.overdueTasks.map((task) => taskRow(task, "bad")),
    ...reading.dueTodaySteps.map((step) => stepRow(step, "warn")),
    ...reading.dueTodayTasks.map((task) => taskRow(task, "warn")),
  ];

  // The sort is stable: inside one day the order above holds.
  dated.sort((a, b) => (a.due ?? "").localeCompare(b.due ?? ""));

  const toChase = [
    ...reading.toChaseSteps.map((step) => ({ ...stepRow(step, "warn"), waiting: waitingOf(step, today) })),
    ...reading.toChaseTasks.map((task) => ({ ...taskRow(task, "warn"), waiting: waitingOf(task, today) })),
  ];
  return [...dated.slice(0, limit), ...toChase.slice(0, CHASE_ROWS)];
};

/** How near a deadline must be, in working days, to lift a task above the others that can wait. */
const NEAR_WORKDAYS = 5;

/** An open task that can wait, and the deadline to show beside it. */
export type RestingTask = {
  task: Task;
  due?: DayKey;
  /** The step that deadline belongs to, when it is a step's and not the task's. */
  dueStep?: Step;
};

/**
 * The open tasks that are neither late nor due today, for the quiet list under the decisions.
 *
 * What is due within a working week comes first, nearest deadline on top; the others follow, the
 * last touched first. A step's deadline counts for its task when it is that near and comes before
 * the task's own: nothing else on the screen would say that a step is due tomorrow. A late task
 * that did not fit in the decisions is not here: it is not one that can wait. One «In attesa» past
 * its deadline is not here either: it is to be chased, or the paragraph says until when it was put
 * off. Nor is a task the
 * decisions already show, even with a step due tomorrow: its own row is the one to open.
 *
 * `limit` cuts only what is not near: a deadline of this week is never dropped in silence.
 */
export const restOfTheDesk = (
  tasks: Task[],
  steps: Step[],
  decisions: NextDecision[],
  now: Date,
  limit = 6,
): RestingTask[] => {
  const today = todayKey(now);
  const isNear = (due: DayKey) => due > today && workdaysBetween(today, due) <= NEAR_WORKDAYS;

  const nearStepOf = new Map<string, { step: Step; due: DayKey }>();
  steps.forEach((step) => {
    const due = dueDayOf(step.dueDate);
    if (step.status === "done" || !due || !isNear(due)) return;
    const known = nearStepOf.get(step.taskId);
    if (!known || due < known.due) nearStepOf.set(step.taskId, { step, due });
  });

  const shown = new Set(decisions.map((decision) => decision.id));
  const rows = tasks
    .flatMap((task): RestingTask[] => {
      const due = dueDayOf(task.dueDate);
      if (task.status === "done" || shown.has(`task-${task.id}`)) return [];
      if (due !== undefined && due <= today) return [];
      const near = nearStepOf.get(task.id);
      return near && (due === undefined || near.due < due)
        ? [{ task, due: near.due, dueStep: near.step }]
        : [{ task, due }];
    })
    .sort((a, b) => {
      const nearA = a.due !== undefined && isNear(a.due);
      const nearB = b.due !== undefined && isNear(b.due);
      if (nearA && nearB && a.due !== b.due) return a.due.localeCompare(b.due);
      if (nearA !== nearB) return nearA ? -1 : 1;
      return b.task.updatedAt.localeCompare(a.task.updatedAt);
    });
  const nearCount = rows.filter((row) => row.due !== undefined && isNear(row.due)).length;
  return rows.slice(0, Math.max(limit, nearCount));
};

// ─── Dettaglio task ──────────────────────────────────────────────────────────

export type TaskInput = {
  task: Task;
  steps: Step[];
  worked: Pick<Worked, "byTask">;
  /** The records of the task and of its steps, any order; others are ignored. */
  changes?: Change[];
  now: Date;
  /** Working days of waiting before something «In attesa» is to be chased. */
  remindAfterDays?: number;
};

export type TaskReading = {
  verdict: Verdict;
  totalSteps: number;
  doneSteps: number;
  /** Zero and zero when it was never worked on, or only on days that carry no hours. */
  hours: Hours;
  /** Distinct days it was worked on. */
  days: number;
  nextStep?: Step;
  /** Where the due date stands; undefined when the task has none, or is closed. */
  due?: DueReading;
};

/**
 * Walks the step tree depth-first and returns the first step somebody can pick up now.
 *
 * Not one «In attesa»: the next move there is somebody else's. Nor a parent left with nothing but
 * waiting children, which is waiting too.
 */
const firstUnfinishedInTreeOrder = (steps: Step[]): Step | undefined => {
  const childrenOf = new Map<string, Step[]>();
  steps.forEach((step) => {
    const key = step.parentStepId ?? "";
    const bucket = childrenOf.get(key) ?? [];
    bucket.push(step);
    childrenOf.set(key, bucket);
  });
  childrenOf.forEach((bucket) =>
    bucket.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
  );

  const seen = new Set<string>();
  // Descend BEFORE considering the node itself. A parent that is merely in progress is a container,
  // not a thing to do: when its first unfinished child exists, that child is the actionable answer.
  // A step with no unfinished children answers for itself.
  const walk = (parentKey: string): Step | undefined => {
    for (const step of childrenOf.get(parentKey) ?? []) {
      // parentStepId is an unconstrained string; a cycle would otherwise recurse without end.
      if (seen.has(step.id)) continue;
      seen.add(step.id);
      const inside = walk(step.id);
      if (inside) return inside;
      const isOpen = step.status !== "done" && step.status !== "blocked";
      const hasOpenChild = (childrenOf.get(step.id) ?? []).some((child) => child.status !== "done");
      if (isOpen && !hasOpenChild) return step;
    }
    return undefined;
  };
  return walk("");
};

/** A sentence that ends with the person's own words: «Rossi S.r.l.» brings its own full stop. */
const withStop = (sentence: string) => (sentence.endsWith(".") ? sentence : `${sentence}.`);

/** How often and how far the deadline moved. Empty when it never did. */
const movesRuns = (moves: number, slip: number, isBackWhereItWas: boolean): Run[] => {
  if (moves === 0) return [];
  const opening = [text("La scadenza si è spostata "), ...countRuns(moves, "volta", "volte")];
  if (slip === 0) return [...opening, text(moves > 1 && isBackWhereItWas ? " ed è tornata dov'era. " : ". ")];
  return [
    ...opening,
    text(slip > 0 ? ", di " : ", anticipata di "),
    ...countRuns(Math.abs(slip), "giorno lavorativo", "giorni lavorativi"),
    text(moves > 1 ? " in tutto. " : ". "),
  ];
};

/** How the task stands against its estimate. Empty when nobody gave one. */
const estimateRuns = (task: Task, steps: Step[], hours: Hours): Run[] => {
  const estimate = estimateOf(task, steps);
  if (estimate === undefined) return [];
  // The sum of the steps has no single author; only the task's own figure can be the AI's.
  const isByAi = task.estimateMinutes !== undefined && task.estimateBy === "ai";
  // Compared as they are read: «2h» against «2h» is not over by the five minutes the label left out.
  const excess = shownMinutes(totalMinutes(hours)) - shownMinutes(estimate);
  if (excess > 0) {
    const over = hours.attributed > 0 ? { stated: 0, attributed: excess } : { stated: excess, attributed: 0 };
    return [
      text(isByAi ? "Stima dell'AI di " : "Stima di "),
      estimateRun(estimate),
      text(" superata di "),
      ...hoursRuns(over, "warn"),
      text(". "),
    ];
  }
  return [
    text("Stimate "),
    estimateRun(estimate),
    ...(isByAi ? [text(" dall'AI")] : []),
    ...hoursClause(", finora ", hours),
    text(". "),
  ];
};

export const readTask = (input: TaskInput): TaskReading => {
  const {
    task,
    steps,
    worked,
    changes = [],
    now,
    remindAfterDays = DEFAULT_REMIND_AFTER_DAYS,
  } = input;
  const today = todayKey(now);

  const totalSteps = steps.length;
  const doneSteps = steps.filter((step) => step.status === "done").length;
  const { days, ...hours } = worked.byTask.get(task.id) ?? { stated: 0, attributed: 0, days: 0 };
  const dueDay = dueDayOf(task.dueDate);
  const isClosed = task.status === "done";
  // Where a deadline stands today is a question about work still to do. A closed task has met it or
  // missed it on the day it closed, and no day that passes can make it later.
  const due = dueDay && !isClosed ? readDue(dueDay, today) : undefined;
  const isWaiting = task.status === "blocked";
  const isToChase = isDueToChase(task, today, remindAfterDays);
  const waitedWorkdays = task.waitingSince ? workdaysBetween(task.waitingSince, today) : 0;
  const history = readHistory(
    task,
    changes.filter((change) => change.taskId === task.id && !change.stepId),
    today,
  );

  // The next decision, in the order the tree actually reads.
  //
  // Sorting the flat list by `order` is wrong and looked right: `order` is scoped to a step's
  // SIBLINGS, so every first child carries order 1. A flat sort therefore put "3.1 Impaginare il
  // documento" ahead of "2.1 Raccogliere costi materiali" — the verdict named a step three
  // positions further down the tree as the next thing to do.
  const nextStep = firstUnfinishedInTreeOrder(steps);

  const base = { totalSteps, doneSteps, hours, days, nextStep, due };

  const detail: Run[] = [];

  if (totalSteps > 0) {
    detail.push(figure(`${doneSteps} di ${totalSteps}`, doneSteps === totalSteps ? "good" : undefined));
    detail.push(text(" step chiusi"));
  } else {
    detail.push(text("Nessuno step"));
  }

  if (days > 0) {
    detail.push(text(", "), ...workedRuns({ days, ...hours }));
  }
  detail.push(text(". "));
  detail.push(...estimateRuns(task, steps, hours));

  // A date gone by while somebody else has the next move is said, and not held against anybody.
  const lateTone = isWaiting ? undefined : "bad";
  const todayTone = isWaiting && !isToChase ? undefined : "warn";
  if (due?.kind === "late") {
    if (due.workdays === 0) {
      detail.push(text("La scadenza era "));
      detail.push(emphasis(weekdayOf(dueDay), lateTone));
    } else {
      detail.push(text("La scadenza è passata da "));
      detail.push(...countRuns(due.workdays, "giorno lavorativo", "giorni lavorativi", lateTone));
    }
    detail.push(text(". "));
  } else if (due?.kind === "today") {
    detail.push(text("Scade "));
    detail.push(emphasis("oggi", todayTone));
    detail.push(text(". "));
  } else if (due?.kind === "ahead") {
    if (due.workdays === 0) {
      detail.push(text("Scade "));
      detail.push(emphasis(weekdayOf(dueDay)));
      detail.push(text(". "));
    } else {
      detail.push(text(due.workdays === 1 ? "Manca " : "Mancano "));
      detail.push(...countRuns(due.workdays, "giorno lavorativo", "giorni lavorativi"));
      detail.push(text(" alla scadenza. "));
    }
  }

  if (isToChase && task.waitingFor) {
    detail.push(text(`${withStop(`In attesa ${ofWhom(task.waitingFor)}`)} `));
  }

  // What is not known is left out: no start, no duration.
  if (isClosed && task.closedOn) {
    if (history.durationWorkdays && task.startedOn) {
      const upTo = yearOrMonth([task.startedOn, task.closedOn], today);
      detail.push(text("Iniziato "), ...dayRuns("il", task.startedOn, upTo));
      detail.push(text(", chiuso "), ...dayRuns("il", task.closedOn, upTo), text(": "));
      detail.push(...countRuns(history.durationWorkdays, "giorno lavorativo", "giorni lavorativi"));
    } else {
      detail.push(text("Chiuso "));
      detail.push(...dayRuns("il", task.closedOn, yearOrMonth([task.closedOn], today)));
    }
    detail.push(text(". "));
  }

  detail.push(...movesRuns(history.moves, history.slipWorkdays, history.firstDue === dueDay));

  // Not twice: to chase, the headline has already said how long.
  if (history.waitingWorkdays >= 1 && !(isToChase && history.waitingWorkdays === waitedWorkdays)) {
    detail.push(...countRuns(history.waitingWorkdays, "giorno lavorativo", "giorni lavorativi"));
    detail.push(text(" in attesa. "));
  }

  if (nextStep) {
    detail.push(text(`Il prossimo è ${nextStep.title}.`));
  }

  let headline: string;
  let sentiment: Sentiment;
  // A date is not the only sign of a start: work under way before the app kept dates has none.
  const hasBegun =
    Boolean(task.startedOn) ||
    task.status !== "todo" ||
    steps.some((step) => step.status !== "todo");
  if (isClosed) {
    headline = "Chiuso.";
    sentiment = "good";
  } else if (isToChase) {
    if (waitedWorkdays < 1) headline = "Da sollecitare.";
    else if (waitedWorkdays === 1) headline = "Da sollecitare: aspetti da 1 giorno lavorativo.";
    else headline = `Da sollecitare: aspetti da ${waitedWorkdays} giorni lavorativi.`;
    sentiment = "warn";
  } else if (isWaiting) {
    headline = withStop(task.waitingFor ? `In attesa ${ofWhom(task.waitingFor)}` : "In attesa");
    sentiment = "neutral";
  } else if (due?.kind === "late") {
    if (due.workdays === 0) headline = `Scaduto ${weekdayOf(dueDay)}.`;
    else if (due.workdays === 1) headline = "In ritardo di un giorno lavorativo.";
    else headline = `In ritardo di ${due.workdays} giorni lavorativi.`;
    sentiment = "bad";
  } else if (due?.kind === "today" && (totalSteps === 0 || doneSteps / totalSteps < 0.6)) {
    headline = "Arriva stretto alla scadenza.";
    sentiment = "warn";
  } else if (due?.kind === "today") {
    headline = "Scade oggi, ma ci sei quasi.";
    sentiment = "warn";
  } else if (totalSteps > 0 && doneSteps === totalSteps) {
    headline = "Tutti gli step sono chiusi.";
    sentiment = "good";
  } else if (totalSteps === 0) {
    // The one-line reminder end of the granularity range: not a broken task, just a small one.
    headline = "È una voce singola.";
    sentiment = "neutral";
  } else if (!hasBegun) {
    headline = "Non è ancora partito.";
    sentiment = "neutral";
  } else {
    headline = "In corso.";
    sentiment = "neutral";
  }

  return { ...base, verdict: { headline, sentiment, detail, isSparse: false } };
};

// ─── Insights ────────────────────────────────────────────────────────────────

export type InsightsInput = {
  worked: Worked;
  tasks: Task[];
  /** For the tags of a day: an entry's tags count for its task on that day. */
  workLogs: WorkLog[];
  now: Date;
};

export type InsightsReading = {
  verdict: Verdict;
  currentMonthKey: string;
  currentDays: number;
  currentTasks: number;
  currentHours: Hours;
  previousDays: number;
};

/** From how many tasks on one day that day is worth naming as the busiest. */
const CROWDED_TASKS = 3;

/** How many tags level at the top are still named; a longer list is not a sentence. */
const LEVEL_TAGS = 3;

/**
 * The tags with the most minutes, by name; empty when none has any.
 *
 * More than one on a tie, which is the ordinary case and not a rare one: two tags of the same task
 * hold the same hours, and naming only the first would say of it what is as true of the other.
 * Level as they are read, to the quarter hour.
 */
const heaviestTags = (byTag: Map<string, Hours>): [string, Hours][] => {
  const read = (hours: Hours) => shownMinutes(totalMinutes(hours));
  const most = Math.max(0, ...Array.from(byTag.values(), read));
  if (most === 0) return [];
  return Array.from(byTag.entries())
    .filter(([, hours]) => read(hours) === most)
    .sort(([tagA], [tagB]) => tagA.localeCompare(tagB));
};

/**
 * The month, in days of work.
 *
 * Two months stand side by side and neither is called better: the hours are worked out from the
 * days, so «January beats December» would be praise or blame for nothing. That is why no reading
 * here is ever `good` or `warn`.
 */
export const readInsights = (input: InsightsInput): InsightsReading => {
  const { worked, tasks, workLogs, now } = input;
  const currentMonthKey = todayKey(now).slice(0, 7);
  const previousMonthKey = shiftDay(`${currentMonthKey}-01`, -1).slice(0, 7);
  const inCurrent: WorkedScope = (day) => day.startsWith(currentMonthKey);

  const current = totalInScope(worked, inCurrent);
  const previous = totalInScope(worked, (day) => day.startsWith(previousMonthKey));
  const currentHours: Hours = { stated: current.stated, attributed: current.attributed };
  const base = {
    currentMonthKey,
    currentDays: current.days,
    currentTasks: current.tasks,
    currentHours,
    previousDays: previous.days,
  };

  if (current.days === 0 && previous.days === 0) {
    return {
      ...base,
      verdict: {
        headline: "Non c'è ancora abbastanza da leggere.",
        sentiment: "neutral",
        isSparse: true,
        detail: [
          text(
            "Serve almeno un giorno di lavoro in questo mese o nel precedente. Annota su un task che cosa hai fatto, con la durata se la sai.",
          ),
        ],
      },
    };
  }

  const capitalized = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
  const month = formatMonthKey(currentMonthKey, { month: "long" });
  const previousMonth = formatMonthKey(previousMonthKey, { month: "long" });

  const detail: Run[] = [];
  const total = hoursClause("In tutto ", currentHours);
  if (total.length > 0) detail.push(...total, text(". "));

  const busiest = Array.from(worked.byDay.entries())
    .filter(([day, ofDay]) => day.startsWith(currentMonthKey) && ofDay.size >= CROWDED_TASKS)
    .sort(([dayA, a], [dayB, b]) => b.size - a.size || dayB.localeCompare(dayA))[0];
  if (busiest) {
    const [day, ofDay] = busiest;
    detail.push(text("Il giorno più affollato è stato "), ...dayRuns("il", day, "day"));
    detail.push(text(", con "), ...countRuns(ofDay.size, "task", "task"), text(". "));
  }

  const top = heaviestTags(workedByTag(worked, tagsOfDay(tasks, workLogs), inCurrent));
  if (top.length > 0 && top.length <= LEVEL_TAGS) {
    detail.push(text(top.length === 1 ? "Il tag con più ore è " : "I tag con più ore sono "));
    top.forEach(([tag], index) => {
      if (index > 0) detail.push(text(index === top.length - 1 ? " e " : ", "));
      detail.push(figure(`#${tag}`));
    });
    // Level in hours, not in how they are known: one worked-out share is enough for «circa».
    const hours = (top.find(([, each]) => each.attributed > 0) ?? top[0])[1];
    detail.push(...hoursClause(", ", hours), text(top.length === 1 ? ". " : " ciascuno. "));
  }

  // Last, or «il giorno più affollato è stato il 1» reads as a day of the month just named.
  if (previous.days > 0) {
    detail.push(text(`${capitalized(previousMonth)}: `));
    detail.push(...countRuns(previous.days, "giorno di lavoro", "giorni di lavoro"));
    detail.push(text(" su "), ...countRuns(previous.tasks, "task", "task"), text(". "));
  }

  const headline =
    current.days > 0
      ? `${capitalized(aOrAd(month))} ${month} hai fatto ${count(current.days, "giorno di lavoro", "giorni di lavoro")}, su ${current.tasks} task.`
      : `${capitalized(month)} non ha ancora giorni di lavoro.`;

  return { ...base, verdict: { headline, sentiment: "neutral", detail, isSparse: false } };
};

// ─── Lista task ──────────────────────────────────────────────────────────────

/**
 * A verdict over whatever slice of tasks the filters are showing.
 *
 * `shown` is the filtered list, `all` the whole account: the difference is what lets the verdict
 * say "the filter is hiding everything" instead of "you have no tasks", which are very different
 * pieces of news to give someone.
 */
export const readTaskList = (shown: Task[], all: Task[], now: Date): Verdict => {
  if (all.length === 0) {
    return {
      headline: "Il diario è vuoto.",
      sentiment: "neutral",
      isSparse: true,
      detail: [
        text(
          "Un task può essere una riga — «mandare il preventivo» — o un progetto con una scadenza e otto step. Comincia da uno qualsiasi: la struttura si aggiunge dopo, se serve.",
        ),
      ],
    };
  }

  if (shown.length === 0) {
    return {
      headline: "Il filtro non lascia passare niente.",
      sentiment: "neutral",
      isSparse: true,
      detail: [
        text(all.length === 1 ? "C'è " : "Ci sono "),
        ...countRuns(all.length, "task", "task"),
        text(" in archivio, ma nessuno corrisponde a quello che hai chiesto."),
      ],
    };
  }

  const open = shown.filter((task) => task.status !== "done");
  const today = todayKey(now);
  const overdue = open.filter((task) => {
    if (task.status === "blocked") return false;
    const due = dueDayOf(task.dueDate);
    return due !== undefined && due < today;
  });
  const blocked = open.filter((task) => task.status === "blocked");
  const unscheduled = open.filter((task) => !task.dueDate);

  const detail: Run[] = [];
  detail.push(...countRuns(open.length, "task aperto", "task aperti"));
  if (shown.length > open.length) {
    detail.push(text(" e "));
    detail.push(...countRuns(shown.length - open.length, "chiuso", "chiusi", "good"));
  }
  detail.push(text(". "));

  if (blocked.length > 0) {
    detail.push(figure(String(blocked.length)));
    detail.push(text(blocked.length === 1 ? " è in attesa. " : " sono in attesa. "));
  }
  if (unscheduled.length > 0) {
    detail.push(figure(String(unscheduled.length)));
    detail.push(text(unscheduled.length === 1 ? " non ha una scadenza." : " non hanno una scadenza."));
  }

  let headline: string;
  let sentiment: Sentiment;
  if (overdue.length > 0) {
    headline =
      overdue.length === 1 ? "Uno è già scaduto." : `${overdue.length} sono già scaduti.`;
    sentiment = "bad";
  } else if (open.length === 0) {
    headline = "Qui è tutto chiuso.";
    sentiment = "good";
  } else {
    headline = open.length === 1 ? "Resta una cosa aperta." : `Restano ${open.length} cose aperte.`;
    sentiment = "neutral";
  }

  return { headline, sentiment, detail, isSparse: false };
};

// ─── Cattura ─────────────────────────────────────────────────────────────────

/** Whether this account can use the feature at all, from `useAiAccess`. */
export type CaptureAccess = "checking" | "allowed" | "not-allowed" | "not-configured";

export type CaptureInput = {
  access?: CaptureAccess;
  /** The proposal as it currently stands on screen, already narrowed to what is ticked. */
  selected?: CapturePlan;
  /** What the last write produced. Present only after the user has written something. */
  written?: CaptureWriteResult;
  /**
   * Whether the notes that write came from are still in the field, unchanged. Not so on a screen
   * that shows the outcome of a write started on another, nor when the field was edited since
   * the proposal was made.
   */
  notesKept?: boolean;
  /** How many questions are waiting for an answer before a proposal can be made. */
  questions?: number;
};

/** «a, b e c», with a run list for each. */
const listRuns = (items: Run[][]): Run[] =>
  items.flatMap((item, index) => [
    ...(index === 0 ? [] : [text(index === items.length - 1 ? " e " : ", ")]),
    ...item,
  ]);

/** What of a write arrived, when something else did not. */
const landedRuns = ({ changed, createdTasks, createdSteps }: CaptureWriteResult): Run[] => {
  const created = [
    { count: createdTasks, runs: countRuns(createdTasks, "task", "task", "good") },
    { count: createdSteps, runs: countRuns(createdSteps, "step", "step", "good") },
  ];
  if (changed === 0) return [text("Sono arrivati "), ...listRuns(created.map((item) => item.runs))];
  return [
    text(changed === 1 ? "È arrivata " : "Sono arrivate "),
    ...listRuns([
      countRuns(changed, "modifica", "modifiche", "good"),
      ...created.filter((item) => item.count > 0).map((item) => item.runs),
    ]),
  ];
};

/** What a write created, without its full stop. Empty when it only changed things that existed. */
const createdRuns = ({ changed, createdTasks, createdSteps, createdLogs }: CaptureWriteResult): Run[] => {
  const logs = countRuns(createdLogs, "voce", "voci", "good");
  if (changed > 0 && createdTasks === 0 && createdSteps === 0) {
    if (createdLogs === 0) return [];
    return [
      text(createdLogs === 1 ? "In archivio c'è " : "In archivio ci sono "),
      ...logs,
      text(" di work log in più"),
    ];
  }
  return [
    text("In archivio ci sono "),
    ...countRuns(createdTasks, "task", "task", "good"),
    text(" e "),
    ...countRuns(createdSteps, "step", "step", "good"),
    text(" in più"),
    ...(createdLogs > 0 ? [text(", più "), ...logs, text(" di work log")] : []),
  ];
};

/** The sentence a proposal opens with. What changes comes first, whatever steps and entries it brings. */
const proposalHeadline = ({ changes, tasks, steps }: PlanTotals): string => {
  const newTasks = tasks === 1 ? "un task" : `${tasks} task`;
  if (changes > 0) {
    const edits = changes === 1 ? "una modifica" : `${changes} modifiche`;
    if (tasks > 0) return `Ne escono ${edits} e ${newTasks}.`;
    return changes === 1 ? `Ne esce ${edits}.` : `Ne escono ${edits}.`;
  }
  if (tasks > 0) return tasks === 1 ? `Ne esce ${newTasks}.` : `Ne escono ${newTasks}.`;
  return steps > 0 ? "Ne escono solo step." : "Ne escono solo note.";
};

/** What a proposal holds, counted: the changes, the steps they close, then what is new. */
const proposalRuns = (totals: PlanTotals): Run[] => {
  const isClosing = totals.changes > 0 && totals.closedSteps > 0;
  const changes: Run[] =
    totals.changes === 0
      ? []
      : [
          ...countRuns(totals.changes, "modifica", "modifiche"),
          ...(isClosing
            ? [
                text(totals.changes === 1 ? ", che chiude anche " : ", che chiudono anche "),
                ...countRuns(totals.closedSteps, "step", "step"),
              ]
            : []),
        ];
  const added = [
    { count: totals.tasks, runs: countRuns(totals.tasks, "task nuovo", "task nuovi") },
    { count: totals.steps, runs: countRuns(totals.steps, "step", "step") },
    { count: totals.logs, runs: countRuns(totals.logs, "voce di work log", "voci di work log") },
  ]
    .filter((item) => item.count > 0)
    .flatMap((item, index) => [...(index === 0 ? [] : [text(", ")]), ...item.runs]);
  // Set apart from the steps being closed, or the steps being added would read as more of those.
  const joint = changes.length > 0 && added.length > 0 ? [text(isClosing ? "; in più " : ", ")] : [];
  return [...changes, ...joint, ...added];
};

/** In place of any verdict, when the archive was never read: see `ArchiveUnread`. */
export const ARCHIVE_UNREAD: Verdict = {
  headline: "Non sono riuscito a leggere i tuoi dati.",
  sentiment: "bad",
  isSparse: true,
  detail: [
    text(
      "Non vuol dire che non ci sia niente: finché non li leggo, qui non posso dirti come stanno le cose. Può essere la connessione, o il servizio che non risponde: riprova.",
    ),
  ],
};

/**
 * The verdict of Cattura, on its page and in its box.
 *
 * Ordered like every other builder in this file: the unflattering readings come first. Whether the
 * account can use the screen at all outranks everything, because nothing below it is true for an
 * account that cannot. Then a write that lost half its items, because that has to be said before
 * how much of it worked. A proposal carrying minutes names them — the review is the last place
 * those minutes can be refused before they start counting towards the report.
 */
export const readCapture = (input: CaptureInput): Verdict => {
  const { access = "allowed", selected, written, questions = 0, notesKept = false } = input;

  if (access === "not-allowed") {
    return {
      headline: "Questo account non può usare l'AI.",
      sentiment: "neutral",
      isSparse: true,
      detail: [
        text(
          "La lettura delle note passa dalla Claude API, che si paga a consumo, ed è aperta solo agli indirizzi in elenco. L'account di prova non è fra questi, perché le sue credenziali sono scritte sulla schermata di accesso e chiunque abbia il link può entrarci. Tutto il resto dell'app funziona normalmente.",
        ),
      ],
    };
  }

  if (access === "not-configured") {
    return {
      headline: "L'AI non è configurata qui.",
      sentiment: "neutral",
      isSparse: true,
      detail: [
        text(
          "Manca la chiave della Claude API su questo ambiente. È una funzione facoltativa: senza chiave l'app resta intera, solo questa schermata non ha niente da leggere. La configurazione è in SETUP.md.",
        ),
      ],
    };
  }

  if (access === "checking") {
    return {
      headline: "Un attimo.",
      sentiment: "neutral",
      isSparse: true,
      detail: [text("Sto controllando se questo account può usare l'AI.")],
    };
  }

  if (written && written.failures.length > 0) {
    const landed = written.changed + written.createdTasks + written.createdSteps + written.createdLogs;
    if (landed === 0) {
      return {
        headline: "Non è stato scritto niente.",
        sentiment: "bad",
        isSparse: false,
        detail: [
          ...countRuns(written.failures.length, "cosa non è stata scritta", "cose non sono state scritte", "bad"),
          text(". Trovi perché qui sotto."),
        ],
      };
    }
    return {
      headline: "Una parte non è stata scritta.",
      sentiment: "bad",
      isSparse: false,
      detail: [
        ...landedRuns(written),
        text(", ma "),
        ...countRuns(written.failures.length, "cosa", "cose", "bad"),
        text(" no. Trovi l'elenco qui sotto: quello che manca va rifatto a mano."),
      ],
    };
  }

  if (written) {
    const detail: Run[] = [];
    if (written.changed > 0) {
      detail.push(
        text(written.changed === 1 ? "È cambiata " : "Sono cambiate "),
        ...countRuns(written.changed, "cosa", "cose", "good"),
        text(" in archivio"),
      );
    }
    const created = createdRuns(written);
    if (detail.length > 0 && created.length > 0) detail.push(text(". "));
    detail.push(...created);
    detail.push(text(notesKept ? ". Le note sono ancora qui sotto, se vuoi ripassarle." : "."));
    return {
      headline: "Scritto.",
      sentiment: "good",
      isSparse: false,
      detail,
    };
  }

  // Asked before anything is proposed, so there is no plan to count yet: the sentence says what is
  // being waited for and that none of it is compulsory.
  if (questions > 0) {
    return {
      headline: questions === 1 ? "Prima, una domanda." : `Prima, ${questions} domande.`,
      sentiment: "neutral",
      isSparse: true,
      detail: [
        text(
          "Le note lasciano aperto qualcosa che cambierebbe la proposta. Rispondi a quello che sai e lascia il resto: la proposta arriva subito dopo, e niente è ancora scritto.",
        ),
      ],
    };
  }

  if (selected) {
    const totals = planTotals(selected);
    if (planIsEmpty(selected)) {
      return {
        headline: "Da queste note non esce niente.",
        sentiment: "neutral",
        isSparse: true,
        detail: [
          text(
            selected.unclear.length > 0
              ? "Quello che c'era scritto non bastava a costruire una modifica o un task. Sotto trovi perché."
              : "Nessuna modifica e niente di nuovo: in archivio è già così, le note non dicono che cosa cambiare, oppure hai tolto tutte le spunte.",
          ),
        ],
      };
    }

    const detail = proposalRuns(totals);
    detail.push(text(". Niente è ancora scritto: togli quello che non ti convince, correggi il resto."));

    // Minutes get their own sentence in the warn colour. A note carrying a duration counts in the
    // report exactly like any other duration, and this is the last screen where it can be refused.
    if (totals.minutes > 0) {
      detail.push(text(" Le note portano "));
      detail.push(...hoursRuns({ stated: totals.minutes, attributed: 0 }, "warn"));
      detail.push(text(" di lavoro già fatto: controlla che siano ore vere."));
    }

    return { headline: proposalHeadline(totals), sentiment: "neutral", detail, isSparse: false };
  }

  return {
    headline: "Scrivi, e diventa un task.",
    sentiment: "neutral",
    isSparse: true,
    detail: [
      text(
        "Incolla gli appunti così come sono — una mail, una lista, due righe scritte di fretta. Ne esce una proposta di modifiche, task, step e note che leggi e correggi prima che finisca in archivio.",
      ),
    ],
  };
};

// ─── Timeline e Report ───────────────────────────────────────────────────────

/** A verdict over an arbitrary slice of the worked days, used by the Timeline and Report filters. */
export const readSlice = (worked: Worked, scope: WorkedScope, label: string): Verdict => {
  const { days, tasks, ...hours } = totalInScope(worked, scope);
  if (days === 0) {
    return {
      headline: "Qui non risultano giorni di lavoro.",
      sentiment: "neutral",
      isSparse: true,
      detail: [
        text(`Nessun giorno di lavoro ${label}. Cambia il filtro, oppure annota che cosa hai fatto.`),
      ],
    };
  }

  return {
    headline: `${count(days, "giorno di lavoro", "giorni di lavoro")} ${label}.`,
    sentiment: "neutral",
    detail: [text("Su "), ...countRuns(tasks, "task", "task"), ...hoursClause(", per ", hours), text(".")],
    isSparse: false,
  };
};

// ─── Impostazioni ────────────────────────────────────────────────────────────

export type SettingsInput = {
  worldName: string;
  mode: "light" | "dark";
  followsSystem: boolean;
  kept: WorldKept;
  /** What `kept` was before a save began, so that its sentence leaves its room behind. */
  keptBefore: WorldKept;
  loadError: boolean;
  /** Whether the account's theme is known: read, or saved from here after a read that failed. */
  isWorldKnown: boolean;
};

const KEPT_SENTENCE: Record<WorldKept, string> = {
  account: "Il tema è salvato sul tuo account e ti segue su ogni dispositivo. ",
  // Nothing is claimed while the save is going: it is neither on the account nor refused.
  saving: "",
  device:
    "Il tema per ora è solo su questo dispositivo: sceglilo di nuovo per salvarlo sul tuo account. ",
  unchosen:
    "Non hai ancora scelto un tema: quello che scegli si salva sul tuo account e ti segue su ogni dispositivo. ",
  demo: "Su questo account di prova il tema resta su questo dispositivo. ",
};

export const readSettings = (input: SettingsInput): Verdict => {
  // The demo account keeps nothing on the server: what a failed read hides is not its theme.
  if (input.loadError && !input.isWorldKnown && input.kept !== "demo") {
    return {
      headline: "Non riesco a leggere le impostazioni del tuo account.",
      sentiment: "bad",
      detail: [text("Il tema è quello di questo dispositivo: non so se sul tuo account ce n'è un altro.")],
      isSparse: false,
    };
  }
  const kept = KEPT_SENTENCE[input.kept];
  const modeWord = input.mode === "dark" ? "scuro" : "chiaro";
  return {
    headline: `Stai usando ${input.worldName}, in ${modeWord}.`,
    sentiment: "neutral",
    detail: [
      ...(kept ? [text(kept)] : [{ kind: "gap" as const, text: KEPT_SENTENCE[input.keptBefore] }]),
      text(
        input.followsSystem
          ? "Chiaro o scuro lo decide il sistema, e vale per questo dispositivo."
          : "Chiaro o scuro lo hai scelto tu, e vale per questo dispositivo.",
      ),
    ],
    isSparse: false,
  };
};
