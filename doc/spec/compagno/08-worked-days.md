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
(`src/app/report/page.tsx:233,252`), the Timeline's day totals, the Insights calendar, breakdowns
and trends (`src/app/insights/page.tsx:305-619`), the task list's column
(`src/app/tasks/page.tsx:268`).

After spec 05 nothing produces those minutes unless the owner types a duration, and he will not:
«è proprio un pain che vorrei evitare e che vorrei che l'app gestisse da solo» (D25). What he
needs is the *days* (D24). Since spec 07 the app knows them: a step closed, a job set «In
attesa», a note written — each is a dated fact.

## 2. Goal and criteria

The measure becomes the day a job was worked on, derived from what the owner already does. Hours
are worked out from the length of his working day and always say so.

| # | Criterion | Proof |
|---|---|---|
| C1 | A day counts as worked on a job when, that day, a step of it was closed or set in progress, the job was set in progress, waiting or done, a work-log entry was written, or it was marked by hand. Creating it, moving its deadline, editing title, priority or tags do not count | `test:worked` on `collectWorkFacts` |
| C2 | On a working day the hours of the day are split in equal parts among the jobs worked that day, in quarter hours; a duration the owner stated is taken first and the rest is split among the others | `test:worked` on `buildWorked`, the table of § 6 |
| C3 | On a Saturday or Sunday a job is a worked day with no hours unless he stated some | `test:worked` |
| C4 | Every figure of hours that contains a worked-out part reads «circa …»; one made only of stated durations does not | `test:worked` on `formatHours`; captures of every route |
| C5 | Every screen that showed minutes shows worked days and hours from the same function, and the totals agree: the Report's month total equals the sum of its rows and the sum of the Insights calendar's days for that month | Script: read the three from the DOM on seeded data and compare; `test:worked` on one fixture through the three readers |
| C6 | A job with an estimate says how it stands against it; with none on the job but some on its steps, it uses their sum | `test:verdicts` on `readTask` |
| C7 | The manual note takes a day and an optional duration | Browser write read back: `timestamp` on the chosen local day, `durationMinutes` set |
| C8 | «Ci ho lavorato oggi» marks a job with one click, once a day | Browser + emulator read; the button is replaced by a sentence after the first fact of the day |
| C9 | The length of the working day is a setting, 8 hours by default | `test:rules` on `userSettings`; browser: change it to 6, the Oggi sentence changes |
| C10 | The sessions the old timer recorded count as stated hours on their day | `test:worked`: a `stop` log with `durationMinutes` is `stated` |
| C11 | No sentence compares one month's hours to another's as better or worse | `test:verdicts`: `readInsights` has no `good`/`warn` headline about a month «beating» another |

What the owner must see in the artifact: Oggi, a task, the Report and Insights before and after
on the same seeded data; the note dialog; the settings section; and, written out, **the rule in
one paragraph with one worked example of a day** — three jobs touched, one with two stated hours,
eight-hour day.

## 3. Decisions

**The owner's** (2026-12-25): D24 the days are what he needs · D25 the app must handle time by
itself · D26 quarter-hour precision; a working day of a fixed number of hours · D27 the day's
hours are split in equal parts among the jobs touched that day, marked as estimated; a duration
he states is taken first · D31 only work facts count as touching a job · D40 a weekend day is a
worked day with no worked-out hours.

**Adopted, reversible:**

- **A34 · Two kinds of hours, never merged silently.** *Stated* (he said or typed a duration, or
  the old timer measured it) and *attributed* (worked out). A total with any attributed part is
  prefixed «circa».
- **A35 · A job with stated time on a day gets no attributed share that day.** He said how long
  it took.
- **A36 · Shares are rounded down to the quarter hour**, so the day never adds up to more than
  its length.
- **A37 · Within a job, its day's attributed hours are split in equal parts among the steps
  touched that day**; if none was, they stay on the job.
- **A38 · Hours by tag follow the job's tags plus the tags of that day's log entries for it.**
- **A39 · A new work-log type, `mark`**, for «Ci ho lavorato oggi»: an entry with no text and no
  duration, which the lists show as «Ci hai lavorato».
- **A40 · PRODUCT.md's principle 4 is rewritten**, with the owner's decision as its reason: from
  «recorded time has to be defensible: better uncounted than invented» to «stated hours are
  facts; worked-out hours are an estimate and say so every time».
- **A41 · The month-against-month judgement of Insights goes.** With hours worked out from days,
  «January beats December» would be praise or blame for nothing.

## 4. The solution

### 4.1 `src/lib/worked.ts` (new, pure) — contracts K8 and K9

```ts
/**
 * Which days a job was worked on, and how many hours that amounts to.
 *
 * Nobody tracks time in this app. A day counts for a job because something dated happened to it
 * that day; the hours of a working day are then shared among the jobs of that day. Two kinds of
 * hours come out and they are kept apart to the last moment: STATED ones, which a person said or
 * the old timer measured, and ATTRIBUTED ones, which this module worked out and which every
 * screen prefixes with «circa».
 */
import { formatMinutes, instantDayKey, type DayKey } from "./dates";
import { isWorkday } from "./workdays";
import type { Change, WorkLog } from "./types";

export const DEFAULT_WORKDAY_MINUTES = 480;
export const QUARTER_MINUTES = 15;

/** Something dated that happened to a job. */
export type WorkFact = { taskId: string; stepId?: string; day: DayKey };

/** Moving to one of these means work was done; moving back to «Da fare» does not. */
const WORK_STATUSES = new Set(["in_progress", "blocked", "done"]);

export const collectWorkFacts = (workLogs: WorkLog[], changes: Change[]): WorkFact[] => [
  // Every entry of the work log is work: a note, a mark, a session of the old timer.
  ...workLogs.map((log) => ({
    taskId: log.taskId,
    stepId: log.stepId,
    day: instantDayKey(log.timestamp),
  })),
  ...changes
    .filter(
      (change) =>
        change.field === "status" && !change.correction && WORK_STATUSES.has(String(change.to)),
    )
    .map((change) => ({ taskId: change.taskId, stepId: change.stepId, day: change.day })),
];

export type Hours = { stated: number; attributed: number };
export type WorkedTotal = Hours & { days: number };

export type Worked = {
  /** day → taskId → hours of that job on that day. A job present with 0 and 0 was still worked. */
  byDay: Map<DayKey, Map<string, Hours>>;
  byTask: Map<string, WorkedTotal>;
  byStep: Map<string, WorkedTotal>;
  /** Working days only: minutes of the day that no job accounts for. */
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
    if (isWorkday(day)) uncovered.set(day, left - share * unstated.length);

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

/** Hours as a person reads them: to the quarter hour, and «circa» whenever a part was worked out. */
export const formatHours = (hours: Hours): string => {
  const total = totalMinutes(hours);
  if (total === 0) return "";
  const rounded = Math.round(total / QUARTER_MINUTES) * QUARTER_MINUTES;
  // A stated five minutes is five minutes, not zero.
  const label = formatMinutes(rounded === 0 ? total : rounded);
  return hours.attributed > 0 ? `circa ${label}` : label;
};

/** Sum the hours of the days a predicate keeps, per task. */
export const workedInScope = (
  worked: Worked,
  inScope: (day: DayKey) => boolean,
): Map<string, WorkedTotal> => {
  const totals = new Map<string, WorkedTotal>();
  worked.byDay.forEach((tasks, day) => {
    if (!inScope(day)) return;
    tasks.forEach((hours, taskId) => bump(totals, taskId, hours));
  });
  return totals;
};
```

`logTimestamp` moves from `src/lib/aiCapture.ts` to `src/lib/dates.ts` unchanged (re-exported
from `aiCapture.ts` so its tests keep importing it): the note dialog needs it too.

### 4.2 One place computes it

`src/hooks/useWorked.ts` (new): reads `workLogs`, `changes` from `useTaskStore()` and
`workdayMinutes` from `useSettings()` (default `DEFAULT_WORKDAY_MINUTES`), memoises
`buildWorked(collectWorkFacts(…), workLogs, buildTaskActivity(workLogs).logDurations, …)`, and
returns the `Worked`. Every page below calls this hook and no page calls `buildTaskActivity` for a
total any more (the Timeline still uses `logDurations` for the minutes printed on one entry's own
row).

### 4.3 Types, store, rules

- `WorkLogType` gains `"mark"`. `validNewWorkLog`'s type list in `firestore.rules` gains
  `'mark'`.
- `UserSettings` (K4) gains `workdayMinutes?: number`; `validSettings` gains
  `(data.get('workdayMinutes', null) == null || (data.workdayMinutes is int && data.workdayMinutes >= 60 && data.workdayMinutes <= 960))`.
- The store needs no new method: a mark is `createWorkLog({ taskId, type: "mark", tags: [],
  timestamp })`.

### 4.4 Verdicts (`src/lib/verdicts.ts`)

A helper beside `countRuns`:

```ts
/** Hours inside a sentence: the word «circa» in prose, the figure in mono. */
const hoursRuns = (hours: Hours, sentiment?: Sentiment): Run[] => {
  const label = formatHours(hours);
  if (!label) return [];
  return label.startsWith("circa ")
    ? [text("circa "), figure(label.slice(6), sentiment)]
    : [figure(label, sentiment)];
};
```

- **`readToday`** takes `worked: Worked`. `todayMinutes`, `yesterdayMinutes`, `averageMinutes`
  and `averageDailyMinutes` go. In their place, over the days from this week's Monday to today:
  «Questa settimana hai messo mano a *n* lavori in *d* giorni, per *circa h*.» — `countRuns` for
  the two counts, `hoursRuns` for the hours; the hours clause is dropped when they are zero; the
  whole sentence is dropped when no day of the week was worked. `TodayReading` gains
  `week: { jobs: number; days: number; hours: Hours }`.
- **`nextDecisions`**: `minutesSpent` is replaced by `hours?: Hours` from `worked.byTask` /
  `worked.byStep`; the page prints `${formatHours(hours)} finora`, or the em dash it prints today.
- **`readTask`** takes `worked`. «*x* registrati» becomes «*d* giorni di lavoro, *circa h*»
  (`countRuns(d, "giorno di lavoro", "giorni di lavoro")`; nothing when `d` is 0). The estimate:
  `estimate = task.estimateMinutes ?? (sum of its steps' estimateMinutes when at least one has
  one)`. When it exists: «Stimate *e*» + («dall'AI» when the task's own `estimateBy` is `ai`) +
  «, finora *circa h*.»; when the hours exceed it, instead: «Stima di *e* superata di *circa x*.»
  with the excess in `warn`. `TaskReading.minutesSpent` becomes `hours: Hours` and `days: number`.
- **`readInsights`** takes `worked`, `tasks`. Headline, neutral: «A *mese* hai lavorato *d*
  giorni, su *n* lavori.» (the current month). Detail: «*circa h* in tutto.»; when the previous
  month has worked days, « *Mese scorso*: *d* giorni su *n* lavori.» with no percentage and no
  judgement (A41); «Il giorno più affollato è stato il *g*, con *k* lavori.» when some day has
  three or more; «Il grosso è andato su *#tag*, *circa h*.» by A38. Sparse rule: no worked day in
  either month — the text of spec 05. `InsightsReading` drops the minute fields and gains
  `currentDays`, `previousDays`, `currentJobs`, `currentHours`.
- **`readSlice(worked, scope, label)`** — its callers pass a day predicate, not logs. Headline:
  «*d* giorni di lavoro *label*.» (`d` = distinct worked days in scope); detail: «*circa h* su *n*
  task.» Sparse when `d` is 0.

### 4.5 Screens

| File | Change |
|---|---|
| `src/app/page.tsx` | `useWorked()`; the two minute maps go; `readToday` and `nextDecisions` get `worked`; «Il resto» rows print `formatHours(worked.byTask.get(id))` |
| `src/app/tasks/page.tsx` | The minutes column prints `formatHours`; its width grows from `w-16` to `w-24` and it does not wrap |
| `src/app/tasks/[id]/page.tsx` | `readTask` gets `worked`; each step row prints its worked days and `formatHours(worked.byStep.get(id))`; the note dialog gains «Giorno» (date, default today, max today) and «Durata (ore)» (`number`, `step="0.25"`, optional, hint «Solo se la sai.»), writing `timestamp: logTimestamp(day, now)` and `durationMinutes`; under the verdict, a secondary button «Ci ho lavorato oggi» that writes a mark — when the job already has a fact today the button is replaced by the sentence «Oggi ci hai già messo mano.»; hidden for the read-only account. The log list labels a `mark` entry «Ci hai lavorato» |
| `src/app/timeline/page.tsx` | Day heading total: `formatHours` of that day's sum over jobs; the filters build a day predicate for `readSlice`; an entry's own row keeps its stated minutes |
| `src/app/report/page.tsx` | Rows from `workedInScope(worked, inMonth)`: «*d* giorni», then `formatHours`; the total row sums them; highlights stay as they are |
| `src/app/insights/page.tsx` | Every total that came from `logDurations` comes from `worked`: the calendar cell (jobs worked that day and `formatHours`; its `aria-label` reads «*data*: *k* lavori, *circa h*» or «niente»), the priority and tag breakdowns (hours by the task's priority; by tag per A38), the drill-down detail, the six-month trend (worked days and `formatHours` per month) |
| `src/app/settings/page.tsx` | Section «Lavoro» gains «Ore di una giornata» (`number`, 1–16, `step="0.25"`, default 8) |
| `src/lib/insights.ts` | `summarizeLogsByTask`, `buildMonthlyReportSummary`, `buildMonthlyTrends`, `buildDailyWorkLogTotals` are deleted once nothing imports them; `buildTaskActivity`, the tag helpers and `buildStepsByTask` stay. The file's header is rewritten: it now holds the *stated* minutes and nothing else |

The calendar's bar or cell fill, whatever the page draws today, encodes **the number of jobs
worked that day**, not hours: with a fixed-length day every worked day would be full.

## 5. Constraints and traps

- **«Never pair work-log sessions on a filtered set»** (AGENTS.md). `useWorked` pairs over the
  complete log set and every scope is applied afterwards, by day.
- **The No-Tile Rule and the Split Quantity Rule**: «circa» is prose, the figure is mono
  (`hoursRuns`); a figure in the verdict paragraph is not also drawn as a tile.
- **«A verdict is a checkable claim»** (PRODUCT.md): an attributed figure is checkable against the
  rule of § 2, which the artifact states with a worked example; a sentence that judges a month by
  it is not, and goes (A41).
- **`floorToQuarter` and three jobs in eight hours**: 480 / 3 = 160 → 150 each, 30 uncovered. That
  is A36 working as intended; the day close of spec 17 shows the remainder.
- **A change's `day` is a day key; a log's day is the local day of an instant.** Mixing them
  through a `Date` is the bug `dates.ts` exists to prevent: only `instantDayKey` turns a timestamp
  into a day.
- **The demo account** reads everything and writes nothing: it sees worked days and hours from the
  default eight-hour day, and no «Ci ho lavorato oggi».
- **`useSearchParams` on Insights** keeps its Suspense wrapper.

## 6. Tests

New suite `npm run test:worked` → `tests/worked.test.mts`, in `npm test` after `test:facts`.

| Check | Mutation |
|---|---|
| Facts: a note, a mark, a `stop` log → a fact on the local day of its timestamp; a status record to `in_progress`, `blocked`, `done` → a fact on its `day`; to `todo`, a `dueDate` record, an `estimateMinutes` record, a flagged record → none | Accept every `changes` record |
| Monday, three jobs touched, none stated, 480 → 150, 150, 150 attributed; `uncovered` 30 | `Math.round` instead of floor |
| Monday, jobs A, B, C; A has a note of 120 stated → A `{120, 0}`, B and C `{0, 180}` | Give A a share too |
| Monday, one job with 540 stated and one unstated → the second gets 0 and is still present in `byDay` (a worked day) | Skip jobs with 0 |
| Saturday, two jobs, one with 60 stated → `{60, 0}` and `{0, 0}`; no `uncovered` entry | Drop the `isWorkday` test |
| Steps: a job with 180 attributed and two steps touched → 90 each; one of them with 30 stated → `{30, 0}` and `{0, 180}` for the other; no step touched → `byStep` empty and the 180 stay on the job | Split the stated minutes too |
| `byTask.days` counts distinct days, not facts: two notes on one day → 1 | Bump per fact |
| `formatHours`: `{0, 0}` → ""; `{120, 0}` → «2h»; `{52, 0}` → «45m» (to the quarter); `{5, 0}` → «5m»; `{0, 150}` → «circa 2h 30m»; `{60, 150}` → «circa 3h 30m» | Drop the «circa» branch |
| C5: one fixture through `workedInScope` for a month, the per-day sums and `byTask`: the three totals are equal | Scope by log timestamp in one of them |
| C10: a `stop` log with `durationMinutes: 95` is 95 stated on its day | — |

`test:verdicts`: `readToday`'s week sentence (present, without hours, absent); `readTask`'s
estimate sentences (under, over in `warn`, from the steps' sum, «dall'AI»); `readInsights` has no
headline of sentiment `good` or `warn` (C11); `readSlice`'s new headline. Mutations: compute the
week from Sunday; compare the estimate with stated minutes only.

`test:rules`: a work log of type `mark` ✓, of type `pause` ✗; `workdayMinutes` 480 ✓, 30 ✗,
1000 ✗, `"8"` ✗.

`test:insights`: the checks on the deleted functions are deleted with them; pairing and tag
de-duplication stay.

## 7. Verification

**Before** (on the merge of 07): `/`, `/tasks`, `/tasks/preventivo-rossi`, `/timeline`,
`/report`, `/insights` (with one drill-down), the note dialog, `/settings`; Verdetto light and
dark at 1440; `/`, the task and the Report at 390.

**After**: the same. Every pair changes where it printed minutes.

| Phase | Expected |
|---|---|
| A | Tasks, steps, statuses, deadlines, the history of spec 07: unchanged. The seeded timer sessions still count, as stated hours (C10) |
| B | Workday set to 6 hours in settings: the week sentence on Oggi changes after the save, with no reload |
| C | C1 to C9 in the browser, each write read back from the emulator |
| D | Client SDK under the test user: a log of type `mark` accepted; `workdayMinutes: 30` refused |
| E | `npm run test:rules`: the demo account cannot write a mark |
| F | Look: all pairs; the Report and Insights in Erg light as well. Use: the note dialog keeps a decimal duration typed with a comma and with a point; «Ci ho lavorato oggi» answers and turns into its sentence; a duration of 0 is refused beside the field. Read: **every hour figure on the six screens is recomputed by hand from the emulator's raw documents with the rule of § 2 and a calendar**, in a table in the artifact; the worked example of a day; an agent that has not read this spec is asked what «circa 6h» means on the task page and where the six hours come from |
| G | Emulators and `next dev` stopped by PID |

Impact on who uses the app: every minute total becomes worked days and hours; on the first day
the history of spec 07 is thin, so days before the release show only where a log entry existed.
The artifact says so in its first lines.

Owner's step, named: **`firebase deploy --only firestore:rules`** (the `mark` type and the
`workdayMinutes` check).

## 8. Rollout

1. Rules first: a mark and a workday setting are refused by the old rules; everything else in
   this spec reads only.
2. Merge on «ok, unisci».
3. On the live site: mark a job, read Oggi's week sentence, set the workday.

## 9. Documentation

- **PRODUCT.md**: *Product Purpose* — success is a monthly account of the days worked that exists
  without anyone having tracked time. *Positioning* is rewritten: the mechanism is no longer a
  timer on a step; it is that **the diary works out the days and the hours from what was done**,
  step by step. *Principle 4* per A40, with the date and the owner's words. *Capabilities*:
  worked days, stated and attributed hours, the workday setting.
- **`doc/guide/tempo.md`** (new): the rule with the worked example, what a work fact is (and the
  list of what is not), A34–A38, why the calendar counts jobs and not hours, how to add a reader
  (call `useWorked`, never `buildTaskActivity` for a total).
- **AGENTS.md**: «Never pair work-log sessions on a filtered set» is rewritten around `useWorked`;
  new rule «Never print an hour total without `formatHours`»; Data model (`mark`); Verdicts.
- **CLAUDE.md**: Load-bearing decisions («Sessions are paired over the complete log history» is
  reworded: pairing now only feeds stated minutes; new «Hours are worked out, and say so»); Main
  modules; Tests; «Latest».
- **DESIGN.md**: a line under Typography's Split Quantity Rule for «circa» + figure; the Insights
  calendar's meaning.
- **README.md**; **Draft Release Temp.md** → New Features: worked days and worked-out hours, the
  workday setting, a day and a duration on a note, «Ci ho lavorato oggi». Breaking Changes: every
  total of minutes is now days and hours, and hours carry «circa» when worked out.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Stating hours in a sentence («stamattina due ore sul preventivo») | Already works through Cattura's log entries; the AI's part of this model is 09 |
| Reviewing a day's split and what is uncovered | 17 (day close) |
| «How long do jobs like this usually take» | 16 |
| Weighting the split by how much was done | Not planned: D27 chose equal parts |
| Holidays and leave reducing the day | Not planned: spec 06, A27 |

---

`/implementa doc/spec/compagno/08-worked-days.md` · Opus · medium · L · a new measure that replaces
the source of every figure on six screens, with a contract later specs read and a product principle
rewritten.
