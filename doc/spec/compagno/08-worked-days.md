# 08 · Worked days, and hours the app works out by itself

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 05, 06, 07 merged. Unblocks: 09 (the AI states hours into this model), 13, 15, 16,
> 17, 18.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 05–07.

Time in ChronoStep is minutes on work logs: an explicit `durationMinutes` or a paired
`start`/`stop` (`src/lib/insights.ts:107-158`, `buildTaskActivity`). Every figure a person reads
comes from those minutes: the cost on Oggi's rows (`src/app/page.tsx:67-80`), «Oggi hai
registrato…» and the seven-day average (`src/lib/verdicts.ts`, `readToday`), the task's «registrati»
(`readTask`), the month-against-month race of Insights (`readInsights`), the Report's totals
(`src/app/report/page.tsx:236,255`), the Timeline's day totals, the Insights calendar, breakdowns
and trends (`src/app/insights/page.tsx:307-627`), the task list's column
(`src/app/tasks/page.tsx:268`).

After spec 05 nothing produces those minutes unless the owner types a duration, and he will not:
«è proprio un pain che vorrei evitare e che vorrei che l'app gestisse da solo» (D25). What he
needs is the *days* (D24). Since spec 07 the app knows them: a step closed, a task set «In
attesa», a note written — each is a dated fact.

## 2. Goal and criteria

The measure becomes the day a job was worked on, derived from what the owner already does. Hours
are worked out from the length of his working day and always say so.

| # | Criterion | Proof |
|---|---|---|
| C1 | A day counts as worked on a job when, that day, the job or a step of it was set «In corso», «In attesa» or «Fatto», a note was written, a session of the old timer was stopped, or it was marked by hand. Creating it (in any status), the completion cascade, a `start` alone, a record marked «Era un errore», moving its deadline, editing title, priority or tags do not count | `test:worked` on `collectWorkFacts` |
| C2 | On a working day the hours of the day are split in equal parts among the jobs worked that day, in quarter hours; a duration the owner stated is taken first and the rest is split among the others | `test:worked` on `buildWorked`, the table of § 6 |
| C3 | On a Saturday or Sunday a job is a worked day with no hours unless he stated some | `test:worked` |
| C4 | Every figure of hours is read to the quarter hour; one that contains a worked-out part reads «circa …», one made only of stated durations does not | `test:worked` on `formatHours`; captures of every route, on a seed that produces both |
| C5 | Every screen that showed minutes shows worked days and hours from the same functions, and the **minutes behind the figures** agree: the Report's month total, the sum of its rows and the sum of the Insights calendar's days for that month. The labels are each rounded by themselves and may differ from their sum | `test:worked` on one fixture through the three readers; script: every hour label on the three pages equals `formatHours` of the minutes recomputed from the emulator's documents |
| C6 | A job with an estimate says how it stands against it; with none on the job but some on its steps, it uses the sum over its first-level steps, each its own or the sum of its children's | `test:worked` on `estimateOf`; `test:verdicts` on `readTask` |
| C7 | The manual note takes a day and an optional duration; editing an entry moves its instant only when the day was changed | Browser write read back: a note on yesterday is stamped at local noon of yesterday with its `durationMinutes`, a note on today is stamped now; a typo corrected in an old entry leaves `timestamp` and `durationMinutes` as they were |
| C8 | «Ci ho lavorato oggi» marks a job with one click, once a day | Browser + emulator read; the button is replaced by a sentence after the first fact of the day |
| C9 | The length of the working day is a setting, 8 hours by default, and applies to the whole history | `test:rules` on `userSettings`; browser: phase B of § 7 |
| C10 | The sessions the old timer recorded count as stated hours on their day | `test:worked`: a `stop` log with `durationMinutes` is `stated` |
| C11 | No sentence compares one month's hours to another's as better or worse | `test:verdicts`: `readInsights` has no `good`/`warn` headline about a month «beating» another |
| C12 | The tag filter of Timeline and Report and the tag figures of Insights count the same days and hours for a tag | `test:worked` on `tagsOfDay` and `workedByTag` |
| C13 | The week sentence of Oggi leaves out today's worked-out hours and counts today among the days | `test:verdicts` on `readToday` |
| C14 | No total of hours is printed before the settings are read; when their read failed, the page says which length it used | Browser: the read of `userSettings` delayed, then refused |

What the owner must see in the artifact: Oggi, a task, the Report and Insights before and after
on the same seeded data; the note dialog; the settings section; and, written out, **the rule in
one paragraph with one worked example of a day** — three jobs touched, one with two stated hours,
eight-hour day.

## 3. Decisions

**The owner's** (2026-12-25): D24 the days are what he needs · D25 the app must handle time by
itself · D26 quarter-hour precision; a working day of a fixed number of hours · D27 the day's
hours are split in equal parts among the jobs touched that day, marked as estimated; a duration
he states is taken first · D31 only work facts count as touching a job · D40 a weekend day is a
worked day with no worked-out hours · D47 every hour figure is read to the quarter hour, stated
ones and single entries included (72 minutes read «1h 15m»); the stored minutes do not change, the
edit dialog shows the true ones, and a total rounds the sum of its minutes · D51 the interface says
«task», never «lavoro», for a task; «giorni di lavoro» and «Ci ho lavorato oggi» stay · D54 today's
worked-out hours do not enter Oggi's week sentence until the day is over; the day already counts as
a worked day.

**Adopted, reversible:**

- **A34 · Two kinds of hours, never merged silently.** *Stated* (he said or typed a duration, or
  the old timer measured it) and *attributed* (worked out). A total with any attributed part is
  prefixed «circa».
- **A35 · A job with stated time on a day gets no attributed share that day.** He said how long
  it took.
- **A36 · Shares are rounded down to the quarter hour**, so the worked-out hours never take the
  day over its length.
- **A37 · Within a job, its day's attributed hours are split in equal parts among the steps
  touched that day**; if none was, they stay on the job.
- **A38 · Hours by tag follow the job's tags plus the tags of that day's log entries for it.** A
  job with two tags counts in full under each: the tag figures do not add up to the total.
- **A39 · A new work-log type, `mark`**, for «Ci ho lavorato oggi»: an entry with no text and no
  duration, which the lists show as «Ci hai lavorato». A mark edited later stays a mark; once it
  has a text, the text is shown in place of the label.
- **A40 · PRODUCT.md's principle 4 is rewritten**, with the owner's decision as its reason: from
  «recorded time has to be defensible: better uncounted than invented» to «stated hours are his
  word, shown to the quarter like the rest; worked-out hours are an estimate and say so every
  time».
- **A41 · The month-against-month judgement of Insights goes.** With hours worked out from days,
  «January beats December» would be praise or blame for nothing.
- **A112 · A step set «In attesa» counts as work, like the job.** «In attesa» means his part is
  done, on a step as on a job.
- **A113 · A `start` alone is not a fact.** It says a session was opened, not that work was done;
  its `stop` is the fact.
- **A114 · The Timeline shows every worked day**: a day with no entry has its section, and a job
  worked that day without an entry has its row.
- **A115 · The length of the working day applies to the whole history**, and the field says so:
  «Ricalcola anche i mesi passati.» An emptied field goes back to 8 hours.
- **A116 · A duration typed by hand goes from 1 minute to 12 hours**, the bound Cattura has.
- **A117 · In the six months of Insights the bar is the worked days**, not the hours: the days are
  the measure.
- **A117a · The empty Insights asks for a worked day**, not for hours to compare: there is no
  comparison left (A41), and one day is enough to say something.

## 4. The solution

### 4.1 `src/lib/worked.ts` (new, pure) — contracts K8 and K9

```ts
/**
 * Which days a task was worked on, and how many hours that amounts to.
 *
 * Nobody tracks time in this app. A day counts for a task because something dated happened to it
 * that day; the hours of a working day are then shared among the tasks of that day. Two kinds of
 * hours come out and they are kept apart to the last moment: STATED ones, which a person said or
 * the old timer measured, and ATTRIBUTED ones, which this module worked out and which every
 * screen prefixes with «circa».
 */
import { formatMinutes, instantDayKey, type DayKey } from "./dates";
import { isWorkday } from "./workdays";
import type { Change, Step, Task, WorkLog } from "./types";

export const DEFAULT_WORKDAY_MINUTES = 480;
export const QUARTER_MINUTES = 15;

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

/**
 * Hours as a person reads them: to the quarter hour, and «circa» whenever a part was worked out.
 * Empty when there is nothing to say, so that a caller drops the clause that would carry it.
 */
export const formatHours = (hours?: Hours): string => {
  if (!hours) return "";
  const total = totalMinutes(hours);
  if (total === 0) return "";
  const rounded = Math.round(total / QUARTER_MINUTES) * QUARTER_MINUTES;
  // A stated five minutes is five minutes, not zero.
  const label = formatMinutes(rounded === 0 ? total : rounded);
  return hours.attributed > 0 ? `circa ${label}` : label;
};

/** Which task on which day a reader is asking about. */
export type WorkedScope = (day: DayKey, taskId: string) => boolean;

/** Sum the days and hours a predicate keeps, per task. */
export const workedInScope = (
  worked: Worked,
  inScope: (day: DayKey, taskId: string) => boolean,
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
  worked: Worked,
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
  worked: Worked,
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
```

`logTimestamp` moves from `src/lib/aiCapture.ts` to `src/lib/dates.ts` unchanged (re-exported
from `aiCapture.ts` so its tests keep importing it): the note dialog needs it too.

### 4.2 One place computes it

`src/hooks/useWorked.ts` (new). Every page below calls it, and no page calls `buildTaskActivity`
for a total any more (the Timeline and the task page still use `logDurations` for the minutes of
one entry's own row).

```ts
export const useWorked = (): Worked & { workdayUnread: boolean } => {
  const { workLogs, changes } = useTaskStore();
  const { settings, isLoaded, loadError } = useSettings();
  const workdayUnread = loadError !== null;
  const isKnown = isLoaded || workdayUnread;
  const workdayMinutes = settings.workdayMinutes ?? DEFAULT_WORKDAY_MINUTES;

  return useMemo(() => {
    const facts = collectWorkFacts(workLogs, changes);
    // Until the length of the day has been read the days are known and the hours are not: a day of
    // no length says exactly that, and every screen drops its hours without a rule of its own.
    const worked = isKnown
      ? buildWorked(facts, workLogs, buildTaskActivity(workLogs).logDurations, workdayMinutes)
      : buildWorked(facts, [], new Map(), 0);
    return { ...worked, workdayUnread };
  }, [workLogs, changes, isKnown, workdayMinutes, workdayUnread]);
};
```

When `workdayUnread` is true, `/`, `/tasks`, `/tasks/[id]`, `/timeline`, `/report` and `/insights`
render, where they render their own `loadError`, an `ErrorNote` with `onRetry={retry}` from
`useSettings()`: «Ore calcolate su una giornata di 8: non ho letto le impostazioni.»

### 4.3 Types, store, rules

- `WorkLogType` gains `"mark"`. `validNewWorkLog`'s type list in `firestore.rules` gains
  `'mark'`.
- `UserSettings` (K4) gains `workdayMinutes?: number`; `validSettings` gains
  `(data.get('workdayMinutes', null) == null || (data.workdayMinutes is int && data.workdayMinutes >= 60 && data.workdayMinutes <= 960))`.
- The store needs no new method: a mark is `createWorkLog({ taskId, type: "mark", tags: [],
  timestamp: now.toISOString() })`.

### 4.4 Verdicts (`src/lib/verdicts.ts`)

A helper beside `countRuns`:

```ts
/** Hours inside a sentence: the word «circa» in prose, the figure in mono. */
const hoursRuns = (hours?: Hours, sentiment?: Sentiment): Run[] => {
  const label = formatHours(hours);
  if (!label) return [];
  return label.startsWith("circa ")
    ? [text("circa "), figure(label.slice(6), sentiment)]
    : [figure(label, sentiment)];
};
```

**Whenever `formatHours` is empty, the clause that carries it is dropped with its comma.** The two
forms of every sentence:

| Sentence | With hours | Without |
|---|---|---|
| `readToday`, the week | «Questa settimana hai messo mano a *n* task in *d* giorni di lavoro, per *circa h*.» | «Questa settimana hai messo mano a *n* task in *d* giorni di lavoro.» |
| `readTask`, the days | «…, *d* giorni di lavoro, *circa h*.» | «…, *d* giorni di lavoro.» |
| `readTask`, the estimate | «Stimate *e*, finora *circa h*.» | «Stimate *e*.» |
| `readInsights`, the total | «In tutto *circa h*.» | the sentence is omitted |
| `readSlice`, the detail | «Su *n* task, per *circa h*.» | «Su *n* task.» |

Counts go through `countRuns` in a paragraph and `count` in a headline, with «giorno di lavoro» /
«giorni di lavoro»: one day reads «1 giorno di lavoro».

- **`readToday`** takes `worked: Worked`. `todayMinutes`, `yesterdayMinutes`, `averageMinutes`,
  `averageDailyMinutes` and `dayBefore` go. In their place, the week sentence over the days from
  this week's Monday (`shiftDay(today, -((dayKeyToLocalDate(today).getDay() + 6) % 7))`) to today;
  it is dropped when no day of the week was worked. `TodayReading` gains
  `week: { tasks: number; days: number; hours: Hours }`:

```ts
const inWeek = totalInScope(worked, (day) => day >= monday && day <= today);
// Today's share assumes a whole day, and at nine in the morning there has not been one. Today is
// a worked day already; its worked-out hours join the week tomorrow. Hours he stated are his word.
const ofToday = totalInScope(worked, (day) => day === today);
const week = {
  tasks: inWeek.tasks,
  days: inWeek.days,
  hours: { stated: inWeek.stated, attributed: inWeek.attributed - ofToday.attributed },
};
```

  This is the only place that leaves them out: a row, a task page, the Report and the day close of
  spec 17 show today's share.
- **`nextDecisions`**: `minutesSpent` is replaced by `hours?: Hours` from `worked.byTask` /
  `worked.byStep`; the page prints `${label} finora` with `label = formatHours(hours)`, and the em
  dash it prints today whenever `label` is empty, its `sr-only` text being «ancora nessuna ora».
- **`readTask`** takes `worked` in place of `workLogs`. «*x* registrati» becomes the days clause
  above; nothing when `d` is 0. The estimate is `estimateOf(task, steps)`, printed with
  `formatHours({ stated: estimate, attributed: 0 })`; when it exists, the estimate sentence, with
  «dall'AI» after *e* when the task's own estimate is the one used and its `estimateBy` is `ai`:
  «Stimate *e* dall'AI, finora *circa h*.» When the hours exceed it, instead: «Stima di *e*
  superata di *x*.» («Stima dell'AI di *e* superata di *x*.»), *x* being the excess in `warn`,
  with «circa» when the task's hours have an attributed part. `TaskReading.minutesSpent` becomes
  `hours: Hours` and `days: number`.
- **`readInsights`** takes `{ worked, tasks, workLogs, now }` (`workLogs` for `tagsOfDay`).
  Headline, neutral: «A *mese* hai fatto *d* giorni di lavoro, su *n* task.» (the current month;
  «A» / «Ad» from `aOrAd`, capitalised). With no worked day this month and some in the previous:
  «*Mese* non ha ancora giorni di lavoro.», neutral. Detail, in this order: the total; when the
  previous month has worked days, «*Mese scorso*: *d* giorni di lavoro su *n* task.» with no
  percentage and no judgement (A41); «Il giorno più affollato è stato il *g*, con *k* task.» when
  some day of the current month has three or more — the most recent on a tie, the article from
  `beforeDay("il", day)` (`dates.ts`, spec 07); «Il grosso è andato su *#tag*,
  *circa h*.» for the tag with the most minutes in `workedByTag` over the month (alphabetical on a
  tie), omitted when no tag has any. The clause «con ancora *n* giorni lavorativi davanti» goes
  with the comparison it qualified. Sparse rule: no worked day in either month — «Non c'è ancora
  abbastanza da leggere.», and «Serve almeno un giorno di lavoro in questo mese o nel precedente.
  Annota su un task che cosa hai fatto, con la durata se la sai.» `InsightsReading` keeps `verdict` and `currentMonthKey`, drops the minute fields and
  `workdaysLeftInMonth`, and gains `currentDays`, `previousDays`, `currentTasks`, `currentHours`.
- **`readSlice(worked: Worked, scope: WorkedScope, label: string)`**. Headline: «*d* giorni di
  lavoro *label*.», with `d`, `n` and the hours from `totalInScope`; detail: the sentence of the
  table; the average per day goes. Sparse when `d` is 0: «Nessun giorno di lavoro *label*. Cambia
  il filtro, oppure annota che cosa hai fatto.»
- **`readCapture`**: the minutes the notes carry are printed with
  `formatHours({ stated: totals.minutes, attributed: 0 })`; the field of the review keeps the
  minutes as they are.

### 4.5 Screens

| File | Change |
|---|---|
| `src/app/page.tsx` | `useWorked()`; the two minute maps go; `readToday` and `nextDecisions` get `worked`; «Il resto» rows print `formatHours(worked.byTask.get(id))` |
| `src/app/tasks/page.tsx` | The minutes column prints `formatHours(worked.byTask.get(id))`; its width grows from `w-16` to `w-28` and it does not wrap |
| `src/app/tasks/[id]/page.tsx` | `readTask` gets `worked`; under each step's title, its worked days and `formatHours(worked.byStep.get(id))`, nothing when it has none; the heading «Work log» prints `formatHours(worked.byTask.get(id))` + « in tutto», nothing when empty; an entry's own row prints `formatHours({ stated: minutes, attributed: 0 })`; the note dialog and the mark, below; the delete dialog of an entry reads «Questa voce esce dal registro. Se era l'unica traccia di quella giornata, la giornata non conta più per questo task.»; the one of the task ends «…voci di work log, per *d* giorni di lavoro e *circa h*.», without « e *circa h*» when there are no hours and ending at «work log.» when there are no days |
| `src/app/timeline/page.tsx` | The filters build one `WorkedScope` (year, month, and the tag through `tagsOfDay`) for `readSlice`, the sections and the entries. One section per day in scope that has a worked job or an entry, each with `data-cs="day"`, never `data-cs="section"`: a costume numbers sections, and a number before a date reads as data. Heading total: `formatHours(totalInScope(…))` of that day. Rows: the entries, newest first, each with its own stated minutes through `formatHours`; then one row per job worked that day without an entry, its title linked. When a job's hours of the day are worked out, its first row prints them and its other rows print nothing |
| `src/app/report/page.tsx` | Rows from `workedInScope(worked, scope)`, most hours first, then most days, then by id; the column «Voci» becomes «Giorni» and prints the number of days; the total row prints the **distinct** days and the hours of `totalInScope(worked, scope)`. Highlights from `highlightsByTask`, on the entries whose day and job are in scope. The caption reads «Giorni di lavoro e ore per task *label*» |
| `src/app/insights/page.tsx` | Every total that came from `logDurations` comes from `worked`. **Calendar cell**: `formatHours` of the day, on two lines when it carries «circa» (the figure never breaks), the cell `sm:h-20`; its `aria-label` reads «*data*: *k* task, *circa h*», «*data*: *k* task» without hours, «*data*: niente». **Panel of the chosen day**: «Hai messo mano a *k* task, per *circa h*», without the last clause when there are no hours, «Nessun task toccato» when `k` is 0, followed by what expires that day as now. **Priority**: hours of `worked.byTask` summed over the open tasks of that priority. **Tag**: `workedByTag`, first six by minutes. A row with no hours prints the em dash. **Drill-down**: for a tag, the tasks that carry it or were worked under it, the entries whose day and job are under it, and «…voci di work log, per *circa h*.» (no clause when empty). **Six months**: `totalInScope` per month; the bar's height is the worked days, above it their number, and from 640px `formatHours` under the number |
| `src/app/timeline/page.tsx`, `src/app/report/page.tsx` | The tag menu lists the keys of `workedByTag(worked, tagsOf)`, the year menu the years of `worked.byDay` (the Report adds the current one) |
| `ChangeHistory`, the component of «Storia» (spec 07) | On a **status** row marked «Era un errore», the words beside it read «segnato come errore: non conta come giorno di lavoro» in place of «segnato come errore». The rows of a deadline and of an estimate keep the shorter words: they never counted |
| Timeline, task page, Insights drill-down | A `mark` with no text reads «Ci hai lavorato» |
| `src/app/settings/page.tsx` | Section «Lavoro» gains «Ore di una giornata» (`TextInput`, `inputMode="decimal"`, shown with a comma, 8 when nothing is stored, hint «Ricalcola anche i mesi passati.»). Hidden when `!canSave`; disabled until `isLoaded`. Read by `parseHours` (spec 07): what it returns is saved when it is from 60 to 960 minutes and a multiple of 15, a whole number as the rule requires; `null`, the emptied field, is saved as `null` and reads 8 again; anything else is refused beside the field, with nothing written: «Da 1 a 16 ore, a quarti d'ora: per esempio 7,5.» |
| `src/lib/insights.ts` | `summarizeLogsByTask`, `buildMonthlyReportSummary`, `buildMonthlyTrends`, `buildDailyWorkLogTotals`, `groupWorkLogsByTag` and the types `MonthlyReportEntry` and `MonthlyTrendEntry` are deleted; `highlightsByTask(workLogs: WorkLog[], limit = 3): Map<string, string[]>` keeps the highlight loop of the first. `buildTaskActivity`, `buildTaskTagSummary` and `buildStepsByTask` stay. The file's header is rewritten: it now holds the *stated* minutes and nothing else |

**The note dialog** gains «Giorno» (date, default today, `max` today) and «Durata (ore)»
(`TextInput`, `inputMode="decimal"`, optional, hint «Solo se la sai.»), read by `parseHours` (spec
07): a number field in a browser that is not Italian misreads «0,5».

- *Create*: `timestamp` is `logTimestamp(day === today ? undefined : day, now)` — today keeps the
  moment, another day is filed at local noon — and `durationMinutes` is what `parseHours` returns,
  absent when that is `null`.
- *Edit*: «Giorno» holds the day of the entry; `timestamp` is sent only when the day was changed,
  `durationMinutes` only when its field was changed, `null` when it was emptied. The duration field
  holds the stored minutes as hours, with a comma and two decimals at most, and its hint reads «Adesso: *1h 12m*.»
  from `formatMinutes`: the true minutes, not the quarter. A `stop` shows the duration only, a
  `start` neither: moving their instant would change how they pair. A `start`, and a `stop` with no
  duration, keep their step for the same reason (`isBoundToItsStep` in `src/lib/insights.ts`, asked
  by the dialog since 2027-01-01); so the question is
  asked of the entry as the form would save it: while the duration of a `stop` is empty, «Step» goes
  back to the stored step and is locked, with its hint.
- When the field was changed, `undefined` and anything outside 1–720 minutes are refused beside it,
  and the dialog stays open with nothing written: «Fra 1 minuto e 12 ore: per esempio 1,25.»

**«Ci ho lavorato oggi»**, a secondary button, first in the verdict's action row of the task page,
writes a mark. When `worked.byDay.get(today)` already has the task it is replaced by the sentence
«Oggi ci hai già messo mano.» Hidden for the read-only account.

The calendar's bar encodes **the number of jobs worked that day** against the busiest day of the
month, not hours: with a fixed-length day every worked day would be full.

## 5. Constraints and traps

- **«Never pair work-log sessions on a filtered set»** (AGENTS.md). `useWorked` pairs over the
  complete log set and every scope is applied afterwards, by day.
- **The No-Tile Rule and the Split Quantity Rule**: «circa» is prose, the figure is mono
  (`hoursRuns`); a figure in the verdict paragraph is not also drawn as a tile.
- **«A verdict is a checkable claim»** (PRODUCT.md): an attributed figure is checkable against the
  rule of § 2, which the artifact states with a worked example; a sentence that judges a month by
  it is not, and goes (A41).
- **`floorToQuarter` and three jobs in eight hours**: 480 / 3 = 160 → 150 each. The 30 minutes left
  by rounding belong to nobody and are **not** `uncovered`: `uncovered` is above 0 only when every
  job of the day has stated hours and they do not fill it, and that is what spec 17 shows. The same
  holds one level down: the steps of a job can add up to less than the job.
- **A share under a quarter hour is 0**: ten jobs on a two-hour day are ten worked days with no
  hours. **Stated hours can exceed the day**: they are taken as said, with no warning, and nothing
  is left to split.
- **The past is recomputed, never stored.** Changing the length of the day, deleting an entry or
  marking a record «Era un errore» changes the hours of past days. Deleting a task takes its facts
  away, and the other jobs of those days get larger shares; an entry whose task no longer exists
  («Task eliminato») still takes one.
- **New rows, fields and headings carry the `data-cs` hook of K3**, `day` for a day of the Timeline; a label is `cs-label`, a
  sentence `font-prose`, and only the figure inside it is mono.
- **A change's `day` is a day key; a log's day is the local day of an instant.** Mixing them
  through a `Date` is the bug `dates.ts` exists to prevent: only `instantDayKey` turns a timestamp
  into a day.
- **The demo account** reads everything and writes nothing: it sees worked days and hours from the
  default eight-hour day, no «Ci ho lavorato oggi» and no field «Ore di una giornata».
- **`useSearchParams` on Insights** keeps its Suspense wrapper.

## 6. Tests

New suite `npm run test:worked` → `tests/worked.test.mts`, in `npm test` after `test:facts`.

| Check | Mutation |
|---|---|
| Facts: a note, a mark, a `stop` log → a fact on the local day of its timestamp; a status record to `in_progress`, `blocked`, `done`, of a task or of a step → a fact on its `day`; to `todo`, a `dueDate` record, an `estimateMinutes` record, a flagged record → none | Accept every `changes` record |
| A status record with `cause: "created"` and one with `cause: "cascade"` → no fact; the last substep closed with 240 attributed on the job → 240 on it and nothing on its parent | Drop `!change.cause` |
| A `start` on Monday at 23:00 and its `stop` on Tuesday at 00:30 → no fact on Monday, `{90, 0}` on Tuesday; a `start` alone → no fact | Drop the filter on `start` |
| Monday, three jobs touched, none stated, 480 → 150, 150, 150 attributed; `uncovered` 0 | `Math.round` instead of floor (165 each); set `uncovered` to `left - share * unstated.length` (30) |
| Monday, one job, a note of 120 stated → `{120, 0}`, `uncovered` 360; a second job touched the same day, with nothing stated → `uncovered` 0 | Set `uncovered` to 0 always |
| Monday, jobs A, B, C; A has a note of 120 stated → A `{120, 0}`, B and C `{0, 180}` | Give A a share too |
| Monday, one job with 540 stated and one unstated → the second gets 0 and is still present in `byDay` (a worked day) | Skip jobs with 0 |
| Saturday, two jobs, one with 60 stated → `{60, 0}` and `{0, 0}`; no `uncovered` entry | Drop the `isWorkday` test |
| Steps: a job with 180 attributed and two steps touched → 90 each; the same job with a note of 30 on one of them → the job is `{30, 0}`, the steps `{30, 0}` and `{0, 0}`; no step touched → `byStep` empty and the 180 stay on the job | Split `totalMinutes(hours)` among the steps instead of `hours.attributed` |
| `byTask.days` counts distinct days, not facts: two notes on one day → 1 | Bump per fact |
| `formatHours`: `undefined` → ""; `{0, 0}` → ""; `{120, 0}` → «2h»; `{72, 0}` → «1h 15m»; `{52, 0}` → «45m»; `{5, 0}` → «5m»; `{0, 150}` → «circa 2h 30m»; `{60, 150}` → «circa 3h 30m» | Drop the guard on `undefined`; drop the «circa» branch |
| C5: one fixture with stated minutes that are not quarters (72, 95, 110) and attributed ones, through `workedInScope` for a month, `totalInScope` for the month and per day: the three sums of minutes are equal; two jobs on the same Monday → `days` 1 in `totalInScope` | Sum the jobs' days in `totalInScope` |
| `workedInScope` with a predicate on the job keeps that job only | Pass the day alone |
| Tags: a tag on the job only → every worked day of it; a tag on Monday's entry only → Monday, not Tuesday; the same tag on both, or twice on one entry → counted once; a job with two tags → in full under each; two jobs under one tag on one day → 1 day | Key `logged` by job without the day |
| `estimateOf`: the job's own wins; none on the job, s2 at 8h with children of 3h and 5h → 8h; s2 without one → 8h from its children; nothing anywhere → `undefined`; a step of another task is ignored | Sum every step |
| C10: a `stop` log with `durationMinutes: 95` is 95 stated on its day | Count as stated only the minutes of `note` logs |
| A session from 23:00 on 31 July to 02:00 on 1 August → 180 stated on 1 August, July empty | Give the minutes to the `start` in `buildTaskActivity` |

`test:verdicts`: `readToday`'s week sentence (with hours, without, absent; one task and one day in
the singular); on a Wednesday with a share on Tuesday and one today, the hours are Tuesday's and
the days are 2, and 60 minutes stated today are in (C13); `readTask`'s estimate sentences (under,
without hours, over in `warn`, over with stated hours only and no «circa», from the steps' sum,
«dall'AI» in both forms) and a job worked on one Saturday only, «1 giorno di lavoro.» with no comma
after; `readInsights`: no headline of sentiment `good` or `warn` (C11), «Ad aprile», the first of
the month with nothing yet, both months empty (sparse), a Saturday-only month with no «In tutto»; `readSlice` with and without
hours; `nextDecisions` on a job never touched: `formatHours` of its `hours` is "". Mutations:
compute the week from Sunday; add today's share to the week; compare the estimate with stated
minutes only; print the hours clause without the guard.

The source check of `test:verdicts` (`BARE_DAYS`) on «giorno / giorni» stays green with its list as it is: the forms this
spec writes are «giorno di lavoro», «giorni di lavoro» and «il giorno più affollato», which are on
it, and the capitalised labels «Giorno» and «Giorni», which it does not read. A bare «*d* giorni» is
written nowhere.

The reading of typed hours is held by the check on `parseHours` of spec 07; the bounds of the two
fields by phases C and F.

`test:rules`: a work log of type `mark` ✓, of type `pause` ✗; `workdayMinutes` 480 ✓, `null` ✓,
30 ✗, 1000 ✗, 440.5 ✗, `"8"` ✗. Mutations: drop `'mark'`; drop `is int`.

`test:insights`: the checks on the deleted functions are deleted with them — the session across two
months, the month's agreement and the repeated tag are held by `test:worked`; pairing stays; new:
`highlightsByTask` gives the newest three texts, each once (mutation: drop the `includes`).

## 7. Verification

**Before** (on the merge of the spec implemented before this one): `/`, `/tasks`,
`/tasks/preventivo-rossi`, `/timeline`, `/report`, `/insights` (with one drill-down), the note
dialog, `/settings`; in full in Verdetto, light and dark, at 1440; `/`, the task, the Report and
Insights at 390; the first viewport of each in Erg, Fucina and Parsec, light and dark, at 1440.

**After**: the same, plus Insights at 768. Every pair changes where it printed minutes.

The seed's last working day has exactly three jobs touched and 120 minutes stated in all:
`migrazione-listino` `{120, 0}`, `preventivo-rossi` `{0, 180}`, `revisione-catalogo` `{0, 180}`.

| Phase | Expected |
|---|---|
| A | Tasks, steps, statuses, deadlines, the history of spec 07: unchanged. The seeded timer sessions still count, as stated hours (C10) |
| B | The Timeline heading of the seed's last working day reads «circa 8h», `migrazione-listino` «2h», `preventivo-rossi` and `revisione-catalogo` «circa 3h» each, the last in a row without an entry. Workday set to 6 hours: after the save, with no reload, «circa 6h» and «circa 2h». The field emptied: 8 again |
| C | C1 to C14 in the browser, each write read back from the emulator. «Era un errore» on the status record that was a day's only trace: the day leaves the task's count and the row reads «segnato come errore: non conta come giorno di lavoro»; «Conta di nuovo» brings both back; a marked deadline row says only «segnato come errore». A workday of `7,25` is stored as the whole number 435 and accepted; `7,35`, `0,5` and `17` are refused beside the field, with nothing written |
| D | Client SDK under the test user: a log of type `mark` accepted; `workdayMinutes: 30` refused |
| E | `npm run test:rules`: the demo account cannot write a mark |
| F | Look: all pairs; «circa 8h 30m» stays inside the calendar cell at 768 and 1440 and inside the list's column at 390 and 768. Use: in Chromium with locale `it-IT` and with `en-US`, a duration typed with real keys as `1,25` and as `1.25` is stored as 75 minutes, and a workday typed as `7,5` and as `7.5` as 450; «Ci ho lavorato oggi» answers and turns into its sentence; a duration of `0`, one of `13` and `abc` are refused beside the field; an old entry of 72 minutes opens with «Adesso: 1h 12m.» and saves a corrected text without moving. Read: **every hour figure on the six screens is recomputed by hand from the emulator's raw documents with the rule of § 2 and a calendar**, in a table in the artifact; the worked example of a day; an agent that has not read this spec is asked what «circa 6h» means on the task page, where the six hours come from, and what the difference is between «giorni di lavoro» and «giorni lavorativi» on that page |
| G | Emulators and `next dev` stopped by PID |

Impact on who uses the app: every minute total becomes worked days and hours. The history of spec
07 is thin on the first day, so days before its release show only where a log entry exists; and
**past totals grow**, because an old note with no duration is now worth up to a whole working day.
The artifact says both in its first lines.

Owner's step, named, before the merge: **`firebase deploy --only firestore:rules`** (the `mark`
type and the `workdayMinutes` check).

## 8. Rollout

1. Rules first: a mark is refused by the old rules, and they accept any length of the working day;
   everything else in this spec reads only. The new rules refuse nothing the old code writes.
2. Merge on «ok, unisci».
3. On the live site, **the owner**, with his own account, because these are writes on his data: he
   marks a task he worked on, reads its days and the week sentence on Oggi, and sets the length of
   his day. The mark going through is what shows the new rules are live; refused in the minutes
   after the deploy, it is pressed again (AGENTS.md → Tooling traps).

## 9. Documentation

- **PRODUCT.md**: *Product Purpose* — success is a monthly account of the days worked that exists
  without anyone having tracked time. *Positioning* is rewritten: the mechanism is no longer a
  timer on a step; it is that **the diary works out the days and the hours from what was done**,
  step by step. *Principle 4* per A40, with the date and the owner's words. *Capabilities*:
  worked days, stated and attributed hours, the workday setting.
  The Cattura paragraph: a note carrying a duration is taken as stated hours, before anything is
  worked out, and its «(principle 4)» still points at the rewritten principle.
- **`doc/guide/tempo.md`** (new): the rule with the worked example, what a work fact is (and the
  list of what is not), A34–A38, `uncovered`, today's share and the week sentence, what
  «Era un errore» on a status does to the days, that every
  figure is rounded to the quarter by itself so rows and total can differ, that the past is
  recomputed and never stored, why the calendar counts jobs and not hours, how to add a reader
  (call `useWorked`, then `workedInScope`, `totalInScope` or `workedByTag`, never
  `buildTaskActivity` for a total).
- **AGENTS.md**: «Never pair work-log sessions on a filtered set» is rewritten around `useWorked`;
  new rule «Never print hours without `formatHours`; the one exception is the hint of the note
  dialog, which shows the stored minutes»; Data model (`mark`); Verdicts; Code organization
  (`worked`, `useWorked`); Commands (`test:worked`).
- **CLAUDE.md**: Load-bearing decisions («Sessions are paired over the complete log history» is
  reworded: pairing now only feeds stated minutes; new «Hours are worked out, and say so»); Main
  modules; Tests; «Latest» holds this spec only, and outside Main modules and Tests the file ends no
  longer than it began.
- **WORKFLOW.md § 3**: `test:worked` in the list of suites.
- **DESIGN.md**: a line under Typography's Split Quantity Rule for «circa» + figure; the Insights
  calendar's meaning.
- **`src/app/layout.tsx`**, `DIRECTION_CONTRACT`: «the next decisions with their cost in minutes»
  becomes «the next decisions with the hours each has taken so far».
- **`scripts/seed-emulator.mjs`**: from the list of spec 07 § 9 this spec uses the last working day
  (three jobs touched, 120 minutes stated in all), the Saturday with a note and no duration, and the
  three closed jobs with an estimate. It adds one thing: a `mark` on `preventivo-rossi` on that last
  working day, which already counts for it, so that the numbers of § 7 do not move.
- **README.md**: the shapes (`mark`, `workdayMinutes`), the list of suites, the bullet on Timeline,
  Report and Insights. **Draft Release Temp.md** → New Features: worked days and worked-out hours,
  the workday setting, a day and a duration on a note, «Ci ho lavorato oggi». Breaking Changes:
  every total of minutes is now days and hours, to the quarter hour, and hours carry «circa» when
  worked out.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Stating hours in a sentence («stamattina due ore sul preventivo») | Already works through Cattura's log entries; the AI's part of this model is 09 |
| Reviewing a day's split and what is uncovered, and today's hours as they stand | 17 (day close) |
| The button «Era un errore» on the status rows of «Storia» | 07: this spec reads the flag and adds what it means for the days |
| «How long do jobs like this usually take» | 16 |
| Weighting the split by how much was done | Not planned: D27 chose equal parts |
| Holidays and leave reducing the day | Not planned: A27, `doc/guide/giorni.md` |

---

`/implementa doc/spec/compagno/08-worked-days.md` · Opus · medium · L · a new measure that replaces
the source of every figure on six screens, with a contract later specs read and a product principle
rewritten.
