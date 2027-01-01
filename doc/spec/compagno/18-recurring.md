# 18 · Recurring jobs

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 06 (`workdays`), 07 (`creationRecords`), 08 (`Worked`), 16 (`weekStart`,
> `typicalDurations`) merged; 16 brings 09 (`closed`) and 14 (the sections of `/tasks`) with it.
> Unblocks: nothing.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by the specs merged before it.

Some of the owner's work comes back on a calendar: every week on a day, every month on a day, at
each month's end, each quarter, once a year (D41). The app has no notion of it. Each time the job
is created again by hand from the form on `/tasks` (`src/app/tasks/page.tsx`), its steps typed
again, and nothing connects one month's occurrence to the next — so «how long does this usually
take» cannot be said about the one kind of work for which it is most true.

## 2. Goal and criteria

A recurring job is defined once — title, steps, cadence — and each period the app creates its
occurrence as an ordinary job the first time the app is open on or after the day. An occurrence
knows its siblings: it says what the ones before it took, and whether the last of them is still
open.

| # | Criterion | Proof |
|---|---|---|
| C1 | A recurring job can be created, edited, paused and deleted from `/tasks`; deleting it leaves the jobs it already created | Browser against the emulators, read back; `test:routines` on `formatOutline` |
| C2 | The five cadences produce the right days: a weekday every week; a day of the month, moved to the next working day when it falls on a weekend and to the month's last day when the month is shorter; the last working day of each month; the first working day of each quarter; a date each year, moved to the next working day. An occurrence is titled with the period it belongs to, also when its day moved into the next one | `test:routines` on `occurrencesBetween` and `occurrenceTitle`, in four time zones |
| C3 | Opening the app on or after an occurrence's day creates one job with the routine's steps, tags, priority and — when set — a deadline that many working days after the occurrence's day, with the deadline as the first record of its history | Browser with the clock moved; documents read back |
| C4 | Two tabs opened at the same moment create one job, not two; a tab that holds an old copy of the routine creates the job from the stored one | Script: two contexts loaded in parallel; one `tasks` document with that `routineId` and `occurrenceOn`; a routine renamed in one context while the other stays open |
| C5 | When several occurrences were missed, only the latest is created, and it says how many were skipped | `test:routines` on `dueOccurrence`; browser with the clock moved three months |
| C6 | An occurrence's page says what the closed ones before it took, once there are three | `test:routines` on `typicalOccurrence`; `test:verdicts` |
| C7 | A paused routine creates nothing; resumed, it creates that same day's occurrence when there is one and it does not exist yet, and never the ones missed while paused | `test:routines` on `startAfterResume`; browser |
| C8 | The demo account creates nothing and sees the routines it has | Script as `admin@example.com`; no write in the network log |
| C9 | Another account cannot read or write a routine; a step cannot be created under another account's task, in a transaction or outside | `test:rules` |
| C10 | A failure to create an occurrence is said on Oggi, with the routine's title and «Riprova»; it is tried again by «Riprova», by a reload and on the next day, never in a loop | Script with the emulator refusing `tasks` creates; the attempts counted in the network log |
| C11 | A routine created on a day of its own cadence creates that day's occurrence as soon as it is saved | Browser, read back, with no reload |
| C12 | A changed cadence starts from the day after the change and never creates a job for a day already gone | `test:routines` on `startAfterEdit`; browser |
| C13 | An occurrence born while the one before is still open says «Quella prima è ancora aperta.», with the link to it | `test:routines` on `previousStillOpen`; capture |
| C14 | Occurrences do not enter the usual durations by tag, and Cattura's list of closed jobs carries one line per routine | `test:jobs` on `typicalDurations`; `test:capture` on `buildCapturePayload` |
| C15 | «Ogni lunedì devo…» told to Cattura is proposed as one job, and «Da sapere» says where recurring ones are made | `test:capture`: the sentence is in the prompt |

What the owner must see in the artifact: the section «Ricorrenti» with three routines, the
dialog, Oggi on the morning an occurrence appears, an occurrence's page with «Le altre volte…» and
with «Quella prima è ancora aperta.», and a table of the next six occurrence days of each cadence
from a given date.

## 3. Decisions

**The owner's** (2026-12-25): D23 recurring jobs · D41 the cadences — weekly on a fixed day;
monthly on a fixed day, on the next working day if it falls on a weekend; monthly at month's end,
on the last working day; quarterly on the first working day; yearly on a date · D47 every hour
figure is read to the quarter hour · D51 the app's word is «task», in every Italian sentence · D52
the new occurrence is created even when the one before is still open, and says so.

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
- **A164 · A routine created or resumed on a day of its cadence creates that day's occurrence at
  once** (C7, C11): whoever defines «ogni lunedì» on a Monday means this Monday too.
- **A165 · Three closed occurrences are enough to say what the others took**, against the five of
  A77: they are the same job done again, not different jobs that share a tag.
- **A166 · Occurrences stay out of the usual durations by tag, and a routine has one line, its
  newest closed occurrence, among the closed jobs Cattura leans on for an estimate.** Forty weekly
  checks of one day each would otherwise be what «di solito» means for their tag, and would push
  every other closed job out of a list of thirty.
- **A167 · «Settimana del» names the Monday**, as on the page «Nel tempo», with the year when it
  is not the current one.
- **A168 · A recurrence told to Cattura becomes one job**, and «Da sapere» reads «I task ricorrenti
  si creano da Task».
- **A169 · A changed cadence counts from the day after the change** (C12). Changing the title, the
  steps or anything else leaves the calendar where it was.
- **A170 · A new routine's dialog opens on «settimana», «lunedì»**, with its next three days
  written under it: a cadence nobody chose is at least one the person reads.
- **A170a · What could not be created is also said above the list «Ricorrenti»**, with the same
  note as on Oggi: a routine saved on its own day fails in front of whoever saved it.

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
  /** Occurrences up to this day are settled: the last one created, or where the calendar restarts. */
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

Snapshot: a sixth collection read, `routines` where `userId == uid`, sorted by `title`.
`toRoutineModel(docSnap: DocumentSnapshot<DocumentData>): Routine | null` passes the stored cadence
through `readCadence` and returns `null` when it is refused; the snapshot leaves such a routine
out. `toTaskModel` reads the three new fields.

`firestore.rules`:

```
function wholeWithin(value, low, high) {
  return value is int && value >= low && value <= high;
}

function validCadence(cadence) {
  return cadence is map && (
    cadence.kind in ['month_end', 'quarterly'] ||
    (cadence.kind == 'weekly' && wholeWithin(cadence.get('weekday', 0), 1, 5)) ||
    (cadence.kind == 'monthly' && wholeWithin(cadence.get('day', 0), 1, 31)) ||
    (cadence.kind == 'yearly' && wholeWithin(cadence.get('month', 0), 1, 12) &&
                                 wholeWithin(cadence.get('day', 0), 1, 31))
  );
}

// 450 and not 500: an occurrence's title is this one and its period, and a task's stops at 500.
function validRoutine(data) {
  return data.title is string && data.title.size() > 0 && data.title.size() <= 450 &&
    isText(data.get('description', null), 20000) &&
    validTags(data.get('tags', null)) &&
    (data.get('priority', null) == null || data.priority in ['low', 'medium', 'high']) &&
    data.steps is list && data.steps.size() <= 40 &&
    validCadence(data.get('cadence', null)) &&
    (data.get('dueAfterWorkdays', null) == null || wholeWithin(data.dueAfterWorkdays, 0, 60)) &&
    (data.get('lastOccurrence', null) == null ||
      (data.lastOccurrence is string && data.lastOccurrence.size() == 10)) &&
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
and its steps are created in one transaction. The rule of `changes` is not touched: it already
accepts `via: 'routine'`.

### 4.2 `src/lib/routines.ts` (new, pure)

```ts
/**
 * When a recurring job is due again.
 *
 * Pure calendar arithmetic over day keys. Nothing here knows about Firestore or about «now»:
 * the caller says which day it is, so a tab left open overnight and a test both get an answer.
 */
import {
  dayKeyToLocalDate,
  formatDayKey,
  instantDayKey,
  localDayKey,
  withArticle,
  type DayKey,
} from "./dates";
import { weekStart } from "./jobs";
import { shiftDay, workdayOnOrAfter, workdayOnOrBefore } from "./workdays";
import { totalMinutes, type Hours, type Worked } from "./worked";
import type { Cadence, Routine, Task } from "./types";

export const MIN_OCCURRENCES_FOR_TYPICAL = 3;
export const MAX_OUTLINE_STEPS = 40;

/**
 * One time a cadence falls due. `period` is the first day of the week or month it belongs to. The
 * two part ways when a weekend pushes the day into the next month: January's may be created on 2
 * February.
 */
export type Occurrence = { day: DayKey; period: DayKey };

const key = (year: number, monthIndex: number, day: number): DayKey =>
  localDayKey(new Date(year, monthIndex, day));
const lastDayOfMonth = (year: number, monthIndex: number): number =>
  new Date(year, monthIndex + 1, 0).getDate();
/** The highest day a yearly date may have in a month (1–12). February's is 29. */
export const maxDayOfMonth = (month: number): number => lastDayOfMonth(2024, month - 1);

/** The day a monthly, quarterly or yearly cadence falls on in one month, if it does. */
const dayInMonth = (cadence: Cadence, year: number, monthIndex: number): DayKey | null => {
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

/** Every occurrence after `after` (excluded) up to `until` (included), oldest first. */
export const occurrencesBetween = (cadence: Cadence, after: DayKey, until: DayKey): Occurrence[] => {
  const found: Occurrence[] = [];

  if (cadence.kind === "weekly") {
    for (let day = shiftDay(after, 1); day <= until; day = shiftDay(day, 1)) {
      if (dayKeyToLocalDate(day).getDay() === cadence.weekday) {
        found.push({ day, period: weekStart(day) });
      }
    }
    return found;
  }

  // Month by month, from the month before `after` (a day moved past a weekend can land in the
  // next month) to the month of `until`.
  const start = dayKeyToLocalDate(after);
  const end = dayKeyToLocalDate(until);
  for (
    let cursor = new Date(start.getFullYear(), start.getMonth() - 1, 1);
    cursor <= end;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
  ) {
    const day = dayInMonth(cadence, cursor.getFullYear(), cursor.getMonth());
    if (day && day > after && day <= until) found.push({ day, period: localDayKey(cursor) });
  }
  return found;
};

export type DueOccurrence = Occurrence & { skipped: number };

/** The occurrence to create today, if any: the latest one missed, with how many came before it. */
export const dueOccurrence = (routine: Routine, today: DayKey): DueOccurrence | null => {
  if (!routine.active) return null;
  // A new routine counts from the day before it was made, so one made on its own day fires.
  const after = routine.lastOccurrence ?? shiftDay(instantDayKey(routine.createdAt), -1);
  const due = occurrencesBetween(routine.cadence, after, today);
  return due.length === 0 ? null : { ...due[due.length - 1], skipped: due.length - 1 };
};

/** The next `count` days a cadence falls on, after `after` (excluded). */
export const nextOccurrences = (cadence: Cadence, after: DayKey, count: number): DayKey[] => {
  const horizon = dayKeyToLocalDate(after);
  // A yearly date needs a year for each day asked, and one more for a date just gone.
  horizon.setFullYear(horizon.getFullYear() + count + 1);
  return occurrencesBetween(cadence, after, localDayKey(horizon))
    .slice(0, count)
    .map((occurrence) => occurrence.day);
};

/**
 * `lastOccurrence` after an edit. A changed cadence starts from tomorrow: counted from the last
 * job of the old one, it would at once create a job for a day already gone.
 */
export const startAfterEdit = (stored: Routine, cadence: Cadence, today: DayKey): DayKey | undefined =>
  stored.active && describeCadence(stored.cadence) !== describeCadence(cadence)
    ? today
    : stored.lastOccurrence;

/**
 * `lastOccurrence` after a pause: yesterday, so that today's occurrence is created and the ones
 * missed are not — unless today's exists already, from before the pause.
 */
export const startAfterResume = (stored: Routine, today: DayKey): DayKey => {
  const yesterday = shiftDay(today, -1);
  return stored.lastOccurrence && stored.lastOccurrence > yesterday ? stored.lastOccurrence : yesterday;
};

/** «Riepilogo mensile · gennaio 2026». Named after the period, never after the day it moved to. */
export const occurrenceTitle = (routine: Routine, period: DayKey, today: DayKey): string => {
  const date = dayKeyToLocalDate(period);
  const year = date.getFullYear();
  switch (routine.cadence.kind) {
    case "weekly": {
      const sameYear = year === dayKeyToLocalDate(today).getFullYear();
      const monday = formatDayKey(period, {
        day: "numeric",
        month: "long",
        ...(sameYear ? {} : { year: "numeric" }),
      });
      return `${routine.title} · settimana ${withArticle("del", monday)}`;
    }
    case "quarterly":
      return `${routine.title} · ${Math.floor(date.getMonth() / 3) + 1}º trimestre ${year}`;
    case "yearly":
      return `${routine.title} · ${year}`;
    default:
      return `${routine.title} · ${formatDayKey(period, { month: "long", year: "numeric" })}`;
  }
};

/** The cadence in words, for the list, the dialog and the task page. Two cadences never share one. */
export const describeCadence = (cadence: Cadence): string => {
  const weekdays = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì"];
  switch (cadence.kind) {
    case "weekly":
      return `ogni ${weekdays[cadence.weekday - 1]}`;
    case "monthly":
      return `ogni mese, ${withArticle("il", String(cadence.day))}`;
    case "month_end":
      return "ogni mese, l'ultimo giorno lavorativo";
    case "quarterly":
      return "ogni trimestre, il primo giorno lavorativo";
    case "yearly":
      return `ogni anno, ${withArticle(
        "il",
        formatDayKey(key(2024, cadence.month - 1, cadence.day), { day: "numeric", month: "long" }),
      )}`;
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
      const day = month ? whole(source.day, 1, maxDayOfMonth(month)) : null;
      return month && day ? { kind: "yearly", month, day } : null;
    }
    default:
      return null;
  }
};

export type OutlineStep = { title: string; level: number };

/** One step per line; two leading spaces per level. Levels are settled like a capture outline's. */
export const parseOutline = (text: string): OutlineStep[] => {
  const steps: OutlineStep[] = [];
  let previous = -1;
  text.split("\n").forEach((line) => {
    const title = line.trim().slice(0, 500);
    if (!title) return;
    const spaces = line.length - line.replace(/^ +/, "").length;
    const level = Math.min(Math.floor(spaces / 2), previous + 1, 2);
    previous = level;
    steps.push({ title, level });
  });
  return steps.slice(0, MAX_OUTLINE_STEPS);
};

/** The text `parseOutline` reads back as the same steps: what the dialog opens with on an edit. */
export const formatOutline = (steps: OutlineStep[]): string =>
  steps.map((step) => `${"  ".repeat(step.level)}${step.title}`).join("\n");

/** The occurrences of the same routine before this one, newest first. */
const earlierOccurrences = (tasks: Task[], occurrence: Task): Task[] =>
  occurrence.routineId && occurrence.occurrenceOn
    ? tasks
        .filter(
          (task) =>
            task.routineId === occurrence.routineId &&
            task.occurrenceOn !== undefined &&
            task.occurrenceOn < occurrence.occurrenceOn,
        )
        .sort((a, b) => b.occurrenceOn.localeCompare(a.occurrenceOn))
    : [];

/** The occurrence just before this one, when it is still open. */
export const previousStillOpen = (tasks: Task[], occurrence: Task): Task | null => {
  const [previous] = earlierOccurrences(tasks, occurrence);
  return previous && previous.status !== "done" ? previous : null;
};

export type TypicalOccurrence = { cases: number; days: number; hours: Hours };

/** The middle value; between two, their rounded mean. */
const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

/** What the closed occurrences before this one took; `null` until there are enough of them. */
export const typicalOccurrence = (
  tasks: Task[],
  worked: Worked,
  occurrence: Task,
): TypicalOccurrence | null => {
  const cases = earlierOccurrences(tasks, occurrence)
    .filter((task) => task.status === "done")
    .map((task) => worked.byTask.get(task.id))
    .filter((total) => total !== undefined && total.days > 0);
  if (cases.length < MIN_OCCURRENCES_FOR_TYPICAL) return null;
  const minutes = median(cases.map(totalMinutes));
  // One worked-out part among the cases is enough for the figure to be an estimate.
  const hours: Hours = cases.some((total) => total.attributed > 0)
    ? { stated: 0, attributed: minutes }
    : { stated: minutes, attributed: 0 };
  return { cases: cases.length, days: median(cases.map((total) => total.days)), hours };
};
```

`typicalOccurrence` looks only at the occurrences before the one on screen, so a closed one never
counts itself; its hours keep «circa» when at least one case has worked-out hours. `withArticle` is
the function of spec 07 in `src/lib/dates.ts`.

### 4.3 Creating an occurrence (`useTaskStore`)

One module-level function creates it, whoever asks:

```ts
/**
 * Create the occurrence a routine is due today, if there is one. True when it was created.
 *
 * Everything is decided on the routine as it is stored now: the copy on screen can be a night old,
 * and another tab may have created this occurrence, or paused or edited the routine, meanwhile.
 */
const createOccurrence = async (
  db: Firestore,
  uid: string,
  routineId: string,
  today: DayKey,
): Promise<boolean> =>
  runTransaction(db, async (transaction) => {
    const routineRef = doc(db, "routines", routineId);
    const routine = toRoutineModel(await transaction.get(routineRef));
    const due = routine ? dueOccurrence(routine, today) : null;
    if (!routine || !due) return false;

    const nowIso = new Date().toISOString();
    const taskRef = doc(collection(db, "tasks"));
    const { data, records } = creationRecords(
      uid,
      taskRef.id,
      null,
      routine.dueAfterWorkdays === undefined
        ? {}
        : { dueDate: addWorkdays(due.day, routine.dueAfterWorkdays) },
      { today, via: "routine" },
    );
    transaction.update(routineRef, { lastOccurrence: due.day, updatedAt: nowIso });
    transaction.set(taskRef, {
      userId: uid,
      title: occurrenceTitle(routine, due.period, today),
      description: routine.description ?? null,
      priority: routine.priority ?? null,
      tags: routine.tags,
      ...data,
      routineId: routine.id,
      occurrenceOn: due.day,
      skippedBefore: due.skipped,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    records.forEach((record) =>
      transaction.set(doc(changesCollection(db)), { ...record, at: nowIso }),
    );

    // Every step's id is made before any is written, so a child can name its parent.
    const outline = resolveOutline(routine.steps.map((step) => ({ ...step, status: "todo" as const })));
    const stepRefs = outline.map(() => doc(collection(db, "steps")));
    outline.forEach(({ draft, parentIndex, order }, index) => {
      transaction.set(stepRefs[index], {
        userId: uid,
        taskId: taskRef.id,
        parentStepId: parentIndex === null ? null : stepRefs[parentIndex].id,
        title: draft.title,
        description: null,
        status: "todo",
        order,
        dueDate: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    });
    return true;
  });
```

`creationRecords` gives the task its status and its deadline, and marks the record of the deadline
`cause: "created"`. The transaction reads the routine and nothing else — a document that exists and
that the rules let its owner read — which is what makes C4 hold: the second tab's transaction
retries, reads the moved `lastOccurrence`, finds nothing due and writes nothing. The deadline counts from the
occurrence's day, not from the day the app was opened: a job created late can be born late.

**When it runs.** An effect in the store, once per account per local day:

- `useToday(): DayKey` (new, in `src/hooks/useNow.ts`, beside `useNow` and with its interval and
  visibility listener) keeps the day alone in state: the store provider draws again when the day
  changes, not every minute.
- `settle` records in a ref, `readOn`, the local day of the read whose archive it applies.
- The effect returns when `isReadOnly`, when `!belongsTo(stateUid, uid)` — the first read has not
  succeeded; `hydratedUid` does not say so, it is set when the read fails too — and when the ref
  `spawnedFor` already holds `${uid}|${today}`. When `readOn < today` it calls `refresh()` and
  returns: a tab left open overnight reads the archive again before it creates anything, and the
  new archive starts the effect again. Otherwise it sets `spawnedFor` and calls
  `spawnDueRoutines(state.routines, today)`. A read that fails leaves the day unspent: its
  «Riprova» brings the archive, and the effect runs then.
- `spawnedFor` lives in memory and is emptied at sign-out. A reload tries again; nothing is
  created twice, because the transaction decides.

`spawnDueRoutines(routines: Routine[], today: DayKey): Promise<void>` starts with
`ensureCanWrite`, then takes the routines with a `dueOccurrence` one at a time through
`createOccurrence`, collecting `{ id, title }` of each that throws. Before each one it compares
`uidNow.current` with the uid it began with and stops when they differ, recording nothing: what is
left is created when that account opens the app again. At the end, when anything was created or
failed, one `rereadAfterWrite`; then, for the same account only, the failures are stored with
their uid.

The store hands out:

- `routineFailures: Array<{ id: EntityId; title: string }>` — through `belongsTo`, and only those
  whose routine is still in the snapshot: the rules refuse the read of a routine deleted on
  another device, and that is not a failure to report.
- `retryRoutines(): Promise<void>` — empties `spawnedFor` and calls `refresh()`; the effect does
  the rest.
- `createRoutine(input: CreateRoutineInput): Promise<void>` — writes the routine with
  `lastOccurrence: null`, then `createOccurrence` for it (C11), then one `rereadAfterWrite`. An
  occurrence that fails goes into `routineFailures`: the routine is saved, and the save is not
  reported as failed.
- `updateRoutine(id: string, input: UpdateRoutineInput): Promise<void>` — key presence, as
  everywhere, in a transaction that reads the stored routine; when `cadence` is in the payload it
  also writes `lastOccurrence: startAfterEdit(stored, cadence, today) ?? null` (C12).
- `setRoutineActive(id: string, active: boolean): Promise<void>` — in a transaction that reads the
  stored routine; on resuming it writes `lastOccurrence: startAfterResume(stored, today)`, then
  `createOccurrence` as in `createRoutine` (C7).
- `deleteRoutine(id: string): Promise<void>` — the routine only (A88, C1).

`CreateRoutineInput` is `Omit<Editable<Routine>, "lastOccurrence" | "active">`, `UpdateRoutineInput`
its `UpdatePayload`; a new routine is active. Each of these four writers calls `ensureCanWrite`
first and ends in `await rereadAfterWrite()`.

### 4.4 Screens

- **`/tasks`**, the last section, after «Senza progetto», «Ricorrenti»
  (`src/components/RoutineList.tsx`, with the hook spec 14 gives the project groups of this page and
  not `data-cs="section"`, which Parsec numbers: it would read `04 /` after three projects, on a page
  that has no numbered section): a ruled list (`data-cs="rows"`) that no
  filter of the page touches. A row: the title; `describeCadence` and «prossima: *d*» in
  `font-prose`, the date alone in `font-mono` (`nextOccurrences(cadence, today, 1)`, day and month,
  with the year when it is not today's); «in pausa» in `ink-muted` in place of the date when not
  active; the actions «Modifica», «Metti in pausa» / «Riprendi», «Elimina». Above the list, the
  failure note of Oggi (A170a). A secondary button «Nuovo task ricorrente», which with no routine
  is all the section holds. For the read-only account the section is rendered only when it has
  routines, and without actions.
- **Routine dialog** (`src/components/RoutineDialog.tsx`), titled «Nuovo task ricorrente» or
  «Modifica il task ricorrente»:
  - «Titolo» (required, `maxLength={450}`); «Descrizione»; «Tag» (comma-separated, as the task
    form); «Priorità».
  - «Step» (`TextArea`, hint «Uno per riga, al massimo 40. Due spazi davanti per metterlo sotto
    quello sopra.»), read by `parseOutline` and filled on an edit by `formatOutline`; the parsed
    outline is shown under it as a numbered preview through `outlineRows`, given each step with
    `status: "todo"`.
  - «Ogni» (`Select`: settimana, mese, fine mese, trimestre, anno; a new routine opens on
    settimana, lunedì) with its own controls: a weekday `Select`; a day (`number`, 1–31) with the
    hint «Se cade di sabato o domenica, il primo giorno lavorativo dopo. Nei mesi più corti,
    alla fine del mese.»; nothing; nothing; a month `Select` and a day whose maximum is
    `maxDayOfMonth(month)`, with the first sentence of the same hint. A day outside its range is
    refused beside the field with «Da 1 a *max*.»
  - «Scade dopo» (`number`, 0–60, optional) «giorni lavorativi». A decimal, a negative number or
    one above 60 is refused beside the field with «Un numero intero da 0 a 60.»; an empty field is
    no deadline.
  - Under the controls, live: «Le prossime: *d*, *d*, *d*.» from `nextOccurrences(cadence, after,
    3)`, the year on a date that is not of today's. `after` is yesterday for a new routine, whose
    first day can be today, and today for an edit.
- **Deleting**: a confirmation titled «Eliminare questo task ricorrente?», with «Da «*titolo*» non
  nasceranno altri task. Quelli già creati restano.» and the button «Elimina definitivamente».
- **Oggi**: when `routineFailures` is not empty, an `ErrorNote` above the verdict, after the read
  error: «Non sono riuscito a creare un task ricorrente: *titolo*.» / «Non sono riuscito a creare
  *n* task ricorrenti: *titoli*.», the titles joined by commas, with `onRetry={() => void
  retryRoutines()}`. A job created today from a routine has no row of its own: due
  today or already past, it is among the decisions; otherwise it is in «Il resto», which shows six:
  what is due within five working days, then the last touched.
- **Task page** of an occurrence, in the one line under the title, after the project when there is
  one: «in *progetto* · ricorrente: *describeCadence*», in `font-prose`; when the routine is no
  longer in the snapshot, «ricorrente, non più attivo» in place of the cadence.
  `readTask` takes `typical?: TypicalOccurrence | null` and gains two sentences:
  - «Le altre volte ci hai lavorato *d* giorni, per *circa h* (*k* volte).» when `typical` is not
    null: `countRuns(typical.days, "giorno", "giorni")`, `hoursRuns(typical.hours)`; when `formatHours` is empty the
    clause goes with its comma, «Le altre volte ci hai lavorato *d* giorni (*k* volte).»
  - when `skippedBefore > 0`, «Ne è saltata una prima di questa.» / «Ne sono saltate *n* prima di
    questa.»
  Under the verdict's paragraph, as a child of `Verdict` because a `Run` carries no link: when
  `previousStillOpen(tasks, task)` is not null, «Quella prima è ancora aperta.» in `font-prose`,
  «Quella prima» being the link to it. Waiting counts as open.

### 4.5 What other modules do with an occurrence

- `typicalDurations` (`src/lib/jobs.ts`) skips a task with a `routineId`.
- `buildCapturePayload` (`src/lib/aiPrompt.ts`) keeps in `closed`, of the closed jobs that share a
  `routineId`, the newest one, before it cuts the list at `MAX_CONTEXT_CLOSED`.
- `buildCaptureSystemPrompt`, at the end of rule 2, on both rounds: «Work that comes back on a
  calendar («ogni lunedì devo…», «a fine mese…») is ONE task: never one per date. Say in `unclear`
  exactly «I task ricorrenti si creano da Task».»

## 5. Constraints and traps

- **«Never let the server write to Firestore»** is why an occurrence is created by the client
  (A85); a scheduled function would be the second boundary the project refuses to keep.
- **«Never add a write path that skips `ensureCanWrite`»**: `spawnDueRoutines` and the four
  writers call it first. It throws; the effect never starts for the read-only account, so nothing
  is thrown at it and nothing is attempted (C8).
- **`capture.test.mts` reads the store's source**: `refreshState` is not named between
  `createTask` and `applyCapturePlan`. `retryRoutines` and the effect go through `refresh`.
- **A transaction may read only what the rules let it read**: the routine exists and is the
  caller's. It must **not** read the task it is about to create — the rules refuse the read of a
  document that does not exist.
- **A transaction does not wait for the connection**: offline it fails, and the failure is said.
  It never leaves a job queued to appear later.
- **`taskOwnedAfter` on step creation** widens nothing: after the write the task either exists
  and is the caller's, or the step is refused.
- **`routineId`, `occurrenceOn` and `skippedBefore` on a task are not checked by the rules**: they
  give no access to anything, and a reader that finds no such routine says so.
- **The old rules and the new code cannot live together**: `routines` is read in the same
  `Promise.all` as every other collection, and one refused read fails the whole archive (§ 8).
- **«Never sort a flat step list by `order`»**: orders come from `resolveOutline`, per parent.
- **Monthly on the 31st**: February's occurrence is its last day, moved off a weekend — into
  March when the 28th is a Saturday. `occurrencesBetween` starts a month early for exactly this,
  and `period` keeps the title in February.
- **DST**: every `Date` here is built from local parts and read back with `localDayKey`; the suite
  runs in four zones.
- **The source check on «giorno» / «giorni»** in `test:verdicts` refuses the bare words. In this
  commit it removes from the text it reads the exact call `countRuns(typical.days, "giorno",
  "giorni")`, the one sentence that has them, and nothing wider: «3 giorni» stays refused.
- **Nothing of the owner's real work in a tracked file**: seeds and tests use «Riepilogo
  mensile», «Controllo settimanale», «Chiusura trimestrale».

## 6. Tests

New suite `tests/routines.test.mts`: `"test:routines": "node tests/run-dates.mjs
tests/routines.test.mts"`, once per zone and with the hooks that read dates in Italian; in
`npm test` right before `test:capture`.

| Check | Mutation |
|---|---|
| Weekly on Monday, after Monday 2026-01-05: until 26 January → 12, 19, 26; until the 25th → 12, 19. After 2026-03-23, until 6 April → 30 March, 6 April | Include `after` |
| Monthly on the 15th: 2026-08-15, a Saturday, gives Monday the 17th; 2026-02-15, a Sunday, gives the 16th | `workdayOnOrBefore` |
| Monthly on the 31st: 30 April 2026 for April; with `after` 2026-03-01, until 31 March → 2 March (February's, whose 28th is a Saturday) and 31 March | Start the month loop at `after`'s month |
| Month end, from 2025-10-31 to 2026-02-28: 28 November, 31 December, 30 January, 27 February | Use the last calendar day |
| Quarterly in 2026: 1 January, 1 April, 1 July, 1 October, and nothing else | `% 3 === 1` |
| Yearly on 1 January: 2028-01-03, the 1st being a Saturday; on 29 February: 2029-02-28; on 31 December, a Sunday in 2028: `{ day: "2029-01-01", period: "2028-12-01" }` | No `Math.min` in the yearly case: 2029 gives 1 March |
| `dueOccurrence`: weekly on Monday, created Monday 2026-01-05, read that day → that day, skipped 0; monthly on the 15th, last 2026-01-15, read 2026-04-20 → 2026-04-15, skipped 2; `lastOccurrence` today → null; inactive → null | Return the first |
| `nextOccurrences(…, 3)`: weekly on Monday after 2026-01-05 → 12, 19, 26 January; yearly on 29 February after 2026-03-02 → 2027-03-01, 2028-02-29, 2029-02-28 | A horizon of two years |
| `startAfterEdit`: monthly on the 15th, last 2026-01-15, changed to weekly on Monday on 2026-01-28 → 2026-01-28, and `dueOccurrence` that day is null; the same cadence → 2026-01-15; a paused routine → 2026-01-15 | Always return the stored one |
| `startAfterResume`, weekly on Monday, last 2026-01-05: resumed Monday the 26th → the 26th is due, skipped 0; resumed Wednesday the 28th → nothing; last already the 26th, resumed the 26th → nothing | Always return yesterday |
| `occurrenceTitle`: monthly on the 31st, the occurrences of 2 February, 2 March and 31 March 2026 → «gennaio 2026», «febbraio 2026», «marzo 2026»; yearly on 31 December 2028 → «2028»; the second quarter → «2º trimestre 2026» | Set `period` to `day` |
| Weekly titles: Thursday 2026-01-15 → «settimana del 12 gennaio»; Monday 2026-06-08 → «settimana dell'8 giugno»; Friday 2026-01-02, created in 2026 → «settimana del 29 dicembre 2025» | Set `period` to `day` |
| `describeCadence`: «ogni venerdì», «ogni mese, il 15», «ogni mese, l'8», «ogni anno, l'11 aprile», «ogni anno, il 29 febbraio» | Write «il » in place of `withArticle` |
| `readCadence`: weekday 6, day 0, day 1.5, month 13, 30 February, 31 April, an unknown kind → null; 29 February accepted | Let a yearly day reach 31 in every month |
| `parseOutline`: blank lines skipped; an indent that jumps two levels is clamped to one below the previous; 41 lines → 40 | Clamp to 0..2 only |
| A line that starts with two tabs has level 0 | Count the indent with `trimStart` |
| `parseOutline(formatOutline(x))` equals `x` on three levels | One space per level |
| `typicalOccurrence`: two closed before → null; three of 1, 2, 6 days → 2, and their hours; four of 1, 2, 6, 9 → 4; the occurrence on screen, closed, does not count itself; an open one is not a case | Use the mean; `<=` for `<` |
| Its hours: all stated → `attributed` 0; one case with worked-out hours → all in `attributed` | Always `attributed` |
| `previousStillOpen`: the one before is open, or waiting → that one; closed, with an older one open → null; another routine's is not looked at | Take the newest open one |

- `test:verdicts`: `readTask`'s sentences — with hours, without hours (no «per», no double space),
  one day («*1* giorno»), one skipped, two skipped, `typical` null; the source check with its one
  exception. Mutations: print the hours clause always; a bare «giorni» in another sentence.
- `test:jobs`: five closed jobs with a tag and forty occurrences of one day with the same tag →
  the median of the five. Mutation: drop the `routineId` test.
- `test:capture`: forty closed occurrences of one routine and five other closed jobs → six lines
  in `closed`, the routine's being its newest; the sentence of § 4.5 is in the prompt on both
  rounds; the check on what the store hands out covers `routineFailures` and its uid. Mutation:
  cut at `MAX_CONTEXT_CLOSED` before keeping one per routine.
- `test:rules`: alice's routine ✓ / bob ✗ on every verb; a routine with 41 steps, a title of 451
  characters, no cadence, a cadence kind `daily`, `weekday: 6`, `day: 32`, `month: 13`,
  `dueAfterWorkdays: -3`, `1.5` and `61`, `priority: "urgent"` ✗; a title of 450 ✓; the whole
  transaction of § 4.3 — the routine's update, the task, its `dueDate` record with `via:
  "routine"` and `cause: "created"`, forty steps on three levels — ✓; a step for a task that does
  not exist ✗; a step for bob's task ✗, alone and in a transaction; the demo account ✗ on every
  write. Mutations: `taskOwned` back in the step rule (the transaction goes red); `validCadence`
  reduced to its kind (`weekday: 6` goes red).

## 7. Verification

**Before** (on the merge of the spec implemented before this one): `/tasks`, `/` and a job's page
— Verdetto light, 1440 and 390.

**After**: `/tasks` with no routine and with three, one of them paused; the dialog for each
cadence; the delete confirmation; `/` on the morning of an occurrence and with a failed creation;
an occurrence's page with «Le altre volte…», with «Quella prima è ancora aperta.» and with its
routine deleted — all in Verdetto, light and dark, at 1440, and `/tasks`, the dialog and the
occurrence's page at 390; the first viewport of `/tasks`, the dialog, `/` with the failure and an
occurrence's page in Erg, Fucina and Parsec, light and dark.

The script that moves the clock checks after each move that the session is still signed in, and
signs in again when the emulator no longer accepts the token. Expected: the three months of C5 pass
either way, and the artifact says which.

| Phase | Expected |
|---|---|
| A | `/tasks` unchanged but for the section «Ricorrenti» with its button; every job without a `routineId` unchanged |
| B | Clock moved to an occurrence's day: the job exists after the first load. The same tab left open across midnight: it exists without a reload, after one more read of the archive |
| C | C1, C3, C4, C5, C7, C10, C11, C12, C13, each read back from the emulator. C3: the job's «Storia» opens with its deadline. C10: one attempt per routine at load, one more per «Riprova», none in five minutes of waiting |
| D | Client SDK under the test user: a step written for a task of another uid inside a transaction is refused |
| E | C8, C9; a routine deleted from a second context while the first stays open overnight raises no error; another account signed in on the same tab sees no failure of the first |
| F | Look: the pairs. Use: every cadence in the dialog; 30 February, a day 32, «Scade dopo» with `1,5` and `-3` are refused beside the field; an outline of 12 lines with nesting, saved, reopened and unchanged; pause, resume, delete. Read: **the table of the next six occurrence days of each cadence from 2026-01-28, computed by hand from a calendar**, beside what `occurrencesBetween` gives, its first three beside what the dialog prints; the figures of «Le altre volte…» recomputed by hand; an agent that has not read this spec is asked what happens if the app is not opened for three months, and what «Quella prima è ancora aperta.» means |
| G | Emulators and `next dev` stopped by PID; the emulator's rules file of C10 removed and `firestore.rules` unchanged by it; planted routines and jobs removed |

No real call to the model: what Cattura does with «ogni lunedì devo…» is held by the prompt's test
and seen by the owner in use.

Impact on who uses the app: a new section at the bottom of the task list; jobs that appear on
their own on the days he said.

Owner's step, named: **`firebase deploy --only firestore:rules`**, before the merge.

## 8. Rollout

1. **Rules first, and why**: the new code reads `routines` together with every other collection;
   until the live rules know it that read is refused and the whole archive with it — every screen
   shows the read error, not only this section. The old code runs unchanged on the new rules.
2. With the rules deployed, the session signs in on the live site as the public demo account and
   repeats a read of its own `routines` until it is accepted several times in a row (AGENTS.md →
   Tooling traps).
3. Merge on «ok, unisci».
4. Owner, on the live site, with his own account: create a weekly routine for today; its job is
   there at once, and only once after a reload. That another account is refused is held by
   `test:rules`; it is not probed live, where the only other account is the read-only one.

## 9. Documentation

- **PRODUCT.md**: Capabilities — recurring jobs, how and when an occurrence appears (A85), what a
  missed one does, that a new one is born beside one still open.
- **`doc/guide/ricorrenti.md`** (new): the five cadences with their rules and one example each,
  the period and the day and when they differ, the transaction and why it reads only the routine,
  when the effect runs and what makes it run again, pause, resume and a changed cadence, A88, what
  «Le altre volte» counts, where occurrences are left out (§ 4.5).
- **AGENTS.md**: Data model (`routines`; `routineId`, `occurrenceOn`, `skippedBefore` on a task),
  Firestore rules (steps use `taskOwnedAfter`), Code organization, Commands (`test:routines`).
- **WORKFLOW.md § 3**: `test:routines` in the list of suites.
- **README.md**: the shape of `Routine`, the three fields of `Task`, `test:routines`.
- **DESIGN.md**: the section «Ricorrenti» and the dialog's outline preview; the documenter, told
  merge, refreshes `.impeccable/design.json` with the two components.
- **CLAUDE.md**: Load-bearing decisions («An occurrence is created by the client, in a
  transaction on its routine»), Main modules, Tests, Known risks (an occurrence appears only when
  the app is open; every refresh reads one collection more), «Latest» (this spec only, the entry
  before it moved or deleted: rule R11). The session that implements the last spec left deletes the
  index and the folder in the same commit, and CLAUDE.md says the series is complete (index, rule
  R9): 17, 18 and 19 all carry this instruction, because any of them can be the last.
- **Draft Release Temp.md** → New Features: recurring jobs.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Creating occurrences while the app is closed | Not planned: it needs a server that writes |
| A recurring job defined by a sentence to Cattura | Not planned: A90 |
| A cadence every N days, or twice a month | Not planned in this series: D41 lists the five |
| A project or an estimate on a routine, passed to its occurrences | Not planned in this series: an occurrence takes either by hand, like any job, and what the others took is said by C6 |
| Closing the occurrence before when the new one is born | Not planned: D52 keeps both, and he closes it |
| Recurring projects | Not planned |

---

`/implementa doc/spec/compagno/18-recurring.md` · Opus · medium · L · calendar arithmetic that must
hold in every zone, a transaction that is the only guard against duplicates, and a rule change on
steps.
