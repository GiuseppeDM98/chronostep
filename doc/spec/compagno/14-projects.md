# 14 · Projects: an optional level above the job

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 07, 08, 09, 13 merged. Unblocks: 15 (the chart of a project), 16 (projects on the
> jobs line), 17.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 07–13.

The largest thing the app knows is a task with steps down to three levels
(`src/lib/types.ts`, `MAX_STEP_LEVEL` in `src/lib/aiCapture.ts`). The owner was asked what a
«progetto» is in his work: «dipende: a volte l'uno, a volte l'altro» (D2) — sometimes a big task
with its steps, sometimes several jobs that belong together. For the second there is only a tag,
which has no deadline of its own, no state, and no page.

## 2. Goal and criteria

A project is a name that groups jobs, with an optional deadline of its own. Everything else about
it — when it started, when it ended, how much work, whether it is closed — is read from its jobs
(D16). A job belongs to one project or to none, and nothing about a job without a project
changes.

| # | Criterion | Proof |
|---|---|---|
| C1 | A project can be created, renamed, given or stripped of a deadline, and deleted; deleting it leaves its jobs in place, with no project | Browser against the emulators, read back |
| C2 | A job can be put in a project, moved to another, or taken out, from its dialog | Browser, read back |
| C3 | A project's start, end, state, worked days and hours are computed from its jobs, never stored | `test:projects` on `readProjectCourse`; `git grep` finds no such field written |
| C4 | The project page opens with a verdict that can deliver bad news: its deadline passed with jobs open; a job of it due after the project's own deadline | `test:verdicts` on `readProject` |
| C5 | The task list groups jobs by project when at least one project exists, with «Senza progetto» last; with no project the list is exactly as before | Before/after pair of `/tasks` on the seed without projects: identical; capture with two projects |
| C6 | Cattura can put a new or an existing job in an existing project, and can propose a new project when the notes describe several jobs under one name; both are rows in the review, both can be unticked | `test:capture`; two real calls (D34) |
| C7 | A question can be about a project («quanti giorni sul trasloco?») | `test:ask`; one real call |
| C8 | Another account cannot read, write or attach a job to a project that is not its own; the demo account cannot write | `test:rules` |
| C9 | An account with no projects sees no trace of the feature except one button on the task list | Captures of every route on the seed |

What the owner must see in the artifact: the task list with two projects, a project page (open and
closed), the job dialog with the project field, the review with a proposed project.

## 3. Decisions

**The owner's** (2026-12-25): D2 a project is sometimes a task with steps and sometimes several
jobs: the level is optional · D16 a project has a name, a description and an optional deadline;
start, end, hours and state are derived; a job is in at most one project.

**Adopted, reversible:**

- **A65 · No project page in the nav.** Projects are reached from the task list, which is where
  jobs are. The nav grows only by spec 16.
- **A66 · Deleting a project never deletes a job.**
- **A67 · A project is closed when it has at least one job and all of them are closed.** An empty
  project is «Vuoto», not closed.
- **A68 · A project has no steps, no notes and no estimate of its own**: its estimate is the sum
  of its jobs' and is shown only when every open job has one.
- **A69 · The AI never moves an existing job from one project to another**: it can file a job
  that has none. Moving is done by hand.

## 4. The solution

### 4.1 Data

```ts
/** A name that groups jobs. Everything else about it is read from them. */
export interface Project {
  id: EntityId;
  userId: EntityId;
  title: string;
  description?: string;
  /** The day the whole thing is due, when it has one of its own. */
  dueDate?: DayKey;
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export interface Task extends Course {
  // …
  projectId?: EntityId;
}

export type TaskStoreSnapshot = { tasks; steps; workLogs; changes; projects: Project[] };
```

`firestore.rules`:

```
function projectOwnedAfter(projectId) {
  return projectId == null || (
    projectId is string &&
    existsAfter(/databases/$(database)/documents/projects/$(projectId)) &&
    getAfter(/databases/$(database)/documents/projects/$(projectId)).data.userId == request.auth.uid
  );
}

function validProject(data) {
  return data.title is string && data.title.size() > 0 && data.title.size() <= 500 &&
    isText(data.get('description', null), 20000) &&
    (data.get('dueDate', null) == null || (data.dueDate is string && data.dueDate.size() == 10));
}

match /projects/{projectId} {
  allow read: if ownsResource(resource.data);
  allow delete: if mayWrite() && ownsResource(resource.data);
  allow create: if mayWrite() && ownsResource(request.resource.data) && validProject(request.resource.data);
  allow update: if mayWrite() && ownsResource(resource.data) && ownsResource(request.resource.data) &&
                   keepsOwner() && validProject(request.resource.data);
}
```

and on `tasks`, both `create` and `update` gain
`&& projectOwnedAfter(request.resource.data.get('projectId', null))`.

### 4.2 Store

- Snapshot: a fifth read, `projects` where `userId == uid`, sorted by `title`.
- `createProject(input: { title; description?; dueDate? }): Promise<string>` (returns the id),
  `updateProject(id, input)` (key presence, as everywhere), `deleteProject(id)`: in batches of
  `BATCH_LIMIT`, set `projectId: null` on every task of it, then delete the project last (A66).
- `updateTask` accepts `projectId` in its payload (`other`, not a fact).
- `applyCapturePlan`: new projects first (their ids keyed by `ref`), then changes, tasks,
  additions, logs.

### 4.3 `src/lib/projects.ts` (new, pure)

```ts
/**
 * What a project amounts to, read from its jobs.
 *
 * Nothing here is stored: a project that kept its own state would be a second truth beside its
 * jobs', and the two would drift the first time somebody closed the last job.
 */
import type { DayKey } from "./dates";
import { readDue, type DueReading } from "./workdays";
import type { Hours, Worked } from "./worked";
import type { Project, Task } from "./types";

export type ProjectState = "empty" | "todo" | "in_progress" | "done";

export type ProjectCourse = {
  state: ProjectState;
  total: number;
  closed: number;
  waiting: number;
  /** The earliest start among its jobs. */
  startedOn?: DayKey;
  /** The latest close, only when the project is done. */
  closedOn?: DayKey;
  days: number;
  hours: Hours;
  /** Sum of the jobs' estimates, only when every open job has one. */
  estimateMinutes?: number;
  due?: DueReading;
  /** Open jobs whose own deadline is after the project's. */
  beyondDeadline: Task[];
};

export const tasksOfProject = (projectId: string, tasks: Task[]): Task[] =>
  tasks.filter((task) => task.projectId === projectId);

export const readProjectCourse = (
  project: Project,
  tasks: Task[],
  worked: Worked,
  today: DayKey,
): ProjectCourse => {
  const jobs = tasksOfProject(project.id, tasks);
  const open = jobs.filter((task) => task.status !== "done");
  const starts = jobs.map((task) => task.startedOn).filter((day): day is DayKey => Boolean(day));
  const closes = jobs.map((task) => task.closedOn).filter((day): day is DayKey => Boolean(day));

  const state: ProjectState =
    jobs.length === 0
      ? "empty"
      : open.length === 0
      ? "done"
      : starts.length > 0
      ? "in_progress"
      : "todo";

  // Distinct days on which any job of the project was worked.
  const jobIds = new Set(jobs.map((task) => task.id));
  let days = 0;
  const hours: Hours = { stated: 0, attributed: 0 };
  worked.byDay.forEach((byJob) => {
    let touched = false;
    byJob.forEach((share, taskId) => {
      if (!jobIds.has(taskId)) return;
      touched = true;
      hours.stated += share.stated;
      hours.attributed += share.attributed;
    });
    if (touched) days += 1;
  });

  const estimates = jobs.map((task) => task.estimateMinutes);
  const everyOpenJobEstimated = open.every((task) => task.estimateMinutes !== undefined);

  return {
    state,
    total: jobs.length,
    closed: jobs.length - open.length,
    waiting: open.filter((task) => task.status === "blocked").length,
    startedOn: starts.sort()[0],
    closedOn: state === "done" ? closes.sort().at(-1) : undefined,
    days,
    hours,
    estimateMinutes:
      jobs.length > 0 && everyOpenJobEstimated
        ? estimates.reduce<number>((sum, value) => sum + (value ?? 0), 0) || undefined
        : undefined,
    due: project.dueDate && state !== "done" ? readDue(project.dueDate, today) : undefined,
    beyondDeadline: project.dueDate
      ? open.filter((task) => task.dueDate !== undefined && task.dueDate > (project.dueDate as DayKey))
      : [],
  };
};
```

### 4.4 Verdict (`readProject` in `src/lib/verdicts.ts`)

Rules, first match wins:

1. `empty` → «Qui dentro non c'è ancora niente.», neutral, sparse: «Metti un lavoro in questo
   progetto dal suo modulo, o dillo a Cattura.»
2. `done` → «Chiuso.», good. Detail: «*n* lavori, dal *start* al *close*: *d* giorni di lavoro,
   *circa h*.»
3. `due.kind === "late"` → «In ritardo di *n* giorni lavorativi.» (or «Scaduto *weekday*.»), bad.
4. `beyondDeadline.length > 0` → «*n* lavori finiscono dopo la scadenza del progetto.» (or «Un
   lavoro finisce…»), warn; the detail names the latest of them and its date.
5. `due.kind === "today"` → «Scade oggi, con *n* lavori aperti.», warn.
6. `todo` → «Non è ancora partito.», neutral.
7. otherwise → «In corso: *c* lavori chiusi su *n*.», neutral.

Common detail after the rule's own: «*w* in attesa.» when `waiting > 0`; «*d* giorni di lavoro,
*circa h*.»; «Mancano *n* giorni lavorativi alla scadenza.» when ahead; «Stimate *e*, finora
*circa h*.» when the sum exists.

### 4.5 Screens

- **`/tasks`**: a secondary button «Nuovo progetto» beside the existing create button (hidden for
  the read-only account). When `projects.length > 0` the list is rendered as sections: one per
  project, in title order — a heading row with the project's title as a link to its page (Literata
  `text-lead`), its state in words («In corso», «Chiuso», «Vuoto», «Da iniziare»; `cs-label`,
  `ink-muted`), «*c* di *n*» in mono and its deadline through `describeDue` — then its jobs as
  today's rows; a last section «Senza progetto». The filters apply inside every section; a section
  left empty by a filter is hidden. `readTaskList` is unchanged.
- **`/projects/[id]`** (new, `max-w-6xl`): `Verdict` with `readProject` (`headingAs="p"`; the
  `<h1>` is the project's title, `text-title`, with «Modifica» and «Elimina» beside it); the
  description in Literata; the section «Lavori» — the project's jobs as the task list's rows — and
  «Aggiungi un lavoro», which opens the task-creation dialog with the project pre-selected. A
  project that does not exist, or is another account's, shows the «not found» of the task page.
- **Project dialog** (create and edit): «Titolo» (required), «Descrizione», «Scadenza» (date).
  Delete: a confirmation dialog whose sentence says «I suoi *n* lavori restano, senza progetto.»
- **Task dialog**: a `Select` «Progetto» — «Nessuno» and the projects by title — shown only when
  at least one project exists.
- **Task page**: under the title, when the job has a project, a mono line «in *project title*»
  linking to it.

### 4.6 Cattura

- Schema: `projects` (required) — «New projects, only when the notes describe several jobs under
  one name that is not a project in the archive» — items `{ title, description, dueDate }`; task
  items gain `projectId` (`["string","null"]`, an archive id) and `newProjectIndex`
  (`anyOf integer | null`); `changes` items gain `projectId` (`["string","null"]`). The `query`
  object gains `projectId` (`["string","null"]`).
- Plan: `CaptureProjectDraft = { ref: string; title: string; description?: string; dueDate?:
  DayKey }` in `plan.projects`; `CaptureTaskDraft` gains `projectId?` or `projectRef?` (never
  both); `CaptureChangeDraft` gains `projectId?`, kept **only when the job has no project** (A69)
  and the id is the caller's; `before.projectTitle?` for the row. `CaptureContext` gains
  `projectIds: Set<string>` and `projectsById`. `projectKey(index)` for the selection; a task
  whose `projectRef` was unticked keeps the task and loses the project. `planTotals` gains
  `projects`.
- Archive: before the tasks, «PROGETTI: - [id] title (scadenza …)»; each task line gains
  « · progetto *title*».
- Prompt, one rule: «A project groups several jobs under one name. Put a NEW job in an existing
  project (`projectId`) when the notes say it belongs to it. Create a project (`projects`, and
  `newProjectIndex` on its jobs) only when the notes describe several jobs under one name that is
  not in the archive; never for a single job, which is a task with steps. Never move a job that
  already has a project.»
- Review: a first section «Progetti nuovi» when there are any (title and deadline editable); a
  task row shows «in *project*» with a `Select` to change or clear it; a change row shows
  «progetto: nessuno → *title*».
- `src/lib/ask.ts`: `Query` gains `projectId?`; `readQuery` refuses a foreign one;
  `tasksInScope` puts it first (named jobs > project > tag > all); `describeScope` says «i lavori
  del progetto «*title*»».

## 5. Constraints and traps

- **«Any new collection follows the same shape»** (AGENTS.md → Firestore rules): verbs split,
  `mayWrite()` on every write, shape checked, ownership of both sides on update.
- **`projectOwnedAfter`**: a project and its first job can be written by one proposal; the rule
  reads the state after the batch, as `taskOwnedAfter` does in spec 07.
- **«Cascade deletes are not transactional»**: `deleteProject` clears the jobs first and deletes
  the project last, so a failure halfway leaves jobs pointing at a project that still exists.
- **«Never point at a proposed task by its index»** applies to proposed projects: `ref`, not the
  index, survives the two filters.
- **«`loadError` is part of the store's contract»**: the project page shows it like every page.
- **`useSearchParams`** is not used; `params` is a promise in this Next (`use(params)`, as
  `tasks/[id]/page.tsx` does).
- **«Neutral vocabulary»** (PRODUCT.md): «progetto» presupposes no client and no invoice; the
  word is the owner's own.
- **A job's `projectId` pointing at a deleted project** (a failure halfway through a delete, or a
  second tab): readers treat it as no project — `projectsById.get` misses and the job falls under
  «Senza progetto».

## 6. Tests

New suite `npm run test:projects` → `tests/projects.test.mts`, in `npm test` after `test:ask`.

| Check | Mutation |
|---|---|
| No jobs → `empty`; all closed → `done` with the latest `closedOn`; one started → `in_progress`; none started → `todo` | Treat empty as done |
| `startedOn` is the earliest; `closedOn` is absent while a job is open | Take the latest start |
| Two jobs worked on the same day count one day; hours are summed and keep stated apart from attributed | Sum the jobs' days |
| The estimate is the sum only when every open job has one; with a closed job unestimated it still is | Require every job |
| `beyondDeadline` lists open jobs due after the project, not closed ones | Include closed |
| `due` is absent for a closed project | Always compute it |

`test:verdicts`: `readProject`'s seven rules in order — a late project with a job beyond its
deadline reads «In ritardo…», not rule 4. `test:capture`: a foreign `projectId` on a task or a
change is dropped (the task stays); a change's `projectId` on a job that has a project is
dropped; `newProjectIndex` out of range leaves the task without a project; unticking a proposed
project keeps its tasks; the prompt carries the rule. `test:ask`: scope by project.

`test:rules`: alice creates, updates, deletes her project ✓; bob cannot read, update or delete
it ✗; alice cannot create a task with bob's `projectId` ✗, nor update one to it ✗; a task with her
own ✓, with a project created in the same batch ✓; a project with an empty title ✗; the demo
account ✗ on every write. Mutations: drop `projectOwnedAfter` from `update`; `exists` for
`existsAfter`.

## 7. Verification

**Before** (on the merge of 13): `/tasks`, `/tasks/preventivo-rossi`, the task dialog — Verdetto
and Erg, light, 1440; `/tasks` at 390.

**After**: the same on the seed without projects (identical but for the new button, C5, C9);
then, with two projects planted by the capture script through the store's own functions:
`/tasks`, a project page open and closed, the dialogs, the review with a proposed project.

Real calls (D34), at most four: notes that describe three jobs under one name; a new job «per
il trasloco» with that project in the archive; C7; a single big job (no project must be
proposed).

| Phase | Expected |
|---|---|
| A | C5, C9; a job without a project behaves as before everywhere |
| B | No object |
| C | C1, C2, C6 read back from the emulator |
| D | Client SDK under the test user: a task written with another uid's `projectId` is refused |
| E | C8 |
| F | Look: the pairs; the project page in the four worlds, light. Use: delete a project with three jobs and read the sentence first; a 500-character title; keyboard through the grouped list. Read: each figure on the project page recomputed from its jobs' documents; an agent that has not read this spec is asked what «Elimina» does to the jobs |
| G | Emulators and `next dev` stopped by PID; planted projects removed |

Impact on who uses the app: one new button on the task list until he creates a project.

Owner's step, named: **`firebase deploy --only firestore:rules`**, before the merge — the new
task rule reads a field the old code never writes, so the order is safe both ways; before is
simpler to verify.

## 8. Rollout

Rules, then merge on «ok, unisci». On the live site: create a project, put a job in it, delete
the project, read the job. Probe the deny half with a second account by an `update` of
`updatedAt` on a project id it does not own.

## 9. Documentation

- **PRODUCT.md**: Capabilities — the domain model gains Project; «the spread of granularity»
  gains its upper end. Nothing presupposes a project.
- **`doc/guide/progetti.md`** (new): what is stored and what is derived, A66–A69, the dangling
  `projectId` rule, how Cattura files and proposes.
- **AGENTS.md**: Data model, Firestore rules (`projectOwnedAfter`), Code organization.
- **CLAUDE.md**: Load-bearing decisions («A project stores a name and a date; the rest is read
  from its jobs»), Main modules, Tests, Known risks (the store now reads five collections on every
  refresh), «Latest».
- **DESIGN.md**: the grouped list's heading row.
- **Seeds**: `seed-emulator.mjs` gains one project with three jobs, behind a flag
  `SEED_PROJECTS=1` so that C5's before/after can run on the same seed without it.
- **Draft Release Temp.md** → New Features: projects.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| The chart of a project's course | 15 |
| Projects on the jobs line | 16 |
| A project inside a project; a job in two projects | Not planned: D16 |
| Sharing a project with someone | Not planned: «no collaboration» |

---

`/implementa doc/spec/compagno/14-projects.md` · Opus · medium · L · a new collection with rules
that reach into the task rules, a page, and a new part of the capture plan.
