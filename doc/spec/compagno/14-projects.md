# 14 · Projects: an optional level above the job

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 06, 07, 08 merged. Unblocks: 15 (the chart of a project), 16 (projects on the line of
> «Nel tempo»), 17, 19 (projects in Cattura and in questions).

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by specs 05–13.

The largest thing the app knows is a task with steps down to three levels
(`src/lib/types.ts`, `MAX_STEP_LEVEL` in `src/lib/aiCapture.ts`). The owner was asked what a
«progetto» is in his work: «dipende: a volte l'uno, a volte l'altro» (D2) — sometimes a big task
with its steps, sometimes several jobs that belong together. For the second there is only a tag,
which has no deadline of its own, no state, and no page.

## 2. Goal and criteria

A project is a name that groups jobs, with an optional deadline of its own. Everything else about
it — when it started, when it ended, how much work, whether it is closed — is read from its jobs
(D16). Its deadline is treated like a task's: a move leaves a record (D49) and Oggi shows it when
it is due or past (D50). A job belongs to one project or to none, and nothing about a job without
a project changes.

| # | Criterion | Proof |
|---|---|---|
| C1 | A project can be created, renamed, given or stripped of a deadline, and deleted; deleting it leaves its jobs in place, with no project, and removes the project's own history | Browser against the emulators, read back |
| C2 | A job can be put in a project, moved to another, or taken out, from its dialog; a job left pointing at a project that no longer exists can still be edited | Browser, read back; `test:rules` |
| C3 | A project's start, end, state, worked days and hours are computed from its jobs, never stored | `test:projects` on `readProjectCourse`; `git grep` finds no such field written |
| C4 | The project page opens with a verdict that can deliver bad news: its deadline passed with jobs open; a job of it due after the project's own deadline. A passed deadline with every open job waiting on someone is amber, not red | `test:verdicts` on `readProject` |
| C5 | The task list groups jobs by project when at least one project exists, with «Senza progetto» last; with no project the list is exactly as before | Before/after pair of `/tasks` on the seed without projects: identical but for the new button; capture with two projects |
| C6 | Another account cannot read, write or attach a job or a record to a project that is not its own; the demo account cannot write | `test:rules` |
| C7 | An account with no projects sees no trace of the feature except one button on the task list and one reworded sentence on the empty diary | Before/after captures of every route on the seed without projects |
| C8 | Moving a project's deadline leaves a dated record, written with the change or not at all; the page shows it in «Storia», and one marked «Era un errore» stops counting | `test:projects` and `test:verdicts`; `test:rules`; browser, read back |
| C9 | Oggi shows an open project whose deadline is today (amber) or past (red; amber when all its open jobs are waiting), with a link to its page, and its verdict counts it. A closed or empty project never appears | `test:verdicts` on `readToday` and `nextDecisions`; captures of Oggi with the clock moved |

What the owner must see in the artifact: the task list with two projects, a project page (open,
closed, and with one move in its «Storia»), Oggi with a project due today and with one past its
deadline, the job dialog with the project field.

## 3. Decisions

**The owner's** (2026-12-25): D2 a project is sometimes a task with steps and sometimes several
jobs: the level is optional · D15 a waiting job past its deadline is not his lateness: it is
something to chase, in amber · D16 a project has a name, a description and an optional deadline;
start, end, hours and state are derived; a job is in at most one project · D47 every hour figure is
read to the quarter hour · D49 a project's moved deadline stays in its history, like a task's · D50
Oggi shows a project's deadline among what is due · D51 the app says «task», never «lavoro», for a
job · D59 what waits is chased from its «Risentire il» · D56 what Cattura and the questions do with
a project is a spec of its own, 19, after 18.

**Adopted, reversible:**

- **A65 · No project page in the nav.** Projects are reached from the task list, which is where
  jobs are. The nav grows only by spec 16.
- **A66 · Deleting a project never deletes a job.**
- **A67 · A project is closed when it has at least one job and all its jobs are closed.** An empty
  project is «Vuoto», not closed.
- **A68 · A project has no steps, no notes and no estimate of its own.** Its estimate is the sum
  of its jobs' and is shown only when every open job has one. The one history it keeps is that of
  its deadline.
- **A142 · An empty project's row stays on the task list under every status filter; a closed one
  appears with «Tutti» and «Fatti».** The list is the only way to reach a project. The search reads
  project titles too, and while it is in use only what matches is shown.
- **A144 · On Oggi, a project past its deadline that only waits on others has a sentence of its
  own** and is not added to the things late or to chase: its waiting jobs may already be there, and
  one wait must not count twice.
- **A145 · A project's estimate is held only against the hours of the jobs that have one**, so an
  unestimated job cannot look like an overrun.
- **A147 · «Task» is the active nav entry on a project's page.**
- **A147a · With a project and no task yet, the task list says «Non c'è ancora nessun task.»**
  instead of «Il diario è vuoto.».

## 4. The solution

### 4.1 Data

`src/lib/types.ts`:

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
  // …the existing fields
  projectId?: EntityId;
}

/** A record is about a task, a step of a task, or a project: `taskId` or `projectId`, never both. */
export interface Change {
  // …the existing fields, except that `taskId` becomes optional
  taskId?: EntityId;
  /** Set when the fact is about a project. Then `field` is `dueDate` and there is no `taskId`. */
  projectId?: EntityId;
}

export type TaskStoreSnapshot = {
  tasks: Task[];
  steps: Step[];
  workLogs: WorkLog[];
  changes: Change[];
  projects: Project[];
};

export type CreateProjectInput = Editable<Project>;
/** `reason` and `day` go to the record of a moved deadline and are never stored on the project. */
export type UpdateProjectInput = UpdatePayload<Editable<Project>> & { reason?: string; day?: DayKey };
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

// A record hangs off exactly one thing: a task (with or without a step of it) or a project, whose
// only recorded field is its deadline.
function changeTargetOwned(data) {
  return (data.get('projectId', null) == null && taskOwnedAfter(data.get('taskId', null))) ||
    (data.get('projectId', null) != null &&
     data.get('taskId', null) == null &&
     data.get('stepId', null) == null &&
     data.field == 'dueDate' &&
     projectOwnedAfter(data.projectId));
}

match /projects/{projectId} {
  allow read: if ownsResource(resource.data);
  allow delete: if mayWrite() && ownsResource(resource.data);
  allow create: if mayWrite() && ownsResource(request.resource.data) && validProject(request.resource.data);
  allow update: if mayWrite() && ownsResource(resource.data) && ownsResource(request.resource.data) &&
                   keepsOwner() && validProject(request.resource.data);
}
```

On `changes`, `validNewChange(data)` gains `&& changeTargetOwned(data)`, and the
`taskOwnedAfter(request.resource.data.taskId)` line leaves the `create` rule: the function asks it.

On `tasks`, `create` gains `&& projectOwnedAfter(request.resource.data.get('projectId', null))`.
`update` gains

```
&& (request.resource.data.get('projectId', null) == resource.data.get('projectId', null) ||
    projectOwnedAfter(request.resource.data.get('projectId', null)))
```

because in an update `request.resource.data` is the whole document: without the equality, a job
left pointing at a deleted project would refuse every edit, its closing included.

### 4.2 Store (`src/hooks/useTaskStore.tsx`)

- **Snapshot**: one more read, `projects` where `userId == uid`, in the same `Promise.all`, sorted
  by `title`; `toProjectModel` (`normalizeDueDate` for the deadline); `defaultState.projects = []`.
  `toTaskModel` reads `projectId`; `toChangeModel` reads `taskId` and `projectId`, `undefined` when
  null.
- **The record.** `toChangeRecord` and `creationRecords` (07) gain a last parameter,
  `projectId: string | null = null`, and accept a null `taskId`; `ChangeRecord` holds both, null for
  the one that does not apply. Every record written from here on carries the two keys.
- **The writer.** `writeWithFacts` accepts a third target, `{ kind: "project"; id: string }`: the
  document is in `projects`, its stored `dueDate` is the «before», and the `status` that
  `CourseState` requires is `"todo"`, which changes nothing because the patch of a project carries
  `dueDate` alone.
- **Creation.** `createWithFacts` accepts `kind: "project"`. Of the `data` that `creationRecords`
  returns it writes `dueDate` alone: a project has no status, and the one that function starts from
  is not stored. A project born with a deadline leaves `null → day` with `cause: "created"`.
- `createProject(input: CreateProjectInput): Promise<string>` returns the id.
- `updateProject(id: string, input: UpdateProjectInput): Promise<void>`: key presence, as
  everywhere; `dueDate` forms the patch, `title` and `description` go in `other`, `reason` and `day`
  in the context, `via: "hand"`.
- `deleteProject(id: string): Promise<void>`: reads from the server the tasks where `userId == uid`
  **and** `projectId == id` — the rules cannot prove the query without the first filter, and two
  equalities need no composite index — and sets `projectId: null` on them in batches of
  `BATCH_LIMIT`; then deletes the `changes` found by the same two filters, through `deleteAll`; then
  the project, last (A66).
- `createTask` writes `projectId: input.projectId ?? null`; `updateTask` puts `projectId` in `other`
  (it is not a fact), null when cleared. A `Select` left on «Nessuno» is sent as `null`, never `""`.
- All three new methods start with `ensureCanWrite()` and end with `await rereadAfterWrite()`.
  `flagChange` serves a project's record as it is.

**Who reads `changes` by task.** A project's record has no `taskId`, so no reader of jobs may take it
in: `readHistory` and the «Storia» of a task (their callers keep the records whose `taskId` is the
task's), `collectWorkFacts` (reads `status` records, which a project never has) and the `moves`
measure of `computeAnswer` (compares `taskId`) already leave it out, unchanged. `buildProgress` (15)
and `buildStatusReport` (17) are written after this spec and do the same with the records of jobs.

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
import { estimateOf, totalInScope, type Hours, type Worked } from "./worked";
import type { Project, Step, Task } from "./types";

export type ProjectState = "empty" | "todo" | "in_progress" | "done";

export type ProjectCourse = {
  state: ProjectState;
  total: number;
  closed: number;
  waiting: number;
  /** The earliest start among the jobs that have one. */
  startedOn?: DayKey;
  /** The latest close, only when the project is done. */
  closedOn?: DayKey;
  /** Whether every job has both dates. Only then do the two days above speak for the whole. */
  fullyDated: boolean;
  days: number;
  hours: Hours;
  /** Sum of the jobs' estimates, only when every open job has one. */
  estimateMinutes?: number;
  /** Hours of the jobs that have an estimate: the only ones it can be held against. */
  estimatedHours: Hours;
  /** Only while a job is open. */
  due?: DueReading;
  /** Open jobs whose own deadline is after the project's. */
  beyondDeadline: Task[];
};

export const tasksOfProject = (projectId: string, tasks: Task[]): Task[] =>
  tasks.filter((task) => task.projectId === projectId);

export const readProjectCourse = (
  project: Project,
  tasks: Task[],
  steps: Step[],
  worked: Worked,
  today: DayKey,
): ProjectCourse => {
  const jobs = tasksOfProject(project.id, tasks);
  const open = jobs.filter((task) => task.status !== "done");
  const starts = jobs.map((task) => task.startedOn).filter((day): day is DayKey => Boolean(day));
  const closes = jobs.map((task) => task.closedOn).filter((day): day is DayKey => Boolean(day));

  // The statuses are asked as well as the dates, the steps' too: a job started before the app kept
  // dates has none, and can still read «Da fare» with its steps under way (A211, A212).
  const hasBegun = (task: Task) =>
    Boolean(task.startedOn) ||
    task.status !== "todo" ||
    steps.some((step) => step.taskId === task.id && step.status !== "todo");
  const state: ProjectState =
    jobs.length === 0
      ? "empty"
      : open.length === 0
      ? "done"
      : jobs.some(hasBegun)
      ? "in_progress"
      : "todo";

  const estimates = new Map<string, number>();
  jobs.forEach((task) => {
    const estimate = estimateOf(task, steps);
    if (estimate !== undefined) estimates.set(task.id, estimate);
  });

  // `days` are distinct days: two jobs of the project worked on one Monday are one day.
  const jobIds = new Set(jobs.map((task) => task.id));
  const total = totalInScope(worked, (_day, taskId) => jobIds.has(taskId));
  const ofEstimated = totalInScope(worked, (_day, taskId) => estimates.has(taskId));

  const everyOpenJobEstimated = open.every((task) => estimates.has(task.id));
  const estimateTotal = Array.from(estimates.values()).reduce((sum, value) => sum + value, 0);

  return {
    state,
    total: jobs.length,
    closed: jobs.length - open.length,
    waiting: open.filter((task) => task.status === "blocked").length,
    startedOn: starts.sort()[0],
    closedOn: state === "done" ? closes.sort().at(-1) : undefined,
    fullyDated: jobs.length > 0 && jobs.every((task) => Boolean(task.startedOn && task.closedOn)),
    days: total.days,
    hours: { stated: total.stated, attributed: total.attributed },
    estimateMinutes: everyOpenJobEstimated && estimateTotal > 0 ? estimateTotal : undefined,
    estimatedHours: { stated: ofEstimated.stated, attributed: ofEstimated.attributed },
    due: project.dueDate && open.length > 0 ? readDue(project.dueDate, today) : undefined,
    beyondDeadline: project.dueDate
      ? open.filter((task) => task.dueDate !== undefined && task.dueDate > (project.dueDate as DayKey))
      : [],
  };
};

/** Every open job waits on someone: a passed deadline is then something to chase, not lateness. */
export const waitsOnly = (course: ProjectCourse): boolean =>
  course.waiting > 0 && course.waiting === course.total - course.closed;

export type OpenProject = { project: Project; course: ProjectCourse };

/** The projects with at least one open job. A closed or an empty one has nothing due. */
export const openProjects = (
  projects: Project[],
  tasks: Task[],
  steps: Step[],
  worked: Worked,
  today: DayKey,
): OpenProject[] =>
  projects
    .map((project) => ({ project, course: readProjectCourse(project, tasks, steps, worked, today) }))
    .filter(({ course }) => course.total > course.closed);
```

### 4.4 The project's verdict (`src/lib/verdicts.ts`)

`readProject(project: Project, course: ProjectCourse, changes: Change[], today: DayKey): Verdict`.
`changes` are the project's own records.

Rules, first match wins:

1. `empty` → «Qui dentro non c'è ancora niente.», neutral, sparse: «Metti un task in questo
   progetto dal suo modulo, o creane uno da qui.» No other detail.
2. `done` → «Chiuso.», good. Detail: «*n* task, dal *start* al *close*: *d* giorni di lavoro,
   *circa h*.» The dates are printed only when `fullyDated`, and as «il *day*» when they are the
   same day; the part from the colon on is dropped when `days` is 0.
3. `due.kind === "late"` and `waitsOnly(course)` → «Scadenza passata: aspetti su *n* task.», warn.
4. `due.kind === "late"` → «In ritardo di *n* giorni lavorativi.» (for 0, «Scaduto *weekday*.»), bad.
5. `beyondDeadline.length > 0` → «*n* task finiscono dopo la scadenza del progetto.» («Un task
   finisce…»), warn; the detail names the latest of them and its date.
6. `due.kind === "today"` → «Scade oggi, con *n* task aperti.» («…con un task aperto.»), warn.
7. `todo` → «Non è ancora partito.», neutral.
8. otherwise → «In corso: *c* task chiusi su *n*.» («…un task chiuso su *n*.»; with none, «In
   corso: ancora nessun task chiuso.»), neutral.

Common detail, for rules 3 to 8, after the rule's own and in this order:

- «*w* in attesa.» when `waiting > 0`, except under rule 3, whose headline says it;
- «*d* giorni di lavoro, *circa h*.», dropped when `days` is 0;
- the deadline: ahead by `n ≥ 1` «Mancano *n* giorni lavorativi alla scadenza.» («Manca *1* giorno
  lavorativo alla scadenza.»), ahead by 0 «Scade *domenica*.»; under rule 3 «La scadenza è passata
  da *n* giorni lavorativi.» in `warn` (for 0, «La scadenza era *sabato*.»); under rule 5, when it is
  today, «Scade *oggi*.»;
- «Stimate *e*, finora *circa h*.» when `estimateMinutes` exists, *e* printed as `readTask` prints
  it and *h* from `estimatedHours`; when those are fewer than `hours`, «…finora *circa h* sui task
  stimati.»

Under rules 2 to 8 the detail ends with the sentence on moves, when there are any. They are read by
`readHistory({ status: "todo", dueDate: project.dueDate }, changes, today)`, of which only `moves`,
`slipWorkdays` and `firstDue` mean something here, and said by the table `readTask` follows (07
§ 4.6), through one helper that both call.

Whenever `formatHours` is empty its clause goes with its comma, «finora» included. Counts go
through `countRuns`, hours through `hoursRuns`, and a date in the detail through the `dayRuns` of
spec 07, which puts «il», «dal», «al» or their elided forms before the number.

**`readTaskList`** takes a last argument, `projectCount = 0`. With no task and at least one
project: «Non c'è ancora nessun task.», neutral, sparse: «Aggiungine uno a un progetto, o lascialo
da solo: basta un titolo.» Its sentence for the empty diary loses the other sense of «progetto»:
«Può essere una riga — «mandare il preventivo» — o un task con una scadenza e otto step. Comincia
da uno qualsiasi: la struttura si aggiunge dopo, se serve.»

### 4.5 Oggi

`TodayInput` gains `projects: OpenProject[]`; the page passes
`openProjects(projects, tasks, steps, worked, today)`. `TodayReading` gains three sets, each sorted
by deadline:

- `overdueProjects`: `due.kind === "late"` and not `waitsOnly`;
- `dueTodayProjects`: `due.kind === "today"`;
- `waitingProjects`: `due.kind === "late"` and `waitsOnly`.

The verdict:

- `overdueProjects` count among the «cose scadute», in the headline «Sei in ritardo su *n* cose.»
  and in «la più vecchia da …».
- `dueTodayProjects` count in the headline «Oggi scadono *n* cose.». In the detail they have their
  own sentence after the one on tasks and steps, «Scade oggi *1* progetto.» / «Scadono oggi *k*
  progetti.», `warn`; the sentence on tasks and steps is printed only when one of those is due.
- `waitingProjects`: after the two sentences on what waits (07 § 4.6), «*1* progetto è oltre la scadenza: aspetti
  su *n* task.» / «*k* progetti sono oltre la scadenza: aspetti su *n* task.», `warn`, with `n` the
  sum of their `waiting`. After the to-chase headline and before «Non hai niente di aperto.», when
  nothing above matched: «Un progetto è oltre la scadenza, in attesa.» / «*k* progetti sono oltre la
  scadenza, in attesa.», `warn`.

`nextDecisions` takes the projects from the reading. `overdueProjects` (`bad`) and
`dueTodayProjects` (`warn`) are pushed after the tasks and enter the sort by deadline those rows
share, so on the same day a project comes last, under their one `limit`; `waitingProjects` after the things to chase (`warn`), under the ceiling of that second group. The
page tells that group by `NextDecision.waiting`, which a project's row does not have (it prints `describeDue`): this spec
adds `isToChase?: boolean`, set on every row of the group, and the page splits on it. `chaseLeftOut`, the
line that says how many the five rows leave out, counts the projects too.
A row carries `id: "project-<id>"`, the project's title as `label`, `context` «progetto» (for
`waitingProjects`, «progetto · aspetti su *n* task»), `hours: course.hours`, `due: project.dueDate`,
which the page prints through `describeDue`, and `href: "/projects/<id>"`.

A waiting job with a «Risentire il» still to come is not among the things to chase even past its
deadline; its project, past its own, is still in `waitingProjects`: the amber says that the whole is
late, not that somebody must be called today.

### 4.6 Screens

Two pieces leave `src/app/tasks/page.tsx`, unchanged but for what is said here, so that two pages can use them:
`src/components/TaskCreateDialog.tsx` (props `open`, `onClose`, `projectId?`; its form is compared with
what it held at opening, not with `emptyForm`, or a project chosen beforehand reads as an edit: `sameFields`) and
`src/components/TaskRow.tsx` (the list's row). `ChangeHistory` (07) is reused as it is. New:
`src/components/ProjectDialog.tsx`.

- **`/tasks`**: a secondary button «Nuovo progetto» beside «Nuovo task» (hidden for the read-only
  account). When `projects.length > 0` the list is drawn as sections, also when no task passes: one
  per project, in title order, then «Senza progetto», left out when it has no row. A heading row
  (a hook of its own, named when this spec is implemented and added to K3, **not `section`**: Parsec numbers a `section` and the count
  would advance here with no number drawn, the title being a link and not an `h2.cs-label`, while
  `/tasks` has no numbered section; Fucina ticks only an `h2` or `h3` label, so this row has no tick
  with either hook) holds the project's title as a link to its page (`font-prose`, `text-lead`),
  its state («In corso», «Chiuso», «Vuoto», «Da iniziare»; `cs-label`, `ink-muted`), «*c* di *n*» as
  a figure over all its jobs, and its deadline: through `describeDue` while it has an open job,
  through `formatDueDate` when it is closed or empty. Then its jobs as today's rows.
  - Filters and order apply inside every section, and a section they leave empty is hidden, except
    that an empty project keeps its row under every status filter (A142).
  - The search also reads the title of a job's project, so a matching project shows its jobs; an
    empty project is shown while searching only when its title matches. With at least one project the
    placeholder reads «Cerca per titolo, progetto, descrizione o tag».
  - After «Crea progetto» the page stays on the list, where the new row reads «Vuoto».
- **`/projects/[id]`** (new, `max-w-6xl`), top to bottom: the `<h1>` title (`text-title`) with
  «scade *20 gennaio*» beside it when it has a deadline, as on the task page; `Verdict` with
  `readProject` (`headingAs="p"`) and its actions «Aggiungi un task» (primary; opens
  `TaskCreateDialog` with the project selected), «Modifica», «Elimina», all hidden for the read-only
  account; the description in Literata; the section «Task» — its jobs as `TaskRow`s, in the list's
  order; «Storia», full width — `ChangeHistory` over the project's records, with «Era un errore» as
  on the task page, not rendered when there is none. While loading, «Leggo i dati…»; `isArchiveUnread` returns
  `ArchiveUnread` before anything else, as on every page (`test:capture` checks each page that calls `useTaskStore()`); `loadError`
  and `workdayUnread` (the note on the length of the day, `WorkdayUnreadNote`) as on every page that prints hours. A
  project that does not exist or is another account's: «Questo progetto non c'è più.», the task
  page's paragraph, «Torna ai task»; when `loadError` is set, «Non trovo questo progetto.», that page's other paragraph and «Riprova».
- **`ProjectDialog`** (create and edit): «Titolo» (required, 500), «Descrizione», «Scadenza» (date);
  while a stored deadline is being changed, «Perché si sposta» (`MoveReasonField` of `CourseFields.tsx`, its props narrowed to the two deadlines and the reason) with the hint «Facoltativo.», as on a
  task. Delete is a confirmation dialog: «I suoi *n* task restano, senza progetto.» / «Il suo task
  resta, senza progetto.» / «Non contiene task.», then, when the project has records, «La storia
  della sua scadenza sparisce con lui.» After deleting, `router.push("/tasks")`, only if
  `isMounted()`.
- **Task dialogs** (`TaskCreateDialog` and the edit dialog in `src/app/tasks/[id]/page.tsx`): a
  `Select` «Progetto» — «Nessuno» and the projects by title — shown only when at least one project
  exists.
- **Task page**: under the title, when the job's project exists, a line «in *project title*» in
  `font-prose`, linking to it.
- **`AppShell`**: `isActive("/tasks")` is also true for a path under `/projects/` (A147).

## 5. Constraints and traps

- **«Any new collection follows the same shape»** (AGENTS.md → Firestore rules): verbs split,
  `mayWrite()` on every write, shape checked, ownership of both sides on update. `validProject` also
  runs on update: the collection is new, so no document predates the check.
- **`projectOwnedAfter`**: a project and its first job, or a project and its first record, are
  written together; the rule reads the state after the batch, as `taskOwnedAfter` does.
- **«Never write a status, a due date or an estimate with a bare `updateDoc`»** (AGENTS.md) holds
  for a project's deadline too.
- **«Cascade deletes are not transactional»**: `deleteProject` clears the jobs first and deletes
  the project last, so a failure halfway leaves jobs pointing at a project that still exists, and
  the delete can be pressed again.
- **A job's `projectId` pointing at a deleted project** (a job filed there from a second tab or
  device while it was being deleted): readers treat it as no project — it falls under «Senza
  progetto» — the rules let the job be edited, and saving its dialog clears the field.
- **«`loadError` is part of the store's contract»**: the project page shows it like every page. If
  the read of `projects` fails the whole snapshot fails, as for every other collection.
- **`useSearchParams`** is not used; `params` is a promise in this Next (`use(params)`, as
  `tasks/[id]/page.tsx` does).
- **«Neutral vocabulary»** (PRODUCT.md): «progetto» presupposes no client and no invoice; the
  word is the owner's own.

## 6. Tests

New suite `npm run test:projects` → `tests/projects.test.mts`, in `npm test` after `test:ask`.

| Check | Mutation |
|---|---|
| No jobs → `empty`; all closed → `done` with the latest `closedOn`; none started → `todo`; a `todo` job with a start → `in_progress` | Treat empty as done |
| Two closed jobs with no dates and one open → `in_progress`; one job in progress with no `startedOn` → `in_progress`; one `todo` job with no start and a step in progress → `in_progress` | Decide on `startedOn` alone |
| `startedOn` is the earliest; `closedOn` is absent while a job is open; `fullyDated` is false when one job lacks one date | Take the latest start; `some` for `every` |
| Two jobs worked on the same day count one day; hours are summed and keep stated apart from attributed | Sum the jobs' days |
| The estimate is the sum only when every open job has one, a job estimated only on its steps included; with a closed job unestimated it still is, and that job's hours are in `hours` and not in `estimatedHours` | Read `task.estimateMinutes`; add every share to `estimatedHours` |
| `beyondDeadline` lists open jobs due after the project, not closed ones | Include closed |
| `due` is absent for a closed and for an empty project; `openProjects` leaves both out | Always compute it |
| `waitsOnly`: every open job waiting → true, closed ones ignored; one in progress → false; none open → false | Compare with `total` |
| `creationRecords` for a project with a deadline: one `dueDate` record `null → day`, `cause: "created"`, with `projectId` and a null `taskId`; with no deadline, none; for a task, `projectId` is null | Leave `projectId` out |

`test:verdicts`:

| Check | Mutation |
|---|---|
| `readProject`'s eight rules in order: a late project with a job beyond its deadline reads «In ritardo…», not rule 5; late with every open job waiting → «Scadenza passata: aspetti su 2 task.», `warn` | Swap rules 4 and 5; drop rule 3 |
| Done without all the dates → no «dal … al …»; with no worked day → «*n* task.» and nothing after | Print the dates when one job has them |
| Open with no worked day → no «0 giorni», no stray comma; due on Sunday read on Friday → «Scade domenica.»; one closed job → «un task chiuso su 3» | Drop the zero branches |
| Two moves, the first marked as an error → «si è spostata *1* volta»; none → no sentence | Count the records instead of asking `readHistory` |
| `readToday`: a project past its deadline is counted in the headline and in «la più vecchia»; one due today, alone → «Oggi scade una cosa.» and no sentence on tasks; one past it that is `waitsOnly` → its own sentence and headline, and «cose scadute» unchanged; with no project the reading is equal to the one before | Put `waitingProjects` in `overdueProjects`; keep the task sentence on `dueCount > 0` |
| `nextDecisions`: the three rows with their sentiment, title, deadline and `/projects/<id>` | Give `waitingProjects` the sentiment `bad` |
| `readTaskList`: no task and one project → «Non c'è ancora nessun task.»; the empty diary's sentence does not contain «progetto» | Ignore `projectCount` |

`test:capture`: its source check on the store covers `createProject`, `updateProject` and
`deleteProject`. Mutation: remove `ensureCanWrite()` from `deleteProject`.

`test:rules`, each refusal beside the same write accepted:

- **Projects.** alice creates, updates and deletes hers ✓; bob cannot read, update or delete it ✗;
  the query by `userId` ✓. An empty title ✗ (on create and on update), one of 501 characters ✗, a
  `dueDate` that is a number or of 9 characters ✗.
- **Tasks.** alice creates one with bob's `projectId` ✗, with her own ✓, with a project of the same
  batch ✓; updates one to bob's ✗, to her own ✓. A task whose stored `projectId` names a project
  that no longer exists: its title updates ✓, `projectId: null` ✓; the same missing id written on
  another task ✗. The query by `userId` and `projectId` ✓, by `projectId` alone ✗. A batch that
  clears `projectId` on 400 tasks ✓.
- **Changes.** A `dueDate` record of alice's project ✓, also in the batch that creates it ✓; of
  bob's project ✗; with both a `taskId` and a `projectId` ✗; with neither ✗; a `status` record of a
  project ✗. A task's record as before ✓. alice flags a project's record ✓, bob ✗. The query by
  `userId` and `projectId` ✓.
- **Demo.** On the same documents, dana's create, update and delete of a project ✓ and the demo
  account's ✗; the demo account reads its own ✓.

Mutations: drop `projectOwnedAfter` from the task `update`; drop the equality beside it; `exists`
for `existsAfter`; drop the `taskId == null` test from `changeTargetOwned`.

## 7. Verification

**Before** (on the merge of the spec implemented before this one): every route on the seed without
projects, Verdetto, light, 1440; `/`, `/tasks`, `/tasks/preventivo-rossi` and the two task dialogs in
the four worlds, light and dark, 1440; `/` and `/tasks` at 390.

**After**: the same, on the same seed: identical but for what C7 names. Then on the seed with
`SEED_PROJECTS=1` — the first viewport in the four worlds, light and dark, and the whole page in
Verdetto, at 1440 and 390: `/tasks` with «Attivi» and with «Tutti»; the project page open, closed
and empty; `/` with the clock on the project's deadline, two working days after it, and there again
with every open job set «In attesa»; the task page with its «in *progetto*» line; the project dialog,
the delete dialog, the task dialog with the `Select`.

No call to the model: this spec does not touch Cattura.

| Phase | Expected |
|---|---|
| A | C5, C7; a job without a project behaves as before everywhere; a proposal of Cattura, planted through a stub, is written as before |
| B | No object |
| C | C1, C2, C8, C9, each write read back from the emulator |
| D | Client SDK under the test user: a task written with another uid's `projectId` is refused, and so is a record of another uid's project |
| E | C6 — `npm run test:rules` |
| F | Look: the pairs. Use: delete a project with three jobs and read the sentence first; a 500-character title; move a deadline with a reason and mark it an error; search by a project's title; keyboard through the grouped list. Read: each figure on the project page and on Oggi recomputed from the documents and a calendar; an agent that has not read this spec is asked what «Elimina» does to the jobs, and why a project is amber |
| G | Emulators and `next dev` stopped by PID; planted data removed |

Impact on who uses the app: one new button on the task list until he creates a project; from then
on a grouped list, and a project's deadline on Oggi.

Owner's step, named: **`firebase deploy --only firestore:rules`, before the merge**.

## 8. Rollout

1. The owner deploys the rules **before** the merge, and only in that order. The new code reads
   `projects` in the same `Promise.all` as everything else: with the old rules that read is refused,
   the whole archive fails, and no screen loads. The new rules accept all that the old code writes:
   a task without `projectId` reads as null, and so does a record without one.
2. With the rules deployed, a read of `projects` under the test user on the live project is repeated
   until it is accepted several times in a row (AGENTS.md → Tooling traps).
3. Merge on «ok, unisci».
4. Owner, on the live site: create a project with a deadline, put a job in it, move the deadline,
   read «Storia», delete the project, read the job. That a second account is refused is held by
   `test:rules`.

## 9. Documentation

- **PRODUCT.md**: Capabilities — the domain model gains Project; «the spread of granularity»
  gains its upper end. Nothing presupposes a project.
- **`doc/guide/progetti.md`** (new): what is stored and what is derived, A66–A68, A142, A144, A145,
  when a passed deadline is red and when amber, the dangling `projectId` rule, how a project's
  record differs from a job's and that a reader of jobs must leave it out.
- **`doc/guide/fatti.md`**: the third target of `writeWithFacts`, and `Change` with `projectId`.
- **README.md**: the shapes of `Project`, `Task.projectId`, `Change`; the suite `test:projects`.
- **WORKFLOW.md** § 3: `test:projects` in the list of suites, `/projects/trasloco-magazzino` (seed
  with `SEED_PROJECTS=1`) in the list of pages.
- **AGENTS.md**: Data model, State and data access, Firestore rules (`projectOwnedAfter`,
  `changeTargetOwned`), Code organization, Commands.
- **CLAUDE.md**: Load-bearing decisions («A project stores a name and a date; the rest is read
  from its jobs»), Main modules, Tests, Known risks (the store reads one more collection on every
  refresh; a dangling `projectId`), «Latest» with this spec only. Outside Main modules and Tests the
  file ends no longer than it began.
- **DESIGN.md**: the grouped list's heading row; the documenter refreshes `.impeccable/design.json`
  with the new components.
- **`scripts/screenshots.mjs`**: `{ path: "/projects/trasloco-magazzino", name: "progetto" }` in
  `ROUTES`; the header says it needs `SEED_PROJECTS=1`.
- **`scripts/seed-emulator.mjs`**: behind `SEED_PROJECTS=1`, so that C5 and C7 run on the same seed
  without it, two projects. «Trasloco del magazzino» (`trasloco-magazzino`): deadline eight working
  days ahead, moved once from four working days ahead with a reason, its two records in `changes`;
  three jobs of its own — «Imballare gli scaffali», closed with both dates; «Etichettare le scatole»,
  in progress, due with the project; «Prenotare il furgone», in attesa di Trasporti Verdi. «Riordino
  dei cataloghi» (`riordino-cataloghi`): no deadline, holding the three closed and dated jobs the
  seed already has. Expected: the first reads «In corso: un task chiuso su 3.», the second «Chiuso.».
- **`scripts/seed-demo.mjs`**: `--replace` also empties `projects`.
- **Draft Release Temp.md** → New Features: projects, their deadline on Oggi and its history.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| The chart of a project's course | 15 |
| Projects on the line of «Nel tempo» | 16 |
| Cattura filing a job in a project or proposing a new one; questions about a project; its deadline in «che cosa scade» | 19 |
| A project's moved deadline in the `moves` answer and in «Punto della situazione» | Not planned: 13 and 17 read jobs only; the project's «Storia» shows it |
| Steps «In attesa» in a project's count of what waits | Not planned: `waiting` counts jobs |
| Telling two projects with the same title apart in a menu | Not planned: only their pages do |
| A project in the demo account | The owner's step of SETUP.md § 7, when he next refills it |
| A project inside a project; a job in two projects | Not planned: D16 |
| Sharing a project with someone | Not planned: «no collaboration» |

---

`/implementa doc/spec/compagno/14-projects.md` · Opus · medium · L · a new collection with rules
that reach into the task and the history rules, a third thing the one writer of deadlines writes, a
page, and a new kind of row on Oggi.
