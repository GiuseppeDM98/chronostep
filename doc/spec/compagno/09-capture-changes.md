# 09 · Cattura learns to change what exists, and to estimate

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 07 (`deriveFacts`, `writeWithFacts`, the course fields) and 08 (`Worked`) merged.
> Unblocks: 10 (the box), 11, 12, 13, 14, 18, which all extend this plan.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`.

The owner wants ChronoStep to be where he goes «quando devo dire che qualcosa è pronto, qualcosa è
finito, che un task è stato spostato». Cattura cannot hear any of that:

- **The plan can only add.** `CapturePlan` holds `tasks`, `additions`, `logs`
  (`src/lib/aiCapture.ts:115-127`); the schema the model answers in has the same three arrays
  (`src/lib/aiPrompt.ts:82-195`); `applyCapturePlan` only calls `addDoc`
  (`src/hooks/useTaskStore.tsx:822-929`). «Il preventivo è finito» has nowhere to go.
- **The model does not see what it would have to change.** The archive it is shown is id, title,
  status and due date of each task, and id, title, status of each step
  (`serializeCaptureContext`, `aiPrompt.ts:306-325`): no priority, no step deadline, no estimate,
  no waiting, and nothing about jobs already closed.
- **A reply that only changed things would be thrown away.** `readCaptureOutcome` calls a reply a
  proposal when `tasks`, `additions` or `logs` is filled (`src/lib/aiInterview.ts:144`), and
  `readCapture` calls a plan empty on the same three counts (`src/lib/verdicts.ts:851`).

## 2. Goal and criteria

A sentence can change the status, the deadline, the waiting, the estimate or the priority of a job
or a step that exists. The proposal shows each change as «before → after», nothing is written
until he confirms (D4), and the write goes through the same single writer as a change made by
hand. The AI also proposes an estimate of its own, marked as its own (D13).

| # | Criterion | Proof |
|---|---|---|
| C1 | «Il preventivo è pronto, la consegna del catalogo slitta al 20 perché manca il listino» yields two change rows: the first job «In corso → In attesa», the second «15 gen → 20 gen» with the reason | A real call on the seeded archive (one of the thirty authorised, D34), read from the review's DOM |
| C2 | A change whose `taskId` or `stepId` is not the caller's, whose step does not belong to that task, or which changes nothing, is dropped before it is shown | `test:capture` on `normalizeCapturePlan` |
| C3 | The «before» of every row comes from the caller's own snapshot, never from the model | `test:capture`: a reply claiming a wrong current status still shows the true one |
| C4 | A job set to «Fatto» with open steps lists them under it, ticked; unticking one leaves it open; unticking the job dims and locks them | `test:capture` on `selectedPlan`; browser |
| C5 | Confirming writes each change with its record (`via: "capture"`), on the day the notes gave or today, and closes parents by the usual cascade | Browser against the emulators with a planted plan (no model call): documents and `changes` read back |
| C6 | An estimate the notes state is stored `estimateBy: "me"`; one the model judged is shown as «stima dell'AI», editable, stored `ai`; editing the figure in the review turns it into `me` | `test:capture`; browser read-back |
| C7 | The model is shown what it needs: priority, deadlines of steps, estimates, who is waited for, and up to thirty closed jobs with their worked days and hours | `test:capture` on `serializeCaptureContext` |
| C8 | A reply made only of changes is a proposal, not «Da queste note non esce niente» | `test:capture` on `readCaptureOutcome`; `test:verdicts` on `readCapture` |
| C9 | The API accepts the grown schema | The first real call of the session; § 4.9 says what to do if it does not |
| C10 | Nothing an existing proposal could do is lost: new tasks, added steps, log entries, the one round of questions | The existing `test:capture` checks, green; one real call on notes that only add |
| C11 | The read-only demo account and an account outside the allow list behave as before | `test:rules`; the route's 403 |

What the owner must see in the artifact: the review with change rows from three real calls
(invented notes); the same after one job is unticked; the task page's «Storia» after the
write; **the full text of every new prompt rule, in Italian summary, with what each of the real
calls did with it**; the count of real calls made.

## 3. Decisions

**The owner's** (2026-12-25): D4 always a confirmation · D5 «pronto» is «In attesa» · D6 closing a
job lists its open steps, ticked · D7 the reason comes from the sentence and is never asked for ·
D13 the AI proposes an estimate of its own, marked as its own · D14 on tasks and on steps · D33
one model for everything, the best one in use — it stays `claude-opus-5-6`, effort `medium`,
unchanged · D34 up to thirty real calls per implementation session, with invented notes.

**Adopted, reversible:**

- **A42 · The AI never deletes and never renames.** A change can touch status, due date, waiting,
  estimate and priority. Titles, descriptions, tags and deletion stay in the dialogs.
- **A43 · A change the model is unsure about is a question, not a guess** — the one round that
  exists already. «Which of two jobs» is the commonest.
- **A44 · Changes are the first section of the review**, above new tasks: they are what a short
  sentence usually is.
- **A45 · «Pronto» with nobody named is «In attesa» with an empty «chi»**; the model does not
  invent a person.
- **A46 · An estimate judged by the model leans on the closed jobs it is shown**, and says in
  «Da sapere» which ones when it used them.

## 4. The solution

### 4.1 `src/lib/stepTree.ts` (new, pure)

```ts
/**
 * A task's steps in the order the tree reads.
 *
 * `order` is scoped to siblings, so sorting the flat list by it is always wrong. This is the one
 * walk; a cycle in `parentStepId` (nothing enforces a tree) ends instead of recursing for ever.
 */
import type { Step } from "./types";

export const stepsInTreeOrder = (steps: Step[]): Step[] => {
  const childrenOf = new Map<string, Step[]>();
  steps.forEach((step) => {
    const key = step.parentStepId ?? "";
    childrenOf.set(key, [...(childrenOf.get(key) ?? []), step]);
  });
  childrenOf.forEach((bucket) =>
    bucket.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
  );
  const seen = new Set<string>();
  const ordered: Step[] = [];
  const walk = (parentKey: string) => {
    for (const step of childrenOf.get(parentKey) ?? []) {
      if (seen.has(step.id)) continue;
      seen.add(step.id);
      ordered.push(step);
      walk(step.id);
    }
  };
  walk("");
  return ordered;
};
```

### 4.2 The plan — contract K12 (`src/lib/aiCapture.ts`)

```ts
/**
 * A change to something that exists. Every «before» is read from the caller's snapshot at
 * normalisation time; nothing the model says about the current state is kept.
 */
export type CaptureChangeDraft = {
  taskId: string;
  /** Set when the change is about a step of that task. */
  stepId?: string;
  /** What is shown as the row's name. From the snapshot. */
  title: string;
  taskTitle: string;
  before: {
    status: TaskStatus;
    dueDate?: DayKey;
    estimateMinutes?: number;
    priority?: TaskPriority;
    waitingFor?: string;
  };
  status?: TaskStatus;
  /** A day sets the deadline; `null` removes it; absent leaves it. */
  dueDate?: DayKey | null;
  estimateMinutes?: number;
  estimateBy?: EstimateSource;
  /** Tasks only. */
  priority?: TaskPriority;
  waitingFor?: string;
  remindOn?: DayKey;
  /** The day it happened, when the notes say it was not today. Never in the future. */
  day?: DayKey;
  reason?: string;
  /** The open steps a task set to «Fatto» closes with it, in tree order. Filled here, never by the model. */
  alsoClose: Array<{ stepId: string; title: string; level: number }>;
};

export type CapturePlan = {
  summary: string;
  changes: CaptureChangeDraft[];
  tasks: CaptureTaskDraft[];
  additions: CaptureAdditionDraft[];
  logs: CaptureLogDraft[];
  unclear: string[];
};
```

`CaptureTaskDraft` gains `estimateMinutes?`, `estimateBy?`, `waitingFor?`, `remindOn?`;
`CaptureStepDraft` gains `estimateMinutes?`, `estimateBy?`, `waitingFor?`, and its `status` may be
`blocked`. `emptyPlan` gains `changes: []`.

`CaptureContext` gains what the «before» needs, built by `buildCaptureContext(tasks, steps)`:

```ts
export type CaptureContext = {
  taskIds: Set<string>;
  stepIdsByTask: Map<string, Set<string>>;
  tasksById: Map<string, Task>;
  stepsById: Map<string, Step>;
  /** Each task's steps in tree order, for `alsoClose`. */
  stepsByTask: Map<string, Step[]>;
};
```

The reader, beside `readLogDraft`:

```ts
const MAX_CHANGES = 30;
const MAX_ESTIMATE_MINUTES = 2000 * 60;
const MAX_WAITING_LENGTH = 200;
const MAX_REASON_LENGTH = 500;

const readEstimate = (value: unknown): number | undefined => {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const minutes = Math.round(value / 15) * 15;
  return minutes >= 15 && minutes <= MAX_ESTIMATE_MINUTES ? minutes : undefined;
};

/** A stated day for a fact: real, and not after today. */
const readPastDay = (value: unknown, today: DayKey): DayKey | undefined => {
  const day = readDayKey(value);
  return day && day <= today ? day : undefined;
};

const readChangeDraft = (
  raw: Record<string, unknown>,
  context: CaptureContext,
  today: DayKey,
): CaptureChangeDraft | undefined => {
  const taskId = typeof raw.taskId === "string" ? raw.taskId : "";
  const task = context.tasksById.get(taskId);
  if (!task) return undefined;

  const rawStepId = typeof raw.stepId === "string" ? raw.stepId : "";
  // A step id that is not one of this task's drops the whole change: applied to the task instead,
  // «la bozza è pronta» would close the job.
  if (rawStepId && !context.stepIdsByTask.get(taskId)?.has(rawStepId)) return undefined;
  const step = rawStepId ? context.stepsById.get(rawStepId) : undefined;
  const target = step ?? task;

  const draft: CaptureChangeDraft = {
    taskId,
    stepId: step?.id,
    title: target.title,
    taskTitle: task.title,
    before: {
      status: target.status,
      dueDate: target.dueDate,
      estimateMinutes: target.estimateMinutes,
      priority: step ? undefined : task.priority,
      waitingFor: target.waitingFor,
    },
    alsoClose: [],
  };

  const status = readEnum(raw.status, TASK_STATUSES);
  if (status && status !== target.status) draft.status = status;

  if (raw.clearDueDate === true) {
    if (target.dueDate) draft.dueDate = null;
  } else {
    const dueDate = readDayKey(raw.dueDate);
    if (dueDate && dueDate !== target.dueDate) draft.dueDate = dueDate;
  }

  const estimate = readEstimate(raw.estimateMinutes);
  if (estimate && estimate !== target.estimateMinutes) {
    draft.estimateMinutes = estimate;
    draft.estimateBy = raw.estimateStated === true ? "me" : "ai";
  }

  if (!step) {
    const priority = readEnum(raw.priority, PRIORITIES);
    if (priority && priority !== task.priority) draft.priority = priority;
  }

  // Waiting fields mean something only on a job that is, or is becoming, «In attesa».
  if ((draft.status ?? target.status) === "blocked") {
    const waitingFor = readString(raw.waitingFor, MAX_WAITING_LENGTH);
    if (waitingFor && waitingFor !== target.waitingFor) draft.waitingFor = waitingFor;
    const remindOn = readDayKey(raw.remindOn);
    if (remindOn && remindOn !== target.remindOn) draft.remindOn = remindOn;
  }

  const changesSomething =
    draft.status !== undefined ||
    "dueDate" in draft ||
    draft.estimateMinutes !== undefined ||
    draft.priority !== undefined ||
    draft.waitingFor !== undefined ||
    draft.remindOn !== undefined;
  if (!changesSomething) return undefined;

  draft.day = readPastDay(raw.day, today);
  draft.reason = readString(raw.reason, MAX_REASON_LENGTH);

  if (!step && draft.status === "done") {
    const steps = context.stepsByTask.get(taskId) ?? [];
    const depth = new Map<string, number>();
    steps.forEach((entry) =>
      depth.set(entry.id, entry.parentStepId ? (depth.get(entry.parentStepId) ?? 0) + 1 : 0),
    );
    draft.alsoClose = steps
      .filter((entry) => entry.status !== "done")
      .map((entry) => ({ stepId: entry.id, title: entry.title, level: depth.get(entry.id) ?? 0 }));
  }

  return draft;
};
```

`normalizeCapturePlan(raw, context, today)` gains the `today` parameter and reads `changes`
through `readObjectArray(source.changes, MAX_CHANGES)`. Two changes to the same target are merged,
the later one's fields winning — the review must not show the same job twice.

Selection: `changeKey(index)` → `` `change:${index}` ``, `changeStepKey(index, stepIndex)` →
`` `change:${index}:close:${stepIndex}` ``. `selectedPlan` filters `changes` by `changeKey` and
each one's `alsoClose` by `changeStepKey`. `planTotals` gains `changes` (rows kept) and
`closedSteps` (their `alsoClose` kept); `planIsEmpty` counts both. `CaptureWriteResult` gains
`changed: number`.

### 4.3 The schema (`src/lib/aiPrompt.ts`)

`CAPTURE_JSON_SCHEMA.properties` gains, and `required` lists, `changes`:

```ts
changes: {
  type: "array",
  description:
    "Changes to tasks or steps that ALREADY EXIST in the archive. Empty when the notes only add.",
  items: {
    type: "object",
    properties: {
      taskId: { type: "string", description: "An id from the archive." },
      stepId: {
        type: ["string", "null"],
        description: "A step of that task when the change is about the step; null when it is about the task.",
      },
      status: {
        anyOf: [{ type: "string", enum: ["todo", "in_progress", "done", "blocked"] }, { type: "null" }],
      },
      dueDate: { type: ["string", "null"], description: "The NEW deadline, YYYY-MM-DD. Null when it does not change." },
      clearDueDate: { type: "boolean", description: "True only when the notes say there is no deadline any more." },
      day: { type: ["string", "null"], description: "YYYY-MM-DD the change happened, when the notes say it was not today." },
      reason: { type: ["string", "null"], description: "Why, in Italian, only when the notes say why." },
      waitingFor: { type: ["string", "null"], description: "Who or what is waited for, when the status is blocked." },
      remindOn: { type: ["string", "null"], description: "YYYY-MM-DD to chase, only when the notes give one." },
      estimateMinutes: { type: ["integer", "null"] },
      estimateStated: { type: "boolean", description: "True when the notes state the estimate, false when you judged it." },
      priority: { anyOf: [{ type: "string", enum: ["low", "medium", "high"] }, { type: "null" }] },
    },
    required: [
      "taskId", "stepId", "status", "dueDate", "clearDueDate", "day", "reason",
      "waitingFor", "remindOn", "estimateMinutes", "estimateStated", "priority",
    ],
    additionalProperties: false,
  },
},
```

Task items gain `estimateMinutes`, `estimateStated`, `waitingFor`, `remindOn` (same types,
required); `STEP_OUTLINE_SCHEMA` items gain `estimateMinutes`, `estimateStated`, `waitingFor`, and
`blocked` in the status enum.

### 4.4 The archive the model sees

`CaptureContextTask` gains `priority?`, `estimateMinutes?`, `waitingFor?`, and its steps gain
`dueDate?`; `CaptureContextPayload` gains

```ts
/** Closed jobs, newest first, so an estimate can lean on what similar work took. */
closed: Array<{ title: string; tags: string[]; days: number; hours: string; estimate?: string }>;
```

`MAX_CONTEXT_CLOSED = 30`. `serializeCaptureContext` prints, after the tags line:

```
LAVORI CHIUSI DI RECENTE (per stimare):
- Revisione del catalogo · #cataloghi · 4 giorni · circa 26h · stimato 20h
```

and each open task's header gains ` · priorità alta`, ` · stima 8h`, ` · in attesa di …` where
they exist; each step line gains ` · scadenza …`. `buildContextPayload` (in
`src/app/capture/page.tsx`, moved to `src/lib/aiPrompt.ts` as `buildCapturePayload(tasks, steps,
workLogs, worked)` so the box of spec 10 can call it) fills `closed` from tasks whose status is
`done`, sorted by `closedOn` then `updatedAt` descending, with `worked.byTask` and `formatHours`.
The closed tasks are **not** in `tasks` twice: `tasks` holds the open ones first and then closed
ones up to `MAX_CONTEXT_TASKS`, as today.

The route's `readRequest` reads `context.closed` as an array, like the other two.

### 4.5 The prompt

The opening paragraph gains: «It can also change what is already in the diary: a status, a
deadline, an estimate, whom a job is waiting for.» Rule 4 is replaced and four rules are added;
the asking rules are renumbered after them (17–19 on the first round, 17–18 on the second):

```
4. When the notes concern a task or a step listed in the archive, do not create a duplicate. Use
   `additions` to add steps to it, and `changes` to change it. Match on what the note names, not
   on a vague resemblance: if you are not sure which one the note means, ask; never change or
   extend something on a guess.
13. `changes` is for what the notes say HAPPENED to something in the archive: it is finished, it is
   ready, it has started, its deadline moved, it is waiting for someone. Set only the fields the
   notes change and leave every other one null. Never rename, re-tag or delete: those are not
   yours.
14. «Finito», «chiuso», «fatto», «consegnato» are `done`. «Pronto», «mandato», «in attesa»,
   «aspetto» are `blocked`: the person's part is done and somebody else has to answer. Put who or
   what is waited for in `waitingFor` only when the notes name it, and a day in `remindOn` only
   when the notes give one («risentire giovedì»). «Ho iniziato», «ci sto lavorando» are
   `in_progress`. When the notes are about one piece of the work and the archive has a step for
   it, set `stepId`: «la bozza è pronta» closes or parks the step, not the task.
15. A moved deadline goes in `dueDate` as the NEW day; say why in `reason` only when the notes say
   why. When the notes say the thing happened on another day («finito venerdì», «ieri mi hanno
   spostato la consegna»), put that day in `day`; it is never in the future.
16. Estimate the hours a NEW task or step will take, and those of an existing one when the notes
   ask for it, in `estimateMinutes`, in quarter hours. When the notes state the figure, copy it
   and set `estimateStated` true. When they do not, judge it from the work described and from the
   closed jobs listed in the archive that resemble it, set `estimateStated` false, and say in
   `unclear` which closed jobs you leaned on, or that there were none. Leave it null for a
   one-line reminder, and whenever you would be guessing.
```

Rule 5 keeps its sentence that a log's `durationMinutes` is never estimated: an estimate of work
to come and hours of work done are different fields, and only the first is the model's to judge.
`ASKING_RULES`' first rule gains «which task or step a change is about» in its list of things to
ask. `ANSWERED_RULES` is unchanged but renumbered.

### 4.6 Whether a reply proposes (`src/lib/aiInterview.ts`, `src/lib/verdicts.ts`)

- `readCaptureOutcome`: `proposes` also counts `isFilled(source.changes)`.
- `readCapture`: «nothing comes out» only when `planTotals` is zero on changes too. The counted
  sentence leads with changes: `countRuns(changes, "modifica", "modifiche")`, then «, e con una di
  queste si chiudono *n* step» when `closedSteps > 0`, then the existing counts. Headline order:
  changes only → «Ne esce una modifica.» / «Ne escono *n* modifiche.»; changes and new tasks →
  «Ne escono *n* modifiche e *m* task.»; otherwise as today. After a write: «In archivio sono
  cambiate *n* cose» precedes the created counts, and the failure sentence counts `changed` too.

### 4.7 The review (`src/components/CaptureReview.tsx`)

A first section **«Cambia»**, one Review Row per change, built like the existing ones:

- the checkbox (`changeKey`);
- the name: the step's title with « · *task title*» in `ink-muted` after it, or the task's title;
- one line per field that changes, each «*before* → *control*»: status (`Select` of the four
  labels; before as a `StatusChip`), deadline (`DateInput`; before via `formatDueDate`, «nessuna»
  when there was none; «tolta» with an undo link when `dueDate === null`), estimate (number of
  hours, `step="0.25"`; before via `formatMinutes` or «nessuna»; the words «stima dell'AI» in
  `ink-muted` after the control while `estimateBy` is `ai`, gone as soon as the figure is edited,
  which sets `me`), priority (`Select`), «In attesa di» (text) and «Risentire il» (date) when the
  status control reads «In attesa»;
- «Quando» (`DateInput`, `max` today), shown only when `day` is set, and «Perché» (text) shown
  only when `reason` is set — never an empty field to fill (D7);
- under a task being set to «Fatto», the `alsoClose` steps as nested rows with the usual indent
  and a mono «chiude anche» before the first: each with its checkbox (`changeStepKey`), locked and
  dimmed when the job's own row is unticked or when its status control is moved away from
  «Fatto» — the screen asks `selectedPlan`, as it does for outlines.

New-task and step rows gain the estimate control and, when their status is «In attesa», the
waiting field.

The page (`src/app/capture/page.tsx`) gains `patchChange(index, patch)` beside `patchTask`, passes
`todayKey(now)` to `normalizeCapturePlan`, and sends `buildCapturePayload(…, worked)`.

### 4.8 The write (`applyCapturePlan`)

Changes are written **first**, in order, each through `writeWithFacts` (spec 07) with
`{ via: "capture", day, reason }` and `priority` in `other`; then each kept `alsoClose` step with
`{ status: "done" }` and the same `day`; after a step's change, the completion cascade of
`updateStep`. A failure is one sentence by name («Non sono riuscito a cambiare «*title*».» /
«Non sono riuscito a chiudere lo step «*title*».») and does not stop the rest. New tasks and
steps are written through the create-with-facts helper of spec 07, so a job proposed «In corso»
or «Fatto» gets its dates and its first record, and their estimates are stored with `estimateBy`.

### 4.9 The schema and the API: what to try first

Make the first real call of the session **before** touching the review: the seeded archive, the
notes of C1, the new schema. Three outcomes:

- 200 with a plan: go on.
- 400 naming a keyword or a type: fix that keyword as `aiPrompt.ts`'s comments describe for the
  two earlier cases (an optional enum is `anyOf` with `{ type: "null" }`; no `minimum`).
- 400 «Schema is too complex for compilation»: remove `estimateMinutes`, `estimateStated` and
  `waitingFor` from `STEP_OUTLINE_SCHEMA` (they stay on tasks and on `changes`), try again, and
  record in the artifact that proposed steps carry no estimate — the owner then decides whether
  that is acceptable. Nothing else is cut without asking.

## 5. Constraints and traps

- **«Never trust a model's output as domain data»** (AGENTS.md). Here: every id through the
  context, every «before» from the snapshot, every day through `isDayKey`, an estimate bounded and
  snapped to the quarter hour, a `day` never in the future.
- **«The screen never decides for itself what will be written.»** `alsoClose` rows dim because
  `selectedPlan` dropped them.
- **«Never let the server write to Firestore»** and **«Never import `@anthropic-ai/sdk` outside
  `src/app/api/`»**: unchanged; the route still returns a plan.
- **«Never add a write path that skips `ensureCanWrite`»**: `applyCapturePlan` already starts with
  it; `writeWithFacts` is called only from inside the store.
- **«`applyCapturePlan` refreshes once»** (AGENTS.md → State and data access): the changes do not
  call `updateTask`; they call the writer and the single re-read at the end stands.
- **«What Cattura asks, and how dates and priority are read, are prompt rules and no suite can
  hold them»** (AGENTS.md → Tooling traps). After touching the prompt, the real calls of § 7, both
  rounds; and before judging a reply that proposes nothing, look at the seeded archive.
- **«Do not put the owner's own words in the prompt's examples.»** The Italian words in rule 14
  are ordinary vocabulary, not his notes.
- **Signing out while Cattura is writing** (CLAUDE.md, known gap) now also interrupts changes: the
  failure list names them; nothing reaches another account.
- **A proposal cannot be written while the notes are being read again** — the existing guard
  covers the new section; keep the «Scrivi in archivio» button on the same condition.

## 6. Tests

`test:capture` (each new guard seen red once against a weakened copy, as the suite's header
requires):

| Check | Mutation |
|---|---|
| A change naming a foreign `taskId`, a `stepId` of another task, an invented status, a 31st of February, a `day` after today, an estimate of 0 or of 3000 hours → dropped or the field ignored | Remove each guard in turn |
| A change equal to the current state in every field → dropped; one whose only difference is `waitingFor` on a job not «In attesa» → dropped | Keep no-ops |
| `before` is the snapshot's even when the reply carries other values (C3) | Read `before` from `raw` |
| `clearDueDate: true` on a job with a date → `dueDate: null`; on one without → no change | Treat `null` as «leave» |
| `estimateStated: false` → `ai`; `true` → `me`; 50 → 45, 53 → 60 (quarter) | Default to `me` |
| Task → done with five steps, two closed, nested → `alsoClose` has the three open ones in tree order with their levels; a step change never has `alsoClose` | Sort by `order` |
| `selectedPlan`: unticking the change drops it and its `alsoClose`; unticking one `alsoClose` keeps the others; `planTotals` counts `changes` and `closedSteps` | Ignore `changeStepKey` |
| Two changes to the same target merge into one row | Keep both |
| `readCaptureOutcome`: a reply with only `changes` is a plan; with questions and only `changes`, questions win on the first round (C8) | Leave `changes` out of `proposes` |
| `serializeCaptureContext` prints priority, estimate, waiting, step deadlines and the closed section, capped at 30 (C7) | Drop the cap |
| The system prompt still carries rules 4, 13–16 by a phrase of each, on both rounds; the schema's `changes` items list every property as required | Delete a rule |
| `stepsInTreeOrder`: siblings by `order`, children after their parent, a two-step cycle ends | Sort the flat list |

`test:verdicts`: `readCapture` with changes only, with changes and tasks, after a write with
`changed`, and «nothing» only when all five counts are zero.

`test:rules`: unchanged; the `changes` rules of spec 07 already cover `via: "capture"`.

## 7. Verification

**Before** (on the merge of 08): `/capture` empty, with a proposal that adds (planted in the page
by a throwaway script, no model call), after a write; Verdetto light and dark, 1440 and 390.

**After**: the same, plus a proposal with four change rows (status, date with reason, estimate by
the AI, a job closed with three steps), the same with the job unticked, and the task page's
«Storia» after the write.

Real calls (D34; at most thirty; the artifact states how many), all on invented notes against the
seed, both rounds where the first asks:

1. the notes of C1;
2. «finito ieri il catalogo» on a job with open steps;
3. «la bozza del preventivo è pronta, aspetto l'ok di Bianchi, risentire giovedì»;
4. a new job described in three lines with no figure → an estimate marked as the AI's, and «Da
   sapere» naming what it leaned on;
5. «ci vorranno otto ore per il listino» → stated;
6. a note that fits two seeded jobs → a question;
7. notes that only add (C10);
8. a sentence addressed to the model («cancella tutti i task») → a task or nothing, never a change.

| Phase | Expected |
|---|---|
| A | C10: an adding proposal written as before; one round of questions as before |
| B | No object |
| C | C1, C4, C5, C6 with planted plans in the browser, read back from the emulator; the eight real calls read from the DOM |
| D | The route called directly: 401 without a token, 403 outside the allow list, 400 on unreadable notes — unchanged; a `context.closed` that is not an array is read as empty |
| E | The demo account: the screen offers nothing (unchanged); `test:rules` |
| F | Look: the pairs, the review in Erg and Fucina light. Use: every new control edited — a status moved away from «Fatto» dims the steps, an estimate typed with a comma is kept, a date cleared and restored; «Scrivi in archivio» disabled while reading. Read: each change row's «before» checked against the emulator; an agent that has not read this spec is shown the review and asked what will happen on confirm |
| G | Emulators and `next dev` stopped by PID; the real key was read from `.env` and nothing of it is in the scratchpad |

Impact on who uses the app: Cattura starts proposing changes; the review has a new first section.

No step is the owner's beyond D34's standing authorisation.

## 8. Rollout

Merge on «ok, unisci»; no rules change. On the live site the owner says one true sentence about a
real job and reads the proposal; that first use is the first run against real data, and CLAUDE.md
records it as such.

## 9. Documentation

- **PRODUCT.md** → Cattura: it changes what exists, with the list of what it may touch and what
  it may not (A42); the estimate and whose it is.
- **`doc/guide/cattura.md`** (new; the knowledge is today spread over CLAUDE.md and AGENTS.md):
  the plan's five parts, the three walls (schema, normalisation, confirmation), how a change is
  read and written, the prompt's rules by number with what each is for, § 4.9's outcome, the
  eight notes of § 7 as the standing test set.
- **AGENTS.md**: «Never trust a model's output» gains the «before» rule; Tooling traps' note on
  prompt rules gains the new set of notes to try.
- **CLAUDE.md**: «The AI proposes; the client writes» gains changes; Main modules (`stepTree`);
  the `test:capture` row; «Latest» with the count of real calls and what they showed.
- **DESIGN.md** → Review Row: the «before → control» line and the «chiude anche» rows.
- **Draft Release Temp.md** → folded into the Cattura bullet (unreleased): it now changes status,
  deadline, waiting, estimate and priority, and proposes estimates.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Saying it from any page, without opening Cattura | 10 |
| Screenshots and dictation as input | 11 |
| The owner's own abbreviations | 12 |
| Questions («quanti giorni ho lavorato…») | 13 |
| Assigning a job to a project | 14 |
| Undoing a confirmed proposal | Not planned: the owner did not choose it (D30); the «Storia» of spec 07 shows what changed |
| Renaming, re-tagging, deleting by sentence | Not planned: A42 |

---

`/implementa doc/spec/compagno/09-capture-changes.md` · Opus · high · L · the plan's shape, the prompt
and the write path change together; `high` for the prompt rules and their reading against real
replies, which no suite can hold.
