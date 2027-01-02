# 16 · «Nel tempo»: every job on one line of time

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 06, 07, 08, 13 (`dueItems`), 14 (`readProjectCourse`, `waitsOnly`)
> merged; in number order it follows 15. Unblocks: 17 and 18 (`weekStart`).

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 01–15.

The owner wants the app to be his companion for «tutte le timeline». The page called «Timeline»
(`src/app/timeline/page.tsx`) is not one: it is the register of the days worked, newest first, each
with its entries. Nothing shows the jobs themselves against time: which are
running now, which end in the same week, which have not moved, what the next weeks hold. Those
answers exist only one job at a time, on each job's page (spec 15).

## 2. Goal and criteria

A page «Nel tempo», at `/over-time`, that opens with a verdict and shows four things: the open
jobs on a line of weeks, what is due in the next four weeks, the jobs in progress that have left no
trace lately, and how long jobs of each kind usually take. The old page keeps its address and is
called what it is: «Registro».

| # | Criterion | Proof |
|---|---|---|
| C1 | The nav reads Oggi, Task, Nel tempo, Registro, Report, Insights, Cattura; `/timeline` still opens the register | Capture; script on each link |
| C2 | Every open job with a start and a deadline is a bar from one to the other on a line of weeks with today marked; a job with only a deadline is a tick on that day; one with only a start runs to today with an open end; one with neither is listed under «Senza date» | `test:jobs` on `buildJobLine`; capture |
| C3 | The stretch between a passed deadline and today is red; it is amber when the job is waiting, or when every open job of the project is; a waiting row's bar is hollow; nothing else on the line is coloured | `test:jobs` on `marks`; capture |
| C4 | Projects are rows too, with their jobs indented under them; a project's start, end and state are the ones its own page shows | `test:jobs`; capture of the seed with `SEED_PROJECTS=1`, beside the project's page |
| C5 | «Prossime settimane» lists, for this week and the next three, Monday to Sunday, the deadlines of jobs and steps that are not closed and not waiting; the verdict names the fullest week when it holds three or more | `test:jobs` on `upcomingWeeks`; `test:verdicts` |
| C6 | «Senza tracce» lists the jobs «In corso» with no worked day in the last five working days, saying «senza tracce da *n* giorni lavorativi» and whether the count starts from the last day of work or from the start | `test:jobs` on `stalledJobs`; capture |
| C7 | «Quanto durano di solito» gives, per tag with at least five closed jobs that have both dates, the shortest, the median and the longest in working days and the number of cases; a tag with three or four says they are too few; fewer are not shown | `test:jobs` on `typicalDurations` |
| C8 | The verdict can deliver bad news and is ordered: late jobs, late projects, late steps, jobs to chase, a crowded week, jobs without traces | `test:verdicts` on `readJobs` |
| C9 | Below 768px the line becomes a ruled list with dates in words, no bars | Captures at 390; overflow probe at 767 and 768 |
| C10 | An account with no job at all reads the verdict and no empty frame; one whose jobs are all closed sees no «Prossime settimane», and «La linea» only when a job closed recently is on it | Captures on both accounts |
| C11 | A failed read shows its error with «Riprova», never «Non hai niente di aperto.» as if it were true | Script: Firestore requests blocked, capture |

What the owner must see in the artifact: the page on the seed, on an account with twelve jobs and
two projects (§ 7), and empty; at 1440 and 390; in full in Verdetto, and its first viewport in
Erg, Fucina and Parsec; one capture for each rule of the verdict.

## 3. Decisions

**The owner's** (2026-12-25): the companion for «tutte le timeline» · D10 working days · D12
counts and history from closed jobs, never a predicted date · D15 a waiting job is not late: it is
something to chase, in amber · D45 the nav has a row of its own, which scrolls sideways when it
does not fit · D51 the app's word is «task» · D55 the page is «Nel tempo» in the nav, in the order
of C1.

**Adopted, reversible:**

- **A75 · The window is nine weeks: this one, two before and six after**, fixed. A job that began
  earlier enters from the left edge; one that ends later leaves by the right, with its date
  written.
- **A76 · Five working days without a worked day while «In corso»** put a job under «Senza
  tracce». The name is not «trascurato»: the work may have happened where the app cannot see it.
- **A77 · Five cases before a usual duration is stated** (D12 asked for history, not for a guess);
  three or four are acknowledged as too few.
- **A78 · «Timeline» becomes «Registro»** in the nav; its route does not change, so no link
  breaks. The new page's route is `/over-time`.
- **A79 · Jobs closed in the last ten working days stay on the line**, greyed to `ink-muted`, so
  the week just ended can still be read.
- **A154 · A week is crowded from three deadlines** (`CROWDED_WEEK`). Of two equally full weeks
  the verdict names the nearer.
- **A155 · Late projects, late steps and jobs to chase have their own rule in the verdict**, after
  late jobs and before a crowded week: «niente che prema» is said only when none of them exists.
- **A156 · The drawing's odd cases**: a job begun after its deadline is red from its start to
  today; a start still to come, with no deadline, is a tick on that day; when the start is after a
  deadline and also after today, only the deadline is drawn. Weekends are not drawn: at 14px a day
  the bands would be noise.
- **A157 · The line turns into words below 768px**: narrower than that, the dates of the weeks
  touch each other.
- **A158 · One Tab stop per row**: the title is the link, and the dates in words are its
  description. A focusable mark beside it would double the stops of a long list.
- **A158a · A usual duration runs from start to close, days spent waiting included**, and the
  section says so.
- **A158b · A job «In corso» with no start date is counted in one sentence** under the line, which
  names the field that fills it: on the day of the release most jobs have no dates.

## 4. The solution

### 4.1 `src/lib/jobs.ts` (new, pure)

```ts
/**
 * The jobs against time: the line of weeks, what is coming, what has stopped, and how long this
 * kind of work usually takes. Everything is read from what was recorded; nothing is projected.
 */
import { dueItems } from "./ask";
import { dayKeyToLocalDate, daysBetweenKeys, type DayKey } from "./dates";
import { waitsOnly, type ProjectCourse } from "./projects";
import type { Project, Step, Task } from "./types";
import { shiftDay, workdaysBetween, workdaysSpan } from "./workdays";
import type { Worked } from "./worked";

export const WEEKS_BACK = 2;
export const WEEKS_AHEAD = 6;
export const STALLED_AFTER_WORKDAYS = 5;
export const MIN_CASES_FOR_TYPICAL = 5;
export const MIN_CASES_TO_MENTION = 3;
export const RECENTLY_CLOSED_WORKDAYS = 10;
/** Deadlines in one week from which the verdict calls it crowded. */
export const CROWDED_WEEK = 3;

/** The Monday of the week `day` falls in. */
export const weekStart = (day: DayKey): DayKey => {
  const weekday = dayKeyToLocalDate(day).getDay();
  return shiftDay(day, weekday === 0 ? -6 : 1 - weekday);
};

export type JobLineWindow = { from: DayKey; to: DayKey; weeks: DayKey[] };

export const jobLineWindow = (today: DayKey): JobLineWindow => {
  const first = shiftDay(weekStart(today), -7 * WEEKS_BACK);
  const weeks = Array.from({ length: WEEKS_BACK + 1 + WEEKS_AHEAD }, (_, index) =>
    shiftDay(first, 7 * index),
  );
  return { from: first, to: shiftDay(first, 7 * weeks.length - 1), weeks };
};

export type MarkTone = "ink" | "closed" | "warn" | "bad";

/** One stretch of a row's drawing. Both days are covered; a tick has the same day twice. */
export type JobMark = {
  shape: "bar" | "tick";
  from: DayKey;
  to: DayKey;
  tone: MarkTone;
  /** Waiting on someone: outlined, not filled. */
  hollow: boolean;
  /** No deadline: the bar stops at today because today is all that is known. */
  openEnd: boolean;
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
  /** A job waiting on someone; a project whose open jobs all are. */
  waiting: boolean;
  /** Open, with a deadline before today: «bad», or «warn» when it is someone else's turn. */
  overdue?: "bad" | "warn";
  marks: JobMark[];
};

export type JobLine = { window: JobLineWindow; rows: JobRow[]; undated: JobRow[] };

type Dates = Pick<JobRow, "start" | "end" | "closed" | "waiting" | "overdue">;

const marksOf = ({ start, end, closed, waiting, overdue }: Dates, today: DayKey): JobMark[] => {
  const bar = (from: DayKey, to: DayKey, tone: MarkTone, openEnd = false): JobMark => ({
    shape: "bar",
    from,
    to,
    tone,
    hollow: waiting,
    openEnd,
  });
  const tick = (day: DayKey, tone: MarkTone): JobMark => ({
    shape: "tick",
    from: day,
    to: day,
    tone,
    hollow: false,
    openEnd: false,
  });

  if (end === undefined) {
    if (start === undefined) return [];
    return start > today ? [tick(start, "ink")] : [bar(start, today, "ink", true)];
  }
  if (closed) return start && start <= end ? [bar(start, end, "closed")] : [tick(end, "closed")];
  // No start, or one after both the deadline and today: the deadline is all there is to draw.
  if (start === undefined || (start > end && start > today)) return [tick(end, overdue ?? "ink")];
  if (!overdue) return start <= end ? [bar(start, end, "ink")] : [tick(end, "ink")];
  // Begun when the deadline had already passed: the whole stretch is past it.
  if (start > end) return [bar(start, today, overdue)];
  return [bar(start, end, "ink"), bar(shiftDay(end, 1), today, overdue)];
};

/**
 * Where a mark sits in the window, in percent of its width. A day is one sixty-third of it and a
 * bar covers its last day. Null for a stretch that ended before the window.
 */
export const placeMark = (
  mark: JobMark,
  window: JobLineWindow,
): { left: number; width: number } | null => {
  const days = daysBetweenKeys(window.from, window.to) + 1;
  const clamp = (day: DayKey) =>
    day < window.from ? window.from : day > window.to ? window.to : day;
  if (mark.shape === "bar" && mark.to < window.from) return null;
  const from = daysBetweenKeys(window.from, clamp(mark.from));
  const to = daysBetweenKeys(window.from, clamp(mark.to));
  return mark.shape === "tick"
    ? { left: ((from + 0.5) / days) * 100, width: 0 }
    : { left: (from / days) * 100, width: ((to - from + 1) / days) * 100 };
};

/** The true first and last day of a row's drawing, where the window cuts it. */
export const edgeDays = (
  row: JobRow,
  window: JobLineWindow,
): { before?: DayKey; after?: DayKey } => {
  const first = row.marks[0]?.from;
  const last = row.marks.at(-1)?.to;
  return {
    before: first !== undefined && first < window.from ? first : undefined,
    after: last !== undefined && last > window.to ? last : undefined,
  };
};

/**
 * @param courses - What each project amounts to, by project id, read from ALL its jobs. The line
 *   never works a project out from the rows it shows: jobs closed long ago are not among them.
 */
export const buildJobLine = (
  tasks: Task[],
  projects: Project[],
  courses: Map<string, ProjectCourse>,
  today: DayKey,
): JobLine => {
  const shown = tasks.filter(
    (task) =>
      task.status !== "done" ||
      (task.closedOn !== undefined &&
        workdaysBetween(task.closedOn, today) <= RECENTLY_CLOSED_WORKDAYS),
  );

  const draw = (
    row: Pick<JobRow, "kind" | "id" | "title" | "href" | "indent">,
    dates: Omit<Dates, "overdue">,
  ): JobRow => {
    const past = !dates.closed && dates.end !== undefined && dates.end < today;
    const full: Dates = { ...dates, overdue: past ? (dates.waiting ? "warn" : "bad") : undefined };
    return { ...row, ...full, marks: marksOf(full, today) };
  };
  const taskRow = (task: Task, indent: 0 | 1): JobRow => {
    const closed = task.status === "done";
    return draw(
      { kind: "task", id: task.id, title: task.title, href: `/tasks/${task.id}`, indent },
      {
        start: task.startedOn,
        end: closed ? task.closedOn : task.dueDate,
        closed,
        waiting: task.status === "blocked",
      },
    );
  };
  // Earliest start first; jobs with no start after those, by deadline; then by title.
  const byTime = (a: JobRow, b: JobRow) =>
    (a.start ?? "9999").localeCompare(b.start ?? "9999") ||
    (a.end ?? "9999").localeCompare(b.end ?? "9999") ||
    a.title.localeCompare(b.title);
  const isDated = (row: JobRow) => row.marks.length > 0;

  const rows: JobRow[] = [];
  const undated: JobRow[] = [];
  projects
    .flatMap((project) => {
      const course = courses.get(project.id);
      const jobs = shown.filter((task) => task.projectId === project.id);
      if (!course || jobs.length === 0) return [];
      const closed = course.state === "done";
      const head = draw(
        {
          kind: "project",
          id: project.id,
          title: project.title,
          href: `/projects/${project.id}`,
          indent: 0,
        },
        {
          start: course.startedOn,
          end: closed ? course.closedOn : project.dueDate,
          closed,
          waiting: waitsOnly(course),
        },
      );
      return [{ head, jobs: jobs.map((task) => taskRow(task, 1)).sort(byTime) }];
    })
    .sort((a, b) => byTime(a.head, b.head))
    .forEach(({ head, jobs }) => {
      const dated = jobs.filter(isDated);
      if (isDated(head) || dated.length > 0) rows.push(head, ...dated);
      undated.push(...jobs.filter((job) => !isDated(job)));
    });

  // A job whose project is gone stands on its own, as everywhere else.
  const known = new Set(projects.filter(({ id }) => courses.has(id)).map(({ id }) => id));
  shown
    .filter((task) => !task.projectId || !known.has(task.projectId))
    .map((task) => taskRow(task, 0))
    .sort(byTime)
    .forEach((row) => (isDated(row) ? rows : undated).push(row));

  return { window: jobLineWindow(today), rows, undated };
};

export type WeekAhead = { start: DayKey; items: ReturnType<typeof dueItems> };

/** This week and the next `weeks - 1`, Monday to Sunday: what is due of what is still his to do. */
export const upcomingWeeks = (
  tasks: Task[],
  steps: Step[],
  today: DayKey,
  weeks = 4,
): WeekAhead[] =>
  Array.from({ length: weeks }, (_, index) => {
    const start = shiftDay(weekStart(today), 7 * index);
    return { start, items: dueItems(tasks, steps, start, shiftDay(start, 6)) };
  });

export type StalledJob = {
  task: Task;
  /** The last day it was worked on, or the day it started when no work was ever recorded. */
  since: DayKey;
  neverWorked: boolean;
  workdays: number;
};

export const stalledJobs = (tasks: Task[], worked: Worked, today: DayKey): StalledJob[] => {
  const lastWorked = new Map<string, DayKey>();
  worked.byDay.forEach((jobs, day) => {
    jobs.forEach((_hours, taskId) => {
      if (day > (lastWorked.get(taskId) ?? "")) lastWorked.set(taskId, day);
    });
  });
  return tasks
    .filter((task) => task.status === "in_progress")
    .flatMap((task) => {
      const last = lastWorked.get(task.id);
      const since = last ?? task.startedOn;
      if (since === undefined) return [];
      return [{ task, since, neverWorked: !last, workdays: workdaysBetween(since, today) }];
    })
    .filter((job) => job.workdays >= STALLED_AFTER_WORKDAYS)
    .sort((a, b) => b.workdays - a.workdays || a.task.title.localeCompare(b.task.title));
};

export type TypicalDuration =
  | { tag: string; cases: number; enough: true; shortest: number; median: number; longest: number }
  | { tag: string; cases: number; enough: false };

/** From start to close, both included, days spent waiting too. Every closed job with both dates. */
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
        sorted.length % 2 === 1
          ? sorted[middle]
          : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
      result.push({
        tag,
        cases: sorted.length,
        enough: true,
        shortest: sorted[0],
        median,
        longest: sorted[sorted.length - 1],
      });
    } else if (sorted.length >= MIN_CASES_TO_MENTION) {
      result.push({ tag, cases: sorted.length, enough: false });
    }
  });
  return result.sort((a, b) => b.cases - a.cases || a.tag.localeCompare(b.tag));
};
```

`shiftDay` is the one of `workdays.ts` (K10), `dueItems` the one of `ask.ts` (13), which leaves out
what is closed, what is waiting and the steps of closed jobs, and returns the rest by date.
`weekStart` is a contract: 17 and 18 import it from here. A job «Da fare» can have a start, given by
its first step (07): it is drawn like any other. `typicalDurations` counts every closed job.

### 4.2 Verdict (`src/lib/verdicts.ts`)

```ts
export type JobsInput = {
  tasks: Task[];
  steps: Step[];
  line: JobLine;
  weeks: WeekAhead[];
  stalled: StalledJob[];
  today: DayKey;
  remindAfterDays: number;
};
export const readJobs = (input: JobsInput): Verdict;

/** One row's dates in words: the phone list, the description of a row, the hover text. */
export const describeJobRow = (row: JobRow, today: DayKey): Run[];
```

`readJobs`, first match wins:

1. No open job → «Non hai niente di aperto.», good; detail «L'ultima cosa chiusa è *titolo*, il
   *giorno*.» when a closed job is on the line. With no job at all: the same headline, neutral and
   sparse, detail «Quando un task ha un inizio o una scadenza, qui lo vedi nel tempo.»
2. Task rows with `overdue: "bad"` → «Un task è oltre la scadenza.» / «*n* task sono oltre la
   scadenza.», bad; detail «È *titolo*, …» for one, «Il più vecchio è *titolo*, …» for more, ending
   in `describeDue` of its deadline («in ritardo di 3 giorni lavorativi», «scaduto venerdì»).
3. Project rows with `overdue` → «Un progetto è oltre la scadenza.» / «*n* progetti sono oltre la
   scadenza.», bad when at least one is `"bad"`, otherwise warn; the detail names the oldest,
   then `describeDue` when that one is `"bad"`, or «aspetti su *k* task» (or «su un task») when it is
   `"warn"`, `k` being the project's waiting jobs on the line.
4. Steps with a passed deadline — the items with a `step` of
   `dueItems(tasks, steps, "0001-01-01", shiftDay(today, -1))` → «Uno step è oltre la scadenza.» /
   «*n* step sono oltre la scadenza.», bad; the detail names the oldest, its job and `describeDue`.
5. Jobs for which `isDueToChase(task, today, remindAfterDays)` → «Un task in attesa è da
   sollecitare.» / «*n* task in attesa sono da sollecitare.», warn; the detail names the one waiting
   longest and `waitingFor` when it is there.
6. A week with `CROWDED_WEEK` deadlines or more → «La settimana del *d* ha *n* scadenze.», warn, on
   the fullest week and, between equals, the nearest; the detail names the first later week with
   none, when there is one: «Quella del *d* è vuota.»
7. Stalled jobs → «Un task in corso non si muove da almeno 5 giorni lavorativi.» / «*n* task in
   corso non si muovono da almeno 5 giorni lavorativi.», warn; the 5 is `STALLED_AFTER_WORKDAYS`.
8. Otherwise → «Un task aperto, niente che prema.» / «*n* task aperti, niente che prema.», neutral.

Common detail, after the rule's own: «*w* in attesa» when a job is waiting, followed, unless rule 5
won, by «, *c* da sollecitare» with *c* in `warn` when `isDueToChase` holds for some; then «.»; «*u*
senza date.» when `undated` is not empty. Counts go through `countRuns`.

`describeJobRow`, in this order:

- both dates, start not after end: «dal *d* al *d*»; both, start after end: «scadenza il *d*, inizio
  il *d*»; only an end: «scadenza il *d*», or «chiuso il *d*» for a closed job; only a start: «dal
  *d*, senza scadenza»; neither: «senza date»;
- then «, chiuso» for a closed row with both dates; «, in attesa» for a waiting one;
- then, with `overdue: "bad"`, «, » and `describeDue`, in `bad`; with `"warn"`, «, oltre la
  scadenza» in `warn`, without a count: a waiting job is not late.

Dates are `figure` runs, `formatDayKey` with day and short month, plus the year when it is not
today's. The prepositions are prose and come from `withArticle` of `dates.ts` (07) — «dal / dall'»,
«al / all'», «il / l'», and «del / dell'» in rule 6 and in the headings of the weeks. A count inside
`describeDue` is split: digits as `figure`, words as `emphasis`.

### 4.3 `src/app/over-time/page.tsx` (new, `max-w-6xl`) and its components

Data: `tasks`, `steps`, `projects`, `isHydrated`, `loadError`, `refresh` from `useTaskStore()`;
`worked` from `useWorked()`; `today` from `useNow`; `remindAfterDays` from `useSettings()`, default
`DEFAULT_REMIND_AFTER_DAYS`; `courses` is a `Map` from each project's id to
`readProjectCourse(project, tasks, steps, worked, today)`. As on `/timeline`: `ArchiveUnread` alone
when `isArchiveUnread`, `ErrorNote` with «Riprova» and «Non sono riuscito a rileggere i dati: quello che vedi potrebbe essere
vecchio.» when `isHydrated && loadError`, «Leggo i dati…» until
`isHydrated`. The page only reads, so the read-only account sees all of it.

Every section carries `data-cs="section"` with a `cs-label` heading, every list `data-cs="rows"`.
Sentences and names are `font-prose`; only a figure or a date is `font-mono`, with `data-numeric`.

- **`Verdict`** with `readJobs`.
- **«La linea»** — `src/components/JobLine.tsx`, rendered when `rows` or `undated` is not empty; the
  grid only when `rows` is not. An HTML grid, not an SVG, so the text is text. Column one, 14rem with
  1rem of padding on the right: the title, a link, Literata `text-base`, on one line with an ellipsis
  and the whole of it in `title`; a project's in `font-medium`, a job under a project indented
  1.5rem; `ink-muted` when closed. Column two: the track, `position: relative`, 2.75rem tall, a 1px
  `line` rule at each Monday, the current week's column in `sunken`. Every row is drawn, without a
  limit.
  Two header rows over the track: «oggi» (`cs-control`, `text-tiny`), centred on today's rule; under
  it each week's Monday as «12 gen» in mono `text-tiny`, flush with its rule. Today's rule is 1px of
  `ink`, the full height of the grid, at the middle of today's day (`(daysBetweenKeys(from, today) +
  0.5) / 63`), behind the marks.
  Marks come from `row.marks` and are placed by `placeMark`; the component decides no date:
  - a bar is 10px tall, centred in the track, at least 4px wide. `ink`, `closed` → `line-strong`,
    `warn`, `bad`. Hollow: no fill and `border: 1.5px dashed` in its tone. `openEnd`: the last 8px of
    its width are a 6px gap and a 2px × 14px tick;
  - a tick is 2px × 14px, centred on its day;
  - what the window cuts ends flush with the edge, and `edgeDays` is written over the bar, at the top
    of the track and against that edge: the date alone, mono `text-tiny`, 1rem of line height,
    `ink-muted`.
  The marks are `aria-hidden`. Each title link has `aria-describedby` on an `sr-only` text in its row
  holding `describeJobRow`, and the track has the same words in `title`. A project's header with no
  date of its own has an empty track.
  Under the grid, «Senza date»: the undated jobs as links in a wrapping row, each at most as wide as
  the page, with an ellipsis. Last, when a job «In corso» has no `startedOn`, and not for the
  read-only account, in `ink-muted`: «Un task in corso non ha la data d'inizio: la scrivi in «Iniziato
  il», dalla sua pagina.» / «*n* task in corso non hanno la data d'inizio: la scrivi in «Iniziato il»,
  dalla loro pagina.»
  Below 768px (C9): no grid; a ruled list, each row the title link on one line and under it
  `describeJobRow`, the jobs of a project indented 1rem.
- **«Prossime settimane»**, rendered when a job is open: four blocks, two columns from 768px with a
  2.5rem gap, one below. Each is headed «Settimana del *d*» with its count at the right in mono;
  under it a ruled list of its items — title, a link to the job (and « · *step*»), then
  `describeDue`: `bad` when past, `warn` today, `ink-muted` otherwise. An empty week reads «Niente in
  scadenza.»
- **«Senza tracce»**: a ruled list — title (link), «senza tracce da *n* giorni lavorativi», then
  «ultimo giorno di lavoro: *d*», or «iniziato: *d*» when `neverWorked`. Not rendered when empty.
- **«Quanto durano di solito»**: one sentence per tag: «I task con *#tag* durano fra *a* e *b* giorni
  lavorativi, di solito *m* (*k* casi).»; when *a* equals *b*, «I task con *#tag* durano *a* giorni
  lavorativi (*k* casi).», «1 giorno lavorativo» for one; for three or four, «Di task con *#tag* ne
  hai chiusi *k* con inizio e fine: troppo pochi per dire quanto durano.» Under them, in `ink-muted`:
  «Dall'inizio alla chiusura, attese comprese.» Not rendered when empty.

### 4.4 The nav and the register

`src/components/AppShell.tsx`: `NAV_LINKS` becomes Oggi `/`, Task `/tasks`, Nel tempo `/over-time`,
Registro `/timeline`, Report `/report`, Insights `/insights`, Cattura `/capture`. The nav's own row
is spec 01's and does not change: seven links measure about 451px in Verdetto (46 characters of
7.2px, six gaps of 20px), so they scroll at 390 and stand still from 768 up.

No sentence of `/timeline` says «Timeline»; the comments that do say «Registro»: the header of
`src/app/timeline/page.tsx`, `src/app/insights/page.tsx`, `src/app/globals.css`, `src/lib/verdicts.ts`
(the section of `readSlice`), `scripts/seed-demo.mjs`, and the suites that name the page (`git grep Timeline
tests`). `scripts/screenshots.mjs` gains
`{ path: "/over-time", name: "nel-tempo" }`, and its entry for `/timeline` is named `registro`.

## 5. Constraints and traps

- **«Colour means judgement.»** On the line, red and amber belong to a deadline already passed (C3),
  for a project as for a job; today is `ink`. The week lists use the tones Oggi uses.
- **One truth for a project** (14): its row comes from `readProjectCourse` on all its jobs, and its
  amber from `waitsOnly`. Jobs closed long ago are not on the line, so the rows shown would give another start.
- **The No-Tile Rule**: the counts are in the verdict and in the headings' mono figure; there is
  no row of counters above the line.
- **«`loadError` is part of the store's contract»** (AGENTS.md → State): C11.
- **«Thin data is the normal state.»** C10, A158b; and a line with two jobs must not look broken:
  the grid is as tall as its rows.
- **A waiting job is never late** (D15): its `overdue` is `"warn"`, and `dueItems` leaves it out.
- **Steps are not on the line.** They appear in «Prossime settimane» and, when late, in the verdict.
  A step that is waiting is on Oggi only.
- **A deadline of a week already gone is not in «Prossime settimane»**; one passed since Monday is,
  and counts in its week.
- **A project with no job on the line has no row**: an empty one, or one closed longer ago than A79.
- **`weekStart` on a Sunday** must return the Monday six days before, not the next day; it is the
  first thing the suite checks, in four time zones.
- **A day is 1.6% of the window**: that is the width of a one-day bar, hence the 4px minimum.

## 6. Tests

New suite `tests/jobs.test.mts`: `package.json` gains
`"test:jobs": "node tests/run-dates.mjs tests/jobs.test.mts"`, which runs all of it once per time
zone; in `npm test` after `test:progress`.

| Check | Mutation |
|---|---|
| `weekStart`: Monday → itself; Sunday → six days back; Wednesday across a month end and a DST change | Use `1 - weekday` for Sunday |
| `jobLineWindow`: nine Mondays, the third is this week's; `to` is 62 days after `from` | Off by one week |
| A job with start and deadline, with a deadline only, with a start only, with neither: the first three in `rows`, the last in `undated` | Send jobs without a start to `undated` |
| A job closed 3 working days ago is shown with `closed` and its `closedOn` as `end`; closed 20 ago is not | Show every closed job |
| `overdue`: open with a deadline yesterday → `"bad"`; the same but waiting → `"warn"`; closed → absent; due today → absent | Ignore `waiting` |
| `marks`, today 2026-01-14: start 5 Jan, due 12 → `ink` 5–12, `bad` 13–14; start 13, due 12 → one `bad` 13–14; start 17, no deadline → a tick on 17; start 17, due 11 → a `bad` tick on 11; start 5, no deadline → to 14 with `openEnd`; no mark has `to` before `from` | Drop the `start > end` line |
| A waiting job's marks are hollow, its late stretch `warn` | `hollow: false` |
| `placeMark`: a bar of one day is 1/63 wide; one that began before the window has `left` 0; one that ended before it is null; one that begins after it is on the last day. `edgeDays` gives the two true dates | Drop the `+ 1` on the width |
| A project with two jobs: its row, then its jobs with `indent` 1, in time order; a project with no shown job has no row; a job whose `projectId` names no known project is top-level | Emit empty projects |
| A project with a job of 3–28 November closed and one open since 7 January, read on 16 January: its row starts on 3 November and runs to today; closed on 13 January with a deadline on the 30th → it ends on the 13th | Take start and end from the jobs shown |
| A project past its deadline with one job waiting and one in progress: `"bad"`; with every open job waiting: `"warn"` | `course.waiting > 0` in place of `waitsOnly` |
| A project with no deadline and two undated jobs has no row, and both jobs are in `undated` | Always push the project's row |
| `upcomingWeeks`, today a Wednesday: a deadline of the Monday just passed is in week 0, one of next Monday in week 1, and every `start` is a Monday; a step of a closed job and a waiting job are out | Start the first week today |
| `stalledJobs`: in progress, last worked 5 working days ago → listed with 5; 4 → not; never worked, started 6 ago → listed with `neverWorked`; no start and no work → not; «Da fare» → never | `>` for `>=` |
| `typicalDurations`, jobs given in the order 21, 3, 8, 5, 5 → shortest 3, median 5, longest 21, cases 5; four → `enough: false`; two → absent; an even count rounds the mean of the middle two; a closed job without a start is not a case | Median of the unsorted list |

`test:verdicts`:

| Check | Mutation |
|---|---|
| `readJobs`: a fixture in which rules 2 to 7 all hold gives rule 2; taking away the cause of each gives the next, down to 8 | Swap rules 2 and 6 |
| Late by a Friday, read on Saturday: the detail ends «scaduto venerdì», with no zero | Print `workdaysBetween` |
| A project late with every open job waiting: rule 3, `warn` | Always `bad` |
| Two weeks with three deadlines each: the nearer is named; one job open, one stalled: the singulars | `>=` when looking for the fullest |
| No job at all: `isSparse`, neutral; all closed: good | Drop the sparse branch |
| `describeJobRow`: every form of § 4.2; a day of another year carries it; «dall'8»; a waiting job past its deadline has no count | Print `describeDue` for `"warn"` too |

## 7. Verification

**Before** (on the merge of the spec implemented before this one): the header on `/`; `/timeline` —
Verdetto light, 1440 and 390.

**After**: the header with seven links at 1440, 768 and 390 in the four worlds, light; `/timeline`;
`/over-time` on the three accounts below — in full in Verdetto, light and dark at 1440, light at
390; its first viewport on the twelve jobs in Erg, Fucina and Parsec, light and dark, 1440.

1. **The seed** (07 § 9) with `SEED_PROJECTS=1`, clock on the day of the seeding.
2. **Twelve jobs**, a second account, planted with the client SDK under its own credentials. W is the
   first Wednesday from the day of the session on, and the clock (`orologio`) is set to it; offsets
   are calendar days.

   | Job | Status | Dates | For |
   |---|---|---|---|
   | 1, in project A (no deadline) | In corso | W−20 → due W+60; note on W−1 | cut by both edges |
   | 2, in project A | Da fare | due W+12 | tick |
   | 3 | In corso | from W−15; note on W−7 | open end; «Senza tracce», 5 |
   | 4 | Da fare | none | «Senza date» |
   | 5 | In corso | W−16 → due W−5; note on W−1 | late by 3 working days |
   | 6, in project B (due W−1) | In attesa since W−6 | W−14 → due W−2 | hollow, amber; so is B |
   | 7 | Da fare | W+5 → due W+16 | a bar still to come |
   | 8, 9 | Fatto | W−9 → W−5; W−14 → W−12 | closed, on the line; 5 and 3 days |
   | 10, 11, 12 | Fatto | W−21 → W−15; W−35 → W−26; W−58 → W−30 | off the line; 5, 8 and 21 days |

   8 to 12 carry `#preventivo` (3 to 21, usually 5, five cases); 8, 9 and 10 also `#stampa` (three
   cases: too few).
3. **An account with no job.**

One capture per rule of the verdict, on the second account, each change written with the client SDK
and added to those before:

- as planted → rule 2, one job late;
- 5 due W+14 → rule 3, one project, `warn`;
- B due W+20, and a step of 1 due W−1 → rule 4;
- that step closed → rule 5, job 6;
- 6 due W+21 with «Risentire il» W+14 → rule 6, the week of W+12 with 3, the next one empty;
- 5 due W+8 → rule 7, job 3;
- a note on 3 on W → rule 8, 7 open;
- every job closed → rule 1.

And one from the planted state, with 5 due W+2 and the clock on the Saturday W+3: «scaduto venerdì».

| Phase | Expected |
|---|---|
| A | Every other route unchanged but for the nav |
| B, D, E | No object: reads only. The demo account opens the page and sees no sentence that asks it to write |
| C | C2 to C8 on the twelve jobs, each row checked against its job's dates in the emulator; C4 against the project's page; C10, C11 |
| F | Look: the captures; an overflow probe at 390, 767, 768 and 1024; a job with a 500-character title. Use: Tab along the line, one stop per row, each announced with its dates; a title opens its job; the nav scrolls at 390 and does not at 768 and 1024, in the four worlds. Read: the verdict's figure, each week's count, each «senza tracce» and each usual duration **recomputed by hand** from the documents and a calendar; an agent that has not read this spec is shown the line and asked which job is late, which is waiting and which has no deadline. Finish reviewer with DESIGN.md |
| G | Emulators and `next dev` stopped by PID; the planted accounts removed |

Impact on who uses the app: a seventh link; «Timeline» is called «Registro»; «Cattura» moves to the
end of the nav.

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». No rules change. On the live site most jobs have no dates on the first day:
the line fills as jobs are started and closed.

## 9. Documentation

- **DESIGN.md**: Navigation (seven links, and «the same seven links» under Layout); a component «Job
  line» — the grid, the bar and the tick, the four tones, the edge dates, the list below 768px;
  Layout: «Nel tempo» among the 6xl screens, «Registro» for «Timeline» among the reading screens, and
  768px as a second breakpoint, for this line alone.
- **`.impeccable/design.json`**: the documenter adds «Job line» and the 768px breakpoint, and gives
  Navigation its seven links (description and `html`); the containers' purposes say Nel tempo and
  Registro.
- **PRODUCT.md**: Capabilities — jobs against time, upcoming weeks, jobs without traces, usual
  durations, each with its threshold and the sentence that nothing is predicted.
- **`doc/guide/tempo.md`**: A75–A79 and A154–A158b in their own words, the thresholds as the named
  constants of `src/lib/jobs.ts`; that a usual duration includes the days spent waiting; that a
  project's row is read from its course.
- **AGENTS.md**: Code organization (`over-time/page.tsx`, `jobs`, `JobLine`; `timeline` described as
  the register); Commands gains `test:jobs`.
- **WORKFLOW.md § 3**: the pages list gains `/over-time`, the `npm test` row gains `test:jobs`.
- **CLAUDE.md**: Main modules (`src/lib/jobs.ts`), Tests, «Latest».
- **README.md**: the bullet «Timeline, Report, Insights» becomes «Nel tempo, Registro, Report,
  Insights» with a clause on the line; Structure gains `over-time/`, `JobLine.tsx` and `jobs.ts`; the
  test commands gain `test:jobs`.
- **SETUP.md § 7.4**: «Timeline, Report and Insights» becomes «Registro, Report and Insights».
- **Draft Release Temp.md** → New Features: the page Nel tempo. Improvements: Timeline is now called
  Registro. Its line on a past Timeline fix stays: it is history.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Dragging a bar to move a deadline | Not planned: a deadline moves with a reason, by the dialog or by Cattura |
| A window that scrolls or zooms; a header that stays in view on a long list | Not planned in this series: A75; each row carries its dates in words |
| Steps on the line | Not planned: the course of a job's steps is on its page (15) |
| Usual durations without the jobs born of a routine | 18, which excludes its own |
| Dependencies between jobs | Not planned: for one person it is upkeep of a plan in place of the work |
| A predicted end date | Not planned: D12 |

---

`/implementa doc/spec/compagno/16-jobs-line.md` · Fable · medium · L · a new page whose centre is a
drawing, on a pure module held by tests.
