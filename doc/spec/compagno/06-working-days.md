# 06 · Every distance in days is in working days

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 05 merged (it removes rules from the same verdicts). Unblocks: 07, 08, 13–18,
> which all count with `src/lib/workdays.ts`.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`.

Every distance in days the app states is in calendar days, through `daysUntilDue` and
`daysBetweenKeys` (`src/lib/dates.ts:100-108`):

- Oggi: «in ritardo di N giorni» on a row (`dueLabel`, `src/app/page.tsx:32-37`) and «la più
  vecchia da N giorni» in the paragraph (`src/lib/verdicts.ts:224-229`);
- a task's page: «In ritardo di N giorni.», «La scadenza è passata da N giorni», «Mancano N giorni
  alla scadenza», which with one day reads «Manca 1 giorno alla scadenza» (`readTask` in
  `src/lib/verdicts.ts`);
- Insights: «con ancora N giorni davanti» (`readInsights`) and «fra N giorni» in «Nelle prossime
  tre settimane» (`src/app/insights/page.tsx:660-671`).

The task list and the rows of a task's page print dates, not distances.

The owner counts in working days, Monday to Friday (D10): a job due on Friday and opened on
Monday is one day late, not three. He chose that knowing that every «giorni alla scadenza» in the
app changes with it.

## 2. Goal and criteria

One module counts working days; every sentence that states a distance in days uses it and says
«lavorativi».

| # | Criterion | Proof |
|---|---|---|
| C1 | `workdaysBetween`, `workdaysSpan`, `addWorkdays`, `readDue` are correct across weekends, month ends, a 29 February, year ends and DST changes, in four time zones | `test:dates` (run per zone), the table of § 6 |
| C2 | A job due last Friday, read on Monday, is «in ritardo di 1 giorno lavorativo»; read on the Saturday in between it is «scaduto venerdì», and it is red | `test:verdicts`; a browser capture with the clock set to a Monday and to a Saturday |
| C3 | A job due this Sunday, read on Friday, is «scade domenica», amber-free and not «oggi» | `test:verdicts`; a capture of its page and of Insights with the clock set to a Friday |
| C4 | No sentence in the app states a distance in days without the word «lavorativi» (or «lavorativo») | The source check of § 6 in `test:verdicts`; the captures of § 7 |
| C5 | What is late and what is due today are decided by the calendar, as before: only the *number* changes | `test:verdicts`: the sets `overdueTasks`, `dueTodayTasks` of `readToday` hold the ids the calendar rule gives, on a fixture with a Saturday due date read on Sunday |
| C6 | `daysUntilDue` no longer formats anything a person reads | `git grep -n "daysUntilDue\|daysBetween" src/app src/components src/lib/verdicts.ts` returns nothing |

What the owner must see in the artifact: Oggi, the task list and one late task, before and after,
with the clock on a Monday after a late Friday; the same on a Saturday; «Nelle prossime tre
settimane» on a Friday.

## 3. Decisions

**The owner's** (2026-12-25): D10 working days, Monday to Friday, everywhere — duration,
slippage and the days to a due date; holidays and leave are not counted · D51 the app's word is
«task»; «giorni di lavoro» and «giorni lavorativi» stay, each with its own meaning (A103).

**Adopted, reversible:**

- **A25 · «Late» and «today» stay calendar facts.** Something due on Saturday and read on Sunday
  *is* late. Only its distance is said in working days, and when that distance is zero the
  sentence names the weekday instead of printing a zero.
- **A26 · The word is always written out**: «giorni lavorativi», never an abbreviation. The
  sentence gets longer; it cannot be misread.
- **A27 · A holiday is a working day to the app.** There is no calendar of holidays to maintain,
  and a count that is one too high in a week with a holiday is a known, stated limit.
- **A103 · Two phrases for two counts.** «Giorni lavorativi» is a distance, Monday to Friday;
  «giorni di lavoro» is how many days he worked, Saturdays included. Neither stands for the other.
- **A103a · A row's due phrase stays one mono readout**, digit and words together, like the
  «1h 12m finora» beside it. The split of digit and noun holds for sentences.
- **A103b · The decision rows of Oggi go side by side from `lg`, not from `sm`.** The longer phrase
  does not shrink, and on a tablet's width it leaves the title less room than one word.

## 4. The solution

### 4.1 `src/lib/workdays.ts` (new, pure) — contract K10

```ts
/**
 * Working-day arithmetic.
 *
 * Every distance between two days that a person reads in ChronoStep is in working days, Monday to
 * Friday. The calendar still decides WHETHER something is late or due today; this module only says
 * how far. How many days somebody worked is another count, and is never called «lavorativi».
 * Holidays are not known here: a week with one counts five days. That is a stated limit, chosen
 * over a calendar somebody would have to keep.
 *
 * All functions take day keys and go through `dayKeyToLocalDate`, so a DST change between two
 * days cannot move either of them.
 */
import { dayKeyToLocalDate, formatDayKey, localDayKey, type DayKey } from "./dates";

/** The day `days` calendar days after `day`, or before it when `days` is negative. */
export const shiftDay = (day: DayKey, days: number): DayKey => {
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
  // Subtracted from 0, not negated: the opposite of no days is 0, never -0.
  if (to < from) return 0 - workdaysBetween(to, from);
  let count = 0;
  for (let cursor = shiftDay(from, 1); cursor <= to; cursor = shiftDay(cursor, 1)) {
    if (isWorkday(cursor)) count += 1;
  }
  return count;
};

/** Working days from `from` to `to`, both included. 0 when `to` is before `from`. */
export const workdaysSpan = (from: DayKey, to: DayKey): number =>
  to < from ? 0 : (isWorkday(from) ? 1 : 0) + workdaysBetween(from, to);

/**
 * The day `count` working days after `day`. It only goes forward: with a `count` of 0 or less the
 * answer is `day` itself, working or not.
 */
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

What follows from counting this way, and is meant: a due date on a Friday, on the Saturday or on
the Sunday after it all read «fra 1 giorno lavorativo» on the Thursday before, and «in ritardo di
1 giorno lavorativo» on the Monday after. `readDue` and `describeDue` take two day keys: a caller
whose due date is optional tests it first.

### 4.2 `src/lib/verdicts.ts`

Every builder takes the stored due date through `dueDateKey` and compares day keys.

- **`readToday`**: the four sets are decided on day keys (`due < today`, `due === today`), which
  is what `daysUntilDue(...) < 0` and `=== 0` decided (C5). «la più vecchia da …»: take the
  earliest overdue due date; with `workdaysBetween(due, today)` of `n ≥ 1` the runs are
  `…countRuns(n, "giorno lavorativo", "giorni lavorativi", "bad")`; with `n === 0` the run is
  `emphasis(formatDayKey(due, { weekday: "long" }), "bad")` after «la più vecchia da ».
- **`NextDecision`**: `dueInDays?: number` is replaced by `due?: DayKey`; `nextDecisions` fills it
  with the normalised day key, and leaves it undefined for an item with no due date. The page
  calls `describeDue`. The `now` parameter of `nextDecisions` stays in its place: nothing reads it
  here, and 07 counts the days of a wait with it.
- **`readTask`**: `TaskReading.daysUntilDue` is replaced by `due?: DueReading`. Sentences:
  late `n ≥ 1` → «La scadenza è passata da *n* giorni lavorativi.» (`countRuns`); late `0` →
  «La scadenza era *sabato*.» (weekday as `emphasis`, `bad`); today → unchanged; ahead `n ≥ 1` →
  «Mancano *n* giorni lavorativi alla scadenza.», and for `n === 1` «Manca *1* giorno lavorativo
  alla scadenza.»; ahead `0` → «Scade *domenica*.» Headlines:
  «In ritardo di un giorno lavorativo.» / «In ritardo di *n* giorni lavorativi.» / late `0` →
  «Scaduto *sabato*.» (the weekday of the due date, lower case as Italian writes it).
  A closed task keeps its deadline sentence, as today, in these words.
- **`readTaskList`**: its «already overdue» test compares day keys; it prints no count of days.
- **`readInsights`**: «con ancora *n* giorni davanti» counts the working days left in the month:
  `workdaysBetween(today, lastDayOfMonth)`, said as «con ancora *n* giorni lavorativi davanti»,
  and the clause is omitted when that is 0. `InsightsReading.daysLeftInMonth` is renamed
  `workdaysLeftInMonth`.
- `daysBetween` (the re-export at the bottom of the file) is removed: nothing imports it.
  `daysUntilDue` and `daysBetweenKeys` leave the file's imports.

### 4.3 Pages

- `src/app/page.tsx`: `dueLabel` is deleted; the row prints
  `decision.due ? describeDue(decision.due, today) : null`, with `today = todayKey(now)`. On the
  span that holds the row's title, context, cost and due phrase, `sm:flex-row sm:items-baseline
  sm:gap-4` becomes `lg:flex-row lg:items-baseline lg:gap-4` (A103b).
- `src/app/insights/page.tsx`, «Nelle prossime tre settimane»: the row prints
  `describeDue(dueDateKey(task.dueDate), today)`, so a task due today reads «scade oggi» where it
  read «oggi». The window keeps its 21 calendar days, as its title says, decided on day keys:
  `due >= today && due <= shiftDay(today, 21)`. `daysUntilDue` and `daysBetweenKeys` leave the
  imports.
- `src/app/tasks/page.tsx` and `src/app/tasks/[id]/page.tsx` print dates (`formatDueDate`), not
  distances: they do not change.

`daysUntilDue` and `daysBetweenKeys` stay in `dates.ts`, held by `test:dates`. No screen calls them
after this spec; 15 and 16 place marks on a calendar axis with `daysBetweenKeys`.

## 5. Constraints and traps

- **«Never format a due date with `new Date(iso).toLocaleDateString()`»** (AGENTS.md). Here: the
  weekday name comes from `formatDayKey(due, { weekday: "long" })`, never from a `Date` built from
  the stored string.
- **Verdict rule order is the editorial priority** (AGENTS.md → Verdicts). This spec changes what
  the sentences say, not which rule wins: C5 is the test.
- **The Split Quantity Rule** (DESIGN.md): in a verdict «3 giorni lavorativi» is a mono digit and a
  serif noun, through `countRuns`. `describeDue` returns one string for a row, set in the row's
  mono as today (A103a).
- **`NextDecision.due` is optional and `strict` is off**: `describeDue(undefined, today)` compiles
  and throws, and Oggi does not render. The guard of § 4.3 is part of the change.
- **`workdays.ts` imports `./dates` without an extension**, which Node resolves only with
  `tests/register-hooks.mjs`. `run-dates.mjs` starts its suites with it from this spec on, so
  their dates are read in Italian too. `test:dates` holds the arithmetic; the sentences, weekday
  names included, are held by `test:verdicts`.

## 6. Tests

`tests/run-dates.mjs` takes the suites to run as arguments, and `package.json` reads
`"test:dates": "node tests/run-dates.mjs tests/dates.test.mts tests/workdays.test.mts"`. Its header
says that it runs the suites it is given once per zone, and with the hooks. Its body:

```js
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const suites = process.argv.slice(2);
if (suites.length === 0) {
  console.error("Uso: node tests/run-dates.mjs <suite…>");
  process.exit(1);
}
const hooks = new URL("./register-hooks.mjs", import.meta.url).href;

const ZONES = ["America/Los_Angeles", "Asia/Tokyo", "Europe/Rome", "UTC"];

let failed = 0;
for (const zone of ZONES) {
  for (const suite of suites) {
    const run = spawnSync(process.execPath, ["--import", hooks, resolve(suite)], {
      env: { ...process.env, TZ: zone },
      stdio: "inherit",
      // A day-by-day loop that never reaches its end must fail, not hang the run.
      timeout: 20_000,
    });
    if (run.status !== 0) {
      failed += 1;
      console.log(`\n  ${suite} · ${zone}: ${run.error ? run.error.message : `uscita ${run.status}`}`);
    }
  }
}

console.log(failed === 0 ? `\n  Tutti i fusi orari OK (${ZONES.length})\n` : `\n  ${failed} corse fallite\n`);
process.exit(failed > 0 ? 1 : 0);
```

`tests/workdays.test.mts`, built like `dates.test.mts`, once per zone (Los Angeles, Tokyo, Rome,
UTC):

| Check | Mutation |
|---|---|
| `workdaysBetween("2026-01-09", "2026-01-12")` (Fri → Mon) is 1; Fri → Sat 0; Mon → Fri 4; Mon → next Mon 5; reversed arguments give the negative; a day to itself 0 | Count `cursor < to` instead of `<=` |
| Sat 2026-01-10 → Fri 2026-01-09 is `0`, with the strict `assert.equal` that tells it from `-0` | `return -workdaysBetween(to, from)` |
| Across a year end: Wed 2025-12-31 → Fri 2026-01-02 is 2 | Drop the year from the first comparison: `to.slice(5) < from.slice(5)` |
| Across a month end: Fri 2026-01-30 → Mon 2026-02-02 is 1; across a 29 February: Mon 2028-02-28 → Wed 2028-03-01 is 2 | Compare the days of the month in the loop: `cursor.slice(8) <= to.slice(8)` |
| Across the DST changes, Fri → Mon is 1 in every zone: Rome 2026-03-27 → 03-30 and 2026-10-23 → 10-26; Los Angeles 2026-03-06 → 03-09 and 2026-10-30 → 11-02 | Run the loop `Math.floor((local midnight of to − local midnight of from) / 86 400 000)` times instead of up to `to`: red in Rome and in Los Angeles, on their March dates |
| `workdaysSpan` Mon → Fri is 5; Sat → Sun 0; Sat → Mon 1; `to` before `from` 0 | Drop the `isWorkday(from)` term |
| `addWorkdays(Fri, 1)` is Mon; `(Fri, 0)` is Fri; `(Sat, 1)` is Mon; `(Mon, 5)` is next Mon; `(Fri, -1)` is Fri | Decrement on every day |
| `workdayOnOrAfter(Sat)` is Mon, `(Mon)` is Mon; `workdayOnOrBefore(Sun)` is Fri | Swap the direction |
| `readDue`: equal → today; due Sun, today Fri → ahead 0; due Fri, today Sat → late 0; due Fri, today Mon → late 1 | Return `late` when `workdays` is 0 |
| `shiftDay("2026-01-01", -1)` is `2025-12-31`; `shiftDay("2026-01-09", 21)` is `2026-01-30` | Ignore the sign: `Math.abs(days)` |

`test:verdicts`:

| Check | Mutation |
|---|---|
| `describeDue` gives «scade oggi», «scade domenica», «fra 3 giorni lavorativi», «fra 1 giorno lavorativo», «scaduto venerdì», «in ritardo di 1 giorno lavorativo», «in ritardo di 2 giorni lavorativi» | Drop the zero branches |
| `readTask` headline on Monday for a task due the Friday before: «In ritardo di un giorno lavorativo.»; on the Saturday: «Scaduto venerdì.», sentiment `bad` | Use `daysUntilDue` |
| `readTask` detail on a Friday: due the Sunday after, «Scade domenica.» with no `warn` or `bad` run; due the Monday after, «Manca 1 giorno lavorativo alla scadenza.»; due the Tuesday after, «Mancano 2 giorni lavorativi alla scadenza.» | Always write «Mancano» |
| `readToday` on a Sunday, with one task and one step due the day before, one task due that Sunday and one due the Monday after: the four sets hold the ids the calendar gives (C5), and the paragraph says «la più vecchia da sabato» | Decide «late» by `workdays > 0` |
| `readTaskList` on a Sunday, one task due the day before: «Uno è già scaduto.» | Decide «overdue» by `workdays > 0` |
| `nextDecisions`: a late task carries `due` as a day key, also from the old UTC-midnight shape | Fill `due` with the stored string |
| Source check (C4), below | Write «giorni» alone in `readTask` |

The source check reads `src/lib/verdicts.ts`, `src/lib/workdays.ts` and every `.ts` and `.tsx` file
under `src/app` and `src/components`, strips the comments, and expects no match of

```js
/\bgiorn[oi]\b(?!-|\s+(?:lavorativ[oi]|di\s+lavoro|di\s+calendario|della\s+scadenza|più\s+affollato|lavorato)(?![a-zà-ù]))/g
```

What it lets through, listed beside it in the test: «giorno lavorativo / giorni lavorativi»,
«giorno / giorni di lavoro», «giorni di calendario», «il giorno della scadenza», «il giorno più
affollato», «al giorno lavorato», and the `giorno-` ids of Timeline; «Buongiorno» is not a match.
The test tries the expression on each of these and on «3 giorni», which it must refuse. The prompt
(`src/lib/aiPrompt.ts`) is not read: it is not a screen. A spec that needs another form adds it
there in its own commit.

Four existing checks of `tests/verdicts.test.mts` change their words, with its clock on Thursday
27 August 2026: due on the 26th, «la più vecchia da 1 giorno lavorativo»; what is left of August,
«2 giorni lavorativi»; due on the 20th, «In ritardo di 5 giorni lavorativi.»; and the check on
the singular verb, whose «Manca 1 giorno alla scadenza» (due on the 28th) becomes «Manca 1 giorno
lavorativo alla scadenza» and whose plural, today «Mancano 3 giorni» for a task due on Sunday the
30th, needs a due date on a working day.

## 7. Verification

The clocks, all after the seeding: **F** is the first Friday after the seeding day, **S** the
Saturday and **M** the Monday that follow it. The script always plants two decoy tasks, «todo» and
without steps: «Preventivo fenicottero», due on F, and «Catalogo ornitorinco», due on the Sunday
between S and M. It also empties the due date of the seed's `preventivo-rossi`,
`migrazione-listino` and `m2`, so that both decoys fit in the five rows of Oggi; `s2a` keeps its
own, and is the row with the longest context.

**Before** (on the merge of the spec implemented before this one), in Verdetto light, in full, at
1440 and 390:

- at M and at S: `/`, `/tasks`, the page of «Preventivo fenicottero»;
- at F: `/insights`, the page of «Catalogo ornitorinco», `/report`, `/timeline`.

The first viewport of `/`, `/insights` and the page of «Preventivo fenicottero», in the four
worlds, light and dark (R4).

**After**: the same pairs: the distances and their words change, nothing else.

| Phase | Expected |
|---|---|
| A | The same rows are red and amber as before (C5); Report and Timeline identical; on Insights only the days-left clause and the labels of «Nelle prossime tre settimane» change |
| B | No object |
| C | C2: «Preventivo fenicottero» reads «in ritardo di 1 giorno lavorativo» on Oggi and «In ritardo di un giorno lavorativo.» on its page at M, «scaduto venerdì» and «Scaduto venerdì.» at S. C3: «Catalogo ornitorinco» reads «scade domenica» in Insights and «Scade domenica.» on its page at F, neither in amber |
| D, E | No object: no route, no rule |
| F | Look: the pairs; and a probe on Oggi at M, at 640, 768, 1023, 1024 and 1440 px: the page does not scroll sideways, no title is narrower than its longest word, no due phrase leaves its row. Read: every sentence with a distance in days is listed in the artifact with the two dates it was computed from and the count recomputed by hand from a calendar; an agent that has not read this spec is asked how late «Preventivo fenicottero» is at M, and when «Catalogo ornitorinco» is due at F, from the pages alone |
| G | The decoys and the script removed; emulators and `next dev` stopped by PID |

Impact on who uses the app: on a Monday morning the late counts are smaller than they were on
Friday's calendar count, and every distance carries the word «lavorativi». Between 640 and
1023 px the rows of Oggi stack, as they do on a phone.

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». Nothing to deploy beside the site.

## 9. Documentation

- **`doc/guide/giorni.md`** (new): the contract of `workdays.ts`, A25 («late is a calendar fact,
  its distance is in working days»), the two zero cases with an example each, what a weekend due
  date reads on the Thursday before and on the Monday after, «giorni lavorativi» against «giorni
  di lavoro», the holiday limit, and the forms the source check lets through.
- **AGENTS.md** → Rules that are easy to break: «Never print a distance in days from
  `daysUntilDue` or `daysBetweenKeys`. Use `describeDue` or `workdaysBetween`; the calendar
  functions are for placing a day on an axis, never for a sentence.» Code organization: `workdays`
  in `src/lib/` and in `tests/`. Tooling traps, the entry on Italian dates: `test:dates` loads
  `tests/register-hooks.mjs` too, through `run-dates.mjs`; `test:rules` alone does not. The headers
  of `register-hooks.mjs` and `ts-resolve-hook.mjs`, which name the suites that use them, gain
  `test:dates`.
- **CLAUDE.md**: «Two kinds of date» gains the third thing — a *distance* between two days is in
  working days; Main modules; the `test:dates` row (two files, four zones); Known risks gains the
  holiday limit; «Latest» holds this session alone, and the file ends no longer than it began,
  Main modules and Tests aside (R11).
- **README.md**: the `test:dates` line (dates and working days, each check × 4 timezones), «Two
  kinds of date» with the same third thing, `workdays.ts` in the structure (R12). The suite runs
  inside `test:dates`, so the command lists of WORKFLOW.md § 3 and AGENTS.md do not change.
- **PRODUCT.md**: Capabilities gains one line on working days.
- **DESIGN.md** → the Split Quantity Rule: «The due phrase of a row (`describeDue`) is a readout, set
  whole in mono; the rule holds for sentences.»
- **Draft Release Temp.md** → «🔧 Improvements»: distances in days are counted Monday to Friday.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Duration of a job, slippage, days spent waiting | 07 (the dates), 15 and 16 (where they are shown) |
| The least a duration can be: `workdaysSpan` is 0 for a task started and closed inside a weekend | 07, 13 and 16, each where it shows a duration |
| How many days he worked, «giorni di lavoro» | 08 |
| The days spent waiting on Oggi's rows, which read the `now` of `nextDecisions` | 07 |
| A calendar of holidays, personal leave | Not planned: A27 |
| A working week other than Monday–Friday | Not planned; `isWorkday` is the one place it would change |

---

`/implementa doc/spec/compagno/06-working-days.md` · Opus · medium · M · a small pure module, but a
contract eight later specs count with and a change to the wording of every verdict about lateness.
