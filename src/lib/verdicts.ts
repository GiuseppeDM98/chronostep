/**
 * The verdict engine.
 *
 * Every screen in ChronoStep opens with a sentence that states how things actually stand, then a
 * short paragraph that backs it with figures. This module computes both from the data. Nothing
 * here is written for a screen: the UI renders whatever the rules conclude.
 *
 * Three rules govern the whole file, and they are the difference between a verdict and a slogan.
 *
 * 1. **A verdict must be able to deliver bad news.** Lateness outranks momentum: a user who is
 *    running a timer while three things are overdue is told about the three things. A rule set that
 *    cannot reach an unflattering conclusion is decoration.
 * 2. **A verdict states only what the data supports.** Where the figures are too thin to judge,
 *    the verdict says so (`isSparse`) and the screen offers guidance instead of a reading. A brand
 *    new account and a quiet month are ordinary states here, not edge cases.
 * 3. **A figure stated in the paragraph is never also drawn as a tile.** The paragraph IS the
 *    readout, which is why the runs carry their own judgement colour.
 *
 * Ordering matters: the rules are evaluated top to bottom and the first match wins, so the sequence
 * of the `if`s in each builder is the editorial priority of the screen.
 */
import { planTotals, type CapturePlan, type CaptureWriteResult } from "./aiCapture";
import {
  daysBetweenKeys,
  daysUntilDue,
  formatMinutes,
  instantDayKey,
  instantMonthKey,
  formatMonthKey,
  todayKey,
} from "./dates";
import { buildDailyWorkLogTotals, buildTaskActivity } from "./insights";
import type { Step, Task, WorkLog } from "./types";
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
  /** Minutes already spent on it, when any. */
  minutesSpent?: number;
  dueInDays?: number;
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
const countRuns = (
  value: number,
  singular: string,
  plural: string,
  sentiment?: Sentiment,
): Run[] => [figure(String(value), sentiment), text(` ${value === 1 ? singular : plural}`)];

/**
 * How long a session has been running, as prose.
 *
 * A session that has just started rounds to zero minutes, and "stai lavorando da 0m" is both odd
 * Italian and faintly absurd. Under a minute the sentence says so in words instead of printing a
 * figure that means nothing.
 */
const elapsedRuns = (minutes: number): Run[] =>
  minutes < 1
    ? [text("da poco")]
    : [figure(formatMinutes(minutes), "good")];

const dayBefore = (dayKey: string) => {
  const [year, month, day] = dayKey.split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 1, day - 1));
  return previous.toISOString().slice(0, 10);
};

/**
 * Average minutes per day over the `days` days before today.
 *
 * Days with no work count as zero on purpose: an average taken only over active days answers "how
 * hard do I go when I go", which is not the question "is today normal for me".
 */
const averageDailyMinutes = (
  totalsByDay: Map<string, number>,
  today: string,
  days: number,
): number => {
  let sum = 0;
  let cursor = today;
  for (let index = 0; index < days; index += 1) {
    cursor = dayBefore(cursor);
    sum += totalsByDay.get(cursor) ?? 0;
  }
  return Math.round(sum / days);
};

// ─── Oggi ────────────────────────────────────────────────────────────────────

export type TodayInput = {
  tasks: Task[];
  steps: Step[];
  workLogs: WorkLog[];
  /** Set when a session is running right now. */
  running?: { taskTitle: string; stepTitle?: string; elapsedMinutes: number };
  now: Date;
};

export type TodayReading = {
  verdict: Verdict;
  overdueTasks: Task[];
  overdueSteps: Step[];
  dueTodayTasks: Task[];
  dueTodaySteps: Step[];
  todayMinutes: number;
  yesterdayMinutes: number;
  averageMinutes: number;
};

export const readToday = (input: TodayInput): TodayReading => {
  const { tasks, steps, workLogs, running, now } = input;
  const today = todayKey(now);

  const activeTasks = tasks.filter((task) => task.status !== "done");
  const activeSteps = steps.filter((step) => step.status !== "done");

  const dueIn = (dueDate?: string) =>
    dueDate ? daysUntilDue(dueDate, now) : undefined;

  const overdueTasks = activeTasks.filter((task) => (dueIn(task.dueDate) ?? 1) < 0);
  const overdueSteps = activeSteps.filter((step) => (dueIn(step.dueDate) ?? 1) < 0);
  const dueTodayTasks = activeTasks.filter((task) => dueIn(task.dueDate) === 0);
  const dueTodaySteps = activeSteps.filter((step) => dueIn(step.dueDate) === 0);

  const { logDurations } = buildTaskActivity(workLogs);
  const totalsByDay = buildDailyWorkLogTotals(workLogs, logDurations);
  const todayMinutes = totalsByDay.get(today) ?? 0;
  const yesterdayMinutes = totalsByDay.get(dayBefore(today)) ?? 0;
  const averageMinutes = averageDailyMinutes(totalsByDay, today, 7);

  const overdueCount = overdueTasks.length + overdueSteps.length;
  const dueCount = dueTodayTasks.length + dueTodaySteps.length;

  const reading = {
    overdueTasks,
    overdueSteps,
    dueTodayTasks,
    dueTodaySteps,
    todayMinutes,
    yesterdayMinutes,
    averageMinutes,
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
            "Crea il primo task: bastano un titolo e, se serve, una scadenza. Gli step e il tempo si aggiungono dopo, quando servono.",
          ),
        ],
      },
    };
  }

  const detail: Run[] = [];

  if (running) {
    detail.push(text("Stai lavorando "));
    if (running.elapsedMinutes >= 1) detail.push(text("da "));
    detail.push(...elapsedRuns(running.elapsedMinutes));
    detail.push(text(` su ${running.taskTitle}`));
    if (running.stepTitle) detail.push(text(`, ${running.stepTitle}`));
    detail.push(text(". "));
  }

  if (overdueCount > 0) {
    detail.push(text("Hai "));
    detail.push(...countRuns(overdueCount, "cosa scaduta", "cose scadute", "bad"));
    const oldest = [...overdueTasks, ...overdueSteps]
      .map((item) => daysUntilDue(item.dueDate as string, now))
      .sort((a, b) => a - b)[0];
    detail.push(text(", la più vecchia da "));
    detail.push(...countRuns(Math.abs(oldest), "giorno", "giorni", "bad"));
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

  // The day's own numbers, and whether today is normal for this person.
  if (todayMinutes > 0) {
    detail.push(text("Oggi hai registrato "));
    detail.push(figure(formatMinutes(todayMinutes)));
    if (averageMinutes > 0) {
      const versus = todayMinutes >= averageMinutes ? "sopra" : "sotto";
      detail.push(text(`, ${versus} la tua media di `));
      detail.push(figure(formatMinutes(averageMinutes)));
    }
    detail.push(text("."));
  } else if (yesterdayMinutes > 0) {
    detail.push(text("Ieri avevi registrato "));
    detail.push(figure(formatMinutes(yesterdayMinutes)));
    detail.push(text("; oggi ancora niente."));
  }

  // Priority order IS the editorial judgement: being late outranks being busy.
  let headline: string;
  let sentiment: Sentiment;
  if (overdueCount > 0) {
    headline =
      overdueCount === 1 ? "Sei in ritardo su una cosa." : `Sei in ritardo su ${overdueCount} cose.`;
    sentiment = "bad";
  } else if (running) {
    headline = "Sei già in pista.";
    sentiment = "good";
  } else if (dueCount > 0) {
    headline =
      dueCount === 1 ? "Oggi scade una cosa." : `Oggi scadono ${dueCount} cose.`;
    sentiment = "warn";
  } else if (activeTasks.length === 0) {
    headline = "Non hai niente di aperto.";
    sentiment = "good";
  } else {
    headline = "Oggi non scade niente.";
    sentiment = "good";
    detail.unshift(
      text(activeTasks.length === 1 ? "Resta " : "Restano "),
      ...countRuns(activeTasks.length, "task aperto", "task aperti"),
      text(" senza fretta. "),
    );
  }

  return { ...reading, verdict: { headline, sentiment, detail, isSparse: false } };
};

/**
 * The work the user could pick up next, in the order the screen should offer it.
 *
 * Deliberately short and deliberately not "everything": a list of every open item is the thing the
 * verdict exists to replace. Overdue first, then today, then whatever is running.
 */
export type DecisionContext = {
  stepsById: Map<string, Step>;
  tasksById: Map<string, Task>;
  /** Minutes already spent, per task and per step. A decision states what it has cost so far. */
  minutesByTask: Map<string, number>;
  minutesByStep: Map<string, number>;
};

export const nextDecisions = (
  reading: TodayReading,
  context: DecisionContext,
  now: Date,
  limit = 5,
): NextDecision[] => {
  const { stepsById, tasksById, minutesByTask, minutesByStep } = context;
  const decisions: NextDecision[] = [];

  const pushTask = (task: Task, sentiment: Sentiment) => {
    decisions.push({
      id: `task-${task.id}`,
      label: task.title,
      tags: task.tags?.length ? task.tags : undefined,
      minutesSpent: minutesByTask.get(task.id) ?? 0,
      dueInDays: task.dueDate ? daysUntilDue(task.dueDate, now) : undefined,
      sentiment,
      href: `/tasks/${task.id}`,
    });
  };

  const pushStep = (step: Step, sentiment: Sentiment) => {
    const parent = step.parentStepId ? stepsById.get(step.parentStepId) : undefined;
    const task = tasksById.get(step.taskId);
    decisions.push({
      id: `step-${step.id}`,
      label: step.title,
      context: [parent ? `sotto ${parent.title}` : undefined, task ? task.title : undefined]
        .filter(Boolean)
        .join(" · "),
      minutesSpent: minutesByStep.get(step.id) ?? 0,
      dueInDays: step.dueDate ? daysUntilDue(step.dueDate, now) : undefined,
      sentiment,
      href: `/tasks/${step.taskId}`,
    });
  };

  reading.overdueSteps.forEach((step) => pushStep(step, "bad"));
  reading.overdueTasks.forEach((task) => pushTask(task, "bad"));
  reading.dueTodaySteps.forEach((step) => pushStep(step, "warn"));
  reading.dueTodayTasks.forEach((task) => pushTask(task, "warn"));

  return decisions.slice(0, limit);
};

// ─── Dettaglio task ──────────────────────────────────────────────────────────

export type TaskInput = {
  task: Task;
  steps: Step[];
  workLogs: WorkLog[];
  running?: { stepTitle?: string; elapsedMinutes: number };
  now: Date;
};

export type TaskReading = {
  verdict: Verdict;
  totalSteps: number;
  doneSteps: number;
  minutesSpent: number;
  nextStep?: Step;
  daysUntilDue?: number;
};

/** Walks the step tree depth-first and returns the first step that is not done. */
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
      if (step.status !== "done") return step;
    }
    return undefined;
  };
  return walk("");
};

export const readTask = (input: TaskInput): TaskReading => {
  const { task, steps, workLogs, running, now } = input;

  const totalSteps = steps.length;
  const doneSteps = steps.filter((step) => step.status === "done").length;
  const { taskActivity } = buildTaskActivity(workLogs);
  const minutesSpent = taskActivity.get(task.id)?.totalMinutes ?? 0;
  const dueInDays = task.dueDate ? daysUntilDue(task.dueDate, now) : undefined;

  // The next decision, in the order the tree actually reads.
  //
  // Sorting the flat list by `order` is wrong and looked right: `order` is scoped to a step's
  // SIBLINGS, so every first child carries order 1. A flat sort therefore put "3.1 Impaginare il
  // documento" ahead of "2.1 Raccogliere costi materiali" — the verdict named a step three
  // positions further down the tree as the next thing to do.
  const nextStep = firstUnfinishedInTreeOrder(steps);

  const base = { totalSteps, doneSteps, minutesSpent, nextStep, daysUntilDue: dueInDays };

  const detail: Run[] = [];

  if (totalSteps > 0) {
    detail.push(figure(`${doneSteps} di ${totalSteps}`, doneSteps === totalSteps ? "good" : undefined));
    detail.push(text(" step chiusi"));
  } else {
    detail.push(text("Nessuno step"));
  }

  if (minutesSpent > 0) {
    detail.push(text(", "));
    detail.push(figure(formatMinutes(minutesSpent)));
    detail.push(text(" registrati"));
  }
  detail.push(text(". "));

  if (running) {
    detail.push(text("Adesso c'è una sessione aperta "));
    if (running.elapsedMinutes >= 1) detail.push(text("da "));
    detail.push(...elapsedRuns(running.elapsedMinutes));
    if (running.stepTitle) detail.push(text(` su ${running.stepTitle}`));
    detail.push(text(". "));
  }

  if (dueInDays !== undefined) {
    if (dueInDays < 0) {
      detail.push(text("La scadenza è passata da "));
      detail.push(...countRuns(Math.abs(dueInDays), "giorno", "giorni", "bad"));
      detail.push(text(". "));
    } else if (dueInDays === 0) {
      detail.push(text("Scade "));
      detail.push(emphasis("oggi", "warn"));
      detail.push(text(". "));
    } else {
      detail.push(text(dueInDays === 1 ? "Manca " : "Mancano "));
      detail.push(...countRuns(dueInDays, "giorno", "giorni"));
      detail.push(text(" alla scadenza. "));
    }
  }

  if (nextStep) {
    detail.push(text(`Il prossimo è ${nextStep.title}.`));
  }

  let headline: string;
  let sentiment: Sentiment;
  if (task.status === "done") {
    headline = "Chiuso.";
    sentiment = "good";
  } else if (task.status === "blocked") {
    headline = "Bloccato.";
    sentiment = "bad";
  } else if (dueInDays !== undefined && dueInDays < 0) {
    headline =
      Math.abs(dueInDays) === 1 ? "In ritardo di un giorno." : `In ritardo di ${Math.abs(dueInDays)} giorni.`;
    sentiment = "bad";
  } else if (dueInDays === 0 && (totalSteps === 0 || doneSteps / totalSteps < 0.6)) {
    headline = "Arriva stretto alla scadenza.";
    sentiment = "warn";
  } else if (dueInDays === 0) {
    headline = "Scade oggi, ma ci sei quasi.";
    sentiment = "warn";
  } else if (running) {
    headline = "Ci stai lavorando adesso.";
    sentiment = "good";
  } else if (totalSteps > 0 && doneSteps === totalSteps) {
    headline = "Tutti gli step sono chiusi.";
    sentiment = "good";
  } else if (totalSteps === 0) {
    // The one-line reminder end of the granularity range: not a broken task, just a small one.
    headline = "È una voce singola.";
    sentiment = "neutral";
  } else if (doneSteps === 0) {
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
  workLogs: WorkLog[];
  now: Date;
};

export type InsightsReading = {
  verdict: Verdict;
  currentMonthKey: string;
  currentMinutes: number;
  previousMinutes: number;
  daysLeftInMonth: number;
  peakDayKey?: string;
  peakMinutes: number;
  topTag?: string;
  topTagMinutes: number;
};

export const readInsights = (input: InsightsInput): InsightsReading => {
  const { workLogs, now } = input;
  const today = todayKey(now);
  const currentMonthKey = today.slice(0, 7);

  const [year, month] = currentMonthKey.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const daysLeftInMonth = daysInMonth - Number(today.slice(8, 10));

  const previousMonthDate = new Date(year, month - 2, 1);
  const previousMonthKey = `${previousMonthDate.getFullYear()}-${String(
    previousMonthDate.getMonth() + 1,
  ).padStart(2, "0")}`;

  const { logDurations } = buildTaskActivity(workLogs);
  const totalsByDay = buildDailyWorkLogTotals(workLogs, logDurations);

  let currentMinutes = 0;
  let previousMinutes = 0;
  let peakDayKey: string | undefined;
  let peakMinutes = 0;
  totalsByDay.forEach((minutes, dayKey) => {
    if (dayKey.startsWith(currentMonthKey)) {
      currentMinutes += minutes;
      if (minutes > peakMinutes) {
        peakMinutes = minutes;
        peakDayKey = dayKey;
      }
    } else if (dayKey.startsWith(previousMonthKey)) {
      previousMinutes += minutes;
    }
  });

  const tagMinutes = new Map<string, number>();
  workLogs.forEach((log) => {
    const minutes = logDurations.get(log.id);
    if (!minutes || instantMonthKey(log.timestamp) !== currentMonthKey) return;
    new Set(log.tags.map((tag) => tag.trim()).filter(Boolean)).forEach((tag) => {
      tagMinutes.set(tag, (tagMinutes.get(tag) ?? 0) + minutes);
    });
  });
  let topTag: string | undefined;
  let topTagMinutes = 0;
  tagMinutes.forEach((minutes, tag) => {
    if (minutes > topTagMinutes) {
      topTagMinutes = minutes;
      topTag = tag;
    }
  });

  const base = {
    currentMonthKey,
    currentMinutes,
    previousMinutes,
    daysLeftInMonth,
    peakDayKey,
    peakMinutes,
    topTag,
    topTagMinutes,
  };

  if (currentMinutes === 0 && previousMinutes === 0) {
    return {
      ...base,
      verdict: {
        headline: "Non c'è ancora abbastanza da confrontare.",
        sentiment: "neutral",
        isSparse: true,
        detail: [
          text(
            "Serve qualche sessione registrata prima che un confronto fra mesi voglia dire qualcosa. Avvia il timer su un task, oppure aggiungi una nota con la durata.",
          ),
        ],
      },
    };
  }

  const monthLabel = formatMonthKey(currentMonthKey, { month: "long" });
  const previousLabel = formatMonthKey(previousMonthKey, { month: "long" });

  const detail: Run[] = [];
  detail.push(figure(formatMinutes(currentMinutes)));
  detail.push(text(` in ${monthLabel}`));

  if (previousMinutes > 0) {
    const delta = Math.round(((currentMinutes - previousMinutes) / previousMinutes) * 100);
    detail.push(text(" contro "));
    detail.push(figure(formatMinutes(previousMinutes)));
    detail.push(text(` di ${previousLabel}, `));
    detail.push(figure(`${delta > 0 ? "+" : ""}${delta}%`, delta >= 0 ? "good" : "warn"));
    // Comparing a part-month against a whole one is only fair if you say so.
    if (daysLeftInMonth > 0) {
      detail.push(text(" con ancora "));
      detail.push(...countRuns(daysLeftInMonth, "giorno", "giorni"));
      detail.push(text(" davanti"));
    }
  }
  detail.push(text(". "));

  if (peakDayKey && peakMinutes > 0) {
    detail.push(text("Il picco è stato "));
    detail.push(figure(formatMinutes(peakMinutes)));
    detail.push(text(" il "));
    detail.push(figure(String(Number(peakDayKey.slice(8, 10)))));
    detail.push(text(". "));
  }

  if (topTag) {
    detail.push(text("Il grosso è andato su "));
    detail.push(figure(`#${topTag}`));
    detail.push(text(", "));
    detail.push(figure(formatMinutes(topTagMinutes)));
    detail.push(text("."));
  }

  let headline: string;
  let sentiment: Sentiment;
  const capitalizedMonth = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
  if (previousMinutes === 0) {
    headline = `${capitalizedMonth} è il primo mese con dei dati.`;
    sentiment = "neutral";
  } else if (currentMinutes >= previousMinutes) {
    headline = `${capitalizedMonth} batte ${previousLabel}.`;
    sentiment = "good";
  } else {
    headline = `${capitalizedMonth} non tiene il passo di ${previousLabel}.`;
    sentiment = "warn";
  }

  return { ...base, verdict: { headline, sentiment, detail, isSparse: false } };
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
  const overdue = open.filter(
    (task) => task.dueDate !== undefined && daysUntilDue(task.dueDate, now) < 0,
  );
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
    detail.push(figure(String(blocked.length), "bad"));
    detail.push(text(blocked.length === 1 ? " è fermo. " : " sono fermi. "));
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
   * Whether the notes that write came from are still in the field, unchanged. Not so on a page
   * that shows the outcome of a write started on another, nor when the field was edited since
   * the proposal was made.
   */
  notesKept?: boolean;
  /** How many questions are waiting for an answer before a proposal can be made. */
  questions?: number;
};

/**
 * The verdict on the capture screen.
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
    return {
      headline: "Una parte non è stata scritta.",
      sentiment: "bad",
      isSparse: false,
      detail: [
        text("Sono arrivati "),
        ...countRuns(written.createdTasks, "task", "task", "good"),
        text(" e "),
        ...countRuns(written.createdSteps, "step", "step", "good"),
        text(", ma "),
        ...countRuns(written.failures.length, "cosa", "cose", "bad"),
        text(" no. Trovi l'elenco qui sotto: quello che manca va rifatto a mano."),
      ],
    };
  }

  if (written) {
    const detail: Run[] = [
      text("In archivio ci sono "),
      ...countRuns(written.createdTasks, "task", "task", "good"),
      text(" e "),
      ...countRuns(written.createdSteps, "step", "step", "good"),
      text(" in più"),
    ];
    if (written.createdLogs > 0) {
      detail.push(text(", più "));
      detail.push(...countRuns(written.createdLogs, "voce", "voci", "good"));
      detail.push(text(" di work log"));
    }
    detail.push(text(notesKept ? ". Le note sopra restano, se vuoi ripassarle." : "."));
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
    if (totals.tasks === 0 && totals.steps === 0 && totals.logs === 0) {
      return {
        headline: "Da queste note non esce niente.",
        sentiment: "neutral",
        isSparse: true,
        detail: [
          text(
            selected.unclear.length > 0
              ? "Quello che c'era scritto non bastava a costruire un task. Sotto trovi cosa è rimasto ambiguo."
              : "Nessun task, nessuno step, nessuna nota. Prova a scrivere cosa devi fare, non cosa è successo.",
          ),
        ],
      };
    }

    const detail: Run[] = [];
    if (totals.tasks > 0) {
      detail.push(...countRuns(totals.tasks, "task nuovo", "task nuovi"));
    }
    if (totals.steps > 0) {
      if (detail.length > 0) detail.push(text(", "));
      detail.push(...countRuns(totals.steps, "step", "step"));
    }
    if (totals.logs > 0) {
      if (detail.length > 0) detail.push(text(", "));
      detail.push(...countRuns(totals.logs, "voce di work log", "voci di work log"));
    }
    detail.push(text(". Niente è ancora scritto: togli quello che non ti convince, correggi il resto."));

    // Minutes get their own sentence in the warn colour. A note carrying a duration counts in the
    // report exactly like a measured session, and this is the last screen where it can be refused.
    if (totals.minutes > 0) {
      detail.push(text(" Le note portano "));
      detail.push(figure(formatMinutes(totals.minutes), "warn"));
      detail.push(text(" di lavoro già fatto: controlla che siano ore vere."));
    }

    const headline =
      totals.tasks > 0
        ? totals.tasks === 1
          ? "Ne esce un task."
          : `Ne escono ${totals.tasks} task.`
        : totals.steps > 0
        ? "Ne escono solo step."
        : "Ne escono solo note.";

    return { headline, sentiment: "neutral", detail, isSparse: false };
  }

  return {
    headline: "Scrivi, e diventa un task.",
    sentiment: "neutral",
    isSparse: true,
    detail: [
      text(
        "Incolla gli appunti così come sono — una mail, una lista, due righe scritte di fretta. Ne esce una proposta di task, step e note che leggi e correggi prima che finisca in archivio.",
      ),
    ],
  };
};

// ─── Timeline e Report ───────────────────────────────────────────────────────

/** A verdict over an arbitrary slice of logs, used by the Timeline and Report filters. */
export const readSlice = (
  workLogs: WorkLog[],
  scopedLogs: WorkLog[],
  label: string,
): Verdict => {
  if (scopedLogs.length === 0) {
    return {
      headline: "Qui non c'è niente da mostrare.",
      sentiment: "neutral",
      isSparse: true,
      detail: [text(`Nessun log ${label}. Cambia il filtro, oppure registra una sessione.`)],
    };
  }

  const { logDurations } = buildTaskActivity(workLogs);
  const minutes = scopedLogs.reduce((sum, log) => sum + (logDurations.get(log.id) ?? 0), 0);
  const days = new Set(scopedLogs.map((log) => instantDayKey(log.timestamp))).size;
  const tasks = new Set(scopedLogs.map((log) => log.taskId)).size;

  const detail: Run[] = [
    figure(formatMinutes(minutes)),
    text(" su "),
    ...countRuns(tasks, "task", "task"),
    text(", distribuiti su "),
    ...countRuns(days, "giornata", "giornate"),
    text("."),
  ];

  if (days > 0 && minutes > 0) {
    detail.push(text(" Fanno "));
    detail.push(figure(formatMinutes(Math.round(minutes / days))));
    detail.push(text(" al giorno lavorato."));
  }

  return {
    headline: `${formatMinutes(minutes)} ${label}.`,
    sentiment: "neutral",
    detail,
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

/** Days between two day keys, exported for screens that need the same arithmetic. */
export const daysBetween = daysBetweenKeys;
