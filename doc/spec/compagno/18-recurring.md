# 18 · Recurring jobs

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 06 (`workdays`), 07 (create with facts), 08 (`Worked`) merged. Unblocks: nothing; it
> is the last spec of the series.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 05–17.

Some of the owner's work comes back on a calendar: every week on a day, every month on a day, at
each month's end, each quarter, once a year (D41). The app has no notion of it. Each time the job
is created again by hand from the form on `/tasks` (`src/app/tasks/page.tsx`), its steps typed
again, and nothing connects one month's occurrence to the next — so «how long does this usually
take» cannot be said about the one kind of work for which it is most true.

## 2. Goal and criteria

A recurring job is defined once — title, steps, cadence — and each period the app creates its
occurrence as an ordinary job the first time the app is opened on or after the day. An occurrence
knows its siblings, and says what they usually took.

| # | Criterion | Proof |
|---|---|---|
| C1 | A recurring job can be created, edited, paused and deleted from `/tasks`; deleting it leaves the jobs it already created | Browser against the emulators, read back |
| C2 | The five cadences produce the right days: a weekday every week; a day of the month, moved to the next working day when it falls on a weekend and to the month's last day when the month is shorter; the last working day of each month; the first working day of each quarter; a date each year, moved to the next working day | `test:routines` on `occurrencesBetween`, in four time zones |
| C3 | Opening the app on or after an occurrence's day creates one job with the routine's steps, tags, priority and — when set — a deadline that many working days later | Browser with the clock moved; documents read back |
| C4 | Two tabs opened at the same moment create one job, not two | Script: two contexts loaded in parallel; one `tasks` document with that `routineId` and `occurrenceOn` |
| C5 | When several occurrences were missed, only the latest is created, and it says how many were skipped | `test:routines` on `dueOccurrence`; browser with the clock moved three months |
| C6 | An occurrence's page says what the closed ones before it usually took, once there are three | `test:routines` on `typicalOccurrence`; `test:verdicts` |
| C7 | A paused routine creates nothing; resumed, it starts from the next occurrence and does not create the ones missed while paused | `test:routines`; browser |
| C8 | The demo account creates nothing and sees the routines it has | Script as `admin@example.com`; no write in the network log |
| C9 | Another account cannot read or write a routine; a step cannot be created under another account's task, in a transaction or outside | `test:rules` |
| C10 | A failure to create an occurrence is said on Oggi, with «Riprova», and is not retried in a loop | Script with the emulator refusing `tasks` writes |

What the owner must see in the artifact: the section «Ricorrenti» with three routines, the
dialog, Oggi on the morning an occurrence appears, an occurrence's page with «di solito…», and a
table of the next six occurrence days of each cadence from a given date.

## 3. Decisions

**The owner's** (2026-12-25): D23 recurring jobs · D41 the cadences — weekly on a fixed day;
monthly on a fixed day, on the next working day if it falls on a weekend; monthly at month's end,
on the last working day; quarterly on the first working day; yearly on a date.

**Adopted, reversible:**

- **A85 · An occurrence is created when the app is opened**, not by a server on a clock: the app
  has no server that writes (and must not have one). A day on which the app is never opened
  creates nothing, and the next opening creates the latest occurrence only (C5).
- **A86 · A weekly cadence is a working day, Monday to Friday.**
- **A87 · A yearly date that falls on a weekend moves to the next working day**, like the
  monthly one; D41 did not say, and the monthly rule is the owner's own.
- **A88 · Editing a routine changes the occurrences to come**, never the jobs already created.
- **A89 · The occurrence's title is the routine's title and the period**: «Riepilogo mensile ·
  gennaio 2026».
- **A90 · Cattura does not create or change routines.** A recurring job is defined once, in a
  form.

## 4. The solution

### 4.1 Data

```ts
export type Cadence =
  | { kind: "weekly"; weekday: 1 | 2 | 3 | 4 | 5 }
  | { kind: "monthly"; day: number }
  | { kind: "month_end" }
  | { kind: "quarterly" }
  | { kind: "yearly"; month: number; day: number };

/** A job that comes back on a calendar. Each period it creates one ordinary task. */
export interface Routine {
  id: EntityId;
  userId: EntityId;
  title: string;
  description?: string;
  tags: string[];
  priority?: TaskPriority;
  /** An outline, as in a capture plan: reading order, with a level. */
  steps: Array<{ title: string; level: number }>;
  cadence: Cadence;
  /** The occurrence is due this many working days after its day. Absent: no deadline. */
  dueAfterWorkdays?: number;
  active: boolean;
  /** The day of the last occurrence created, or the day it was resumed from. */
  lastOccurrence?: DayKey;
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export interface Task extends Course {
  // …
  routineId?: EntityId;
  occurrenceOn?: DayKey;
  /** How many occurrences were missed before this one was created. */
  skippedBefore?: number;
}
```

Snapshot: a sixth read, `routines` where `userId == uid`.

`firestore.rules`:

```
function validRoutine(data) {
  return data.title is string && data.title.size() > 0 && data.title.size() <= 500 &&
    isText(data.get('description', null), 20000) &&
    validTags(data.get('tags', null)) &&
    data.steps is list && data.steps.size() <= 40 &&
    data.cadence is map &&
    data.cadence.kind in ['weekly', 'monthly', 'month_end', 'quarterly', 'yearly'] &&
    data.active is bool;
}

match /routines/{routineId} {
  allow read: if ownsResource(resource.data);
  allow delete: if mayWrite() && ownsResource(resource.data);
  allow create: if mayWrite() && ownsResource(request.resource.data) && validRoutine(request.resource.data);
  allow update: if mayWrite() && ownsResource(resource.data) && ownsResource(request.resource.data) &&
                   keepsOwner() && validRoutine(request.resource.data);
}
```

and the `steps` **create** rule reads the task from the state after the write —
`taskOwnedAfter(request.resource.data.taskId)` in place of `taskOwned(…)` — because an occurrence
and its steps are created in one transaction.

### 4.2 `src/lib/routines.ts` (new, pure)

```ts
/**
 * When a recurring job is due again.
 *
 * Pure calendar arithmetic over day keys. Nothing here knows about Firestore or about «now»:
 * the caller says which day it is, so a tab left open overnight and a test both get an answer.
 */
import { dayKeyToLocalDate, formatDayKey, localDayKey, type DayKey } from "./dates";
import { workdayOnOrAfter, workdayOnOrBefore } from "./workdays";
import type { Cadence, Routine } from "./types";

const key = (year: number, monthIndex: number, day: number): DayKey =>
  localDayKey(new Date(year, monthIndex, day));
const lastDayOfMonth = (year: number, monthIndex: number): number =>
  new Date(year, monthIndex + 1, 0).getDate();

/** The occurrence of a cadence in the period that contains `day`'s year and month. */
const occurrenceIn = (cadence: Cadence, year: number, monthIndex: number): DayKey | null => {
  switch (cadence.kind) {
    case "monthly":
      return workdayOnOrAfter(key(year, monthIndex, Math.min(cadence.day, lastDayOfMonth(year, monthIndex))));
    case "month_end":
      return workdayOnOrBefore(key(year, monthIndex, lastDayOfMonth(year, monthIndex)));
    case "quarterly":
      return monthIndex % 3 === 0 ? workdayOnOrAfter(key(year, monthIndex, 1)) : null;
    case "yearly":
      return monthIndex === cadence.month - 1
        ? workdayOnOrAfter(key(year, monthIndex, Math.min(cadence.day, lastDayOfMonth(year, monthIndex))))
        : null;
    default:
      return null;
  }
};

/**
 * Every occurrence after `after` (excluded) up to `until` (included), oldest first.
 */
export const occurrencesBetween = (cadence: Cadence, after: DayKey, until: DayKey): DayKey[] => {
  if (until <= after) return [];
  const days: DayKey[] = [];

  if (cadence.kind === "weekly") {
    const cursor = dayKeyToLocalDate(after);
    cursor.setDate(cursor.getDate() + 1);
    for (let day = localDayKey(cursor); day <= until; day = localDayKey(cursor)) {
      if (cursor.getDay() === cadence.weekday) days.push(day);
      cursor.setDate(cursor.getDate() + 1);
    }
    return days;
  }

  // Month by month, one month before `after` (a monthly day moved past a weekend can land in the
  // next month) to the month of `until`.
  const start = dayKeyToLocalDate(after);
  const end = dayKeyToLocalDate(until);
  for (
    let cursor = new Date(start.getFullYear(), start.getMonth() - 1, 1);
    cursor <= end;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
  ) {
    const day = occurrenceIn(cadence, cursor.getFullYear(), cursor.getMonth());
    if (day && day > after && day <= until) days.push(day);
  }
  return days.sort();
};

export type DueOccurrence = { day: DayKey; skipped: number };

/** The occurrence to create today, if any: the latest one missed, with how many came before it. */
export const dueOccurrence = (routine: Routine, today: DayKey): DueOccurrence | null => {
  if (!routine.active) return null;
  const created = localDayKey(new Date(routine.createdAt));
  // A new routine starts from the day before it was made, so one created on its own day fires.
  const dayBefore = dayKeyToLocalDate(created);
  dayBefore.setDate(dayBefore.getDate() - 1);
  const after = routine.lastOccurrence ?? localDayKey(dayBefore);
  const due = occurrencesBetween(routine.cadence, after, today);
  return due.length === 0 ? null : { day: due[due.length - 1], skipped: due.length - 1 };
};

/** The next occurrence after `today`, for the list. */
export const nextOccurrence = (cadence: Cadence, today: DayKey): DayKey => {
  const horizon = dayKeyToLocalDate(today);
  horizon.setFullYear(horizon.getFullYear() + 2);
  return occurrencesBetween(cadence, today, localDayKey(horizon))[0];
};

/** «Riepilogo mensile · gennaio 2026». */
export const occurrenceTitle = (routine: Routine, day: DayKey): string => {
  const date = dayKeyToLocalDate(day);
  const year = date.getFullYear();
  const label =
    routine.cadence.kind === "weekly"
      ? `settimana del ${formatDayKey(day, { day: "numeric", month: "long" })}`
      : routine.cadence.kind === "quarterly"
      ? `${Math.floor(date.getMonth() / 3) + 1}º trimestre ${year}`
      : routine.cadence.kind === "yearly"
      ? String(year)
      : formatDayKey(day, { month: "long", year: "numeric" });
  return `${routine.title} · ${label}`;
};

/** The cadence in words, for the list and the dialog. */
export const describeCadence = (cadence: Cadence): string => {
  const weekdays = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì"];
  switch (cadence.kind) {
    case "weekly":
      return `ogni ${weekdays[cadence.weekday - 1]}`;
    case "monthly":
      return `ogni mese, il ${cadence.day}`;
    case "month_end":
      return "ogni mese, l'ultimo giorno lavorativo";
    case "quarterly":
      return "ogni trimestre, il primo giorno lavorativo";
    case "yearly":
      return `ogni anno, il ${formatDayKey(key(2024, cadence.month - 1, cadence.day), {
        day: "numeric",
        month: "long",
      })}`;
  }
};

/** A cadence read without trusting it: from the dialog, or from a stored document. */
export const readCadence = (raw: unknown): Cadence | null => {
  if (typeof raw !== "object" || raw === null) return null;
  const source = raw as Record<string, unknown>;
  const whole = (value: unknown, min: number, max: number): number | null =>
    typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null;
  switch (source.kind) {
    case "weekly": {
      const weekday = whole(source.weekday, 1, 5);
      return weekday ? { kind: "weekly", weekday: weekday as 1 | 2 | 3 | 4 | 5 } : null;
    }
    case "monthly": {
      const day = whole(source.day, 1, 31);
      return day ? { kind: "monthly", day } : null;
    }
    case "month_end":
      return { kind: "month_end" };
    case "quarterly":
      return { kind: "quarterly" };
    case "yearly": {
      const month = whole(source.month, 1, 12);
      const day = whole(source.day, 1, 31);
      return month && day ? { kind: "yearly", month, day } : null;
    }
    default:
      return null;
  }
};

/** One step per line; two leading spaces per level. Levels are settled like a capture outline's. */
export const parseOutline = (text: string): Array<{ title: string; level: number }> => {
  const steps: Array<{ title: string; level: number }> = [];
  let previous = -1;
  text.split("\n").forEach((line) => {
    const title = line.trim().slice(0, 500);
    if (!title) return;
    const indent = Math.floor((line.length - line.trimStart().length) / 2);
    const level = Math.max(0, Math.min(indent, previous + 1, 2));
    previous = level;
    steps.push({ title, level });
  });
  return steps.slice(0, 40);
};
```

`typicalOccurrence(tasks, worked, routineId)`: over the closed tasks with that `routineId` that
have `startedOn` and `closedOn` — when there are at least three, `{ cases, days, hours }` with the
**median** worked days (`worked.byTask`) and the median of the total minutes as an attributed
`Hours` (so it reads «circa»); otherwise `null`.

### 4.3 Creating an occurrence (`useTaskStore`)

`spawnDueRoutines(today: DayKey): Promise<string[]>` — returns one sentence per failure. For each
routine with `dueOccurrence(routine, today)`:

```ts
await runTransaction(db, async (transaction) => {
  const routineRef = doc(db, "routines", routine.id);
  const fresh = await transaction.get(routineRef);
  // Another tab got there first, or the routine was paused or deleted meanwhile.
  if (!fresh.exists() || fresh.data().active !== true) return;
  if ((fresh.data().lastOccurrence ?? "") >= occurrence.day) return;

  const taskRef = doc(collection(db, "tasks"));
  transaction.update(routineRef, { lastOccurrence: occurrence.day, updatedAt: nowIso });
  transaction.set(taskRef, {
    userId: uid,
    title: occurrenceTitle(routine, occurrence.day),
    description: routine.description ?? null,
    status: "todo",
    priority: routine.priority ?? null,
    tags: routine.tags,
    dueDate:
      routine.dueAfterWorkdays === undefined
        ? null
        : addWorkdays(occurrence.day, routine.dueAfterWorkdays),
    routineId: routine.id,
    occurrenceOn: occurrence.day,
    skippedBefore: occurrence.skipped,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  // Parents before children: every step's id is made here, so a child can name its parent.
  const refs = resolveOutline(routine.steps.map((step) => ({ ...step, status: "todo" as const })));
  const ids = refs.map(() => doc(collection(db, "steps")));
  refs.forEach(({ draft, parentIndex, order }, index) => {
    transaction.set(ids[index], {
      userId: uid,
      taskId: taskRef.id,
      parentStepId: parentIndex === null ? null : ids[parentIndex].id,
      title: draft.title,
      description: null,
      status: "todo",
      order,
      dueDate: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });
});
```

The transaction reads the routine and nothing else — a document that exists and that the rules
let its owner read — which is what makes C4 hold: the second tab's transaction retries, sees
`lastOccurrence` moved, and writes nothing.

When it runs: an effect in the store, once per uid per local day, after the first successful
hydration (`hydratedUid === uid`), skipped when `isReadOnly`. It sets `routineError: string |
null` in the store (the joined failures) and re-reads once if anything was created. A failure is
not retried until the next day or until «Riprova» calls `spawnDueRoutines` again (C10).

Store methods: `createRoutine`, `updateRoutine`, `deleteRoutine` (the routine only: A88, C1),
`setRoutineActive(id, active)` — which on resuming writes `lastOccurrence: today` so the missed
ones are not created (C7).

### 4.4 Screens

- **`/tasks`**, a last section «Ricorrenti»: a ruled list — title, `describeCadence`, «prossima:
  *d*» (`nextOccurrence`; «in pausa» in `ink-muted` when not active), and the actions «Modifica»,
  «Metti in pausa» / «Riprendi», «Elimina»; a secondary button «Nuovo ricorrente». Not rendered
  for the read-only account unless it has routines, and then without actions.
- **Routine dialog**: «Titolo» (required); «Descrizione»; «Tag» (comma-separated, as the task
  form); «Priorità»; «Step» (`TextArea`, hint «Uno per riga. Due spazi davanti per metterlo sotto
  quello sopra.», parsed by `parseOutline`, with the parsed outline shown under it as a numbered
  preview through `outlineRows`); «Ogni» (`Select`: settimana, mese, fine mese, trimestre, anno)
  with its own controls — a weekday `Select`; a day `number` 1–31 with the hint «Se cade di sabato
  o domenica, il primo giorno lavorativo dopo. Nei mesi più corti, l'ultimo giorno.»; nothing;
  nothing; a month `Select` and a day; «Scade dopo» (`number`, 0–60, optional) «giorni lavorativi».
  Under the controls, live: «Le prossime: *d*, *d*, *d*.» from `occurrencesBetween`.
- **Oggi**: when `routineError` is set, an `ErrorNote` «Non sono riuscito a creare *n* lavori
  ricorrenti.» with `onRetry`. A job created today from a routine needs no special row: it is a
  job, and Oggi lists it by its deadline like any other.
- **Task page** of an occurrence: under the title, a mono line «ricorrente: *describeCadence*»;
  `readTask` gains two sentences — «Di solito *d* giorni di lavoro, *circa h* (*k* volte).» when
  `typicalOccurrence` is not null, and «Ne sono saltate *n* prima di questa.» when
  `skippedBefore > 0`.

## 5. Constraints and traps

- **«Never let the server write to Firestore»** is why an occurrence is created by the client
  (A85); a scheduled function would be the second boundary the project refuses to keep.
- **«Never add a write path that skips `ensureCanWrite`»**: `spawnDueRoutines` checks it first and
  returns `[]` for the read-only account without attempting a write (C8).
- **A transaction may read only what the rules let it read**: the routine exists and is the
  caller's. It must **not** read the task it is about to create — the rules refuse the read of a
  document that does not exist (the trap recorded in CLAUDE.md for the old session log).
- **`taskOwnedAfter` on step creation** widens nothing: after the write the task either exists
  and is the caller's, or the step is refused.
- **«Never sort a flat step list by `order`»**: orders come from `resolveOutline`, per parent.
- **A tab left open overnight**: the effect is keyed on the local day from `useNow`, so the
  morning's occurrence appears without a reload.
- **Monthly on the 31st**: February's occurrence is its last day, moved off a weekend — into
  March when the 28th is a Saturday. `occurrencesBetween` starts a month early for exactly this.
- **DST**: every `Date` here is built from local parts and read back with `localDayKey`; the suite
  runs in four zones.
- **Nothing of the owner's real work in a tracked file**: seeds and tests use «Riepilogo
  mensile», «Controllo settimanale», «Chiusura trimestrale».

## 6. Tests

New suite `npm run test:routines` → `tests/routines.test.mts`, run once per zone by
`tests/run-dates.mjs`; in `npm test` after `test:report`.

| Check | Mutation |
|---|---|
| Weekly on Monday, after a Monday, until the Monday three weeks later → three days; `until` on the Sunday before → two | Include `after` |
| Monthly on the 15th: a Saturday 15th gives Monday the 17th; a Sunday 15th gives the 16th | `workdayOnOrBefore` |
| Monthly on the 31st: 30 April for April; for a February whose 28th is a Saturday, Monday 2 March — and March's own occurrence, the 31st, is a second, separate day | Start the month loop at `after`'s month |
| Month end: the last working day of each month across a year end | Use the last calendar day |
| Quarterly: the first working day of January, April, July, October only | `% 3 === 1` |
| Yearly on 1 January when it is a Saturday → Monday the 3rd; 29 February in a common year → 28 February, moved if needed | No `Math.min` |
| `dueOccurrence`: created today on its own day → today, skipped 0; three months unopened → the latest, skipped 2; `lastOccurrence` today → null; inactive → null | Return the first |
| `nextOccurrence` is strictly after today | `>=` |
| `occurrenceTitle` for each cadence; `describeCadence` for each | — |
| `readCadence`: weekday 6, day 0, month 13, an unknown kind → null | Accept any number |
| `parseOutline`: blank lines skipped; an indent that jumps two levels is clamped to one below the previous; 41 lines → 40; a tab is not an indent | Clamp to 0..2 only |
| `typicalOccurrence`: two closed → null; three → the medians; an open occurrence is not a case | Use the mean |

`test:verdicts`: `readTask`'s two new sentences. `test:rules`: alice's routine ✓/bob ✗ on every
verb; a routine with 41 steps, no cadence, a cadence kind `daily` ✗; a task and its steps created
in one transaction ✓; a step for a task that does not exist ✗; a step for bob's task ✗; the demo
account ✗ on every write. Mutation: `taskOwned` back in the step rule (the transaction case goes
red).

## 7. Verification

**Before** (on the merge of 17): `/tasks` and `/` — Verdetto light, 1440 and 390.

**After**: `/tasks` with no routine (the new button only), with three; the dialog for each
cadence; `/` on the morning of an occurrence and with a failed creation; an occurrence's page with
«di solito» — Verdetto and Erg, light and dark at 1440; `/tasks` and the dialog at 390.

| Phase | Expected |
|---|---|
| A | `/tasks` and every job without a `routineId` unchanged |
| B | Clock moved to an occurrence's day: the job exists after the first load |
| C | C1, C3, C4, C5, C7, C10, each read back from the emulator |
| D | Client SDK under the test user: a step written for a task of another uid inside a transaction is refused |
| E | C8, C9 |
| F | Look: the pairs. Use: every cadence in the dialog shows its next three days and they match the table; an outline of 12 lines with nesting; pause, resume, delete. Read: **the table of the next six occurrence days of each cadence from 2026-01-28, computed by hand from a calendar**, beside what the dialog prints; an agent that has not read this spec is asked what happens if the app is not opened for three months |
| G | Emulators and `next dev` stopped by PID; planted routines removed |

Impact on who uses the app: a new section at the bottom of the task list; jobs that appear on
their own on the days he said.

Owner's step, named: **`firebase deploy --only firestore:rules`**, before the merge: the
transaction's step writes are refused by the old rule.

## 8. Rollout

Rules, then merge on «ok, unisci». On the live site: create a weekly routine for today; reload:
its job is there once. Probe the deny half with a second account by an `update` of `updatedAt` on
a routine id it does not own.

## 9. Documentation

- **PRODUCT.md**: Capabilities — recurring jobs, how and when an occurrence appears (A85), what a
  missed one does.
- **`doc/guide/ricorrenti.md`** (new): the five cadences with their rules and one example each,
  the transaction and why it reads only the routine, pause and resume, A88.
- **AGENTS.md**: Data model (`routines`; `routineId`, `occurrenceOn`, `skippedBefore` on a task),
  Firestore rules (steps use `taskOwnedAfter`), Code organization.
- **CLAUDE.md**: Load-bearing decisions («An occurrence is created by the client, in a
  transaction on its routine»), Main modules, Tests, Known risks (an occurrence appears only when
  the app is opened; the store reads six collections), «Latest». If this is the last spec left in
  `doc/spec/compagno/`, the commit deletes the index and the folder too, and CLAUDE.md says the
  series is complete (index, rule R9).
- **Draft Release Temp.md** → New Features: recurring jobs.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Creating occurrences while the app is closed | Not planned: it needs a server that writes |
| A recurring job defined by a sentence to Cattura | Not planned: A90 |
| A cadence every N days, or twice a month | Not planned in this series: D41 lists the five |
| Recurring projects | Not planned |

---

`/implementa doc/spec/compagno/18-recurring.md` · Opus · medium · L · calendar arithmetic that must
hold in every zone, a transaction that is the only guard against duplicates, and a rule change on
steps.
