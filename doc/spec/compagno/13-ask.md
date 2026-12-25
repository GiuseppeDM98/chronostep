# 13 · Asking the diary a question

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 07, 08, 09, 10 merged (history, worked days, the plan, the box). Unblocks: nothing.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 07–10.

Cattura turns text into a proposal to write. A question — «quanti giorni ho lavorato sul catalogo
a novembre?», «che cosa scade questa settimana?», «da quanto aspetto il listino?» — is text that
asks for nothing to be written: today it comes back as «Da queste note non esce niente»
(`readCapture`, `src/lib/verdicts.ts`), or worse as a task titled like the question.

The answers exist in the app, spread over screens and filters: worked days and hours
(`src/lib/worked.ts`), history (`src/lib/facts.ts`), due dates. What is missing is a way to ask.

The owner chose to have it (D30: «Fare domande ai tuoi dati»).

## 2. Goal and criteria

A question typed in Cattura is answered with figures the **application** computes. The model's
only job is to turn the sentence into a small structured query from a closed list; it never states
a number.

| # | Criterion | Proof |
|---|---|---|
| C1 | «Quanti giorni ho lavorato sul catalogo a gennaio?» is answered with the worked days and hours of that job in that month, a row per job, and a sentence saying what was counted | One real call on the seed (D34); the figures recomputed by hand from the emulator |
| C2 | The seven measures of § 4.2 each answer on a fixture, with the right empty-state sentence when nothing matches | `test:ask` |
| C3 | A query naming a job the caller does not own, an unknown measure, an impossible day, or a period that ends before it starts is discarded: the screen says it could not read the question, and shows no figure | `test:ask` on `readQuery` |
| C4 | No number in the answer comes from the model: with `summary` set to «hai lavorato 99 giorni», the screen prints what the fixture adds up to and never the summary | `test:ask`; browser with a route stub |
| C5 | Every answer ends with the filter it applied, in words | `test:ask` on `describeScope`; the sentence listed in the artifact for each real call |
| C6 | A question that the fields cannot express gets «Questo il diario non lo sa ancora calcolare.» and what the model said was missing | One real call («qual è il mio cliente migliore?»); `test:ask` |
| C7 | Text that asks *and* tells («ho finito il catalogo, quanto ci ho messo?») proposes the change; the question is not answered in the same reply, and the proposal says so | One real call; `test:capture` on the outcome reader |
| C8 | Nothing is written by a question, and the frequency limit counts it like any call | Browser: emulator document counts equal before and after; the route's limiter unchanged |

What the owner must see in the artifact: three real questions with their answers in the box, each
beside the hand count; the «cannot calculate» answer; the list of the seven things it can be
asked, in his words.

## 3. Decisions

**The owner's** (2026-12-25): D30 questions to his data · D12 counts and history, never a
predicted date · D10 working days.

**Adopted, reversible:**

- **A61 · A closed list of seven measures.** Worked time, open jobs, closed jobs, what is due,
  what is waiting, deadline moves, durations. A question outside it is refused in words, not
  approximated.
- **A62 · A reply is a proposal or an answer, never both.** When the text also tells something,
  the telling wins (C7): writing is the thing that must not be lost.
- **A63 · Default periods are stated, never silent**: worked time and closed jobs — the current
  month; what is due — today and the next five working days; moves — the last thirty calendar
  days. The scope sentence always prints the period used.
- **A64 · An answer is not stored.** It is a reading of the data at that moment.

## 4. The solution

### 4.1 The schema and the prompt

`CAPTURE_JSON_SCHEMA` gains, required:

```ts
query: {
  description:
    "Set ONLY when the notes are a question about the diary and ask for nothing to be written. Otherwise null.",
  anyOf: [
    {
      type: "object",
      properties: {
        measure: {
          type: "string",
          enum: ["worked", "open", "closed", "due", "waiting", "moves", "duration"],
        },
        taskIds: {
          type: "array",
          items: { type: "string" },
          description: "Ids from the archive of the jobs the question names. Empty when it names none.",
        },
        tag: { type: ["string", "null"], description: "A tag the question names, without #." },
        from: { type: ["string", "null"], description: "YYYY-MM-DD, start of the period the question names." },
        to: { type: ["string", "null"], description: "YYYY-MM-DD, end of that period, included." },
      },
      required: ["measure", "taskIds", "tag", "from", "to"],
      additionalProperties: false,
    },
    { type: "null" },
  ],
},
```

System prompt, a new rule (both rounds), after the vocabulary rule:

```
When the notes are a QUESTION about the diary and ask for nothing to be written («quanti giorni ho
lavorato su…», «che cosa scade questa settimana», «da quanto aspetto…», «quante volte è slittato…»),
propose nothing: leave every array empty and fill `query`. Pick the measure: `worked` for days and
hours of work, `open` for what is open, `closed` for what was finished, `due` for deadlines coming
or passed, `waiting` for what is waiting on someone, `moves` for deadlines that moved, `duration`
for how long a job took or has been open. Put in `taskIds` the jobs of the archive the question
names, in `tag` a tag it names, and in `from`/`to` the period it names, resolved against today;
leave them empty or null when the question does not say. NEVER answer the question yourself and
never put a figure in `summary`: the application computes every number. If the question cannot be
expressed with these fields, leave `query` null and say in `unclear`, in one sentence, what it
would have needed. If the notes ask a question AND say something to write, do the writing and
say in `unclear` that the question was not answered.
```

### 4.2 `src/lib/ask.ts` (new, pure)

```ts
/**
 * Questions to the diary.
 *
 * The model turns a sentence into a Query from a closed list; this module checks that query
 * against what the caller owns and computes the answer from the caller's own data. No number a
 * person reads here ever came from the model.
 */
import { isDayKey } from "./aiCapture";
import type { DayKey } from "./dates";
import { readHistory } from "./facts";
import { addWorkdays, workdaysBetween, workdaysSpan } from "./workdays";
import { workedInScope, type Hours, type Worked } from "./worked";
import type { Change, Step, Task } from "./types";

export const MEASURES = ["worked", "open", "closed", "due", "waiting", "moves", "duration"] as const;
export type Measure = (typeof MEASURES)[number];

export type Query = {
  measure: Measure;
  /** Empty means «not restricted to named jobs». */
  taskIds: string[];
  tag?: string;
  from: DayKey;
  to: DayKey;
  /** True when the period was not in the question and a default was used. */
  defaultedPeriod: boolean;
};

const monthBounds = (today: DayKey): [DayKey, DayKey] => {
  const [year, month] = today.split("-").map(Number);
  const last = new Date(year, month, 0).getDate();
  return [`${today.slice(0, 7)}-01`, `${today.slice(0, 7)}-${String(last).padStart(2, "0")}`];
};

const shiftCalendar = (day: DayKey, days: number): DayKey => {
  const [year, month, date] = day.split("-").map(Number);
  const moved = new Date(year, month - 1, date + days);
  return `${moved.getFullYear()}-${String(moved.getMonth() + 1).padStart(2, "0")}-${String(
    moved.getDate(),
  ).padStart(2, "0")}`;
};

/** The period a measure covers when the question names none. */
const defaultPeriod = (measure: Measure, today: DayKey): [DayKey, DayKey] => {
  if (measure === "due") return [today, addWorkdays(today, 5)];
  if (measure === "moves") return [shiftCalendar(today, -30), today];
  if (measure === "open" || measure === "waiting" || measure === "duration") return [today, today];
  return monthBounds(today);
};

/**
 * @returns The query, or null when what came back cannot be trusted as one.
 */
export const readQuery = (raw: unknown, ownedTaskIds: Set<string>, today: DayKey): Query | null => {
  if (typeof raw !== "object" || raw === null) return null;
  const source = raw as Record<string, unknown>;
  const measure = MEASURES.find((entry) => entry === source.measure);
  if (!measure) return null;

  const named = Array.isArray(source.taskIds) ? source.taskIds : [];
  // One foreign id spoils the whole question: answering about the jobs that remain would be an
  // answer to something nobody asked.
  if (named.some((id) => typeof id !== "string" || !ownedTaskIds.has(id))) return null;

  const tag =
    typeof source.tag === "string" && source.tag.trim()
      ? source.tag.trim().replace(/^#/, "").slice(0, 40)
      : undefined;

  const givenFrom = source.from ?? null;
  const givenTo = source.to ?? null;
  if ((givenFrom !== null && !isDayKey(givenFrom)) || (givenTo !== null && !isDayKey(givenTo))) {
    return null;
  }
  const [defaultFrom, defaultTo] = defaultPeriod(measure, today);
  const from = (givenFrom as DayKey | null) ?? (givenTo as DayKey | null) ?? defaultFrom;
  const to = (givenTo as DayKey | null) ?? (givenFrom as DayKey | null) ?? defaultTo;
  if (to < from) return null;

  return {
    measure,
    taskIds: named as string[],
    tag,
    from,
    to,
    defaultedPeriod: givenFrom === null && givenTo === null,
  };
};

export type AskData = {
  tasks: Task[];
  steps: Step[];
  changes: Change[];
  worked: Worked;
  today: DayKey;
};

/** The jobs a query is about: the named ones, else those carrying the tag, else all. */
export const tasksInScope = (query: Query, tasks: Task[]): Task[] => {
  if (query.taskIds.length > 0) {
    const wanted = new Set(query.taskIds);
    return tasks.filter((task) => wanted.has(task.id));
  }
  if (query.tag) {
    const tag = query.tag.toLowerCase();
    return tasks.filter((task) => task.tags?.some((entry) => entry.toLowerCase() === tag));
  }
  return tasks;
};

export type AnswerRow = { taskId: string; stepId?: string; label: string; value: string };

export type Answer =
  | { measure: "worked"; days: number; hours: Hours; jobs: number; rows: Array<{ taskId: string; days: number; hours: Hours }> }
  | { measure: "open" | "closed"; tasks: Task[] }
  | { measure: "due"; items: Array<{ task: Task; step?: Step; due: DayKey }> }
  | { measure: "waiting"; items: Array<{ task: Task; step?: Step; workdays: number; waitingFor?: string }> }
  | { measure: "moves"; moves: number; slipWorkdays: number; rows: Array<{ task: Task; moves: number; slipWorkdays: number }> }
  | { measure: "duration"; rows: Array<{ task: Task; workdays: number; open: boolean }> };

export const computeAnswer = (query: Query, data: AskData): Answer => {
  const scope = tasksInScope(query, data.tasks);
  const scopeIds = new Set(scope.map((task) => task.id));
  const inPeriod = (day?: DayKey) => day !== undefined && day >= query.from && day <= query.to;

  switch (query.measure) {
    case "worked": {
      const totals = workedInScope(data.worked, (day) => inPeriod(day));
      const rows = scope
        .map((task) => ({ task, total: totals.get(task.id) }))
        .filter((entry) => entry.total !== undefined)
        .map(({ task, total }) => ({
          taskId: task.id,
          days: total!.days,
          hours: { stated: total!.stated, attributed: total!.attributed },
        }))
        .sort((a, b) => b.days - a.days);
      // Distinct days across the jobs in scope, not the sum of each job's days.
      let days = 0;
      data.worked.byDay.forEach((jobs, day) => {
        if (inPeriod(day) && Array.from(jobs.keys()).some((id) => scopeIds.has(id))) days += 1;
      });
      const hours = rows.reduce(
        (sum, row) => ({
          stated: sum.stated + row.hours.stated,
          attributed: sum.attributed + row.hours.attributed,
        }),
        { stated: 0, attributed: 0 },
      );
      return { measure: "worked", days, hours, jobs: rows.length, rows };
    }
    case "open":
      return { measure: "open", tasks: scope.filter((task) => task.status !== "done") };
    case "closed":
      return {
        measure: "closed",
        tasks: scope.filter((task) => task.status === "done" && inPeriod(task.closedOn)),
      };
    case "due": {
      const items: Extract<Answer, { measure: "due" }>["items"] = [];
      scope.forEach((task) => {
        if (task.status !== "done" && task.status !== "blocked" && inPeriod(task.dueDate)) {
          items.push({ task, due: task.dueDate as DayKey });
        }
      });
      data.steps.forEach((step) => {
        const task = scope.find((entry) => entry.id === step.taskId);
        if (task && step.status !== "done" && step.status !== "blocked" && inPeriod(step.dueDate)) {
          items.push({ task, step, due: step.dueDate as DayKey });
        }
      });
      return { measure: "due", items: items.sort((a, b) => a.due.localeCompare(b.due)) };
    }
    case "waiting": {
      const items: Extract<Answer, { measure: "waiting" }>["items"] = [];
      const add = (task: Task, step?: Step) => {
        const course = step ?? task;
        if (course.status !== "blocked") return;
        items.push({
          task,
          step,
          workdays: course.waitingSince ? workdaysBetween(course.waitingSince, data.today) : 0,
          waitingFor: course.waitingFor,
        });
      };
      scope.forEach((task) => add(task));
      data.steps.forEach((step) => {
        const task = scope.find((entry) => entry.id === step.taskId);
        if (task) add(task, step);
      });
      return { measure: "waiting", items: items.sort((a, b) => b.workdays - a.workdays) };
    }
    case "moves": {
      const rows = scope
        .map((task) => {
          const records = data.changes.filter(
            (change) =>
              change.taskId === task.id &&
              !change.stepId &&
              change.field === "dueDate" &&
              inPeriod(change.day),
          );
          const reading = readHistory(task, records, data.today);
          return { task, moves: reading.moves, slipWorkdays: reading.slipWorkdays };
        })
        .filter((row) => row.moves > 0);
      return {
        measure: "moves",
        moves: rows.reduce((sum, row) => sum + row.moves, 0),
        slipWorkdays: rows.reduce((sum, row) => sum + row.slipWorkdays, 0),
        rows,
      };
    }
    case "duration": {
      // A closed job runs from its start to its close; an open one from its start to today.
      const rows = scope
        .filter((task) => task.startedOn)
        .map((task) => ({
          task,
          open: task.status !== "done",
          workdays: Math.max(
            1,
            workdaysSpan(task.startedOn as DayKey, task.closedOn ?? data.today),
          ),
        }));
      return { measure: "duration", rows };
    }
  }
};
```

`describeScope(query, tasks): string` — the sentence of C5, built from: the jobs («il lavoro
«*titolo*»», «i lavori «*a*» e «*b*»», «i lavori con #*tag*», «tutti i lavori»); the period for
the measures that have one («dal 1 al 31 gennaio», or «oggi e i prossimi 5 giorni lavorativi» /
«questo mese» / «gli ultimi 30 giorni» when `defaultedPeriod`); prefixed «Ho contato: ».

### 4.3 The verdict (`src/lib/verdicts.ts`)

`readAnswer(answer: Answer, query: Query): Verdict` — headline and one paragraph, with the usual
runs:

| Measure | Headline | Empty |
|---|---|---|
| `worked` | «*d* giorni di lavoro.» — detail «*circa h* su *n* lavori.» | «Nessun giorno di lavoro.» |
| `open` | «*n* lavori aperti.» | «Niente di aperto.» |
| `closed` | «*n* lavori chiusi.» | «Niente di chiuso.» |
| `due` | «*n* scadenze.» — `bad` when one is already past, `warn` when one is today | «Nessuna scadenza.» |
| `waiting` | «Aspetti su *n* cose.» — detail «la più vecchia da *n* giorni lavorativi» | «Non aspetti nessuno.» |
| `moves` | «*n* spostamenti, *m* giorni lavorativi in tutto.» | «Nessuna scadenza si è spostata.» |
| `duration` | one job: «È durato *n* giorni lavorativi.» / «È aperto da *n* giorni lavorativi.»; several: «Fra *min* e *max* giorni lavorativi.» | «Nessuno di questi lavori è stato iniziato.» |

Every empty headline is `neutral` and `isSparse`. The singulars follow the file's `countRuns`.

### 4.4 The flow and the screens

- `useCapture`, when a reply arrives and is not questions: normalise the plan as today; **if the
  plan is empty** (`planIsEmpty`) and `readQuery(payload.plan?.query, context.taskIds, today)` is
  a query, set `answer = { query, answer: computeAnswer(…), verdict: readAnswer(…) }` and no plan.
  If the plan is not empty, the query is ignored (A62). If the plan is empty, there is no usable
  query and `payload.plan?.query` was not null, the flow's error is «Non sono riuscito a leggere
  la domanda. Prova a dirla in un altro modo.» If the query is null and the plan empty, the
  existing «Da queste note non esce niente» path stands — with the model's `unclear` sentence,
  which is where C6's explanation appears, under the headline «Questo il diario non lo sa ancora
  calcolare.» when `unclear` is not empty and the notes end with a question mark.
- `src/components/CaptureAnswer.tsx` (new), rendered by the box and the page in place of the
  review: the verdict (`Verdict` component, `headingAs="p"`), then a ruled list of rows — for
  `worked`: job title (link), «*d* giorni», `formatHours`; `open`/`closed`: title, `StatusChip`,
  due or closed date; `due`: title (and step), `describeDue`; `waiting`: title, «da *n* giorni
  lavorativi», whom; `moves`: title, «*n* volte, *m* giorni lavorativi»; `duration`: title,
  «*n* giorni lavorativi», «aperto» in `ink-muted` when open — at most twelve rows, then «e altri
  *n*». Under the list, in `ink-muted`: the scope sentence. One action: «Un'altra domanda»
  (`flow.reset`, focus back to the field).
- `readCaptureOutcome` (route side): a reply whose arrays are empty and whose `query` is an
  object is a plan, not `unusable` — add `|| (typeof source.query === "object" && source.query
  !== null)` to `proposes`.

## 5. Constraints and traps

- **«Never trust a model's output as domain data.»** The query is the model's; every id is
  checked, every day is real, the measure is one of seven, and `summary` is never printed in an
  answer (C4).
- **«A verdict is a checkable claim.»** Each answer prints the filter it used; the artifact
  recomputes each figure by hand.
- **Working days, worked days and «circa»** come from the modules that own them: this spec adds
  no arithmetic of its own to those.
- **The archive the model sees is capped at sixty tasks** (`MAX_CONTEXT_TASKS`): a question about
  a job beyond the cap cannot name it. The scope sentence shows what was counted; CLAUDE.md
  records the limit.
- **A question costs a call**, and the limiter counts it (C8). There is no cheaper path for
  questions in this spec.
- **The No-Tile Rule**: the answer's figure is in the sentence; the rows carry the breakdown, not
  the total again.

## 6. Tests

New suite `npm run test:ask` → `tests/ask.test.mts`, in `npm test` after `test:search`.

| Check | Mutation |
|---|---|
| `readQuery`: unknown measure, a foreign id among two, `from` of `2026-02-31`, `to` before `from` → null; no period → the measure's default and `defaultedPeriod`; only `from` → a one-day period; a tag with `#` and spaces is cleaned | Filter foreign ids instead of refusing |
| `tasksInScope`: named ids win over a tag; a tag matches without case; neither → all | Apply both filters |
| `worked`: two jobs on the same three days → `days` 3, not 6; a day outside the period is out; hours are the sum of the rows | Sum the jobs' days |
| `closed` uses `closedOn`, not `updatedAt`; a job closed before the period is out | Use `updatedAt` |
| `due` leaves out done and waiting jobs and includes steps, sorted by date | Include blocked |
| `waiting` counts working days from `waitingSince`; without it, 0 | — |
| `moves` ignores flagged records and records outside the period | Count corrections |
| `duration`: closed Mon–Fri → 5; open since Monday, read on Wednesday → 3; never started → no row | Use `createdAt` |
| `describeScope` names the job, the tag or «tutti i lavori», and says the default period in words | Print raw dates for a default |

`test:verdicts`: `readAnswer` for each measure and its empty state; `due` turns `bad` with a
passed date. `test:capture`: the schema lists `query` as required; the prompt carries the rule on
both rounds; `readCaptureOutcome` with only a `query` is a plan; with a `query` and a task, the
task is kept (C7).

## 7. Verification

**Before** (on the merge of 12): the box and `/capture` with «Da queste note non esce niente» for
a question (a route stub replays the old reply) — Verdetto light, 1440 and 390.

**After**: the seven answers and three empty states (route stub with planted queries), Verdetto
and Erg, light and dark at 1440; two at 390.

Real calls (D34), at most ten, on the seed: C1; «che cosa scade questa settimana?»; «da quanto
aspetto il contratto?»; «quante volte è slittata la relazione?»; «quanto è durato il catalogo?»;
«cosa ho chiuso questo mese?»; C6; C7; a question about a tag; a question with a relative period
(«la settimana scorsa»).

| Phase | Expected |
|---|---|
| A | A capture that writes behaves as after spec 12 |
| B | No object |
| C | C1, C6, C7 from the real calls; C2 with planted queries |
| D | The route unchanged in what it refuses; a reply with only `query` is passed through, not turned into a 502 |
| E | The demo account and an account outside the list: no question can be asked (unchanged access) |
| F | Look: the pairs. Use: «Un'altra domanda» returns the focus to the field; a row's link opens its job; twelve rows then «e altri». Read: **each real answer beside the same figure counted by hand from the emulator's documents**, in a table; an agent that has not read this spec is shown an answer and asked what exactly was counted |
| G | Emulators and `next dev` stopped by PID |

Impact on who uses the app: Cattura answers questions; nothing else changes.

No step is the owner's beyond D34.

## 8. Rollout

Merge on «ok, unisci». No rules change.

## 9. Documentation

- **PRODUCT.md** → Cattura: it answers seven kinds of question; the numbers are the app's; it is
  still not a chat — one question, one answer, no memory of the one before.
- **`doc/guide/cattura.md`**: the query's shape, the seven measures with one example sentence
  each, the defaults (A63), A62, how to add a measure (enum, `computeAnswer` case, `readAnswer`
  row, a test).
- **AGENTS.md**: «Never print a figure the model wrote» beside the existing rule on model output.
- **CLAUDE.md**: Main modules (`ask`), Tests (`test:ask`), Known risks (the sixty-task cap on
  what a question can name), «Latest».
- **Draft Release Temp.md** → folded into the Cattura bullet.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Questions about projects | 14 adds `projectId` to the scope |
| Comparing two periods, averages, rankings | Not planned in this series: A61 |
| Follow-up questions that remember the last one | Not planned: Cattura is not a chat |
| An answer saved or exported | The status report of 17 is the thing meant to be copied out |

---

`/implementa doc/spec/compagno/13-ask.md` · Opus · medium · L · a second kind of reply through the
same route, with a closed catalogue computed client-side and held by tests.
