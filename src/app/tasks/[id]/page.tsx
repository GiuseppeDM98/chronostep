/**
 * Task detail — the one screen where structure is manipulated.
 *
 * The step tree is rendered flat with a numbering gutter rather than as nested `<ul>`s: at three
 * levels the nested version spends most of its width on indentation, and this screen has to hold a
 * task with no steps at all as comfortably as one with eight across three levels. The numbering
 * (1, 2, 2.1) is what carries depth.
 *
 * Status filtering keeps ancestors visible, dimmed. The previous version lifted matching substeps
 * to the top level and dropped their parents, which produced two rows both labelled "#1" and no way
 * to tell what they belonged to.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useMemo, useRef, useState } from "react";
import AppShell from "../../../components/AppShell";
import ArchiveUnread from "../../../components/ArchiveUnread";
import ChangeHistory from "../../../components/ChangeHistory";
import {
  CourseStatusFields,
  EstimateField,
  FormRefusal,
  MoveReasonField,
  type Refusal,
} from "../../../components/CourseFields";
import Dialog from "../../../components/Dialog";
import HoursLabel from "../../../components/HoursLabel";
import Verdict, { Runs } from "../../../components/Verdict";
import WorkdayUnreadNote from "../../../components/WorkdayUnreadNote";
import {
  Button,
  DateInput,
  ErrorNote,
  Field,
  Select,
  StatusChip,
  TagList,
  TextArea,
  TextInput,
  STEP_STATUS_LABELS,
  TASK_STATUS_LABELS,
} from "../../../components/controls";
import { useAsyncAction } from "../../../hooks/useAsyncAction";
import { useNow } from "../../../hooks/useNow";
import { useSettings } from "../../../hooks/useSettings";
import { useTaskStore } from "../../../hooks/useTaskStore";
import { useWorked } from "../../../hooks/useWorked";
import { courseFormOf, emptyCourseForm, readCourseForm } from "../../../lib/courseForm";
import {
  formatDueDate,
  formatInstantTime,
  formatMinutes,
  instantDayKey,
  todayKey,
} from "../../../lib/dates";
import { buildTaskActivity } from "../../../lib/insights";
import {
  isStepFixed,
  logFormOf,
  newLogForm,
  readLogForm,
  shownLogFields,
  type LogRefusal,
} from "../../../lib/logForm";
import { sameFields } from "../../../lib/formState";
import { lostSaveLabel } from "../../../lib/lostSaves";
import { useFormDialogSave } from "../../../hooks/useFormDialogSave";
import { countRuns, hoursRuns, readTask, waitingOf, waitingRuns, workedRuns } from "../../../lib/verdicts";
import { formatHours } from "../../../lib/worked";
import type { Step, StepStatus, Task, TaskStatus, WorkLog } from "../../../lib/types";

type StepNode = Step & { children: StepNode[] };
type FlatStep = { step: Step; depth: number; numbering: string };

const TASK_STATUSES: TaskStatus[] = ["todo", "in_progress", "done", "blocked"];
const STEP_STATUSES: StepStatus[] = ["todo", "in_progress", "done", "blocked"];
const PRIORITIES: Array<{ value: NonNullable<Task["priority"]>; label: string }> = [
  { value: "high", label: "Alta" },
  { value: "medium", label: "Media" },
  { value: "low", label: "Bassa" },
];

const buildStepTree = (steps: Step[]): StepNode[] => {
  const byId = new Map<string, StepNode>();
  steps.forEach((step) => byId.set(step.id, { ...step, children: [] }));

  const roots: StepNode[] = [];
  byId.forEach((node) => {
    const parent = node.parentStepId ? byId.get(node.parentStepId) : undefined;
    // A parent outside this task's snapshot (or a self-reference) leaves the node at the root
    // rather than dropping it: an unreachable step is worse than a misplaced one.
    if (parent && parent.id !== node.id) parent.children.push(node);
    else roots.push(node);
  });

  const sort = (nodes: StepNode[]) => {
    nodes.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    nodes.forEach((node) => sort(node.children));
  };
  sort(roots);
  return roots;
};

const flattenTree = (nodes: StepNode[], prefix = "", depth = 0): FlatStep[] =>
  nodes.flatMap((node, index) => {
    const numbering = prefix ? `${prefix}.${index + 1}` : `${index + 1}`;
    return [{ step: node, depth, numbering }, ...flattenTree(node.children, numbering, depth + 1)];
  });

/** Ids of every descendant of `stepId`, so a step can never be reparented under itself. */
const descendantsOf = (nodes: StepNode[], stepId: string): Set<string> => {
  const found = new Set<string>();
  const walk = (node: StepNode, insideTarget: boolean) => {
    const collecting = insideTarget || node.id === stepId;
    node.children.forEach((child) => {
      if (collecting) found.add(child.id);
      walk(child, collecting);
    });
  };
  nodes.forEach((node) => walk(node, false));
  return found;
};

const emptyStepForm = {
  title: "",
  description: "",
  status: "todo" as StepStatus,
  dueDate: "",
  parentStepId: "",
  order: 1,
  ...emptyCourseForm,
};

const emptyLogForm = newLogForm(undefined, "");

const TaskDetailPage = ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = use(params);
  const router = useRouter();
  const now = useNow();
  const { settings } = useSettings();

  const {
    tasks,
    steps,
    workLogs,
    changes,
    isHydrated,
    isReadOnly,
    isArchiveUnread,
    loadError,
    createStep,
    createWorkLog,
    updateStep,
    updateStepOrders,
    updateTask,
    updateWorkLog,
    deleteStep,
    deleteTask,
    deleteWorkLog,
    flagChange,
    refresh,
  } = useTaskStore();

  const task = tasks.find((candidate) => candidate.id === id);
  const taskSteps = useMemo(() => steps.filter((step) => step.taskId === id), [steps, id]);
  const taskLogs = useMemo(() => workLogs.filter((log) => log.taskId === id), [workLogs, id]);
  const taskChanges = useMemo(() => changes.filter((change) => change.taskId === id), [changes, id]);
  const stepTitles = useMemo(() => new Map(taskSteps.map((step) => [step.id, step.title])), [taskSteps]);

  const [statusFilter, setStatusFilter] = useState<"tutti" | StepStatus>("tutti");
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    status: "todo" as TaskStatus,
    priority: "" as "" | NonNullable<Task["priority"]>,
    tags: "",
    dueDate: "",
    ...emptyCourseForm,
  });
  const [stepDialog, setStepDialog] = useState<{ mode: "create" | "edit"; stepId?: string } | null>(
    null,
  );
  const [stepForm, setStepForm] = useState(emptyStepForm);
  // What each form held when its dialog opened: the dialog asks before discarding anything else.
  const [taskFormOpened, setTaskFormOpened] = useState(taskForm);
  const [stepFormOpened, setStepFormOpened] = useState(emptyStepForm);
  const [logFormOpened, setLogFormOpened] = useState(emptyLogForm);
  const [logDialog, setLogDialog] = useState<{ mode: "create" | "edit"; logId?: string } | null>(
    null,
  );
  const [logForm, setLogForm] = useState(emptyLogForm);
  const [pendingStepDelete, setPendingStepDelete] = useState<Step | null>(null);
  const [pendingLogDelete, setPendingLogDelete] = useState<string | null>(null);
  // Why a form was not sent: two dates the wrong way round, hours that are not a number.
  const [taskRefusal, setTaskRefusal] = useState<Refusal | null>(null);
  const [stepRefusal, setStepRefusal] = useState<Refusal | null>(null);
  const [logRefusal, setLogRefusal] = useState<LogRefusal | null>(null);
  const [isTaskDeleteOpen, setIsTaskDeleteOpen] = useState(false);

  const saveTask = useAsyncAction();
  const saveStep = useAsyncAction();
  // Which opening of its dialog a save was sent from: see the hook.
  const taskSave = useFormDialogSave(saveTask);
  const stepSave = useFormDialogSave(saveStep);
  const saveLog = useAsyncAction();
  const logSave = useFormDialogSave(saveLog);
  const removeStep = useAsyncAction();
  const removeLog = useAsyncAction();
  const removeTask = useAsyncAction();
  const changeStatus = useAsyncAction();
  const markToday = useAsyncAction();
  // Set by a mark made here, until the sentence that replaces its button is on screen.
  const awaitsSentence = useRef(false);
  const dayField = useRef<HTMLDivElement>(null);
  const durationField = useRef<HTMLDivElement>(null);

  const tree = useMemo(() => buildStepTree(taskSteps), [taskSteps]);
  const flatSteps = useMemo(() => flattenTree(tree), [tree]);

  // Filtering keeps a matching step's ancestors on screen so its place in the tree survives.
  const visibleSteps = useMemo(() => {
    if (statusFilter === "tutti") return flatSteps.map((row) => ({ ...row, dimmed: false }));
    const matching = new Set(
      flatSteps.filter((row) => row.step.status === statusFilter).map((row) => row.numbering),
    );
    const keep = new Set<string>();
    matching.forEach((numbering) => {
      const parts = numbering.split(".");
      for (let index = 1; index <= parts.length; index += 1) {
        keep.add(parts.slice(0, index).join("."));
      }
    });
    return flatSteps
      .filter((row) => keep.has(row.numbering))
      .map((row) => ({ ...row, dimmed: !matching.has(row.numbering) }));
  }, [flatSteps, statusFilter]);

  const worked = useWorked();
  const isWorkedToday = worked.byDay.get(todayKey(now))?.has(id) ?? false;
  // For the minutes an entry states on its own row, and for nothing that is added up.
  const { logDurations } = useMemo(() => buildTaskActivity(workLogs), [workLogs]);

  const reading = useMemo(
    () =>
      task
        ? readTask({
            task,
            steps: taskSteps,
            worked,
            changes: taskChanges,
            now,
            remindAfterDays: settings.remindAfterDays,
          })
        : null,
    [task, taskSteps, worked, taskChanges, now, settings.remindAfterDays],
  );

  const orderedLogs = useMemo(
    () => [...taskLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [taskLogs],
  );

  // Undefined while a new entry is written.
  const editedLog = taskLogs.find((log) => log.id === logDialog?.logId);
  const shownInLog = shownLogFields(editedLog);
  // A new object at every attempt: the field refused takes the focus again, and with it the window.
  useEffect(() => {
    if (!logRefusal) return;
    const field = logRefusal.field === "day" ? dayField : durationField;
    field.current?.querySelector("input")?.focus();
  }, [logRefusal]);

  // The entry open in the dialog keeps its step when its minutes depend on it.
  const isLogStepFixed = isStepFixed(editedLog, logForm);

  const forbiddenParents = useMemo(
    () => (stepDialog?.stepId ? descendantsOf(tree, stepDialog.stepId) : new Set<string>()),
    [stepDialog?.stepId, tree],
  );

  // A parent closed by its steps was never touched itself: the days are its children's.
  const isWorkUnderDelete =
    pendingStepDelete !== null &&
    [pendingStepDelete.id, ...descendantsOf(tree, pendingStepDelete.id)].some((stepId) =>
      worked.byStep.has(stepId),
    );

  // ── Handlers ───────────────────────────────────────────────────────────────

  const closeTaskDialog = () => {
    taskSave.turned();
    setIsTaskDialogOpen(false);
  };
  const closeStepDialog = () => {
    stepSave.turned();
    setStepDialog(null);
  };
  const closeLogDialog = () => {
    logSave.turned();
    setLogDialog(null);
  };

  const openLogDialog = (log?: WorkLog) => {
    const opened = log ? logFormOf(log) : newLogForm(task?.tags, todayKey());
    setLogForm(opened);
    setLogFormOpened(opened);
    setLogRefusal(null);
    saveLog.clearError();
    logSave.turned();
    setLogDialog(log ? { mode: "edit", logId: log.id } : { mode: "create" });
  };

  const openTaskDialog = () => {
    if (!task) return;
    const opened = {
      title: task.title,
      description: task.description ?? "",
      status: task.status,
      priority: task.priority ?? ("" as const),
      tags: task.tags?.join(", ") ?? "",
      dueDate: task.dueDate ?? "",
      ...courseFormOf(task),
    };
    setTaskForm(opened);
    setTaskFormOpened(opened);
    saveTask.clearError();
    setTaskRefusal(null);
    taskSave.turned();
    setIsTaskDialogOpen(true);
  };

  const handleTaskSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!task || !taskForm.title.trim()) return;
    const course = readCourseForm(taskForm, taskFormOpened, todayKey(now));
    if (course.ok === false) {
      saveTask.clearError();
      setTaskRefusal({ message: course.error });
      return;
    }
    setTaskRefusal(null);
    const tags = taskForm.tags.split(",").map((tag) => tag.trim()).filter(Boolean);
    const saved = await taskSave.save(
      () =>
        updateTask(task.id, {
          title: taskForm.title.trim(),
          // Every key is present, so an emptied control clears the stored value. See UpdatePayload.
          description: taskForm.description.trim() || null,
          priority: taskForm.priority || null,
          tags: tags.length > 0 ? tags : null,
          // The status, the deadline and the rest of its course: only what was touched.
          ...course.input,
        }),
      "Non sono riuscito a salvare il task.",
      // The stored name, not the one being sent: one write, so it is what the list still shows.
      lostSaveLabel("Task", task.title),
    );
    if (saved) closeTaskDialog();
  };

  const openStepDialog = (mode: "create" | "edit", step?: Step) => {
    saveStep.clearError();
    setStepRefusal(null);
    stepSave.turned();
    if (mode === "edit" && step) {
      const opened = {
        title: step.title,
        description: step.description ?? "",
        status: step.status,
        dueDate: step.dueDate ?? "",
        parentStepId: step.parentStepId ?? "",
        order: step.order,
        ...courseFormOf(step),
      };
      setStepForm(opened);
      setStepFormOpened(opened);
      setStepDialog({ mode, stepId: step.id });
      return;
    }
    setStepForm(emptyStepForm);
    setStepFormOpened(emptyStepForm);
    setStepDialog({ mode: "create" });
  };

  const handleStepSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!task || !stepForm.title.trim()) return;
    const isEditing = stepDialog?.mode === "edit";
    const course = readCourseForm(stepForm, isEditing ? stepFormOpened : null, todayKey(now));
    if (course.ok === false) {
      saveStep.clearError();
      setStepRefusal({ message: course.error });
      return;
    }
    setStepRefusal(null);
    const parentStepId = stepForm.parentStepId || undefined;

    if (stepDialog?.mode === "edit" && stepDialog.stepId) {
      const editingId = stepDialog.stepId;
      const siblings = taskSteps
        .filter((step) => (step.parentStepId ?? "") === (parentStepId ?? "") && step.id !== editingId)
        .sort((a, b) => a.order - b.order);
      const nextOrder = Math.min(Math.max(stepForm.order, 1), siblings.length + 1);

      const saved = await stepSave.save(async () => {
        await updateStep(editingId, {
          title: stepForm.title.trim(),
          description: stepForm.description.trim() || null,
          // Present-and-null means "move to top level"; the old code skipped the field entirely, so
          // a substep could never be promoted back out.
          parentStepId: parentStepId ?? null,
          order: nextOrder,
          ...course.input,
        });
        // Renumber the sibling group the step lands in, so two steps never share a position.
        const reordered = siblings.map((step) => step.id);
        reordered.splice(nextOrder - 1, 0, editingId);
        const updates = reordered
          .map((stepId, index) => ({ id: stepId, order: index + 1 }))
          .filter(
            ({ id: stepId, order }) =>
              stepId !== editingId && taskSteps.find((step) => step.id === stepId)?.order !== order,
          );
        if (updates.length > 0) {
          try {
            await updateStepOrders(updates);
          } catch {
            // The step itself is written and re-read by now: «non sono riuscito a salvare lo
            // step» would be false, in the dialog and in a note read after it is gone.
            throw new Error("Lo step è salvato, ma non sono riuscito a riordinare gli altri.");
          }
        }
      }, "Non sono riuscito a salvare lo step.", lostSaveLabel("Step", stepFormOpened.title, task.title));
      if (saved) closeStepDialog();
      return;
    }

    const siblingOrders = taskSteps
      .filter((step) => (step.parentStepId ?? "") === (parentStepId ?? ""))
      .map((step) => step.order);
    const created = await stepSave.save(
      () =>
        createStep({
          taskId: task.id,
          parentStepId,
          title: stepForm.title.trim(),
          description: stepForm.description.trim() || undefined,
          status: stepForm.status,
          order: siblingOrders.length > 0 ? Math.max(...siblingOrders) + 1 : 1,
          dueDate: stepForm.dueDate || undefined,
          ...course.input,
        }),
      "Non sono riuscito a creare lo step.",
      lostSaveLabel("Nuovo step", stepForm.title, task.title),
    );
    if (created) closeStepDialog();
  };

  const handleLogSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!task) return;
    const isEditing = logDialog?.mode === "edit";
    if (!isEditing && !logForm.message.trim()) return;
    const read = readLogForm(logForm, logFormOpened, editedLog, new Date());
    if (read.ok === false) {
      saveLog.clearError();
      setLogRefusal(read.refusal);
      return;
    }
    setLogRefusal(null);

    if (isEditing && logDialog.logId) {
      const logId = logDialog.logId;
      const saved = await logSave.save(
        () => updateWorkLog(logId, read.input),
        "Non sono riuscito a salvare la voce.",
        lostSaveLabel("Voce del registro", logFormOpened.message, task.title),
      );
      if (saved) closeLogDialog();
      return;
    }

    const { timestamp, durationMinutes } = read.input;
    const created = await logSave.save(
      () =>
        createWorkLog({
          taskId: task.id,
          stepId: logForm.stepId || undefined,
          message: logForm.message.trim(),
          tags: read.input.tags,
          type: "note",
          timestamp,
          durationMinutes,
        }),
      "Non sono riuscito a registrare la voce.",
      lostSaveLabel("Nuova voce del registro", logForm.message, task.title),
    );
    if (created) closeLogDialog();
  };

  const handleMark = async () => {
    if (!task) return;
    awaitsSentence.current = true;
    const marked = await markToday.run(
      () =>
        createWorkLog({
          taskId: task.id,
          type: "mark",
          tags: [],
          timestamp: new Date().toISOString(),
        }),
      "Non sono riuscito a segnarlo.",
    );
    if (!marked) awaitsSentence.current = false;
  };

  const handleTaskDelete = async () => {
    if (!task) return;
    const deleted = await removeTask.run(
      () => deleteTask(task.id),
      "Non sono riuscito a eliminare il task.",
    );
    // Not from a page that has been left meanwhile: the delete may end after the owner has moved
    // on, or after another account has taken the tab.
    if (deleted && removeTask.isMounted()) router.push("/tasks");
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  if (!isHydrated) {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-6xl px-6 py-10">
          <p className="cs-control text-tiny uppercase tracking-wider text-ink-muted">
            Leggo il task…
          </p>
        </main>
      </AppShell>
    );
  }

  if (isArchiveUnread) {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-6xl px-6 py-10">
          <ArchiveUnread />
        </main>
      </AppShell>
    );
  }

  if (!task || !reading) {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-3xl px-6 py-16">
          <h1 className="cs-verdict max-w-none text-ink">
            {/* After a failed re-read the list at hand is an old one, and a new task is not in it. */}
            {loadError ? "Non trovo questo task" : "Questo task non c'è più"}
            <span aria-hidden="true" className="text-ink-muted">
              .
            </span>
          </h1>
          <p className="mt-4 max-w-measure font-prose text-prose text-ink-muted">
            {loadError
              ? "Non sono riuscito a rileggere i dati, e in quelli che ho già non c'è: potrebbe essere stato aggiunto dopo. Riprova fra un attimo."
              : "È stato eliminato, oppure il link punta a qualcosa che non esiste."}
          </p>
          <div className="mt-8 flex gap-3">
            <Link href="/tasks">
              <Button variant="primary">Torna ai task</Button>
            </Link>
            {loadError ? <Button onClick={() => void refresh()}>Riprova</Button> : null}
          </div>
        </main>
      </AppShell>
    );
  }

  const dateline = (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
      <Link href="/tasks" className="text-ink-muted no-underline hover:text-ink">
        ← Task
      </Link>
      <h1 className="font-prose text-title text-ink">{task.title}</h1>
      <StatusChip status={task.status} />
      {task.dueDate ? (
        <span data-numeric className="font-mono text-ink-muted">
          {task.status === "done" ? "scadenza" : "scade"}{" "}
          {formatDueDate(task.dueDate, { day: "numeric", month: "long" })}
        </span>
      ) : null}
      {task.tags?.length ? <TagList tags={task.tags} /> : null}
    </div>
  );

  return (
    <AppShell focusTaskId={task.id}>
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        {loadError ? (
          <div className="mb-8">
            <ErrorNote onRetry={() => void refresh()}>
              Non sono riuscito a rileggere i dati: quello che vedi potrebbe essere vecchio.
            </ErrorNote>
          </div>
        ) : null}

        <WorkdayUnreadNote show={worked.workdayUnread} />

        <Verdict verdict={reading.verdict} dateline={dateline} headingAs="p">
          {/*
            Read-only accounts get no actions at all here. The band in the chrome has already said
            why; repeating it beside every control would be nagging, and leaving the controls up
            would be worse — they cannot work.
          */}
          <div className="flex flex-wrap items-center gap-3">
            {!isReadOnly ? (
              <>
                {/* Once a day is enough: what the day already holds says it. */}
                {isWorkedToday ? (
                  <p
                    // It takes the place of the button just pressed, and the focus with it, which
                    // would be nowhere; a sentence under the focus is also read aloud. Not when the
                    // person has gone on meanwhile, to a dialog opened while the mark was being sent.
                    ref={(sentence) => {
                      if (!sentence || !awaitsSentence.current) return;
                      awaitsSentence.current = false;
                      // Without scrolling: who is reading further down has not asked to come back up.
                      if (document.activeElement === document.body) sentence.focus({ preventScroll: true });
                    }}
                    tabIndex={-1}
                    className="font-prose text-base text-ink-muted"
                  >
                    Oggi ci hai già messo mano.
                  </p>
                ) : (
                  <Button onClick={() => void handleMark()} pending={markToday.pending} pendingLabel="Segno…">
                    Ci ho lavorato oggi
                  </Button>
                )}
                <Button onClick={openTaskDialog}>Modifica</Button>
                <Button variant="quiet" onClick={() => setIsTaskDeleteOpen(true)}>
                  Elimina
                </Button>
              </>
            ) : null}
          </div>
          {markToday.error ? (
            <div className="mt-4">
              <ErrorNote>{markToday.error}</ErrorNote>
            </div>
          ) : null}
        </Verdict>

        {task.description ? (
          <p className="mt-8 max-w-measure font-prose text-prose text-ink-muted">
            {task.description}
          </p>
        ) : null}

        <div className="mt-12 grid gap-12 lg:grid-cols-[1.15fr_1fr]">
          {/* ── Step ───────────────────────────────────────────────────── */}
          <section data-cs="section" aria-labelledby="titolo-step">
            {/* The same height as the heading of the work log, which has no menu in it: side by side, from lg, their rules must meet. */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3 lg:min-h-[2.6rem]">
              <h2
                id="titolo-step"
                className="cs-label text-ink-muted"
              >
                Step
              </h2>
              <div className="flex items-center gap-4">
                <label htmlFor="filtro-step" className="sr-only">
                  Filtra gli step per stato
                </label>
                <select
                  id="filtro-step"
                  data-cs="compact"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
                  className="border border-line bg-panel px-2 py-1 font-mono text-tiny text-ink-muted"
                >
                  <option value="tutti">Tutti</option>
                  {STEP_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STEP_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
                {!isReadOnly ? (
                  <button
                    type="button"
                    onClick={() => openStepDialog("create")}
                    className="cs-control text-tiny text-ink underline underline-offset-4"
                  >
                    Aggiungi
                  </button>
                ) : null}
              </div>
            </div>

            {changeStatus.error ? (
              <div className="mt-4">
                <ErrorNote>{changeStatus.error}</ErrorNote>
              </div>
            ) : null}

            {taskSteps.length === 0 ? (
              <p className="mt-6 max-w-measure font-prose text-base text-ink-muted">
                Non ci sono step, e va benissimo così: un task può restare una riga sola.
                {isReadOnly
                  ? null
                  : " Aggiungine uno quando ti accorgi che il lavoro si divide in pezzi."}
              </p>
            ) : visibleSteps.length === 0 ? (
              <p className="mt-6 font-prose text-base text-ink-muted">Nessuno step in questo stato.</p>
            ) : (
              <ul data-cs="rows" className="mt-1">
                {visibleSteps.map(({ step, depth, numbering, dimmed }) => {
                  const workedOnStep = worked.byStep.get(step.id);
                  return (
                    <li
                      key={step.id}
                      className={`group flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line py-2.5 ${
                        dimmed ? "opacity-60" : ""
                      }`}
                      style={{ paddingLeft: `${depth * 1.5}rem` }}
                    >
                      {/* The numbering gutter carries the depth. */}
                      <span data-numeric className="w-10 shrink-0 font-mono text-tiny text-ink-muted">
                        {numbering}
                      </span>

                      {/*
                        `basis-24`: where the cluster would leave the title less than 6rem it goes to
                        a line of its own, starting at the row's indent as on a phone, and the title
                        has the rest of the row. In two columns that is a step nested three levels or
                        more: three down up to about 1060px, four up to about 1105, five up to about
                        1150, six or more always; in one column only a step seven levels down or
                        more, just above 640px. Decided by the owner on 2026-12-31. `basis-40`
                        sent every row's cluster down at every desktop width, when the cluster held
                        one control more: two columns never left a title 10rem.
                      */}
                      <span className="min-w-0 flex-1 basis-24">
                        <span
                          className={`font-prose text-base ${
                            step.status === "done" ? "text-ink-muted line-through" : "text-ink"
                          }`}
                        >
                          {step.title}
                        </span>
                        {step.description ? (
                          <span className="block font-prose text-tiny text-ink-muted">
                            {step.description}
                          </span>
                        ) : null}
                        {/*
                          The due date lives in the title column. Between the title and the select its
                          width varied, so the select started at a different x on almost every row
                          and the tree read as two columns.
                        */}
                        {step.dueDate || step.status === "blocked" || workedOnStep ? (
                          <span className="mt-0.5 flex flex-wrap gap-x-3 text-tiny text-ink-muted">
                            {step.dueDate ? (
                              <span data-numeric className="font-mono">
                                {step.status === "done" ? "scadenza" : "scade"}{" "}
                                {formatDueDate(step.dueDate, { day: "numeric", month: "short" })}
                              </span>
                            ) : null}
                            {step.status === "blocked" ? (
                              <span className="min-w-0 font-prose [&_[data-numeric]]:text-ink-muted">
                                <Runs runs={waitingRuns(waitingOf(step, todayKey(now)))} />
                              </span>
                            ) : null}
                            {workedOnStep ? (
                              <span className="min-w-0 font-prose [&_[data-numeric]]:text-ink-muted">
                                <Runs runs={workedRuns(workedOnStep)} />
                              </span>
                            ) : null}
                          </span>
                        ) : null}
                      </span>

                      {/*
                        Fixed-width cluster: from 640px every row's select sits on the same left
                        edge (but where the title's base sends the cluster down: see above). Below
                        640px the cluster takes a line of its own, starting at the row's
                        indent, and «Modifica», «Elimina» keep their own width and may go to a
                        second line: fixed there too, the boxes take 284px, more than a phone
                        leaves beside a title or, at 360px, under a step two levels down.
                      */}
                      <span className="flex w-full shrink-0 flex-wrap items-baseline gap-x-3 gap-y-1 sm:w-auto sm:flex-nowrap">
                        <label htmlFor={`stato-${step.id}`} className="sr-only">
                          Stato di {step.title}
                        </label>
                        <select
                          id={`stato-${step.id}`}
                          data-cs="compact"
                          value={step.status}
                          disabled={isReadOnly || changeStatus.pending}
                          onChange={(event) =>
                            void changeStatus.run(
                              () => updateStep(step.id, { status: event.target.value as StepStatus }),
                              "Non sono riuscito a cambiare lo stato.",
                            )
                          }
                          className="w-[7.5rem] border border-line bg-panel px-1.5 py-1 cs-label text-ink-muted disabled:opacity-50"
                        >
                          {STEP_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {STEP_STATUS_LABELS[status]}
                            </option>
                          ))}
                        </select>

                        {/*
                          Editing and deleting are rare next to changing a status, and left always
                          visible they filled a tree of eight rows with controls. They stay
                          reachable by keyboard through focus-within.
                          Below 640px they are always shown, as «Elimina» is in the task list: a
                          touch screen has no hover to show them, and where they go to a line of
                          their own that line would stand empty.
                        */}
                        <span className="ml-auto flex justify-end gap-3 transition-opacity focus-within:opacity-100 sm:ml-0 sm:w-[9.5rem] sm:opacity-0 sm:group-hover:opacity-100">
                          {isReadOnly ? null : (
                          <>
                          <button
                            type="button"
                            onClick={() => openStepDialog("edit", step)}
                            aria-label={`Modifica ${step.title}`}
                            className="cs-label text-ink-muted underline underline-offset-4 hover:text-ink"
                          >
                            Modifica
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingStepDelete(step)}
                            aria-label={`Elimina ${step.title}`}
                            className="cs-label text-ink-muted underline underline-offset-4 hover:text-bad"
                          >
                            Elimina
                          </button>
                          </>
                          )}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* ── Work log ───────────────────────────────────────────────── */}
          <section data-cs="section" aria-labelledby="titolo-log">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3 lg:min-h-[2.6rem]">
              <h2
                id="titolo-log"
                className="cs-label text-ink-muted"
              >
                Work log
                {formatHours(reading.hours) ? (
                  <span data-numeric className="ml-3 font-mono normal-case tracking-normal text-ink">
                    <HoursLabel hours={reading.hours} /> in tutto
                  </span>
                ) : null}
              </h2>
              {!isReadOnly ? (
                <button
                  type="button"
                  onClick={() => openLogDialog()}
                  className="cs-control text-tiny text-ink underline underline-offset-4"
                >
                  Aggiungi
                </button>
              ) : null}
            </div>

            {orderedLogs.length === 0 ? (
              <p className="mt-6 max-w-measure font-prose text-base text-ink-muted">
                {/* With hours in the heading, «ancora niente» would deny them: they come from the statuses. */}
                {reading.days > 0 ? "Nessuna voce scritta: i giorni di lavoro vengono dagli stati, in «Storia»." : "Ancora niente."}
                {isReadOnly ? null : " Con «Aggiungi» annoti che cosa hai fatto."}
              </p>
            ) : (
              <ol data-cs="rows" className="mt-1">
                {orderedLogs.map((log) => {
                  const minutes = logDurations.get(log.id);
                  const step = log.stepId
                    ? taskSteps.find((candidate) => candidate.id === log.stepId)
                    : undefined;
                  const isToday = instantDayKey(log.timestamp) === todayKey(now);
                  return (
                    <li key={log.id} className="group border-b border-line py-3">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <time
                          dateTime={log.timestamp}
                          data-numeric
                          className="font-mono text-tiny text-ink-muted"
                        >
                          {isToday
                            ? "oggi"
                            : formatDueDate(instantDayKey(log.timestamp), {
                                day: "numeric",
                                month: "short",
                              })}{" "}
                          {formatInstantTime(log.timestamp)}
                        </time>
                        {minutes ? (
                          <span data-numeric className="font-mono text-tiny font-medium text-ink">
                            <HoursLabel hours={{ stated: minutes, attributed: 0 }} />
                          </span>
                        ) : null}
                        {step ? (
                          <span className="font-mono text-tiny text-ink-muted">su {step.title}</span>
                        ) : null}
                        {/* Shown below 640px, as on a step row: a touch screen has no hover. */}
                        <span className="ml-auto flex gap-3 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                          {isReadOnly ? null : (
                          <>
                          <button
                            type="button"
                            onClick={() => openLogDialog(log)}
                            className="cs-label text-ink-muted underline underline-offset-4 hover:text-ink"
                          >
                            Modifica
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingLogDelete(log.id)}
                            className="cs-label text-ink-muted underline underline-offset-4 hover:text-bad"
                          >
                            Elimina
                          </button>
                          </>
                          )}
                        </span>
                      </div>
                      {/* A pasted address has no space to break at. `anywhere`, not `break-word`: only the first lets the grid column that holds it shrink. */}
                      {log.message ? (
                        <p className="mt-1 max-w-measure [overflow-wrap:anywhere] font-prose text-base text-ink">
                          {log.message}
                        </p>
                      ) : log.type === "mark" ? (
                        <p className="mt-1 font-prose text-base text-ink-muted">Ci hai lavorato</p>
                      ) : null}
                      {log.tags.length > 0 ? (
                        <div className="mt-1">
                          <TagList tags={log.tags} limit={4} />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        <ChangeHistory
          changes={taskChanges}
          stepTitles={stepTitles}
          today={todayKey(now)}
          isReadOnly={isReadOnly}
          onFlag={flagChange}
        />

        {/* ── Dialoghi ─────────────────────────────────────────────────── */}

        <Dialog
          open={isTaskDialogOpen}
          title="Modifica task"
          hasUnsavedChanges={!taskSave.savingHere && !sameFields(taskForm, taskFormOpened)}
          onClose={closeTaskDialog}
          footer={(requestClose) => (
            <>
              <Button
                variant="quiet"
                onClick={requestClose}
                disabled={saveTask.pending}
              >
                Annulla
              </Button>
              <Button
                type="submit"
                form="form-task"
                variant="primary"
                pending={saveTask.pending}
                pendingLabel="Salvo…"
              >
                Salva
              </Button>
            </>
          )}
        >
          <form id="form-task" onSubmit={handleTaskSave} className="flex flex-col gap-5">
            <FormRefusal refusal={taskRefusal} />
            {saveTask.error ? <ErrorNote>{saveTask.error}</ErrorNote> : null}
            <fieldset disabled={taskSave.savingHere} className="contents [&:disabled_input]:opacity-60 [&:disabled_select]:opacity-60 [&:disabled_textarea]:opacity-60">
              <Field label="Titolo" required>
                {(props) => (
                  <TextInput
                    {...props}
                    value={taskForm.title}
                    onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })}
                    required
                    autoFocus
                  />
                )}
              </Field>
              <Field label="Descrizione">
                {(props) => (
                  <TextArea
                    {...props}
                    rows={3}
                    value={taskForm.description}
                    onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })}
                  />
                )}
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Stato">
                  {(props) => (
                    <Select
                      {...props}
                      value={taskForm.status}
                      onChange={(event) =>
                        setTaskForm({ ...taskForm, status: event.target.value as TaskStatus })
                      }
                    >
                      {TASK_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {TASK_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Priorità">
                  {(props) => (
                    <Select
                      {...props}
                      value={taskForm.priority}
                      onChange={(event) =>
                        setTaskForm({
                          ...taskForm,
                          priority: event.target.value as typeof taskForm.priority,
                        })
                      }
                    >
                      <option value="">Nessuna</option>
                      {PRIORITIES.map((priority) => (
                        <option key={priority.value} value={priority.value}>
                          {priority.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <CourseStatusFields
                  form={taskForm}
                  opened={taskFormOpened}
                  onChange={(patch) => setTaskForm({ ...taskForm, ...patch })}
                />
                <div className="flex flex-col gap-5">
                  <Field label="Scadenza" hint="Svuota il campo per togliere la scadenza.">
                    {(props) => (
                      <DateInput
                        {...props}
                        value={taskForm.dueDate}
                        onChange={(event) => setTaskForm({ ...taskForm, dueDate: event.target.value })}
                      />
                    )}
                  </Field>
                  <MoveReasonField
                    form={taskForm}
                    opened={taskFormOpened}
                    onChange={(patch) => setTaskForm({ ...taskForm, ...patch })}
                  />
                </div>
                <EstimateField
                  form={taskForm}
                  onChange={(patch) => setTaskForm({ ...taskForm, ...patch })}
                />
                <Field label="Tag" hint="Separati da virgola.">
                  {(props) => (
                    <TextInput
                      {...props}
                      value={taskForm.tags}
                      onChange={(event) => setTaskForm({ ...taskForm, tags: event.target.value })}
                    />
                  )}
                </Field>
              </div>
            </fieldset>
          </form>
        </Dialog>

        <Dialog
          open={stepDialog !== null}
          title={stepDialog?.mode === "edit" ? "Modifica step" : "Nuovo step"}
          hasUnsavedChanges={!stepSave.savingHere && !sameFields(stepForm, stepFormOpened)}
          onClose={closeStepDialog}
          footer={(requestClose) => (
            <>
              <Button variant="quiet" onClick={requestClose} disabled={saveStep.pending}>
                Annulla
              </Button>
              <Button
                type="submit"
                form="form-step"
                variant="primary"
                pending={saveStep.pending}
                pendingLabel="Salvo…"
              >
                Salva
              </Button>
            </>
          )}
        >
          <form id="form-step" onSubmit={handleStepSave} className="flex flex-col gap-5">
            <FormRefusal refusal={stepRefusal} />
            {saveStep.error ? <ErrorNote>{saveStep.error}</ErrorNote> : null}
            <fieldset disabled={stepSave.savingHere} className="contents [&:disabled_input]:opacity-60 [&:disabled_select]:opacity-60 [&:disabled_textarea]:opacity-60">
              <Field label="Titolo" required>
                {(props) => (
                  <TextInput
                    {...props}
                    value={stepForm.title}
                    onChange={(event) => setStepForm({ ...stepForm, title: event.target.value })}
                    required
                    autoFocus
                  />
                )}
              </Field>
              <Field label="Descrizione">
                {(props) => (
                  <TextArea
                    {...props}
                    rows={2}
                    value={stepForm.description}
                    onChange={(event) => setStepForm({ ...stepForm, description: event.target.value })}
                  />
                )}
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Stato">
                  {(props) => (
                    <Select
                      {...props}
                      value={stepForm.status}
                      onChange={(event) =>
                        setStepForm({ ...stepForm, status: event.target.value as StepStatus })
                      }
                    >
                      {STEP_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {STEP_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <CourseStatusFields
                  form={stepForm}
                  opened={stepDialog?.mode === "edit" ? stepFormOpened : null}
                  onChange={(patch) => setStepForm({ ...stepForm, ...patch })}
                />
                <div className="flex flex-col gap-5">
                  <Field label="Scadenza">
                    {(props) => (
                      <DateInput
                        {...props}
                        value={stepForm.dueDate}
                        onChange={(event) => setStepForm({ ...stepForm, dueDate: event.target.value })}
                      />
                    )}
                  </Field>
                  <MoveReasonField
                    form={stepForm}
                    opened={stepDialog?.mode === "edit" ? stepFormOpened : null}
                    onChange={(patch) => setStepForm({ ...stepForm, ...patch })}
                  />
                </div>
                <EstimateField
                  form={stepForm}
                  onChange={(patch) => setStepForm({ ...stepForm, ...patch })}
                />
                <Field label="Sta sotto" hint="«Nessuno» lo riporta al primo livello.">
                  {(props) => (
                    <Select
                      {...props}
                      value={stepForm.parentStepId}
                      onChange={(event) =>
                        setStepForm({ ...stepForm, parentStepId: event.target.value })
                      }
                    >
                      <option value="">Nessuno</option>
                      {flatSteps
                        .filter(
                          ({ step }) => step.id !== stepDialog?.stepId && !forbiddenParents.has(step.id),
                        )
                        .map(({ step, numbering }) => (
                          <option key={step.id} value={step.id}>
                            {numbering} · {step.title}
                          </option>
                        ))}
                    </Select>
                  )}
                </Field>
                {stepDialog?.mode === "edit" ? (
                  <Field label="Posizione" hint="Fra i suoi pari livello.">
                    {(props) => (
                      <TextInput
                        {...props}
                        type="number"
                        min={1}
                        value={stepForm.order}
                        onChange={(event) =>
                          setStepForm({ ...stepForm, order: Number(event.target.value) || 1 })
                        }
                      />
                    )}
                  </Field>
                ) : null}
              </div>
            </fieldset>
          </form>
        </Dialog>

        <Dialog
          open={logDialog !== null}
          title={logDialog?.mode === "edit" ? "Modifica voce" : "Nuova voce di work log"}
          hasUnsavedChanges={!logSave.savingHere && !sameFields(logForm, logFormOpened)}
          onClose={closeLogDialog}
          footer={(requestClose) => (
            <>
              <Button variant="quiet" onClick={requestClose} disabled={saveLog.pending}>
                Annulla
              </Button>
              <Button
                type="submit"
                form="form-log"
                variant="primary"
                pending={saveLog.pending}
                pendingLabel="Salvo…"
              >
                Salva
              </Button>
            </>
          )}
        >
          <form id="form-log" onSubmit={handleLogSave} className="flex flex-col gap-5">
            {saveLog.error ? <ErrorNote>{saveLog.error}</ErrorNote> : null}
            <fieldset disabled={logSave.savingHere} className="contents [&:disabled_input]:opacity-60 [&:disabled_select]:opacity-60 [&:disabled_textarea]:opacity-60">
              <Field label="Cosa hai fatto" required={logDialog?.mode === "create"}>
                {(props) => (
                  <TextArea
                    {...props}
                    rows={3}
                    value={logForm.message}
                    onChange={(event) => setLogForm({ ...logForm, message: event.target.value })}
                    placeholder="Chiuse le quotazioni con tre fornitori."
                    required={logDialog?.mode === "create"}
                    autoFocus
                  />
                )}
              </Field>
              {shownInLog.day || shownInLog.duration ? (
                <div className="grid gap-5 sm:grid-cols-2">
                  {shownInLog.day ? (
                    <div ref={dayField}>
                    <Field
                      label="Giorno"
                      error={logRefusal?.field === "day" ? logRefusal.message : undefined}
                    >
                      {(props) => (
                        <DateInput
                          {...props}
                          // The clock of this moment, not the page's, which can be a minute old. A day
                          // already stored ahead of it stays allowed, or nothing else could be saved.
                          max={[todayKey(), logFormOpened.day].sort().at(-1)}
                          value={logForm.day}
                          onChange={(event) => {
                            setLogForm({ ...logForm, day: event.target.value });
                            setLogRefusal(null);
                          }}
                        />
                      )}
                    </Field>
                    </div>
                  ) : null}
                  {shownInLog.duration ? (
                    <div ref={durationField}>
                    <Field
                      label="Durata (ore)"
                      // The stored minutes as they are: everywhere else an hour is read to the quarter.
                      hint={
                        // By its own duration or by its pair, as its row counts it.
                        logDurations.get(editedLog?.id) ? (
                          <>
                            Adesso:{" "}
                            <span data-numeric className="font-mono">
                              {formatMinutes(logDurations.get(editedLog.id))}
                            </span>
                            .
                          </>
                        ) : (
                          "Solo se la sai."
                        )
                      }
                      error={logRefusal?.field === "duration" ? logRefusal.message : undefined}
                    >
                      {(props) => (
                        // Not a number field: in a browser that is not Italian it misreads «0,5».
                        <TextInput
                          {...props}
                          inputMode="decimal"
                          value={logForm.duration}
                          onChange={(event) => {
                            setLogForm({ ...logForm, duration: event.target.value });
                            setLogRefusal(null);
                          }}
                        />
                      )}
                    </Field>
                    </div>
                  ) : null}
                </div>
              ) : null}
              <Field
                label="Step"
                hint={
                  isLogStepFixed
                    ? "Questa è una vecchia voce di inizio o di fine: conta solo insieme all'altra, sullo stesso step. Spostandola, i minuti potrebbero andare persi."
                    : undefined
                }
              >
                {(props) => (
                  <Select
                    {...props}
                    disabled={isLogStepFixed}
                    className="disabled:opacity-60"
                    value={isLogStepFixed ? editedLog?.stepId ?? "" : logForm.stepId}
                    onChange={(event) => setLogForm({ ...logForm, stepId: event.target.value })}
                  >
                    <option value="">Nessuno</option>
                    {flatSteps.map(({ step, numbering }) => (
                      <option key={step.id} value={step.id}>
                        {numbering} · {step.title}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Tag" hint="Separati da virgola.">
                {(props) => (
                  <TextInput
                    {...props}
                    value={logForm.tags}
                    onChange={(event) => setLogForm({ ...logForm, tags: event.target.value })}
                  />
                )}
              </Field>
            </fieldset>
          </form>
        </Dialog>

        <Dialog
          open={pendingStepDelete !== null}
          title="Eliminare questo step?"
          onClose={() => setPendingStepDelete(null)}
          footer={
            <>
              <Button
                variant="quiet"
                onClick={() => setPendingStepDelete(null)}
                disabled={removeStep.pending}
              >
                Annulla
              </Button>
              <Button
                variant="danger"
                pending={removeStep.pending}
                pendingLabel="Elimino…"
                onClick={async () => {
                  if (!pendingStepDelete) return;
                  const done = await removeStep.run(
                    () => deleteStep(pendingStepDelete.id),
                    "Non sono riuscito a eliminare lo step.",
                  );
                  if (done) setPendingStepDelete(null);
                }}
              >
                Elimina
              </Button>
            </>
          }
        >
          {removeStep.error ? <ErrorNote>{removeStep.error}</ErrorNote> : null}
          <p className="font-prose text-prose text-ink">
            «{pendingStepDelete?.title}» sparisce insieme ai suoi substep, alle voci di work log
            registrate su di lui e alla sua storia.
            {isWorkUnderDelete
              ? " Le giornate in cui hai lavorato solo lì non contano più per questo task."
              : null}
          </p>
        </Dialog>

        <Dialog
          open={pendingLogDelete !== null}
          title="Eliminare questa voce?"
          onClose={() => setPendingLogDelete(null)}
          footer={
            <>
              <Button
                variant="quiet"
                onClick={() => setPendingLogDelete(null)}
                disabled={removeLog.pending}
              >
                Annulla
              </Button>
              <Button
                variant="danger"
                pending={removeLog.pending}
                pendingLabel="Elimino…"
                onClick={async () => {
                  if (!pendingLogDelete) return;
                  const done = await removeLog.run(
                    () => deleteWorkLog(pendingLogDelete),
                    "Non sono riuscito a eliminare la voce.",
                  );
                  if (done) setPendingLogDelete(null);
                }}
              >
                Elimina
              </Button>
            </>
          }
        >
          {removeLog.error ? <ErrorNote>{removeLog.error}</ErrorNote> : null}
          <p className="font-prose text-prose text-ink">
            Questa voce esce dal registro. Se era l&apos;unica traccia di quella giornata, la giornata
            non conta più per questo task.
          </p>
        </Dialog>

        <Dialog
          open={isTaskDeleteOpen}
          title="Eliminare questo task?"
          onClose={() => setIsTaskDeleteOpen(false)}
          footer={
            <>
              <Button
                variant="quiet"
                onClick={() => setIsTaskDeleteOpen(false)}
                disabled={removeTask.pending}
              >
                Annulla
              </Button>
              <Button
                variant="danger"
                onClick={handleTaskDelete}
                pending={removeTask.pending}
                pendingLabel="Elimino…"
              >
                Elimina definitivamente
              </Button>
            </>
          }
        >
          {removeTask.error ? <ErrorNote>{removeTask.error}</ErrorNote> : null}
          <p className="font-prose text-prose text-ink">
            «{task.title}» sparisce, e con lui{" "}
            <span data-numeric className="font-mono">
              {taskSteps.length}
            </span>{" "}
            step, la sua storia e{" "}
            <span data-numeric className="font-mono">
              {taskLogs.length}
            </span>{" "}
            voci di work log
            {reading.days > 0 ? (
              <>
                , per <Runs runs={countRuns(reading.days, "giorno di lavoro", "giorni di lavoro")} />
                {formatHours(reading.hours) ? (
                  <>
                    {" "}
                    e <Runs runs={hoursRuns(reading.hours)} />
                  </>
                ) : null}
              </>
            ) : null}
            .
          </p>
        </Dialog>
      </main>
    </AppShell>
  );
};

export default TaskDetailPage;
