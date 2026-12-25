# 16 · «Lavori»: every job on one line of time

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 07, 08, 14, 15 merged. Unblocks: nothing.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 05–15.

The owner wants the app to be his companion for «tutte le timeline». The page called «Timeline»
(`src/app/timeline/page.tsx`) is not one: it is the work log, newest first, grouped by day — a
register of what was written down. Nothing shows the jobs themselves against time: which are
running now, which end in the same week, which have not moved, what the next weeks hold. Those
answers exist only one job at a time, on each job's page (spec 15).

## 2. Goal and criteria

A page «Lavori» that opens with a verdict and shows four things: the open jobs on a line of
weeks, what is due in the next four weeks, the jobs in progress that have not moved, and how long
jobs of each kind usually take. The old page keeps its address and is called what it is:
«Registro».

| # | Criterion | Proof |
|---|---|---|
| C1 | The nav reads Oggi, Task, Lavori, Cattura, Registro, Report, Insights; `/timeline` still opens the register | Capture; script on each link |
| C2 | Every open job with a start and a deadline is a bar from one to the other on a line of weeks with today marked; a job with only a deadline is a tick on that day; one with only a start runs to today with an open end; one with neither is listed under «Senza date» | `test:jobs` on `buildJobLine`; capture |
| C3 | The part of a bar between a passed deadline and today is red; a waiting job's bar is hollow; nothing else is coloured | Source check; capture |
| C4 | Projects are rows too, with their jobs indented under them | `test:jobs`; capture with the seed's project |
| C5 | «Prossime settimane» lists, for this week and the next three, the deadlines of jobs and steps that are not closed and not waiting, and says which week is the fullest | `test:jobs` on `upcomingWeeks`; `test:verdicts` |
| C6 | «Fermi» lists the jobs «In corso» with no worked day in the last five working days, saying «senza tracce da *n* giorni lavorativi» | `test:jobs` on `stalledJobs` |
| C7 | «Quanto durano di solito» gives, per tag with at least five closed and dated jobs, the shortest, the median and the longest in working days and the number of cases; a tag with three or four says they are too few; fewer are not shown | `test:jobs` on `typicalDurations` |
| C8 | The verdict can deliver bad news and is ordered: late jobs, then a crowded week, then stalled jobs | `test:verdicts` on `readJobs` |
| C9 | At 390px the line becomes a ruled list with dates in words, no bars | Capture |
| C10 | An account with no open job reads one sentence and no empty frames | Capture on an emptied account |

What the owner must see in the artifact: the page on the seed, on an account with twelve jobs and
two projects planted through the store, and empty; at 1440 and 390; in Verdetto and Erg.

## 3. Decisions

**The owner's** (2026-12-25): the companion for «tutte le timeline» · D10 working days · D12
counts and history from closed jobs, never a predicted date · D15 a waiting job is not late.

**Adopted, reversible:**

- **A75 · The window is two weeks back and six ahead**, fixed. A job that began earlier enters
  from the left edge; one that ends later leaves by the right, with its date written.
- **A76 · «Fermo» means five working days without a worked day** while «In corso». It says
  «senza tracce», not «trascurato»: the work may have happened where the app cannot see it.
- **A77 · Five cases before a usual duration is stated** (D12 asked for history, not for a guess);
  three or four are acknowledged as too few.
- **A78 · «Timeline» becomes «Registro»** in the nav and in its page's sentences; its route does
  not change, so no link breaks.
- **A79 · Jobs closed in the last ten working days stay on the line**, greyed to `ink-muted`, so
  the week just ended can still be read.

## 4. The solution

### 4.1 `src/lib/jobs.ts` (new, pure)

```ts
/**
 * The jobs against time: the line of weeks, what is coming, what has stopped, and how long this
 * kind of work usually takes. Everything is read from what was recorded; nothing is projected.
 */
import { localDayKey, dayKeyToLocalDate, type DayKey } from "./dates";
import { workdaysBetween, workdaysSpan } from "./workdays";
import type { Worked } from "./worked";
import type { Project, Step, Task } from "./types";

export const WEEKS_BACK = 2;
export const WEEKS_AHEAD = 6;
export const STALLED_AFTER_WORKDAYS = 5;
export const MIN_CASES_FOR_TYPICAL = 5;
export const RECENTLY_CLOSED_WORKDAYS = 10;

const shiftDay = (day: DayKey, days: number): DayKey => {
  const date = dayKeyToLocalDate(day);
  date.setDate(date.getDate() + days);
  return localDayKey(date);
};

/** The Monday of the week `day` falls in. */
export const weekStart = (day: DayKey): DayKey => {
  const weekday = dayKeyToLocalDate(day).getDay();
  return shiftDay(day, weekday === 0 ? -6 : 1 - weekday);
};

export type JobLineWindow = { from: DayKey; to: DayKey; weeks: DayKey[] };

export const jobLineWindow = (today: DayKey): JobLineWindow => {
  const first = shiftDay(weekStart(today), -7 * WEEKS_BACK);
  const weeks = Array.from({ length: WEEKS_BACK + WEEKS_AHEAD + 1 }, (_, index) =>
    shiftDay(first, 7 * index),
  );
  return { from: first, to: shiftDay(first, 7 * weeks.length - 1), weeks };
};

export type JobRow = {
  kind: "project" | "task";
  id: string;
  title: string;
  href: string;
  /** 0 for a project or a job without one, 1 for a job under its project. */
  indent: 0 | 1;
  start?: DayKey;
  /** The deadline while open; the closing day once closed. */
  end?: DayKey;
  closed: boolean;
  waiting: boolean;
  /** Open, with a deadline before today, and not waiting. */
  late: boolean;
};

export type JobLine = { window: JobLineWindow; rows: JobRow[]; undated: JobRow[] };

export const buildJobLine = (tasks: Task[], projects: Project[], today: DayKey): JobLine => {
  const window = jobLineWindow(today);
  const recentlyClosed = (task: Task) =>
    task.status === "done" &&
    task.closedOn !== undefined &&
    workdaysBetween(task.closedOn, today) <= RECENTLY_CLOSED_WORKDAYS;
  const shown = tasks.filter((task) => task.status !== "done" || recentlyClosed(task));

  const rowOf = (task: Task, indent: 0 | 1): JobRow => {
    const closed = task.status === "done";
    const waiting = task.status === "blocked";
    return {
      kind: "task",
      id: task.id,
      title: task.title,
      href: `/tasks/${task.id}`,
      indent,
      start: task.startedOn,
      end: closed ? task.closedOn : task.dueDate,
      closed,
      waiting,
      late: !closed && !waiting && task.dueDate !== undefined && task.dueDate < today,
    };
  };
  // Earliest start first; jobs with no start after those, by deadline; then by title.
  const byTime = (a: JobRow, b: JobRow) =>
    (a.start ?? "9999").localeCompare(b.start ?? "9999") ||
    (a.end ?? "9999").localeCompare(b.end ?? "9999") ||
    a.title.localeCompare(b.title);

  const rows: JobRow[] = [];
  const known = new Set(projects.map((project) => project.id));
  projects
    .map((project) => {
      const jobs = shown.filter((task) => task.projectId === project.id).map((task) => rowOf(task, 1));
      const starts = jobs.map((job) => job.start).filter((day): day is DayKey => Boolean(day));
      const open = jobs.filter((job) => !job.closed);
      const head: JobRow = {
        kind: "project",
        id: project.id,
        title: project.title,
        href: `/projects/${project.id}`,
        indent: 0,
        start: starts.sort()[0],
        end: project.dueDate ?? jobs.map((job) => job.end).filter(Boolean).sort().at(-1),
        closed: jobs.length > 0 && open.length === 0,
        waiting: false,
        late: open.length > 0 && project.dueDate !== undefined && project.dueDate < today,
      };
      return { head, jobs: jobs.sort(byTime) };
    })
    .filter(({ jobs }) => jobs.length > 0)
    .sort((a, b) => byTime(a.head, b.head))
    .forEach(({ head, jobs }) => rows.push(head, ...jobs));

  shown
    .filter((task) => !task.projectId || !known.has(task.projectId))
    .map((task) => rowOf(task, 0))
    .sort(byTime)
    .forEach((row) => rows.push(row));

  const dated = (row: JobRow) => row.start !== undefined || row.end !== undefined;
  return {
    window,
    rows: rows.filter((row) => row.kind === "project" || dated(row)),
    undated: rows.filter((row) => row.kind === "task" && !dated(row)),
  };
};

export type WeekAhead = {
  start: DayKey;
  items: Array<{ task: Task; step?: Step; due: DayKey }>;
};

/** This week and the next `weeks - 1`: what is due, of the things that are still his to do. */
export const upcomingWeeks = (tasks: Task[], steps: Step[], today: DayKey, weeks = 4): WeekAhead[] => {
  const first = weekStart(today);
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const mine = (status: string) => status !== "done" && status !== "blocked";
  return Array.from({ length: weeks }, (_, index) => {
    const start = shiftDay(first, 7 * index);
    const end = shiftDay(start, 6);
    const within = (day?: DayKey) => day !== undefined && day >= start && day <= end;
    const items: WeekAhead["items"] = [];
    tasks.forEach((task) => {
      if (mine(task.status) && within(task.dueDate)) items.push({ task, due: task.dueDate as DayKey });
    });
    steps.forEach((step) => {
      const task = tasksById.get(step.taskId);
      if (task && task.status !== "done" && mine(step.status) && within(step.dueDate)) {
        items.push({ task, step, due: step.dueDate as DayKey });
      }
    });
    return { start, items: items.sort((a, b) => a.due.localeCompare(b.due)) };
  });
};

export type StalledJob = { task: Task; lastWorked?: DayKey; workdays: number };

export const stalledJobs = (tasks: Task[], worked: Worked, today: DayKey): StalledJob[] => {
  const lastWorked = new Map<string, DayKey>();
  worked.byDay.forEach((jobs, day) => {
    jobs.forEach((_hours, taskId) => {
      if (day > (lastWorked.get(taskId) ?? "")) lastWorked.set(taskId, day);
    });
  });
  return tasks
    .filter((task) => task.status === "in_progress")
    .map((task) => {
      const last = lastWorked.get(task.id) ?? task.startedOn;
      return { task, lastWorked: last, workdays: last ? workdaysBetween(last, today) : 0 };
    })
    .filter((job) => job.lastWorked !== undefined && job.workdays >= STALLED_AFTER_WORKDAYS)
    .sort((a, b) => b.workdays - a.workdays);
};

export type TypicalDuration =
  | { tag: string; cases: number; enough: true; shortest: number; median: number; longest: number }
  | { tag: string; cases: number; enough: false };

export const typicalDurations = (tasks: Task[]): TypicalDuration[] => {
  const byTag = new Map<string, number[]>();
  tasks.forEach((task) => {
    if (task.status !== "done" || !task.startedOn || !task.closedOn) return;
    const workdays = Math.max(1, workdaysSpan(task.startedOn, task.closedOn));
    new Set((task.tags ?? []).map((tag) => tag.trim()).filter(Boolean)).forEach((tag) =>
      byTag.set(tag, [...(byTag.get(tag) ?? []), workdays]),
    );
  });
  const result: TypicalDuration[] = [];
  byTag.forEach((durations, tag) => {
    const sorted = [...durations].sort((a, b) => a - b);
    if (sorted.length >= MIN_CASES_FOR_TYPICAL) {
      const middle = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2 === 1 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
      result.push({
        tag,
        cases: sorted.length,
        enough: true,
        shortest: sorted[0],
        median,
        longest: sorted[sorted.length - 1],
      });
    } else if (sorted.length >= 3) {
      result.push({ tag, cases: sorted.length, enough: false });
    }
  });
  return result.sort((a, b) => b.cases - a.cases || a.tag.localeCompare(b.tag));
};
```

### 4.2 Verdict (`readJobs` in `src/lib/verdicts.ts`)

Input: the `JobLine`, the weeks, the stalled list, `today`. First match wins:

1. No open job → «Non hai niente di aperto.», good, sparse off; detail «L'ultima cosa chiusa è
   *titolo*, il *giorno*.» when there is one on the line.
2. `late` rows (tasks, not projects) → «*n* lavori sono oltre la scadenza.» / «Un lavoro è oltre
   la scadenza.», bad; the detail names the oldest and by how many working days.
3. A week with three or more deadlines → «La settimana del *d* ha *n* scadenze.», warn; the
   detail says which week comes next with none, when one does: «quella del *d* è vuota».
4. Stalled jobs → «*n* lavori in corso non si muovono da almeno *5* giorni lavorativi.», warn.
5. Otherwise → «*n* lavori aperti, niente che prema.», neutral.

Common detail: «*w* in attesa.»; «*u* senza date.» when `undated` is not empty.

### 4.3 `src/app/jobs/page.tsx` (new, `max-w-6xl`) and its components

- **`Verdict`** with `readJobs`.
- **«La linea»** — `src/components/JobLine.tsx`. An HTML grid, not an SVG, so every row is a link
  and the text is text: column one (14rem) the title — Literata, `text-base`; a project's in
  `font-medium`, a job under a project indented 1.5rem; `ink-muted` when closed — column two the
  track. The track is `position: relative`, 2rem tall, on a background of week columns (a 1px
  `line` rule at each Monday; the current week's column `sunken`). Above the rows, one header row
  with each week's Monday as «12 gen» in mono, and the word «oggi» over a 1px `ink` vertical rule
  that runs the full height.
  Marks, positioned by percent of the window (`daysBetweenKeys`), clamped to it:
  - start and end known: a bar 10px tall. Open: `ink`. Closed: `line-strong`. Waiting: no fill,
    1.5px `ink` stroke, dash `3 3`. Late: `ink` up to the deadline, then `bad` from the deadline
    to today.
  - only an end: a 2px × 14px tick in `ink` (`bad` when late).
  - only a start: `ink` from the start to today, ending in a 6px gap and a 2px tick — an open end.
  - a mark cut by the window's edge ends flush with it, and its true date is written beside the
    edge in mono tiny («dal 3 nov», «al 28 mar»).
  Each mark is focusable with an `aria-label` — «*title*: dal *d* al *d*», «…, in ritardo di *n*
  giorni lavorativi», «…, in attesa», «…, senza scadenza» — and the same words in a `title`.
  Under the grid, «Senza date»: the undated jobs as plain links in a wrapping row.
  Below 640px (C9): no track; each row is the title and, under it in mono, «dal *d* al *d*» with
  the lateness in `bad` words.
- **«Prossime settimane»**: four ruled blocks, each headed «Settimana del *d*» (`cs-label`) with
  its count in mono; under it its items — title (and « · step»), `describeDue`. An empty week reads
  «Niente in scadenza.»
- **«Fermi»**: a ruled list — title (link), «senza tracce da *n* giorni lavorativi» in mono, the
  last worked day. Not rendered when empty.
- **«Quanto durano di solito»**: one sentence per tag, in Literata with mono figures: «I lavori
  con *#tag* durano fra *a* e *b* giorni lavorativi, di solito *m* (*k* casi).» / «Di lavori con
  *#tag* ne hai chiusi *k*: troppo pochi per dire quanto durano.» Not rendered when empty.

### 4.4 The nav and the register

`src/components/AppShell.tsx`: `NAV_LINKS` becomes Oggi `/`, Task `/tasks`, Lavori `/jobs`,
Cattura `/capture`, Registro `/timeline`, Report `/report`, Insights `/insights`.
`src/app/timeline/page.tsx`: its error sentence already says «il registro»; its header comment
and any sentence that says «Timeline» say «Registro». `scripts/screenshots.mjs` gains the route.

## 5. Constraints and traps

- **«Colour means judgement.»** One colour on this page: the red of a deadline already passed
  (C3). A project row is not tinted; today is `ink`.
- **The No-Tile Rule**: the counts are in the verdict and in the headings' mono figure; there is
  no row of counters above the line.
- **«The nav scrolls sideways on a narrow screen»** (`AppShell.tsx`): seven links fit at 1024 and
  scroll below 640; check 768.
- **«Thin data is the normal state.»** C10; and a line with two jobs must not look broken: the
  grid is as tall as its rows.
- **A waiting job is never late** (D15): `late` excludes `blocked`, here and in `upcomingWeeks`.
- **`weekStart` on a Sunday** must return the Monday six days before, not the next day; it is the
  first thing the suite checks, in four time zones.
- **Percent positions and a window of fifty-six days**: a one-day job is under 2% wide — give
  every bar a minimum width of 4px.

## 6. Tests

New suite `npm run test:jobs` → `tests/jobs.test.mts`, run through `tests/run-dates.mjs`-style
zones for `weekStart` and `jobLineWindow` (four zones) and once for the rest; in `npm test` after
`test:progress`.

| Check | Mutation |
|---|---|
| `weekStart`: Monday → itself; Sunday → six days back; Wednesday across a month end and a DST change | Use `1 - weekday` for Sunday |
| `jobLineWindow`: nine Mondays, the third is this week's | Off by one week |
| A job with start and deadline, with a deadline only, with a start only, with neither: the first three in `rows`, the last in `undated` | Drop jobs without a start |
| A job closed 3 working days ago is shown with `closed` and its `closedOn` as `end`; closed 20 ago is not | Show every closed job |
| `late`: open with a deadline yesterday → true; the same but waiting → false; closed → false | Ignore `waiting` |
| A project with two jobs: the project row, then its jobs with `indent` 1, in time order; a project with no shown job has no row; a job whose `projectId` names no known project is top-level | Emit empty projects |
| `upcomingWeeks`: a task due Sunday of this week is in week 0; a step of a closed task is out; a waiting task is out | Use a 7-day window from today |
| `stalledJobs`: in progress, last worked 5 working days ago → listed with 5; 4 → not; never worked but started 6 ago → listed; «Da fare» → never | `>` for `>=` |
| `typicalDurations`: five closed jobs of 3, 5, 5, 8, 21 → shortest 3, median 5, longest 21, cases 5; four → `enough: false`; two → absent; an even count rounds the mean of the middle two | Median of the unsorted list |

`test:verdicts`: `readJobs`'s five rules and their order (late beats a crowded week). Mutation:
swap rules 2 and 3.

## 7. Verification

**Before** (on the merge of 15): the header on `/`; `/timeline` — Verdetto light, 1440 and 390.

**After**: the header with seven links at 1440, 768 and 390; `/timeline` (its words); `/jobs` on
the seed, on the planted twelve-job account and empty — Verdetto and Erg, light and dark, 1440;
Verdetto light at 390.

| Phase | Expected |
|---|---|
| A | Every other route unchanged but for the nav |
| B, D, E | No object: reads only |
| C | C2 to C8 on the planted account, each row checked against its job's dates in the emulator |
| F | Look: the captures; an overflow probe at 768 and 390. Use: Tab along the line, every mark names itself; a link on a row opens its job. Read: the verdict's figure, each week's count, each «senza tracce» and each usual duration **recomputed by hand** from the documents and a calendar; an agent that has not read this spec is shown the line and asked which job is late, which is waiting and which has no deadline. Finish reviewer with DESIGN.md |
| G | Emulators and `next dev` stopped by PID; the planted account removed |

Impact on who uses the app: a seventh link; «Timeline» is called «Registro».

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». No rules change.

## 9. Documentation

- **DESIGN.md**: Navigation (seven links); a component «Job line» — the grid, the five marks, the
  edge rule, the phone form; Layout gains the page among the 6xl screens.
- **PRODUCT.md**: Capabilities — jobs against time, upcoming weeks, stalled jobs, usual
  durations, each with its threshold and the sentence that nothing is predicted.
- **`doc/guide/tempo.md`**: A75–A79 and the thresholds as named constants.
- **AGENTS.md** Code organization (`jobs/page.tsx`, `jobs`, `JobLine`; `timeline` described as the
  register). **WORKFLOW.md § 3** → the pages list gains `/jobs`. **CLAUDE.md**: Main modules,
  Tests, «Latest». **README.md**.
- **Draft Release Temp.md** → New Features: the Lavori page. Improvements: Timeline is now called
  Registro.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Dragging a bar to move a deadline | Not planned: a deadline moves with a reason, by the dialog or by Cattura |
| A window that scrolls or zooms | Not planned in this series: A75 |
| Dependencies between jobs | Not planned: for one person it is upkeep of a plan in place of the work |
| A predicted end date | Not planned: D12 |

---

`/implementa doc/spec/compagno/16-jobs-line.md` · Fable · medium · L · a new page whose centre is a
drawing, on a pure module held by tests.
