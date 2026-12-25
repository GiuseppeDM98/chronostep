# 06 · Every count of days is in working days

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 05 merged (it removes rules from the same verdicts). Unblocks: 07, 08, 15, 16, 17, 18,
> which all count with `src/lib/workdays.ts`.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`.

Every count of days in the app is in calendar days: `daysUntilDue` and `daysBetweenKeys`
(`src/lib/dates.ts:100-108`). They feed «in ritardo di N giorni» and «fra N giorni» on Oggi
(`src/app/page.tsx:32-37`), «la più vecchia da N giorni» (`src/lib/verdicts.ts:224-229`), the
task's «In ritardo di N giorni.» and «Mancano N giorni alla scadenza»
(`src/lib/verdicts.ts`, `readTask`), and the task list's reading (`readTaskList`).

The owner counts in working days, Monday to Friday (D10): a job due on Friday and opened on
Monday is one day late, not three. He chose that knowing that every «giorni alla scadenza» in the
app changes with it.

## 2. Goal and criteria

One module counts working days; every sentence that states a number of days uses it and says
«lavorativi».

| # | Criterion | Proof |
|---|---|---|
| C1 | `workdaysBetween`, `workdaysSpan`, `addWorkdays`, `readDue` are correct across weekends, month ends, year ends and DST changes, in four time zones | `test:dates` (run per zone), the table of § 6 |
| C2 | A job due last Friday, read on Monday, is «in ritardo di 1 giorno lavorativo»; read on the Saturday in between it is «scaduto venerdì», and it is red | `test:verdicts`; a browser capture with the clock set to a Monday and to a Saturday |
| C3 | A job due this Sunday, read on Friday, is «scade domenica», amber-free and not «oggi» | `test:verdicts` |
| C4 | No sentence in the app states a number of days without the word «lavorativi» (or «lavorativo») | Source check in `test:verdicts`: no string literal in `src/` matches `giorn[oi]\b(?! lavorativ)` after a digit placeholder — see § 6 for the exact form; captures of every route |
| C5 | What is late and what is due today are decided by the calendar, as before: only the *number* changes | `test:verdicts`: the sets `overdueTasks`, `dueTodayTasks` of `readToday` are equal before and after on the same fixture |
| C6 | `daysUntilDue` no longer formats anything a person reads | `git grep -n "daysUntilDue\|daysBetween" src/app src/components` returns nothing |

What the owner must see in the artifact: Oggi, the task list and one late task, before and after,
with the clock on a Monday after a late Friday; the same on a Saturday.

## 3. Decisions

**The owner's** (2026-12-25): D10 working days, Monday to Friday, everywhere — duration,
slippage and the days to a due date; holidays and leave are not counted.

**Adopted, reversible:**

- **A25 · «Late» and «today» stay calendar facts.** Something due on Saturday and read on Sunday
  *is* late. Only its distance is said in working days, and when that distance is zero the
  sentence names the weekday instead of printing a zero.
- **A26 · The word is always written out**: «giorni lavorativi», never an abbreviation. The
  sentence gets longer; it cannot be misread.
- **A27 · A holiday is a working day to the app.** There is no calendar of holidays to maintain,
  and a count that is one too high in a week with a holiday is a known, stated limit.

## 4. The solution

### 4.1 `src/lib/workdays.ts` (new, pure) — contract K10

```ts
/**
 * Working-day arithmetic.
 *
 * Every count of days a person reads in ChronoStep is in working days, Monday to Friday. The
 * calendar still decides WHETHER something is late or due today; this module only says how far.
 * Holidays are not known here: a week with one counts five days. That is a stated limit, chosen
 * over a calendar somebody would have to keep.
 *
 * All functions take day keys and go through `dayKeyToLocalDate`, so a DST change between two
 * days cannot move either of them.
 */
import { dayKeyToLocalDate, formatDayKey, localDayKey, type DayKey } from "./dates";

const shiftDay = (day: DayKey, days: number): DayKey => {
  const date = dayKeyToLocalDate(day);
  date.setDate(date.getDate() + days);
  return localDayKey(date);
};

export const isWorkday = (day: DayKey): boolean => {
  const weekday = dayKeyToLocalDate(day).getDay();
  return weekday !== 0 && weekday !== 6;
};

/**
 * Working days after `from`, up to and including `to`. Negative when `to` is before `from`.
 *
 * Friday to the following Monday is 1; Friday to Saturday is 0; a day to itself is 0.
 */
export const workdaysBetween = (from: DayKey, to: DayKey): number => {
  if (from === to) return 0;
  if (to < from) return -workdaysBetween(to, from);
  let count = 0;
  for (let cursor = shiftDay(from, 1); cursor <= to; cursor = shiftDay(cursor, 1)) {
    if (isWorkday(cursor)) count += 1;
  }
  return count;
};

/** Working days from `from` to `to`, both included. 0 when `to` is before `from`. */
export const workdaysSpan = (from: DayKey, to: DayKey): number =>
  to < from ? 0 : (isWorkday(from) ? 1 : 0) + workdaysBetween(from, to);

/** The day `count` working days after `day`. `count` 0 is `day` itself, working or not. */
export const addWorkdays = (day: DayKey, count: number): DayKey => {
  let cursor = day;
  for (let left = count; left > 0; ) {
    cursor = shiftDay(cursor, 1);
    if (isWorkday(cursor)) left -= 1;
  }
  return cursor;
};

/** `day` if it is a working day, otherwise the next Monday. */
export const workdayOnOrAfter = (day: DayKey): DayKey => {
  let cursor = day;
  while (!isWorkday(cursor)) cursor = shiftDay(cursor, 1);
  return cursor;
};

/** `day` if it is a working day, otherwise the Friday before. */
export const workdayOnOrBefore = (day: DayKey): DayKey => {
  let cursor = day;
  while (!isWorkday(cursor)) cursor = shiftDay(cursor, -1);
  return cursor;
};

/**
 * Where a due date stands against today.
 *
 * `workdays` can be 0 on both sides of today: due on Sunday and read on Friday is ahead by none;
 * due on Friday and read on Saturday is late by none. Those are real states, not rounding.
 */
export type DueReading =
  | { kind: "today" }
  | { kind: "ahead"; workdays: number }
  | { kind: "late"; workdays: number };

export const readDue = (due: DayKey, today: DayKey): DueReading => {
  if (due === today) return { kind: "today" };
  return due > today
    ? { kind: "ahead", workdays: workdaysBetween(today, due) }
    : { kind: "late", workdays: workdaysBetween(due, today) };
};

const workdaysWord = (count: number) => (count === 1 ? "giorno lavorativo" : "giorni lavorativi");

/** The short phrase a row carries beside a due date. */
export const describeDue = (due: DayKey, today: DayKey): string => {
  const reading = readDue(due, today);
  if (reading.kind === "today") return "scade oggi";
  const weekday = formatDayKey(due, { weekday: "long" });
  if (reading.kind === "ahead") {
    return reading.workdays === 0
      ? `scade ${weekday}`
      : `fra ${reading.workdays} ${workdaysWord(reading.workdays)}`;
  }
  return reading.workdays === 0
    ? `scaduto ${weekday}`
    : `in ritardo di ${reading.workdays} ${workdaysWord(reading.workdays)}`;
};
```

The loops walk one day at a time on purpose: the spans this app measures are weeks, a closed-form
version saves nothing a person could notice, and it is the version that gets a year boundary
wrong.

### 4.2 `src/lib/verdicts.ts`

Every builder takes the stored due date through `dueDateKey` and compares day keys.

- **`readToday`**: the four sets are decided on day keys (`due < today`, `due === today`), which
  is what `daysUntilDue(...) < 0` and `=== 0` decided (C5). «la più vecchia da …»: take the
  earliest overdue due date; with `workdaysBetween(due, today)` of `n ≥ 1` the runs are
  `…countRuns(n, "giorno lavorativo", "giorni lavorativi", "bad")`; with `n === 0` the run is
  `emphasis(formatDayKey(due, { weekday: "long" }), "bad")` after «la più vecchia da ».
- **`NextDecision`**: `dueInDays?: number` is replaced by `due?: DayKey`; `nextDecisions` fills it
  with the normalised day key. The page calls `describeDue`.
- **`readTask`**: `TaskReading.daysUntilDue` is replaced by `due?: DueReading`. Sentences:
  late `n ≥ 1` → «La scadenza è passata da *n* giorni lavorativi.» (`countRuns`); late `0` →
  «La scadenza era *sabato*.» (weekday as `emphasis`, `bad`); today → unchanged; ahead `n ≥ 1` →
  «Mancano *n* giorni lavorativi alla scadenza.»; ahead `0` → «Scade *domenica*.» Headlines:
  «In ritardo di un giorno lavorativo.» / «In ritardo di *n* giorni lavorativi.» / late `0` →
  «Scaduto *sabato*.» (the weekday of the due date, lower case as Italian writes it).
- **`readTaskList`**: its «already overdue» test compares day keys; it prints no count of days.
- **`readInsights`**: «con ancora *n* giorni davanti» counts the working days left in the month:
  `workdaysBetween(today, lastDayOfMonth)`, said as «con ancora *n* giorni lavorativi davanti»,
  and the clause is omitted when that is 0. `InsightsReading.daysLeftInMonth` is renamed
  `workdaysLeftInMonth`.
- `daysBetween` (the re-export at the bottom of the file) is removed if nothing imports it.

### 4.3 Pages

- `src/app/page.tsx`: `dueLabel` is deleted; the row prints `describeDue(decision.due, today)`.
- `src/app/tasks/page.tsx` and `src/app/tasks/[id]/page.tsx`: wherever a count of days beside a
  due date is printed, it comes from `describeDue`. A date printed as a date (`formatDueDate`) is
  untouched.

`daysUntilDue` and `daysBetweenKeys` stay in `dates.ts`: sorting and the calendar heatmap use
them, and they are correct for what they say.

## 5. Constraints and traps

- **«Never format a due date with `new Date(iso).toLocaleDateString()`»** (AGENTS.md). Here: the
  weekday name comes from `formatDayKey(due, { weekday: "long" })`, never from a `Date` built from
  the stored string.
- **Verdict rule order is the editorial priority** (AGENTS.md → Verdicts). This spec changes what
  the sentences say, not which rule wins: C5 is the test.
- **The Split Quantity Rule** (DESIGN.md): «3 giorni lavorativi» is a mono digit and a serif noun,
  through `countRuns`.
- **`tests/register-hooks.mjs` pins dates to Italian** for the suites it starts; `test:dates` does
  not load it (AGENTS.md → Tooling traps). `describeDue` formats a weekday, so its checks belong
  in `test:verdicts`, and `test:dates` holds only the arithmetic.

## 6. Tests

`tests/workdays.test.mts`, run by `tests/run-dates.mjs` beside `dates.test.mts`, once per zone
(Los Angeles, Tokyo, Rome, UTC):

| Check | Mutation |
|---|---|
| `workdaysBetween("2026-01-09", "2026-01-12")` (Fri → Mon) is 1; Fri → Sat 0; Mon → Fri 4; Mon → next Mon 5; reversed arguments give the negative; a day to itself 0 | Count `cursor < to` instead of `<=` |
| Across a year end: Wed 2025-12-31 → Fri 2026-01-02 is 2 | Build the cursor from UTC parts |
| Across the last Sunday of March and of October (DST in Rome): Fri → Mon is 1 in every zone | Shift by adding 86 400 000 ms |
| `workdaysSpan` Mon → Fri is 5; Sat → Sun 0; Sat → Mon 1; `to` before `from` 0 | Drop the `isWorkday(from)` term |
| `addWorkdays(Fri, 1)` is Mon; `(Fri, 0)` is Fri; `(Sat, 1)` is Mon; `(Mon, 5)` is next Mon | Decrement on every day |
| `workdayOnOrAfter(Sat)` is Mon, `(Mon)` is Mon; `workdayOnOrBefore(Sun)` is Fri | Swap the direction |
| `readDue`: equal → today; due Sun, today Fri → ahead 0; due Fri, today Sat → late 0; due Fri, today Mon → late 1 | Compare with `>=` |

`test:verdicts`:

| Check | Mutation |
|---|---|
| `describeDue` gives «scade oggi», «scade domenica», «fra 3 giorni lavorativi», «fra 1 giorno lavorativo», «scaduto venerdì», «in ritardo di 2 giorni lavorativi» | Drop the zero branches |
| `readTask` headline on Monday for a task due the Friday before: «In ritardo di un giorno lavorativo.»; on the Saturday: «Scaduto venerdì.», sentiment `bad` | Use `daysUntilDue` |
| `readToday`: the four sets are the same arrays as with the calendar rule on a fixture that has a Saturday due date (C5) | Decide «late» by `workdays > 0` |
| Source check (C4): in `src/lib/verdicts.ts`, `src/lib/workdays.ts` and `src/app/**/*.tsx`, every string literal containing `giorno` or `giorni` either contains `lavorativ` or is on the allow-list in the test (the Insights calendar's «giorno» labels, «Chiudi la giornata» is not matched) | Write «giorni» alone in `readTask` |

## 7. Verification

**Before** (on the merge of 05), with `orologio` set to a Monday for which the seed has a task due
the Friday before, and again to the Saturday in between: `/`, `/tasks`, `/tasks/preventivo-rossi`,
Verdetto light, 1440 and 390.

**After**: the same six pairs: the counts and their words change, nothing else.

| Phase | Expected |
|---|---|
| A | The same rows are red and amber as before (C5); Report, Insights, Timeline identical |
| B | No object |
| C | C2, C3 at the two clocks |
| D, E | No object: no route, no rule |
| F | Look: the pairs. Read: every sentence with a count of days is listed in the artifact with the two dates it was computed from and the count recomputed by hand from a calendar; an agent that has not read this spec is asked how many days late the Friday job is on Monday, from the page alone |
| G | Emulators and `next dev` stopped by PID |

If the seed has no task due on a Friday before a Monday clock, the capture script plants one with
a decoy title, and removes it in G.

Impact on who uses the app: on a Monday morning the late counts are smaller than they were on
Friday's calendar count, and every count carries the word «lavorativi».

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». Nothing to deploy beside the site.

## 9. Documentation

- **`doc/guide/giorni.md`** (new): the contract of `workdays.ts`, A25 («late is a calendar fact,
  its distance is in working days»), the two zero cases with an example each, the holiday limit.
- **AGENTS.md** → Rules that are easy to break: «Never print a count of days from `daysUntilDue`.
  Use `describeDue` or `workdaysBetween`; the calendar functions are for ordering.» Code
  organization: `workdays`.
- **CLAUDE.md**: «Two kinds of date» gains the third thing — a *distance* between two days is in
  working days; Main modules; the `test:dates` row (two files, four zones); Known risks gains the
  holiday limit; «Latest».
- **PRODUCT.md**: Capabilities gains one line on working days.
- **Draft Release Temp.md** → «🔧 Improvements»: days are counted Monday to Friday.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Duration of a job, slippage, days spent waiting | 07 (the dates), 15 and 16 (where they are shown) |
| A calendar of holidays, personal leave | Not planned: A27 |
| A working week other than Monday–Friday | Not planned; `isWorkday` is the one place it would change |

---

`/implementa doc/spec/compagno/06-working-days.md` · Opus · medium · M · a small pure module, but a
contract six later specs count with and a change to the wording of every verdict about lateness.
