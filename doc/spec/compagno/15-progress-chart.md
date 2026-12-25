# 15 · «Andamento»: how a job went, drawn

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 07 (dates and history), 14 (projects) merged. Unblocks: nothing; 16 reuses its axis.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 07–14.

The owner, while this series was being planned: «mi piacerebbe vedere una specie di grafico con i
punti collegati, un qualcosa che mostri nel tempo il progetto o il task con i sottotask come è
andato, in quanto si è chiuso».

Since spec 07 the data exists — each step's `closedOn`, each deadline move, each stretch spent
waiting (`src/lib/facts.ts`) — and it is shown only as sentences and as the list «Storia» on the
task page. Nothing draws it. The app has two drawn things in all, both on Insights, both bars.

He chose the form from three sketches, kept in
[`assets/progress-sketches.svg`](./assets/progress-sketches.svg) (D17): a stepped line of the steps closed over time, with
the deadlines, the waits and the moves marked on its axis; under it, bars per step, when there
are enough dated steps to fill it.

## 2. Goal and criteria

A section «Andamento» on the task page and on the project page: one sentence that says how it
went, a stepped line, and step bars under it.

| # | Criterion | Proof |
|---|---|---|
| C1 | The line rises by one at each closure, on the day of that closure; flat stretches are days with none; it starts at the count of items closed before dates were kept | `test:progress` on `buildProgress` |
| C2 | The dashed line above it is the number of items that existed on each day: it steps up on the day one was added | `test:progress` |
| C3 | The current deadline is a vertical rule with its name and date; each earlier deadline is a lighter dashed rule; a stretch «In attesa» is a band; all on the one time axis | `test:progress`; capture |
| C4 | Under the line, a bar per item from its start to its close (or to today, hollow, when open), on the same axis, shown when at least four items have a start date; at most twelve rows, then «e altri *n*» | `test:progress`; capture with 3 and with 14 dated steps |
| C5 | With fewer than two dated closures there is no chart: a sentence says when it will begin | `test:progress` returns `null`; capture |
| C6 | The sentence above states the duration, the distance from the deadline and the days waiting, and every number in it can be read off the chart | `test:verdicts` on `readProgress`; the artifact's hand count |
| C7 | Every point and bar can be reached by Tab and says what it is; a table with the same data sits behind «Vedi i dati» | Script: Tab order, `aria-label`s; the table's rows equal the points |
| C8 | Hovering or focusing a point shows the item's title and its date; nothing else on the chart moves | Script |
| C9 | The chart holds in the four worlds, both modes, and at 390px, where the step bars drop their labels' truncation and the chart keeps its height | Captures |
| C10 | The same chart works for a project, with its jobs as the items | `test:progress`; capture of a project page |
| C11 | Colour means judgement only: the line and bars are ink; a deadline rule is red only when it was missed, amber only when it is today | Source check on the component; captures |

What the owner must see in the artifact: a closed job with eight steps, a week waiting and a moved
deadline; an open one; a job with three steps (no bars); one with one dated closure (the
sentence); a project; each beside the three sketches he chose from.

## 3. Decisions

**The owner's** (2026-12-25): D17 form A with the facts on its axis, and C below when the job has
enough dated steps · D10 working days in every count · D12 no predicted date: the chart shows what
happened and what is promised, never a projection.

**Adopted, reversible:**

- **A70 · The time axis is the calendar.** Counts are in working days (D10), but a drawing of time
  that skipped weekends would show a Friday and a Monday as neighbours; weekends are a faint
  `sunken` band instead.
- **A71 · Items closed before dates were kept are a baseline**, not points: the line starts above
  zero and the sentence says how many.
- **A72 · No library.** One inline SVG, sized by `viewBox`, drawn from a pure series; the app has
  no chart dependency and this is not the reason to add one.
- **A73 · Four dated items for the bars, two dated closures for the line.** Below that the
  picture would be a decoration.
- **A74 · The chart is not on Oggi and not in the task list**: it belongs to one job's page.

## 4. The solution

### 4.1 `src/lib/progress.ts` (new, pure)

```ts
/**
 * The course of a job as a series a chart can draw: closures over time, how much there was to
 * close, what was promised, and when it was waiting.
 *
 * It draws only what is recorded. An item closed before the app kept closing dates is counted in
 * the baseline and never placed on a day nobody wrote down.
 */
import type { DayKey } from "./dates";
import type { Change } from "./types";

export type ProgressItem = {
  id: string;
  title: string;
  /** The local day it was created. */
  addedOn: DayKey;
  startedOn?: DayKey;
  closedOn?: DayKey;
  done: boolean;
};

export type Progress = {
  from: DayKey;
  to: DayKey;
  /** Items done with no closing date: where the line starts. */
  baseline: number;
  /** One per dated closure, in order; `closed` is the running count, baseline included. */
  points: Array<{ day: DayKey; closed: number; item: ProgressItem }>;
  /** How many items existed from each day on. The first entry is at `from`. */
  scope: Array<{ day: DayKey; total: number }>;
  dueNow?: DayKey;
  /** Earlier deadlines, oldest first, corrections excluded. */
  dueBefore: DayKey[];
  waits: Array<{ from: DayKey; to: DayKey; open: boolean }>;
  /** Items with a start date, for the bars; open ones run to `to`. */
  bars: Array<{ item: ProgressItem; from: DayKey; to: DayKey; open: boolean }>;
};

export const MIN_DATED_CLOSURES = 2;
export const MIN_BARS = 4;
export const MAX_BARS = 12;

const earliest = (days: Array<DayKey | undefined>): DayKey | undefined =>
  days.filter((day): day is DayKey => Boolean(day)).sort()[0];
const latest = (days: Array<DayKey | undefined>): DayKey | undefined =>
  days.filter((day): day is DayKey => Boolean(day)).sort().at(-1);

/**
 * @param changes - The records of the job itself (not of its steps): its deadline moves and its
 *   status changes. Empty for a project, which has none.
 * @returns null when there are fewer than two dated closures: nothing to connect.
 */
export const buildProgress = (
  items: ProgressItem[],
  course: { startedOn?: DayKey; closedOn?: DayKey; dueDate?: DayKey },
  changes: Change[],
  today: DayKey,
): Progress | null => {
  const dated = items
    .filter((item) => item.closedOn)
    .sort((a, b) => (a.closedOn as DayKey).localeCompare(b.closedOn as DayKey));
  if (dated.length < MIN_DATED_CLOSURES) return null;

  const baseline = items.filter((item) => item.done && !item.closedOn).length;
  const ordered = [...changes].sort((a, b) => a.at.localeCompare(b.at));
  const moves = ordered.filter(
    (change) => change.field === "dueDate" && !change.correction && change.from !== null,
  );
  const dueBefore = moves.map((change) => change.from as DayKey);

  const waits: Progress["waits"] = [];
  let waitingFrom: DayKey | null = null;
  for (const change of ordered) {
    if (change.field !== "status" || change.correction) continue;
    if (change.to === "blocked") {
      waitingFrom = change.day;
    } else if (waitingFrom !== null) {
      waits.push({ from: waitingFrom, to: change.day, open: false });
      waitingFrom = null;
    }
  }
  if (waitingFrom !== null) waits.push({ from: waitingFrom, to: today, open: true });

  const from = earliest([
    course.startedOn,
    ...items.map((item) => item.startedOn),
    dated[0].closedOn,
    ...waits.map((wait) => wait.from),
  ]) as DayKey;
  const end = course.closedOn ?? today;
  const to = latest([end, course.dueDate, ...dueBefore]) as DayKey;

  let closed = baseline;
  const points = dated.map((item) => ({ day: item.closedOn as DayKey, closed: (closed += 1), item }));

  // Items that existed before the window opens are the starting total; later ones step it up.
  const scope: Progress["scope"] = [];
  const added = [...items].sort((a, b) => a.addedOn.localeCompare(b.addedOn));
  let total = added.filter((item) => item.addedOn <= from).length;
  scope.push({ day: from, total });
  added
    .filter((item) => item.addedOn > from)
    .forEach((item) => {
      total += 1;
      const last = scope[scope.length - 1];
      if (last.day === item.addedOn) last.total = total;
      else scope.push({ day: item.addedOn, total });
    });

  const bars = items
    .filter((item) => item.startedOn)
    .sort((a, b) => (a.startedOn as DayKey).localeCompare(b.startedOn as DayKey))
    .map((item) => ({
      item,
      from: item.startedOn as DayKey,
      to: item.closedOn ?? end,
      open: !item.closedOn,
    }));

  return { from, to, baseline, points, scope, dueNow: course.dueDate, dueBefore, waits, bars };
};
```

Callers build `ProgressItem`s: on a task from its steps (`addedOn = instantDayKey(step.createdAt)`,
`done = step.status === "done"`); on a project from its jobs.

### 4.2 The sentence (`readProgress` in `src/lib/verdicts.ts`)

`readProgress(progress, course, history: HistoryReading, today): Run[]` — one paragraph in
`ink-muted` with mono figures:

- closed: «Chiuso in *n* giorni lavorativi» (`history.durationWorkdays`), then «, *m* dopo la
  scadenza» (`bad`) / «, *m* prima» / «, il giorno della scadenza» from
  `workdaysBetween(dueDate, closedOn)` when both exist, then «, con *w* in attesa» when
  `waitingWorkdays ≥ 1`, then «.»;
- open: «*c* di *n* chiusi in *d* giorni lavorativi» (from `startedOn` to today), then the
  deadline clause of `describeDue`'s wording, then the waiting clause;
- «La scadenza si è spostata *k* volte.» when `moves ≥ 1`;
- «*b* erano già chiusi quando l'app ha cominciato a tenere le date.» when `baseline > 0`.

For a project the history argument is built from its `ProjectCourse` (no moves, no waits).

### 4.3 `src/components/ProgressChart.tsx` (new)

One `<svg viewBox="0 0 720 260" role="img" aria-labelledby>` with a `<title>` («Andamento di
*title*») and a `<desc>` (the sentence of 4.2 as plain text), `width="100%"`, inside a `<figure>`.
Margins: left 36, right 16, top 28, bottom 28. `x(day)` is linear in `daysBetweenKeys(from, day)`;
`y(count)` linear from 0 to the largest scope total.

Drawn back to front, every colour a token through `var(--…)`:

| Layer | Geometry | Paint |
|---|---|---|
| Weekends | a rect per Saturday–Sunday pair across the plot | `sunken` |
| Waits | a rect per wait, full height; label «in attesa» under the axis at its centre | `sunken`, 1px `line` sides |
| Baseline | the bottom rule of the plot | `line-strong`, 1px |
| Scope | a stepped path through `scope`, ending in its number at the right | `ink-muted`, 1.5px, dash `6 4` |
| Earlier deadlines | a vertical line each; one label «prima scadenza» above the oldest | `line-strong`, 1px, dash `6 4` |
| Deadline | a vertical line, label «scadenza» and the date above | `ink`, 1.5px — `bad` when the job closed after it or is open past it, `warn` when it is today |
| Line | a stepped path: from `(from, baseline)`, horizontal to each point's day, vertical to its count; then horizontal to the last day | `ink`, 2px, round joins |
| Points | a circle per point, r 4.5, with a 2px ring in `ground`; the last one r 5.5 when the job is closed | `ink` |
| Axis | the first day, the last day and up to four Mondays between, as dates (`formatDayKey` day and short month); `0` and the top total on the left | mono, 11px, `ink-muted` |

No vertical gridlines, no horizontal ones, no legend: the two lines are named at their ends
(«chiusi», «da chiudere») and the rules carry their own words.

Each point is `tabIndex={0}` with `role="img"` and `aria-label` «*title*, chiuso il *date*: *k* di
*n*»; focus and hover show a small panel above it (`panel` fill, 1px `line`, no shadow, the title
in Literata and the date in mono), positioned in HTML over the SVG, clamped to the figure. Escape
hides it. The global focus ring applies.

**Step bars**, when `bars.length >= MIN_BARS`: a second block under the plot on the same `x`
scale — one row per bar (up to `MAX_BARS`, earliest start first), 22px tall: the item's title on
the left in Literata 13px, truncated with an ellipsis and a `title` attribute; the bar 10px tall,
`ink` when closed; when open, no fill and a 1.5px `ink` stroke with dash `3 3`. Rows beyond
twelve become one line, «e altri *n*». Each bar is focusable, with «*title*: dal *d* al *d*, *n*
giorni lavorativi» or «…, aperto».

Below 640px: the labels column of the bars narrows to 6.5rem; the chart keeps the same `viewBox`
and scales, and its axis labels grow to 13px equivalent by a second `viewBox` of `0 0 420 260`
selected with `useSyncExternalStore` on `matchMedia("(max-width: 639px)")`.

**«Vedi i dati»**: a native `<details>` under the figure with a `<table>`: one row per point (day,
item, running count), then the deadlines and the waits as rows of their own.

### 4.4 Where it is rendered

- `src/app/tasks/[id]/page.tsx`: a section «Andamento» between the steps and the work log, when
  the task has at least two steps. `buildProgress` null → the sentence «Il disegno comincia
  quando avrai chiuso due step: finora ne risulta chiuso *k* con la sua data.»
- `src/app/projects/[id]/page.tsx`: the same, with jobs, between the verdict and «Lavori», when
  the project has at least two jobs: «…due lavori…».

## 5. Constraints and traps

- **The No-Ramp Rule and «Colour means judgement»** (DESIGN.md): magnitude is height and length;
  the only colours are the deadline's red or amber, under the rule of C11. The world's `--accent`
  is not used.
- **«Never sort a flat step list by `order`»**: the bars are ordered by start date, the points by
  closing date; no `order` is read.
- **«Never format a due date with `new Date(iso).toLocaleDateString()`»**: every label goes
  through `formatDayKey`.
- **A reference line's dash (`6 4`) is reserved** for the scope and the earlier deadlines; an open
  bar uses `3 3`, so the two are never confused.
- **Inline SVG and tokens**: `fill="var(--ink)"` works on SVG attributes in every browser the app
  supports; do not read colours with `getComputedStyle` (it returns `lab()`, see
  `doc/guide/temi.md`).
- **`fullPage` captures fabricate artifacts** (AGENTS.md): frame the section with `inquadra`.
- **Thin data is the normal state** (PRODUCT.md): the day this ships no job has two dated
  closures; C5's sentence is what most pages will show for the first weeks, and it must read as a
  fact, not as an empty box.

## 6. Tests

New suite `npm run test:progress` → `tests/progress.test.mts`, in `npm test` after
`test:projects`.

| Check | Mutation |
|---|---|
| One dated closure → null; two → a series | Lower the threshold to 1 |
| Eight steps, two done without a date → `baseline` 2, the first point's `closed` is 3 | Start at 0 |
| Points are in closing order whatever the input order, one per dated closure, two on the same day both present | Deduplicate by day |
| Scope: six steps present at the start, two added on a later day → `[{from, 6}, {day, 8}]`; two added on the same day make one entry | Push one entry per item |
| Deadline moved twice, one flagged → `dueBefore` has one day; a first setting (`from: null`) is not there | Keep corrections |
| Waiting Monday to Thursday, then again and still open → two waits, the second to today and `open` | Close the open one at its start |
| `from` is the earliest of the job's start, an item's start, the first closure, the first wait; `to` reaches the deadline when that is after the close | Use `addedOn` for `from` |
| Bars: only items with a start, earliest first; an open one ends at the job's close or today | Include unstarted items |

`test:verdicts`: `readProgress` — closed two days after the deadline with five waiting; closed on
the day; open with a baseline; a project. Mutation: compute lateness in calendar days.

Browser script: C7, C8, the table against the points, overflow at 390.

## 7. Verification

**Before** (on the merge of 14): `/tasks/preventivo-rossi` and a project page — Verdetto light and
dark, 1440 and 390.

**After**: the same pages with the section; and, on jobs planted by the capture script through
the store (so their records are real): the five cases of «What the owner must see», in Verdetto
light and dark at 1440, the closed eight-step job in Erg, Fucina and Parsec light and dark, the
closed job and the three-step job at 390.

| Phase | Expected |
|---|---|
| A | The rest of the task page and the project page unchanged |
| B, D, E | No object: no route, no rule, no write |
| C | C1 to C6, C10 on the planted jobs |
| F | Look: every capture, beside the owner's three sketches (`assets/progress-sketches.svg`; their blue is a sketch's colour, not the build's). Use: Tab through points and bars in the four worlds, the ring is visible on every ground; Escape closes the panel; «Vedi i dati» opens. Read: **the sentence's every figure counted by hand on a calendar from the emulator's documents**, and each checked against the drawing; an agent that has not read this spec is shown the closed job's chart and asked when the job waited, whether it was late and by how much. The `impeccable` finish reviewer gets the captures and DESIGN.md |
| G | Emulators and `next dev` stopped by PID; planted jobs removed; `doc/spec/compagno/assets/` deleted in this commit (no later spec reads it) |

Impact on who uses the app: a new section on the page of a job with steps; for the first weeks it
is one sentence.

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». No rules change. On the live site the section shows its sentence until two
steps of a real job are closed.

## 9. Documentation

- **DESIGN.md**: a component «Andamento (progress chart)» with the layer table of 4.3 in prose,
  the two dash patterns and what each is reserved for, the rule that the chart names its lines at
  their ends, and A70. `.impeccable/design.json` follows.
- **`doc/guide/fatti.md`**: how the chart reads the history (baseline, scope, waits), with the
  same worked example as the guide's text.
- **PRODUCT.md** → Capabilities: the course of a job is drawn on its page; it shows what was
  recorded and what was promised, never a forecast.
- **AGENTS.md** Code organization: `progress`, `ProgressChart`. **CLAUDE.md**: Main modules, Tests,
  Known risks (jobs older than the release have a baseline and no points), «Latest».
- **Draft Release Temp.md** → New Features: the course of a job, drawn.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| All jobs on one time line | 16 |
| Hours on the chart | Not planned: with worked-out hours a curve of hours is a curve of days; the bars already show the days |
| A forecast of the end | Not planned: D12 |
| Exporting the chart as an image | Not planned in this series |

---

`/implementa doc/spec/compagno/15-progress-chart.md` · Fable · medium · L · a pure series held by
tests and a drawing that is a work of taste, to be matched to three sketches and four worlds.
