# 15 · «Andamento»: how a job went, drawn

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 01 (K2, K3), 06 (K10), 07 (K5–K7: `dueMoves`, `waitingStretches`), 14
> (`ProjectCourse`, a project's `changes`) merged. Unblocks: nothing.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 07–14.

The owner, while this series was being planned: «mi piacerebbe vedere una specie di grafico con i
punti collegati, un qualcosa che mostri nel tempo il progetto o il task con i sottotask come è
andato, in quanto si è chiuso».

Since spec 07 the data exists — each step's `closedOn`, each deadline move, each stretch spent
waiting (`src/lib/facts.ts`) — and it is shown only as sentences and as the list «Storia» on the
task page. Nothing draws it. The app draws four things, all on Insights, all bars: the calendar's
days, the priorities, the tags, the months (`src/app/insights/page.tsx:337, 429, 474, 636`).

He chose the form from three sketches, kept in
[`assets/progress-sketches.svg`](./assets/progress-sketches.svg) (D17): a stepped line of the steps closed over time, with
the deadlines, the waits and the moves marked on its axis; under it, bars per step, when there
are enough dated steps to fill it.

## 2. Goal and criteria

A section «Andamento» on the task page and on the project page: a sentence with what the verdict
above has not said, a stepped line, and bars under it.

| # | Criterion | Proof |
|---|---|---|
| C1 | The line rises by one at each item's closure, on the day of its last closure; flat stretches are days with none; it starts at the count of items closed before dates were kept and stops at the last day anything is known about, never in the future | `test:progress` on `buildProgress` |
| C2 | The dashed line is the number of items, of those that still exist, that were there on each day: it steps up on the day one was added, stops where the line stops, and is never below it | `test:progress` |
| C3 | The current deadline is a vertical rule with its name and date; each earlier deadline is a lighter dashed rule; a stretch «In attesa» is a hatched band, told apart from a weekend at a glance; all inside the plot, on the one time axis | `test:progress`; captures; the reader of phase F |
| C4 | Under the line, a bar per item from its start to its close (hollow, to the last known day, when open), on the same axis, its title above it in full, shown when at least four items have a start date; at most twelve, then «e altri *n*» | `test:progress`; capture with 3 and with 14 started steps |
| C5 | With fewer than two dated closures there is no chart: an open job says what the drawing starts from and how many it has; a closed one has no section | `test:progress` returns `null`; `test:verdicts` on `readProgressStart`; captures |
| C6 | The sentence says only what the verdict of the same page does not: how far from the deadline it closed, how many working days since the start while it is open, how many items were closed before dates were kept. Every number in it can be read off the chart | `test:verdicts` on `readProgress`; the artifact's hand count |
| C7 | Every point and every bar is reached from the keyboard and says what it is to a screen reader; tables with the same data sit behind «Vedi i dati» | Script: Tab enters the points once and the bars once, the arrows visit each; the names are read from the browser's accessibility tree, not from the attribute; the tables hold one row per item, deadline and wait |
| C8 | Hovering or focusing a point shows the item's title and its date; nothing else on the chart moves | Script |
| C9 | The chart holds in the four worlds, both modes, and at 390px, where the plot is as tall as on a desktop (260px) and the text is 12px | Captures; the script measures the rendered height and text |
| C10 | The same chart works for a project, with its tasks as the items and its own deadline moves | `test:progress`; capture of a project page |
| C11 | Colour means judgement only: the line and the bars are ink; a deadline rule is red when it was missed, amber when it is today or when it passed while the job is «In attesa» | `test:progress` on `dueTone` and the source check on the component; captures |

What the owner must see in the artifact: a closed job with eight steps, a week waiting and a moved
deadline; an open one; a job with three steps (no bars); one with one dated closure (the
sentence); a project; each beside the three sketches he chose from.

## 3. Decisions

**The owner's** (2026-12-25): D17 form A with the facts on its axis, and C below when the job has
enough dated steps · D10 working days in every count · D12 no predicted date: the chart shows what
happened and what is promised, never a projection · D8 a record marked «era un errore» is not a
move · D15 a waiting job past its deadline is amber, not red · D46 a step that leaves «Da fare»
gives its task a start date · D49 a project's deadline moves are kept: its chart draws them · D51
the app's word is «task».

**Adopted, reversible:**

- **A70 · The time axis is the calendar.** Counts are in working days (D10), but a drawing of time
  that skipped weekends would show a Friday and a Monday as neighbours; weekends are a faint
  `sunken` band instead.
- **A71 · Items closed before dates were kept are a baseline**, not points: the line starts above
  zero and the sentence says how many.
- **A72 · No library.** Inline SVG, sized by `viewBox`, drawn from a pure series; the app has
  no chart dependency and this is not the reason to add one.
- **A73 · Four started items for the bars, two dated closures for the line.** Below that the
  picture would be a decoration.
- **A74 · The chart is not on Oggi and not in the task list**: it belongs to one job's page.
- **A148 · A closed job without two dated closures has no section.** An invitation to close steps
  is false on a job that has none left. An open one reads a fact, not a promise.
- **A149 · «Andamento» runs the full width of the page, under the description and before the
  steps**: the conclusion comes before the work.
- **A150 · A bar's title stands above its bar, in full**, so that the bars and the line share one
  axis at every width.
- **A151 · A wait is hatched** (`line-strong` diagonals on `sunken`), a weekend is plain `sunken`.
- **A152 · The sentence never repeats the verdict's paragraph.** Duration, moves and days waiting
  are already said there.
- **A153 · The dashed line is called «in tutto»**: it counts the closed items too.
- **A153a · Only a current deadline has a past.** A job whose deadline was taken away shows no
  deadline rule; a deadline that came back to an earlier day is drawn once, as the current one.
  «Storia» keeps every move.
- **A153b · Every step at every level is an item**, as in the verdict's «*n* di *m* step chiusi»: a
  parent closed with its last child is a second closure on that day.
- **A153c · The points are one Tab stop and the bars another**; the arrows move inside. Fifty
  steps would otherwise be sixty-two stops before the rest of the page.
- **A153d · The chart is at most 720px wide**, and 480px in its narrow form: stretched to the page
  its text would outgrow the page's own.

## 4. The solution

### 4.1 `src/lib/progress.ts` (new, pure)

```ts
/**
 * The course of a job as a series a chart can draw: closures over time, how much there was to
 * close, what was promised, and when it was waiting; and the scale that places days on it.
 *
 * It draws only what is recorded. An item closed before the app kept closing dates is counted in
 * the baseline and never placed on a day nobody wrote down, and nothing is drawn after the last
 * recorded day except a deadline.
 */
import { dayKeyToLocalDate, daysBetweenKeys, type DayKey } from "./dates";
import { dueMoves, waitingStretches } from "./facts";
import type { Change } from "./types";
import { isWorkday, shiftDay } from "./workdays";

export type ProgressItem = {
  id: string;
  title: string;
  /** The local day it was created. */
  addedOn: DayKey;
  startedOn?: DayKey;
  closedOn?: DayKey;
  done: boolean;
};

/** What the chart needs to know of the task or the project itself. */
export type ProgressCourse = {
  /** Its state is done, whether or not the day is known. */
  closed: boolean;
  /** It is «In attesa»; a project is when every open task of it is. */
  waiting: boolean;
  startedOn?: DayKey;
  closedOn?: DayKey;
  dueDate?: DayKey;
};

export type DueTone = "ink" | "warn" | "bad";

export type ProgressBar = { item: ProgressItem; from: DayKey; to: DayKey; open: boolean };

export type Progress = {
  from: DayKey;
  to: DayKey;
  /** The last day anything is known about. Both lines stop here; only deadlines go beyond. */
  end: DayKey;
  closed: boolean;
  /** Items done with no closing date: where the line starts. */
  baseline: number;
  /** One per dated closure, in order. `closed` includes the baseline; `total` is that day's. */
  points: Array<{ day: DayKey; closed: number; total: number; item: ProgressItem }>;
  /** How many items existed from each day on. The first entry is at `from`. */
  scope: Array<{ day: DayKey; total: number }>;
  dueNow?: DayKey;
  dueTone: DueTone;
  /** The deadline first promised, when it is not the current one. */
  dueFirst?: DayKey;
  /** Every other day that was the deadline, in the order promised, `dueFirst` included. */
  dueBefore: DayKey[];
  waits: Array<{ from: DayKey; to: DayKey; open: boolean }>;
  /** Earliest start first, at most `MAX_BARS`; empty when fewer than `MIN_BARS` have a start. */
  bars: ProgressBar[];
  /** Started items left out by `MAX_BARS`. */
  moreBars: number;
  /** Every item, for the table: by start, those never started last. */
  items: ProgressItem[];
};

export const MIN_DATED_CLOSURES = 2;
export const MIN_BARS = 4;
export const MAX_BARS = 12;

const sorted = (days: Array<DayKey | undefined>): DayKey[] =>
  days.filter((day): day is DayKey => Boolean(day)).sort();
const earliest = (days: Array<DayKey | undefined>): DayKey => sorted(days)[0];
const latest = (days: Array<DayKey | undefined>): DayKey => sorted(days).at(-1) as DayKey;

const byTitle = (a: ProgressItem, b: ProgressItem) =>
  a.title.localeCompare(b.title) || a.id.localeCompare(b.id);

/** Closures with a day, in order. Two on one day go by title: which came first is not recorded. */
export const datedClosures = (items: ProgressItem[]): ProgressItem[] =>
  items
    .filter((item) => item.closedOn)
    .sort((a, b) => (a.closedOn as DayKey).localeCompare(b.closedOn as DayKey) || byTitle(a, b));

/** Red when the deadline was missed, amber when it is today or passed while waiting for someone. */
const readDueTone = (course: ProgressCourse, today: DayKey): DueTone => {
  if (!course.dueDate) return "ink";
  if (course.closed) return course.closedOn && course.closedOn > course.dueDate ? "bad" : "ink";
  if (course.dueDate > today) return "ink";
  return course.dueDate === today || course.waiting ? "warn" : "bad";
};

/**
 * @param changes - The records of the task itself (not of its steps), or of the project itself.
 * @returns null when there are fewer than two dated closures: nothing to connect.
 */
export const buildProgress = (
  items: ProgressItem[],
  course: ProgressCourse,
  changes: Change[],
  today: DayKey,
): Progress | null => {
  const dated = datedClosures(items);
  if (dated.length < MIN_DATED_CLOSURES) return null;

  const end = latest([course.closed ? course.closedOn : today, dated.at(-1)?.closedOn]);

  const moves = course.dueDate ? dueMoves(changes) : [];
  const dueBefore = moves
    .map((move) => move.from)
    .filter((day, index, all) => day !== course.dueDate && all.indexOf(day) === index);
  const dueFirst = moves[0]?.from === course.dueDate ? undefined : moves[0]?.from;

  // A stretch closed by a day stated in the past can end before it began: it is not drawn.
  const waits = waitingStretches(changes, today).filter((wait) => wait.from <= wait.to);

  const byStart = [...items].sort(
    (a, b) => (a.startedOn ?? "9999").localeCompare(b.startedOn ?? "9999") || byTitle(a, b),
  );
  // An item done on an unknown day has no end to draw a bar to.
  const started: ProgressBar[] = byStart
    .filter((item) => item.startedOn && (item.closedOn || !item.done))
    .map((item) => ({
      item,
      from: item.startedOn as DayKey,
      to: latest([item.startedOn, item.closedOn ?? end]),
      open: !item.closedOn,
    }));

  const from = earliest([
    course.startedOn,
    dated[0].closedOn,
    course.dueDate,
    ...dueBefore,
    ...started.map((bar) => bar.from),
    ...waits.map((wait) => wait.from),
  ]);
  const to = latest([
    end,
    course.dueDate,
    ...dueBefore,
    ...started.map((bar) => bar.to),
    ...waits.map((wait) => wait.to),
  ]);

  const baseline = items.filter((item) => item.done && !item.closedOn).length;

  // An item exists from its first trace: one created on Wednesday and said to be finished on
  // Monday was there on Monday. One of the baseline was there before anything drawn here.
  const existsFrom = (item: ProgressItem): DayKey =>
    item.done && !item.closedOn
      ? from
      : earliest([item.addedOn, item.startedOn, item.closedOn, end]);
  const totalOn = (day: DayKey) => items.filter((item) => existsFrom(item) <= day).length;
  const scope = [from, ...sorted(items.map(existsFrom)).filter((day) => day > from)]
    .filter((day, index, all) => all.indexOf(day) === index)
    .map((day) => ({ day, total: totalOn(day) }));

  const points = dated.map((item, index) => ({
    day: item.closedOn as DayKey,
    closed: baseline + index + 1,
    total: totalOn(item.closedOn as DayKey),
    item,
  }));

  const enoughBars = started.length >= MIN_BARS;
  return {
    from,
    to,
    end,
    closed: course.closed,
    baseline,
    points,
    scope,
    dueNow: course.dueDate,
    dueTone: readDueTone(course, today),
    dueFirst,
    dueBefore,
    waits,
    bars: enoughBars ? started.slice(0, MAX_BARS) : [],
    moreBars: enoughBars ? Math.max(0, started.length - MAX_BARS) : 0,
    items: byStart,
  };
};

/**
 * Days on a line of `width` units from `left`. A day is a slot, not an instant: a job begun and
 * finished today still has one day to stand on.
 */
export type DayScale = {
  /** The width of one day. */
  slot: number;
  centre: (day: DayKey) => number;
  /** From the start of one day to the end of another, at least 4 units wide, inside the plot. */
  span: (from: DayKey, to: DayKey) => { x: number; width: number };
};

const MIN_SPAN = 4;

export const dayScale = (from: DayKey, to: DayKey, left: number, width: number): DayScale => {
  const slot = width / (daysBetweenKeys(from, to) + 1);
  const start = (day: DayKey) => left + daysBetweenKeys(from, day) * slot;
  return {
    slot,
    centre: (day) => start(day) + slot / 2,
    span: (first, last) => {
      const wide = Math.max(MIN_SPAN, start(last) + slot - start(first));
      return { x: Math.min(start(first), left + width - wide), width: wide };
    },
  };
};

/** Stretches of days off inside the window. None when a day is under 4 units: they would be a haze. */
export const weekendBands = (
  from: DayKey,
  to: DayKey,
  scale: DayScale,
): Array<{ from: DayKey; to: DayKey }> => {
  const bands: Array<{ from: DayKey; to: DayKey }> = [];
  if (scale.slot < 4) return bands;
  for (let day = from; day <= to; day = shiftDay(day, 1)) {
    if (isWorkday(day)) continue;
    const last = bands.at(-1);
    if (last && shiftDay(last.to, 1) === day) last.to = day;
    else bands.push({ from: day, to: day });
  }
  return bands;
};

/**
 * The Mondays named on the axis between its first and last day: at most four, evenly spaced, clear
 * of the two dates at the ends (which carry the year when it changes) and of each other.
 */
export const axisMondays = (from: DayKey, to: DayKey, scale: DayScale): DayKey[] => {
  const clear = from.slice(0, 4) === to.slice(0, 4) ? 72 : 104;
  const whole = scale.span(from, to);
  const mondays: DayKey[] = [];
  for (let day = from; day <= to; day = shiftDay(day, 1)) {
    const x = scale.centre(day);
    const isClear = x - whole.x >= clear && whole.x + whole.width - x >= clear;
    if (isClear && dayKeyToLocalDate(day).getDay() === 1) mondays.push(day);
  }
  let every = 1;
  while (Math.ceil(mondays.length / every) > 4 || 7 * every * scale.slot < 60) every += 1;
  return mondays.filter((_, index) => index % every === 0);
};
```

Callers build the `ProgressItem`s and the `ProgressCourse`, and pass the records of the thing
itself:

| | Task | Project |
|---|---|---|
| Items | its steps, at every level: `addedOn = instantDayKey(step.createdAt)`, `done = step.status === "done"` | its tasks, the same way. A task counts from the day it was created: when it entered the project is not recorded |
| `closed` | `task.status === "done"` | `course.state === "done"` |
| `waiting` | `task.status === "blocked"` | `course.waiting > 0 && course.waiting === course.total - course.closed` |
| `startedOn`, `closedOn` | the task's | `readProjectCourse`'s |
| `dueDate` | the task's | the `Project`'s: `ProjectCourse` does not carry it |
| `changes` | those with this `taskId` and no `stepId` | those with this `projectId`: deadline moves only, so a project has no waits |

A step reopened and closed again keeps one point, on its last closure; a deleted step leaves the
whole drawing, its past included: both follow from what the documents hold. A step's own «In
attesa» is not drawn: its bar runs through it.

### 4.2 The sentence (`src/lib/verdicts.ts`)

```ts
/**
 * What the chart adds to the verdict of its page. The verdict has already said the duration, the
 * moves and the days waiting; repeating them here would be the same paragraph twice.
 */
export const readProgress = (
  progress: Progress,
  course: ProgressCourse,
  noun: "step" | "task",
  today: DayKey,
): Run[] => {
  const detail: Run[] = [];
  const { closedOn, dueDate, startedOn } = course;

  if (course.closed && closedOn && dueDate) {
    // Which side of the deadline is the calendar's to say; only the distance is in working days.
    const late = closedOn > dueDate;
    const distance = Math.abs(workdaysBetween(dueDate, closedOn));
    const side = late ? "dopo la scadenza" : "prima della scadenza";
    const tone = late ? "bad" : undefined;
    if (closedOn === dueDate) {
      detail.push(text("Chiuso il giorno della scadenza. "));
    } else if (distance === 0) {
      const weekday = formatDayKey(dueDate, { weekday: "long" });
      detail.push(text(`Chiuso ${side} di `), emphasis(weekday, tone), text(". "));
    } else {
      detail.push(text("Chiuso "));
      detail.push(...countRuns(distance, "giorno lavorativo", "giorni lavorativi", tone));
      detail.push(text(` ${side}. `));
    }
  }

  if (!course.closed && startedOn) {
    const elapsed = workdaysSpan(startedOn, today);
    if (elapsed > 0) {
      detail.push(...countRuns(elapsed, "giorno lavorativo", "giorni lavorativi"));
      detail.push(text(" dall'inizio. "));
    }
  }

  if (progress.baseline > 0) {
    detail.push(...countRuns(progress.baseline, `${noun} era già chiuso`, `${noun} erano già chiusi`));
    detail.push(text(" quando l'app ha cominciato a tenere le date."));
  }
  return detail;
};

/** Said in place of the chart while an open job has fewer than two dated closures. */
export const readProgressStart = (dated: number, noun: "step" | "task"): Run[] => [
  text("Il disegno comincia con due "),
  text(`${noun} chiusi da quando l'app tiene le date: finora `),
  figure(String(dated)),
  text("."),
];
```

An empty list renders no paragraph: a job closed with no deadline has nothing to add to its
verdict.

### 4.3 `src/components/ProgressChart.tsx` (new)

```ts
type ProgressChartProps = {
  /** The task's or the project's own title: it names the chart. */
  title: string;
  progress: Progress;
  /** What `readProgress` says; empty when it has nothing to add. */
  sentence: Run[];
  noun: "step" | "task";
};
```

It renders the sentence, the plot, the bars and «Vedi i dati», in this order. The sentence is
`max-w-measure font-prose text-prose text-ink-muted`, its runs drawn by `Runs`, the component
`src/components/Verdict.tsx` exports since spec 07 for a `Run[]` outside a verdict.

**The plot** is one `<svg>` with `width="100%"`, in a box of its own with `position: relative`,
inside a `<figure>`:

| | Wide, from 768px | Narrow, below 768px |
|---|---|---|
| `viewBox` | `0 0 720 260` | `0 0 342 260` |
| The figure's maximum width | 720px | 480px |
| Margins: left, right, top, bottom | 36, 96, 44, 44 | 32, 96, 44, 44 |
| Text | 11 units | 12 units |

The narrow form is chosen with `useSyncExternalStore` on `matchMedia("(max-width: 767px)")`, the
server's answer being the wide one. At 390px the page gives the figure 342px: one unit is one
pixel, and the plot is as tall as on a desktop.

`dayScale(from, to, left, width)` gives every `x`; `y(count)` is linear from 0 to the last
`total` of `scope`. The `<svg>` has `role="group"`, `aria-label` «Andamento di *title*» and, when
there is a sentence, `aria-describedby` on its paragraph. It has no `<title>`: a browser shows
that as a tooltip over the points' panel. Every layer but the points is inside one
`<g aria-hidden="true">`: the tables say it in words.

Drawn back to front, every colour a token through `var(--…)`:

| Layer | Geometry | Paint |
|---|---|---|
| Weekends | a rect per band of `weekendBands`, `span` wide, the plot's full height | `sunken` |
| Waits | a rect per wait, `span` wide, full height | a `<pattern>` of 6 units: `sunken`, with a 1px `line-strong` diagonal at 45°; its id from `useId()` without the colons |
| Baseline | the bottom rule of the plot | `line-strong`, 1px |
| Scope | a stepped path: from the start of `from`'s slot, up at the start of each entry's slot, then level to the end of `end`'s slot | `ink-muted`, 1.5px, dash `6 4` |
| Earlier deadlines | a vertical line at the centre of each day of `dueBefore` | `line-strong`, 1px, dash `6 4` |
| Deadline | a vertical line at the centre of `dueNow` | `var(--ink)`, `var(--warn)` or `var(--bad)` by `dueTone`, 1.5px |
| Line | a stepped path: from the start of `from`'s slot at `baseline`, level to the centre of each point's day, up to its count; then level to the end of `end`'s slot | `ink`, 2px, round joins |
| Points | a circle at the centre of each point's day, r 4.5, with a 2px ring in `ground`; the last one r 5.5 when `closed`; over each, a transparent circle r 12 that takes the pointer | `ink` |

The words and the figures of the plot:

| Text | Place |
|---|---|
| «prima scadenza», when `dueFirst` is there | upper row above the plot, baseline 24 units over it, on the rule of `dueFirst` |
| «scadenza» and its date | lower row, baseline 8 units over the plot, in the rule's colour |
| *n* «chiusi» (never fewer than two) | 8 units right of the line's end, baseline 12 units under its level |
| *n* «in tutto» | 8 units right of the dashed line's end, baseline 5 units over its level |
| `0` and the top total | left of the plot, `end`-anchored 8 units before it |
| the first day, the last day, `axisMondays` between them | baseline 16 units under the plot; the first `start`-anchored at the plot's left edge, the last `end`-anchored at its right edge, the Mondays centred. One label when the two days are the same |
| «in attesa» | baseline 32 units under the plot, centred on its band and kept inside the plot; a band whose centre is under 72 units from the last named one is not named |

The two deadline labels have a row each, so they never meet. Each starts at its rule when the rule
is in the left half of the plot and ends at it when it is in the right half. The two line names
stand one over and one under their levels, so they are apart also when the counts are equal; they
carry a 3px `ground` outline (`paint-order: stroke`), because a deadline to come can pass behind
them.

Words take `var(--font-label)`, `ink-muted` («scadenza» its rule's colour), no capitals and no
added tracking. In Erg that face is a hairline, and the stroke that thickens small labels on a
screen of ordinary density reaches only `cs-label` and `cs-control` and is a `-webkit-text-stroke`,
which does nothing to SVG text: look at the chart's words in Erg at device scale 1 and, if they
fade, give them an SVG `stroke` in their own colour inside the same `max-resolution: 1.5dppx`
query (`doc/guide/temi.md`, «A costume»); dates and counts take the class `font-mono`, in the same colour as their word.
A date is `formatDayKey(day, { day: "numeric", month: "short" })`; the first and the last day gain
the year when their years differ.

No vertical gridlines, no horizontal ones, no legend. Nothing is animated, so reduced motion has
nothing to switch off.

**Points.** Each is a `<g role="img">` with `aria-label` «*title*, chiuso il *date*: *k* di *n*»
(`closed` and `total` of that day). One of them has `tabIndex={0}` and the others `-1`: the last
one visited, the first at the start; ← and → move to the one before and after, Home and End to the
ends. Focus draws a circle r 9, 2px, `var(--focus)`, around the point when it matches
`:focus-visible`; the group carries `style={{ outline: "none" }}`, so the ring does not depend on
how a browser outlines an SVG shape. Focus and hover show a small panel: `panel` fill, 1px `line`,
no shadow, 16rem at most, the title in Literata (`text-small`, `line-clamp-3`) and the date in
mono (`text-tiny`). It is HTML placed over the SVG in percent of the plot's box, 12px above the
point, or 12px under it when the point is in the upper half of the plot, and kept inside the box's
sides; it takes no pointer. Escape hides it until the next focus or hover.

**Bars**, when `progress.bars` is not empty: a `<ul data-cs="rows">` with a `border-t border-line`
under the plot, in the same figure. One `<li>` per bar: the item's title in Literata 13px
(`text-small`, `ink`), in full, wrapping, with the plot's margins as percentages of the width;
then an `<svg>` 10 units tall with the plot's own `viewBox` width, so the same `dayScale` places
its rect. Closed: `ink`. Open: no fill, 1.5px `ink` stroke inside the 10 units, dash `3 3`. The
`<li>` is what takes the focus, with the global ring; the bars are one Tab stop, ↑ and ↓ move
between them, Home and End go to the ends. Its rect's `<svg>` has `role="img"` and `aria-label`
«dal *d* al *d*, *n* giorni lavorativi» («1 giorno lavorativo»; `workdaysSpan`, at least 1) or
«dal *d*, ancora aperto». After the last, when `moreBars > 0`: «e altri *n*», or «e un altro».

**«Vedi i dati»**: a native `<details>` under the figure, its summary `cs-control`, with two
`<table>`s in a box that scrolls sideways (`overflow-x-auto`, `tabIndex={0}`, `role="region"`,
`aria-label` «Dati di *title*»). Headings are `cs-label`, titles Literata, dates mono with the
year.

- One row per entry of `progress.items`: «Step» or «Task», «Aggiunto», «Iniziato», «Chiuso». A
  closure with no day reads «senza data»; an empty cell is «—» with an `sr-only` «nessuna data».
- Then «Voce» and «Quando», when there is a deadline or a wait: «prima scadenza», «scadenza
  precedente» for the rest of `dueBefore`, «scadenza», each with its day; «in attesa» with «dal
  *d* al *d*», or «dal *d*, ancora in attesa».

### 4.4 Where it is rendered

Both pages carry `<section aria-labelledby="titolo-andamento" data-cs="section">`, `mt-12`, full
width, with an `<h2 id="titolo-andamento">` «Andamento» in `cs-label text-ink-muted` over a
`border-b border-line pb-3`, like its neighbours.

- `src/app/tasks/[id]/page.tsx`: under the description and before the grid that holds «Step»
  beside «Work log», when the task has at least two steps. «Storia» stays after that grid.
- `src/app/projects/[id]/page.tsx`: under the description and before the list of its tasks, when
  the project has at least two tasks.

`buildProgress` null and the job open → the paragraph of `readProgressStart(datedClosures(items).length,
noun)`: «Il disegno comincia con due step chiusi da quando l'app tiene le date: finora *k*.» («due
task chiusi» on a project). Null and the job closed → no section.

## 5. Constraints and traps

- **The No-Ramp Rule and «Colour means judgement»** (DESIGN.md): magnitude is height and length;
  the only colours are the deadline's red or amber, under the rule of C11. The world's `--accent`
  is not used. The verdict of the page and the rule never disagree: both call a waiting job past
  its deadline amber.
- **«Never sort a flat step list by `order`»**: the bars are ordered by start date, the points by
  closing date, ties by title; no `order` is read.
- **«Never format a due date with `new Date(iso).toLocaleDateString()`»**: every label goes
  through `formatDayKey`.
- **A day is a slot, not a point**: with `x` linear in the distance from `from`, a job begun and
  finished today divides zero by zero, and a step done in a day has a bar of no width. Every `x`
  comes from `dayScale`.
- **Moves and waits are read by `facts.ts`** (`dueMoves`, `waitingStretches`), never by a loop of
  this module: a second reading would bring a mistyped deadline back on the chart.
- **`role="img"` hides what is inside it** from assistive technology: it goes on a point, never on
  the `<svg>` that holds the points.
- **A reference line's dash (`6 4`) is reserved** for the scope and the earlier deadlines; an open
  bar uses `3 3`, so the two are never confused.
- **Inline SVG and tokens**: `fill="var(--ink)"` works on SVG attributes in every browser the app
  supports; do not read colours with `getComputedStyle` (it returns `lab()`, see
  `doc/guide/temi.md`).
- **K3**: a word is never `font-mono`, a date or a count always is, also inside one label
  («scadenza» and its date are two `<tspan>`s).
- **`fullPage` captures fabricate artifacts** (AGENTS.md): frame the section with `inquadra`.
- **Thin data is the normal state** (PRODUCT.md): the day this ships no job has two dated
  closures; C5's sentence is what most open jobs will show for the first weeks, and it must read
  as a fact, not as an empty box.

## 6. Tests

New suite `npm run test:progress` → `tests/progress.test.mts` (with `register-hooks`), in
`npm test` after `test:projects`. January 2026 starts on a Thursday; «today» is Wednesday the 14th
where a row does not say otherwise.

| Check | Mutation |
|---|---|
| One dated closure → null; two → a series | Lower the threshold to 1 |
| Four items, two done without a date, one of them created on the 12th; closures on the 7th and 9th → `baseline` 2, the first point's `closed` is 3, `scope` is one entry of 4 | Start `closed` at 0; let an undated item exist from `addedOn` |
| Points are in closing order whatever the input order; two on the same day are both there, by title | Deduplicate by day |
| Six items present at the start, two added on the 12th → `[{from, 6}, {the 12th, 8}]` | Push one entry per item |
| An item created on the 7th and closed on the 6th counts from the 6th; one created after a job closed in the past counts from `end`; no point has `closed` above `total` | Use `addedOn` alone |
| Open, due on the 30th → `to` is the 30th, `end` is today | Put `dueDate` in `end` |
| Closed on the 9th with a step closed on the 14th → `end` is the 14th; a step started on the 12th and still open ends its bar on the 12th, inside `[from, to]` | Drop the last closure from `end`; end the bar at `end` without `latest` |
| Due on the 5th, started on the 12th → `from` is the 5th | Leave `dueDate` out of `from` |
| Deadline 15 → 25 marked as an error, then 25 → 20 → `dueBefore` is the 15th alone, `to` is the 20th; 15 → 20 → 15 → `dueBefore` is the 20th and `dueFirst` is absent; no current deadline → `dueBefore` empty | Read the unmarked records without `dueMoves`; keep a day equal to `dueDate` |
| Waiting from the 5th to the 8th, then from the 12th and still open → two waits, the second to today and `open`; waiting from the 12th and closed on the 9th → none | Drop the `from <= to` filter |
| `dueTone`: closed after → `bad`, closed on the day → `ink`, closed on an unknown day → `ink`; open and past → `bad`, open, past and waiting → `warn`, today → `warn`, ahead → `ink` | Drop `course.waiting` |
| Bars: 3 started → none, 4 → four, 14 → twelve and `moreBars` 2; an item done on an unknown day has no bar; earliest start first; `items` holds all | `MIN_BARS` 3; `MAX_BARS` 14; keep the undated one |
| `dayScale`: everything on one day → every centre and span finite and inside the plot, on both plot widths; a one-day span in a window of a year is 4 units wide, also on its last day | Drop the `+ 1`; `MIN_SPAN` 0 |
| `weekendBands`: Monday to the Sunday after → one band of two days; a window that opens on a Sunday starts with a band of one; a year → none | Push a band per day |
| `axisMondays`: 1 January to 10 February on 588 units → 12, 19, 26 January, 2 February; a year → at most four, 60 units apart or more, none within 72 of an end | Drop the `every` loop |
| Source check on `ProgressChart.tsx`: the only colour tokens named, as `var(--…)` or as a class, are `ink`, `ink-muted`, `line`, `line-strong`, `sunken`, `ground`, `panel`, `focus`, and `warn` and `bad` once each, in the map from `DueTone`; no hex, no `oklch(` | Fill the points with `var(--good)` |

`test:verdicts`, on `readProgress`:

| Check | Mutation |
|---|---|
| Due Friday the 9th, closed Tuesday the 13th → «Chiuso 2 giorni lavorativi dopo la scadenza.», the figure `bad` | Count in calendar days (4) |
| Due Friday the 9th, closed Saturday the 10th → «Chiuso dopo la scadenza di venerdì.», `bad`; due Sunday the 11th, closed Friday the 9th → «Chiuso prima della scadenza di domenica.»; closed on the day → «Chiuso il giorno della scadenza.» | Choose «il giorno» when the working days are 0 |
| Due Monday the 12th, closed Friday the 9th → «Chiuso 1 giorno lavorativo prima della scadenza.» | Always the plural |
| Open, started Thursday the 8th → «5 giorni lavorativi dall'inizio.»; with no start, nothing | `workdaysBetween` for `workdaysSpan` (4) |
| Baseline 1 → «1 step era già chiuso…»; 2 on a project → «2 task erano già chiusi…» | Always the plural |
| Closed with no deadline and no baseline → an empty list; no sentence holds the duration, the moves or the days waiting | Push the duration |
| `readProgressStart(0, "step")` and `(1, "task")` read as in 4.4 | Swap the nouns |

The source check of `test:verdicts` (`BARE_DAYS`) on «giorno» and «giorni» covers these files. «il giorno della
scadenza» is among its permitted forms and nothing here needs another.

Browser script: C7, C8, the tables against the emulator's documents, overflow at 390 and of the
plot's labels past the `<svg>`, in the four worlds.

## 7. Verification

**The data.** The seed of spec 07 gives the open job: «Revisione del catalogo», five steps, two
closed with a day, a deadline moved twice. The script plants the rest.

«Catalogo fenicottero» is made by hand in the browser, the page's clock moved to each day
(`page.clock.setFixedTime`), so that its records are the app's own. W1 is the week six weeks
before the current one:

| Day | What is done |
|---|---|
| W1 Mon | The task is created, due W3 Thu, with six steps; step 1 is started; the task goes «In corso» |
| W1 Wed | Steps 1 and 2 are closed; step 3 is started |
| W1 Fri | Step 3 is closed |
| W2 Mon | Step 4 is closed, step 5 started; the task goes «In attesa» |
| W2 Thu | Steps 7 and 8 are added |
| W3 Mon | The task goes back «In corso»; step 5 is closed; the deadline moves to W4 Fri |
| W3 Wed | Step 6 is closed |
| W4 Wed | Step 7 is closed; step 8 is started |
| W5 Tue | Step 8 is closed, and the cascade closes the task |

Expected: the line from 0 to 8 in seven rises, two of them on W1 Wed; the dashed line 6, then 8
from W2 Thu; «prima scadenza» on W3 Thu, a red rule on W4 Fri; one hatched band from W2 Mon to
W3 Mon; eight bars; «Chiuso 2 giorni lavorativi dopo la scadenza.» In the verdict: 22 working days,
one move of 6, 5 waiting.

These are written directly in the emulator, as the seed does, in the shapes of `doc/guide/fatti.md`
and `doc/guide/progetti.md`, with days counted back from today in working days:

| Decoy | Shape | Expected |
|---|---|---|
| «Listino ornitorinco» | open, three steps, two closed 6 and 2 days back | the line, no bars |
| «Fiera pellicano» | open, two steps, one closed yesterday | the sentence, «finora 1» |
| «Archivio tapiro» | open, 17 steps: 14 started, 10 of them closed; 3 done with no day | the line from 3; twelve bars and «e altri 2»; «3 step erano già chiusi…» |
| «Etichette pangolino» | created, two steps started and closed, due, all today; still open | one day on the axis, two points, an amber rule |
| «Reclamo armadillo» | open, two of four steps closed, due 5 days before its start | a red rule inside the plot |
| «Stampa narvalo» | «In attesa» for 4 days, two of three steps closed, due 2 days back | an amber rule, a hatched band to today |
| «Contratto lontra» | closed, three steps done with no day | no section |
| «Trasloco fenicottero» | a project of four tasks, three closed with a day, its deadline moved once | the line of tasks, both deadlines |

**Before** (on the merge of the spec implemented before this one): `/tasks/preventivo-rossi`, the
page of «Revisione del catalogo», the page of «Trasloco fenicottero» — Verdetto light and dark,
1440 and 390.

**After**: the same pages; every planted case in Verdetto light and dark at 1440; «Catalogo
fenicottero», «Listino ornitorinco» and «Archivio tapiro» at 390; the closed job and the project
in Erg, Fucina and Parsec, light and dark, at least the first viewport and the section framed (R4).

| Phase | Expected |
|---|---|
| A | The rest of the task page and the project page unchanged, moved down by the section |
| B, D, E | No object: no route, no rule, no write |
| C | C1 to C6, C10 on the planted jobs, as in the tables above; `/tasks/preventivo-rossi` reads «finora 0» |
| F | Look: every capture, beside the owner's three sketches (`assets/progress-sketches.svg`; their blue is a sketch's colour, not the build's). Use: Tab into the points and the bars in the four worlds, the arrows, Home and End; Escape closes the panel; «Vedi i dati» opens. The ring around a point is seen in Chromium, Firefox and WebKit (`npx playwright install firefox webkit`): expected, one blue circle per focused point; if a browser shows none, its `:focus-visible` does not match a shape, and the circle is drawn at every focus, in all of them. The accessibility tree lists each point by name: if one is missing, the commit stops. Read: **the sentence's every figure counted by hand on a calendar from the emulator's documents**, and each checked against the drawing; an agent that has not read this spec is shown the closed job's chart and asked when the job waited, whether it was late and by how much: a weekend taken for a wait is a defect. The `impeccable` finish reviewer gets the captures and DESIGN.md |
| G | Emulators and `next dev` stopped by PID; planted jobs removed; `doc/spec/compagno/assets/` deleted in this commit (no later spec reads it) |

Impact on who uses the app: a new section on the page of a job with steps; for the first weeks it
is one sentence on open jobs and nothing on closed ones.

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». No rules change. On the live site the section shows its sentence on an open
job until two of its steps are closed; a job closed before the dates were kept shows nothing.

## 9. Documentation

- **DESIGN.md**: a component «Andamento (progress chart)» with the layer table of 4.3 in prose,
  the two dash patterns and what each is reserved for, the hatch for a wait, the rule that the
  chart names its lines at their ends, and A70. Four sentences there change: «no chart competing
  with the sentence above it» gains the one chart, which sits under the verdict and never repeats
  it; the list of round things (Key Characteristics, Shapes, the Don'ts) gains the chart's points.
  The documenter refreshes `.impeccable/design.json`.
- **`doc/guide/fatti.md`**: how the chart reads the history (baseline, scope, waits, where the
  lines stop, which deadlines are drawn), with the same worked example as the guide's text.
- **`doc/guide/progetti.md`**: a project's chart — a task counts from the day it was created, the
  deadlines come from the project's own records, there are no waits.
- **PRODUCT.md** → Capabilities: the course of a job is drawn on its page; it shows what was
  recorded and what was promised, never a forecast.
- **AGENTS.md**: Code organization (`progress`, `ProgressChart`, the suite among `tests/`);
  Commands (`test:progress`). **WORKFLOW.md** § 3 and **README.md**: the list of suites.
- **CLAUDE.md**: Main modules, Tests, Known risks (jobs older than the release have a baseline and
  no points), «Latest» with this spec only; the file ends no longer than it began but for Main
  modules and Tests.
- **Draft Release Temp.md** → New Features: the course of a job, drawn.
- **The series**: `doc/spec/compagno/assets/` is deleted, and with it rule R8 and this spec's row
  in the index.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| All jobs on one time line | 16 |
| Hours on the chart | Not planned: with worked-out hours a curve of hours is a curve of days; the bars already show the days |
| A forecast of the end | Not planned: D12 |
| Exporting the chart as an image, a print layout | Not planned in this series |
| A step's own wait, a closure later undone | Not planned: «Storia» lists them |
| A step's level in the tree | Not planned: the step list beside the work log shows it |
| The day a task entered its project | Not planned: it is not recorded |

---

`/implementa doc/spec/compagno/15-progress-chart.md` · Fable · medium · L · a pure series held by
tests and a drawing that is a work of taste, to be matched to three sketches and four worlds.
