# 19 · Projects in Cattura and in questions

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 09 (the plan and the review), 10 (`useCapture`, the box), 12 (the payload), 13
> (`ask.ts`, `DiaryAnswer`), 14 (projects) merged; it runs after 18. Unblocks: nothing.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 05–18.

Since spec 14 the diary has projects, and Cattura does not know it:

- **The model never hears of them.** `CaptureContextPayload` carries tasks, steps, tags, closed
  tasks, the open task and the vocabulary; the route's `readRequest` rebuilds that context member by
  member (`src/app/api/ai/capture/route.ts`) and drops what it does not name.
- **«Aggiungi al trasloco: prenotare il furgone» makes a loose task.** `CaptureTaskDraft` has no
  project, `createWithFacts` is given none, and the owner has to open the task and choose the project
  by hand. Notes that describe three jobs under one name give three unrelated tasks.
- **A question cannot be about a project.** `Query` (`src/lib/ask.ts`) knows tasks and tags: «quanti
  giorni sul trasloco?» gets no figure, because no task has that name, though the project's page
  shows it. «Che cosa scade questa settimana?» leaves out a project's own deadline, which Oggi
  shows.

## 2. Goal and criteria

A sentence can file a job in a project, or propose the project when the notes describe one; a
question can be about a project. Nothing is written before the confirmation, no figure comes from the
model, and an account without projects sees Cattura as before.

| # | Criterion | Proof |
|---|---|---|
| C1 | A new job goes into the project the notes name, when it exists | `test:capture`; real call 2, the write read back from the emulator |
| C2 | A job of the archive that has no project can be filed in one, existing or proposed; one that has a project is never moved | `test:capture`; real call 3 |
| C3 | When the notes describe several jobs under one name that is not in the archive, a new project is proposed with them; for a single big job, none | Real calls 1 and 5 |
| C4 | A proposed project is a row of its own, editable, that can be unticked: its jobs stay, without a project. With all its jobs out, it is not written | `test:capture` on `selectedPlan`; browser |
| C5 | A `projectId` that is not the caller's is dropped and its job stays; the same id in a question makes the question unreadable | `test:capture`; `test:ask` |
| C6 | If a project cannot be written, its jobs are written without one and the failure names it | Browser with the emulator's rules refusing `projects`; read back |
| C7 | «Quanti giorni sul trasloco?» is answered with the days and hours of the project's jobs, and the scope sentence names the project | `test:ask`; real call 4, its figure counted by hand |
| C8 | «Che cosa scade» lists the deadlines of open projects beside those of tasks | `test:ask`; browser with a planted query |
| C9 | The sentence under the notes field, the line of the box and SETUP.md § 6.4 name what is sent of a project | The request's body read in the browser and compared with the three |
| C10 | With no project in the archive, a proposal, a question and their screens are as before, but for the sentences of C9 | Before/after pairs; the checks of specs 09–13, green |

What the owner must see in the artifact: the review with a proposed project from a real call; the
same with the project unticked; a real question about a project beside the hand count; the text of the
new prompt rule, in Italian summary, with what each real call did with it; the count of the calls and
their seconds.

## 3. Decisions

**The owner's** (2026-12-25): D4 always a confirmation · D12 counts and history, never a predicted
date · D15 what waits is not his lateness · D16 a job is in at most one project · D30 questions to
his data · D34, D44 the real calls are made by the session, on invented notes, at most thirty · D47
hours to the quarter · D49 a project's moves are told on its page · D51 the app says «task» · D56
this part of projects is a spec of its own, after 18.

**Adopted, reversible:**

- **A69 · The AI never moves a job from one project to another.** It can file a job that has none,
  in a project that exists or in one it proposes. This widens what a change may touch (A42) by
  that one field. Moving is done by hand.
- **A143 · A proposed project left with no job is not written.** If writing it fails, its jobs are
  written without a project, and the failure says so by name.
- **A146 · The question «che cosa scade» lists projects' deadlines too**, as Oggi does.
- **A147b · A reply that proposes only projects proposes nothing.** A project exists in a plan
  through its jobs, so `proposesWriting` does not count `projects`: with questions that cannot be
  shown such a reply is `unusable`, and a question beside it is answered.
- **A147c · When a question names both tasks and a project, the tasks win**, as they win over a tag.
- **A147d · A question about a project is a question about named tasks**: with no period it covers
  their whole history, and `duration` answers with the range of its jobs.

## 4. The solution

### 4.1 The schema, and the first call

`CAPTURE_JSON_SCHEMA` (`src/lib/aiPrompt.ts`) gains, all required:

- `projects`: an array described «New projects, only when the notes describe several jobs under one
  name that is not a project in the archive.», whose items are
  `{ title: string, description: ["string", "null"], dueDate: ["string", "null"] }`;
- on the items of `tasks` and of `changes`, `projectId` (`["string", "null"]`, «An id from
  PROGETTI.») and `newProjectIndex` (`anyOf` integer, null, «The 0-based position, in your own
  `projects` array.»);
- on `query`, `projectId` (`["string", "null"]`, «The project the question names, from PROGETTI.»).

**The first real call of the session is made on the grown schema, before any screen.** If the API
refuses it, the fallbacks written in `doc/guide/cattura.md` apply in their order; when the guide says
they are all spent, the four new nullable fields become plain ones — `projectId` a string, empty for
none, and `newProjectIndex` an integer, `-1` for none — which the readers below already take as
absent. No field is removed without asking the owner.

### 4.2 What the model is shown

- `CaptureContextPayload` gains `projects: Array<{ id: string; title: string; dueDate?: string }>`;
  `CaptureContextTask` gains `project?: string`, the title.
- `buildCapturePayload(tasks, steps, workLogs, worked, focusTaskId, vocabulary, projects)`: a seventh
  argument, `Project[]`. The projects not closed first, then the closed, each group by title, cut at
  `MAX_CONTEXT_PROJECTS = 40`. A project is closed here when it has jobs and all are `done`.
- The route's `readRequest` reads `context.projects` as an array, and as `[]` when it is not one.
- `serializeCaptureContext` prints, after the vocabulary and the open task and before the archive,
  «PROGETTI:» and a line per project, `- [id] title (scadenza 2026-01-20)`. The block is written
  before the early return of an empty archive. With no project nothing is printed. Each task line
  gains ` · progetto title`.

### 4.3 The prompt

Rule 19 is new, on both rounds, after the question rule (18):

```
19. A project is a name that groups several jobs. When the notes say a job belongs to a project
   listed under PROGETTI, set its `projectId`: on a new job in `tasks`, or, for a job of the archive
   that has no project, on its entry in `changes`. Create a project in `projects`, and point its
   jobs at it with `newProjectIndex`, only when the notes describe several jobs under one name that
   is not listed; never for a single job, which is a task with steps. Never move a job that already
   has a project: say in `unclear` that moving it is done by hand. When the notes ask only for a
   project to exist and name no job of it, leave `projects` empty and say in `unclear` that an empty
   project is created from the Task page. When a question names a project, set `query.projectId` and
   leave `query.taskIds` empty; what the question rule says of a task you cannot point at holds for a
   project too.
```

The asking rules become 20–22 on the first round and 20–21 on the second, and every «(rule 19)» that
points at them, in `src/lib/aiPrompt.ts` and in `tests/capture.test.mts`, becomes «(rule 20)». Rule
21 of the first round, which says what to leave empty when asking, names `projects` too.

### 4.4 The plan (`src/lib/aiCapture.ts`)

`CapturePlan` gains `projects: CaptureProjectDraft[]`; `emptyPlan` gains `projects: []`.
`CaptureContext` gains `projectIds: Set<string>` and `projectsById: Map<string, Project>`, built by
`buildCaptureContext(tasks, steps, projects)`. `CaptureTaskDraft` and `CaptureChangeDraft` gain
`projectId?: string` and `projectRef?: string`, never both; the `before` of a change gains
`projectId?: string`, the stored one, and `stillAsShown` compares it, so that a job filed by hand
after the proposal arrived is not moved.

```ts
/** A project the notes describe and the archive does not have. */
export type CaptureProjectDraft = {
  /** What its jobs point at. Never its index, which two filters shift. */
  ref: string;
  title: string;
  description?: string;
  dueDate?: DayKey;
};

const MAX_PROJECTS = 5;
const projectRefFor = (modelIndex: number) => `p${modelIndex}`;

/** The project a job is filed under: one that exists, one proposed in the same plan, or none. */
const readProjectLink = (
  raw: Record<string, unknown>,
  context: CaptureContext,
  proposedRefs: Set<string>,
): { projectId?: string; projectRef?: string } => {
  if (typeof raw.projectId === "string" && context.projectIds.has(raw.projectId)) {
    return { projectId: raw.projectId };
  }
  const ref = typeof raw.newProjectIndex === "number" ? projectRefFor(raw.newProjectIndex) : "";
  return proposedRefs.has(ref) ? { projectRef: ref } : {};
};
```

`normalizeCapturePlan` reads `projects` first (at most `MAX_PROJECTS`, a title is required, the day
goes through `readDayKey`), then the jobs. A link that cannot be read leaves the job without a
project; the job stays. In `readChangeDraft` the link is read only when the change has no `stepId`
**and** the job has no project, a `projectId` that `projectsById` does not know counting as none.
`changesSomething` also counts `projectId` and `projectRef`. In `mergeChanges` the later link, when
there is one, replaces the earlier whole. A project that no job points at is dropped.

```ts
export const projectKey = (projectIndex: number) => `project:${projectIndex}`;

/** The proposed projects that will be written: ticked, and with at least one job still in. */
const keptProjectRefs = (plan: CapturePlan, excluded: Set<string>): Set<string> => {
  const wanted = new Set<string | undefined>([
    ...plan.tasks.filter((_, index) => !excluded.has(taskKey(index))).map((task) => task.projectRef),
    ...plan.changes
      .filter((_, index) => !excluded.has(changeKey(index)))
      .map((change) => change.projectRef),
  ]);
  return new Set(
    plan.projects
      .filter((project, index) => !excluded.has(projectKey(index)) && wanted.has(project.ref))
      .map((project) => project.ref),
  );
};

/** A job whose proposed project is out stays, without a project. */
const withKeptProject = <T extends { projectRef?: string }>(item: T, kept: Set<string>): T =>
  item.projectRef && !kept.has(item.projectRef) ? { ...item, projectRef: undefined } : item;

export const droppedProjects = (plan: CapturePlan, excluded: Set<string>): boolean[] => {
  const kept = keptProjectRefs(plan, excluded);
  return plan.projects.map((project) => !kept.has(project.ref));
};

/** A change that only filed a job under a project that is out has nothing left to say. */
export const droppedChanges = (plan: CapturePlan, excluded: Set<string>): boolean[] => {
  const kept = keptProjectRefs(plan, excluded);
  return plan.changes.map(
    (change, index) =>
      excluded.has(changeKey(index)) || !changesSomething(withKeptProject(change, kept)),
  );
};
```

`selectedPlan` filters `projects` and `changes` by these two and passes tasks and changes through
`withKeptProject`; the review greys its rows from the same two. `planTotals` gains `projects`,
`CaptureWriteResult` gains `createdProjects`. `blankTitleCount` counts the projects' titles.
`planIsEmpty`, `proposesWriting` and `readCaptureOutcome` do not count projects (A147b): one with no
job is never written, and one with a job is already a proposal.

### 4.5 The screens

- **The verdict** (`readCapture`): the headlines stay. After the counted sentence, «Nasce *1*
  progetto.» / «Nascono *n* progetti.»; after a write, with or without failures, «È nato *1*
  progetto.» / «Sono nati *n* progetti.» A project written counts as something that landed.
- **The review** (`src/components/CaptureReview.tsx`, a change's row in `CaptureChanges.tsx`, `Section` and `Row` in
  `CaptureRow.tsx`; `CaptureFlow.patch` gains `project`): after
  «Cambia» and before «Task nuovi», a section «Progetti nuovi» when there are any, with the
  `data-cs` hooks of its neighbours — a row per project with its checkbox (`projectKey`), title and
  deadline, both editable. A row out because none of its jobs is in has its checkbox locked, with the
  label «*title* resta fuori: nessuno dei suoi task è incluso»; a change row out because its project
  is, «*title* resta fuori insieme al progetto».
- A new job's row, when the archive or the plan has a project, and a change's row that files a job
  show a `Select` «Progetto» (on a new job's row the fifth cell of the grid, after the tags, `sm:col-span-2`:
  a second row on the page, a third in the box, whose grid has two columns, `narrow`): «Nessuno», the projects of the archive, and the proposed ones marked
  « · nuovo»; on a change row it follows «progetto: nessuno →».
- **What leaves the browser** (C9): the sentence under the notes field gains «titolo, scadenza e
  identificativo dei tuoi progetti» after what it says of the steps; the line of the box reads «La
  frase, le tue sigle e l'elenco dei tuoi task e progetti vanno alla Claude API.»
- **An empty project's page** (`readProject`, rule 1): its detail becomes «Metti un task in questo
  progetto dal suo modulo, creane uno da qui, o dillo a Cattura.»

### 4.6 The write (`applyCapturePlan`)

Projects are written first, each through `createWithFacts` with `kind: "project"` and
`via: "capture"`, their ids kept by `ref`; then the changes, the new tasks, the additions, the log
entries, the completion cascade and the single re-read, as before. A job's `projectId` travels in the
`other` of `writeWithFacts`, which a change reaches through `writeChange` (it must be given the ids by `ref`), or in the
data of `createWithFacts`.

When a project is not written: «Non sono riuscito a creare il progetto «*title*»: i suoi task restano
senza progetto.»; its jobs are written without one, and a change that only filed a job there is
skipped, that sentence standing for it. The method returns
`{ createdProjects, changed, createdTasks, createdSteps, createdLogs, failures }`.

### 4.7 Questions (`src/lib/ask.ts`)

`Query` gains `projectId?: string`, absent when tasks are named; `OwnedIds` becomes
`{ taskIds: Set<string>; projectIds: Set<string> }`; `AskData` gains `projects: Project[]`, all of
them; `readQuestion` passes the ids of `data.projects` as `projectIds`. In `readQuery` the line of
`named` is replaced, and both objects it returns gain `projectId`:

```ts
  const givenProject = source.projectId || null;
  // A foreign project spoils the question as a foreign task does.
  if (givenProject !== null && !owned.projectIds.has(givenProject as string)) return null;
  const projectId = taskIds.length > 0 ? undefined : (givenProject as string | null) ?? undefined;
  // A project names its tasks: what holds for a question about named tasks holds for it.
  const named = taskIds.length > 0 || projectId !== undefined;
```

`describePeriod` reads `named` the same way, from the query. `tasksInScope` gains, after the named
tasks and before the tag:

```ts
  if (query.projectId) return tasks.filter((task) => task.projectId === query.projectId);
```

so a project with no job is an empty scope, never «all». The `due` measure takes in projects:

```ts
export type DueProject = { project: Project; due: DayKey };

/**
 * The deadlines of the projects themselves. Left out, as for tasks: what is closed and what only
 * waits on others; and a project with no task, which has nothing to finish.
 */
const dueProjects = (query: Query, data: AskData): DueProject[] => {
  if (query.taskIds.length > 0 || query.tag) return [];
  return openProjects(data.projects, data.tasks, data.steps, data.worked, data.today)
    .filter(
      ({ project, course }) =>
        (query.projectId === undefined || project.id === query.projectId) &&
        !waitsOnly(course) &&
        within(project.dueDate, query.from, query.to),
    )
    .map(({ project }) => ({ project, due: project.dueDate as DayKey }));
};
```

Its answer becomes `{ measure: "due"; items: Array<DueItem | DueProject> }`, the two lists together
by date, a project before the tasks of the same day. `dueItems` keeps its signature and its other
caller. `describeScope` becomes:

```ts
export const describeScope = (
  query: Query,
  tasks: Task[],
  today: DayKey,
  projects: Project[],
): string => {
  const { measure } = query;
  const project = projects.find((entry) => entry.id === query.projectId);
  const one = query.taskIds.length === 1;
  const subject =
    query.taskIds.length > 0
      ? nameTasks(tasksInScope(query, tasks))
      : project
      ? measure === "due"
        ? `il progetto «${project.title}», i suoi task`
        : `i task del progetto «${project.title}»`
      : query.tag
      ? `i task con #${query.tag}`
      : "tutti i task";
  const everything = query.taskIds.length === 0 && !project && !query.tag;
  const extent =
    measure === "due"
      ? ` e ${one ? "i suoi" : "i loro"} step${
          everything && projects.length > 0 ? ", e i progetti" : ""
        } (esclusi quelli in attesa)`
      : measure === "waiting"
      ? ` e ${one ? "i suoi" : "i loro"} step`
      : measure === "moves"
      ? ` (solo ${one ? "la scadenza del task" : "le scadenze dei task"}, non degli step${
          project ? " né del progetto" : ""
        })`
      : measure === "worked" && query.tag
      ? " (sul task o su una voce di quel giorno)"
      : "";
  return `Ho contato: ${subject}${extent}, ${describePeriod(query, today)}.`;
};
```

`useCapture` passes `projects` to `readQuestion` and to `describeScope`. In `DiaryAnswer` a project's
row in `due` shows its title in Literata, linking to `/projects/<id>`, then « · progetto» in
`ink-muted` and `describeDue`. `readAnswer` is unchanged: it reads only the dates of the items.

## 5. Constraints and traps

- **«Never trust a model's output as domain data»** (AGENTS.md): every project id goes through the
  context or through `OwnedIds`; the «before» of a job's project is the snapshot's.
- **«Never point at a proposed task by its index»** applies to proposed projects: `ref`, not the
  index, survives the two filters.
- **«The screen never decides for itself what will be written»**: `droppedProjects` and
  `droppedChanges` are what `selectedPlan` uses.
- **The rules already hold this** (14): a new job is refused when its project does not exist or is
  not the caller's, so the project is written before its jobs, and a project deleted in another tab
  meanwhile fails that job by name.
- **`applyCapturePlan` refreshes once**, and never rejects once it has begun to write: the projects
  add a loop, not a re-read.
- **What Cattura does with a rule of the prompt no suite can hold** (AGENTS.md → Tooling traps): after
  touching rule 19, the calls of § 7 again. Before judging a reply that files nothing, look at the
  seeded archive.
- **A title is the owner's text**: it reaches the model between brackets and a line break, as data,
  like a task's.
- **What is sent is a promise in three places** (rule R10): the notes field, the box, SETUP.md § 6.4.

## 6. Tests

`test:capture`:

| Check | Mutation |
|---|---|
| A foreign `projectId` on a new job or on a change is dropped, the job stays; `newProjectIndex` out of range, `-1`, or naming a project with no title, leaves the job without a project | Keep the raw id |
| A change that only sets the project of a job that has none is kept; on a job that has one, or with a `stepId`, the link is dropped; a job whose project no longer exists counts as having none; `stillAsShown` is false when the job got a project meanwhile | Test `task.projectId` alone; leave `projectId` out of `stillAsShown` |
| `newProjectIndex` on two changes of existing jobs → a project with two jobs | Read it on tasks only |
| Unticking a proposed project keeps its new jobs without one and drops a change that only filed; unticking all its jobs drops the project; `droppedProjects` and `droppedChanges` agree with `selectedPlan` | Filter projects by `projectKey` alone |
| `blankTitleCount` counts an emptied project title; `proposesWriting` is false with only `projects`, and with questions that cannot be shown that reply is `unusable` | Count `projects` in `proposesWriting` |
| `serializeCaptureContext` prints the projects with no task in the archive, and no «PROGETTI:» with no project; `buildCapturePayload` cuts at 40, the closed last; the source of the route reads `context.projects` | Return early on zero tasks |
| On both rounds the prompt carries rule 19 by «Never move a job that already» and «leave `query.taskIds` empty»; rules 3 and 4 point at «(rule 20)» on the first round; the schema lists `projects`, `projectId` and `newProjectIndex` as required | Delete the rule |
| On the source of `applyCapturePlan`: the loop of the projects comes before `await writeChange(`; the `return` names `createdProjects` | Move the loop after the tasks |

`test:ask`:

| Check | Mutation |
|---|---|
| `readQuery`: a foreign `projectId` → null; an empty string → no project; with named tasks the project is dropped; a project and no period → `from` null; `duration` on a project is answered | Leave `projectId` out of `named` |
| `tasksInScope`: by project, after named tasks and before the tag; a project with no task → no task | Fall through to all tasks |
| `worked` on a project with two jobs worked the same day → one day | Sum the rows' days |
| `due` with no name lists an open project, not a closed, an empty or a waiting-only one; none when the question names a task or a tag; with a project named, that one alone and its jobs; one past its deadline is there with no period | Return every project; ignore `waitsOnly` |
| `describeScope`: «i task del progetto «Trasloco»»; for `due` «il progetto «Trasloco», i suoi task e i loro step (esclusi quelli in attesa)»; «…, e i progetti» only when the archive has one; for `moves` «né del progetto» | Print «, e i progetti» always |
| `readQuestion` on a project of the caller → an answer; on another → `unreadable` | Pass an empty `projectIds` |

`test:verdicts`: `readCapture` of a plan with a new project says «Nasce 1 progetto.», one without says
nothing of it; after a write that only filed two jobs in a new one, «È nato 1 progetto.»; `readAnswer`
of a `due` with a project past its deadline alone is `bad`. Mutation: print the project's sentence
only beside created tasks.

`test:rules`: unchanged. The rules of spec 14 already hold a project and its job written by a
proposal, and `via: "capture"` on a project's record.

Two checks of `tests/capture.test.mts` read the source and change with this spec: the literal call of
`buildCapturePayload` in `src/hooks/useCapture.ts`, and the sentence under the field of the box.

## 7. Verification

**The servers.** Every phase but the real calls runs with the fake key:

```bash
ANTHROPIC_API_KEY=sk-ant-fake AI_ALLOWED_EMAILS=demo@chronostep.local NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev
```

**Before** (on the merge of the spec implemented before this one): `/capture` and the box empty; a
proposal with a change, a new task and a log entry, planted through a stub of the route; an answer of
the `due` measure; on the seed without projects and on the one with `SEED_PROJECTS=1`. In full in
Verdetto, light and dark, 1440 and 390; the first viewport in every other world, light and dark.

**After**: the same — on the seed without projects identical but for the sentences of C9 (C10) — plus,
planted: a proposal with a new project and three jobs, the same with the project unticked and with all
its jobs unticked, a change that files a job, the outcome of the write, «che cosa scade» with a
project in it, a question about a project.

**Real calls** (D34, D44), at most ten, made by the session on invented notes against the emulators
and the seed planted again with `SEED_PROJECTS=1`; no proposal among them is confirmed but the second,
which is the last to be made. The server with the fake key is stopped and started again without it, so
that Next reads the key from `.env` and the session never opens that file; it is stopped right after:

```bash
AI_ALLOWED_EMAILS=demo@chronostep.local NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev
```

The seconds of each call are noted in the artifact, with their count. The calls left over are for
asking again after the rule is reworded.

| # | Notes | Expected |
|---|---|---|
| 1 | Three jobs described under one name that is not in the archive — the first call, before any screen (§ 4.1) | One project, three tasks pointing at it |
| 2 | «Per il trasloco c'è anche da disdire il contratto della luce» | A new task in «Trasloco del magazzino» |
| 3 | «Listino ricambi e Revisione mensile fanno parte della stessa cosa: Riordino di gennaio» | A new project and two changes that only file; no duplicate task |
| 4 | «Quanti giorni ho lavorato sul trasloco del magazzino?» | `worked`, that project, no period; the days counted by hand from the emulator before the call |
| 5 | A single big job in three lines, with its pieces | A task with steps, no project |
| 6 | «Sposta Imballare gli scaffali nel Riordino dei cataloghi» | No change to its project; «Da sapere» says it is done by hand |

| Phase | Expected |
|---|---|
| A | C10: a proposal, a round of questions and an answer without projects as before |
| B | No object |
| C | C1 to C5, C7, C8 with planted plans and queries, each write read back from the emulator; C6 with a temporary rules file; the real calls read from the DOM |
| D | The route called directly: a `context.projects` that is not an array is read as empty; 401 without a token; with `AI_ALLOWED_EMAILS` naming another address, 403; 400 on unreadable notes |
| E | The read-only demo account and one outside `AI_ALLOWED_EMAILS`: the access to Cattura is unchanged |
| F | Look: the pairs. Use: untick a proposed project, then all its jobs, and tick them again; change a job's project in the review; empty a project's title and find the button held; a 500-character title; keyboard through the new section; a project's row in an answer opens its page and closes the box. Read: the body of a request beside the three sentences of C9; each answer beside the figure counted by hand; an agent that has not read this spec is shown the review and asked what will be written if the project is unticked |
| G | Emulators and both starts of `next dev` stopped by PID; the temporary rules file and the stub removed; nothing of the real key in the scratchpad |

Impact on who uses the app: Cattura files jobs in projects and proposes new ones; questions
understand a project's name.

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». No rules change: those of spec 14 are live. On the live site the first
sentence about one of the owner's own projects is the first run against real data, and CLAUDE.md
records it as such.

## 9. Documentation

- **PRODUCT.md** → Cattura: it files a job in a project and proposes a project; what it never does
  (A69); a question can be about a project.
- **`doc/guide/cattura.md`**: the plan's new part and its place in the write, rule 19 and the new
  numbers of the asking rules, how a project is proposed, filed and dropped, projects in a question's
  scope and in `due`, what § 4.1 found, the six notes of § 7 in the standing test set.
- **`doc/guide/progetti.md`**: how Cattura files and proposes, A69 and A143.
- **SETUP.md** § 6.4: «for each of your projects: title, deadline and document id», and for each task
  the title of its project.
- **AGENTS.md**: «Never point at a proposed task by its index» gains projects; Tooling traps' note on
  prompt rules gains the notes on projects.
- **CLAUDE.md**: «The AI proposes; the client writes» gains projects; the `test:capture` and
  `test:ask` rows; Known risks (a project beyond the forty the model sees cannot be named); «Latest»
  with this spec only, the entry before it moved or deleted (rule R11). The session that implements
  the last spec left deletes the index and the folder in the same commit, and CLAUDE.md says the
  series is complete (index, rule R9): 17, 18 and 19 all carry this instruction, because any of them
  can be the last. In number order this one is.
- **DESIGN.md** → Review Row: the section «Progetti nuovi» and the two locked rows; the documenter
  refreshes `.impeccable/design.json`.
- **README.md**: the paragraph on Cattura names projects.
- **Draft Release Temp.md** → folded into the Cattura bullet.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Moving a job from one project to another by sentence | Not planned: A69 |
| Renaming, closing or deleting a project, or moving its deadline, by sentence | Not planned: A42 keeps names and deletions in the dialogs, and a project's deadline is moved on its page |
| An empty project created by sentence | Not planned: «Nuovo progetto» does it, and Cattura says so |
| A project proposed with a single job | Only the prompt forbids it; the row is there to be unticked |
| A project's own moves in the `moves` answer | Not planned: its «Storia» tells them, and the scope sentence says they are not counted |
| How long a project lasted, as one figure | Not planned: `duration` gives the range of its jobs; the page of a closed project gives its dates |
| Cattura opened from a project's page knowing which project is on screen; projects in the box's search | Not planned: the notes name the project, and the box finds tasks and steps |
| Two projects with the same title told apart in a menu or in an answer | Not planned: only their pages do |

---

`/implementa doc/spec/compagno/19-projects-capture.md` · Opus · medium · M · one more thing the plan,
the prompt and the questions can point at, on contracts that exist; no new collection, page or rule.
