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
import { use, useMemo, useState } from "react";
import AppShell from "../../../components/AppShell";
import Dialog from "../../../components/Dialog";
import Verdict from "../../../components/Verdict";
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
import { useTaskStore } from "../../../hooks/useTaskStore";
import { useTimer } from "../../../hooks/useTimer";
import {
  formatDueDate,
  formatInstantTime,
  formatMinutes,
  instantDayKey,
  todayKey,
} from "../../../lib/dates";
import { buildTaskActivity } from "../../../lib/insights";
import { sameFields } from "../../../lib/formState";
import { lostSaveLabel } from "../../../lib/lostSaves";
import { useFormDialogSave } from "../../../hooks/useFormDialogSave";
import { readTask } from "../../../lib/verdicts";
import type { Step, StepStatus, Task, TaskStatus, WorkLogType } from "../../../lib/types";

type StepNode = Step & { children: StepNode[] };
type FlatStep = { step: Step; depth: number; numbering: string };

const TASK_STATUSES: TaskStatus[] = ["todo", "in_progress", "done", "blocked"];
const STEP_STATUSES: StepStatus[] = ["todo", "in_progress", "done"];
const WORKLOG_TYPES: Array<{ value: WorkLogType; label: string }> = [
  { value: "note", label: "Nota" },
  { value: "start", label: "Inizio" },
  { value: "stop", label: "Fine" },
];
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
};

const emptyLogForm = {
  type: "note" as WorkLogType,
  message: "",
  stepId: "",
  tags: "",
};

const TaskDetailPage = ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = use(params);
  const router = useRouter();
  const now = useNow();

  const {
    tasks,
    steps,
    workLogs,
    isHydrated,
    isReadOnly,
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
    refresh,
  } = useTaskStore();
  const { timerState, isLive, elapsedMinutes, startTimer, clearTimer } = useTimer();

  const task = tasks.find((candidate) => candidate.id === id);
  const taskSteps = useMemo(() => steps.filter((step) => step.taskId === id), [steps, id]);
  const taskLogs = useMemo(() => workLogs.filter((log) => log.taskId === id), [workLogs, id]);

  const [statusFilter, setStatusFilter] = useState<"tutti" | StepStatus>("tutti");
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    status: "todo" as TaskStatus,
    priority: "" as "" | NonNullable<Task["priority"]>,
    tags: "",
    dueDate: "",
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
  const [isTaskDeleteOpen, setIsTaskDeleteOpen] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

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

  const { taskActivity, logDurations } = useMemo(() => buildTaskActivity(workLogs), [workLogs]);

  // Two questions, two names. `isTimerHere`: is there a session on this task — it decides what
  // deleting the task takes with it and whether another can start. `isWorkingHere`: is somebody
  // working in it now — a session stopped and waiting to be saved is here, and is not that.
  const isTimerHere = timerState.status === "running" && timerState.taskId === id;
  const isWorkingHere = isTimerHere && isLive;
  const runningStepId = timerState.status === "running" ? timerState.stepId : undefined;
  const runningStepTitle = timerState.status === "running" ? timerState.stepTitle : undefined;

  const reading = useMemo(
    () =>
      task
        ? readTask({
            task,
            steps: taskSteps,
            workLogs: taskLogs,
            running: isWorkingHere ? { stepTitle: runningStepTitle, elapsedMinutes } : undefined,
            now,
          })
        : null,
    [task, taskSteps, taskLogs, isWorkingHere, runningStepTitle, elapsedMinutes, now],
  );

  const orderedLogs = useMemo(
    () => [...taskLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [taskLogs],
  );

  const forbiddenParents = useMemo(
    () => (stepDialog?.stepId ? descendantsOf(tree, stepDialog.stepId) : new Set<string>()),
    [stepDialog?.stepId, tree],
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

  const openTaskDialog = () => {
    if (!task) return;
    const opened = {
      title: task.title,
      description: task.description ?? "",
      status: task.status,
      priority: task.priority ?? ("" as const),
      tags: task.tags?.join(", ") ?? "",
      dueDate: task.dueDate ?? "",
    };
    setTaskForm(opened);
    setTaskFormOpened(opened);
    saveTask.clearError();
    taskSave.turned();
    setIsTaskDialogOpen(true);
  };

  const handleTaskSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!task || !taskForm.title.trim()) return;
    const tags = taskForm.tags.split(",").map((tag) => tag.trim()).filter(Boolean);
    const saved = await taskSave.save(
      () =>
        updateTask(task.id, {
          title: taskForm.title.trim(),
          // Every key is present, so an emptied control clears the stored value. See UpdatePayload.
          description: taskForm.description.trim() || null,
          status: taskForm.status,
          priority: taskForm.priority || null,
          tags: tags.length > 0 ? tags : null,
          dueDate: taskForm.dueDate || null,
        }),
      "Non sono riuscito a salvare il task.",
      // The stored name, not the one being sent: one write, so it is what the list still shows.
      lostSaveLabel("Task", task.title),
    );
    if (saved) closeTaskDialog();
  };

  const openStepDialog = (mode: "create" | "edit", step?: Step) => {
    saveStep.clearError();
    stepSave.turned();
    if (mode === "edit" && step) {
      const opened = {
        title: step.title,
        description: step.description ?? "",
        status: step.status,
        dueDate: step.dueDate ?? "",
        parentStepId: step.parentStepId ?? "",
        order: step.order,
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
          status: stepForm.status,
          dueDate: stepForm.dueDate || null,
          // Present-and-null means "move to top level"; the old code skipped the field entirely, so
          // a substep could never be promoted back out.
          parentStepId: parentStepId ?? null,
          order: nextOrder,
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
        }),
      "Non sono riuscito a creare lo step.",
      lostSaveLabel("Nuovo step", stepForm.title, task.title),
    );
    if (created) closeStepDialog();
  };

  const handleLogSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!task) return;
    const tags = logForm.tags.split(",").map((tag) => tag.trim()).filter(Boolean);

    if (logDialog?.mode === "edit" && logDialog.logId) {
      const logId = logDialog.logId;
      const saved = await logSave.save(
        () =>
          updateWorkLog(logId, {
            type: logForm.type,
            message: logForm.message.trim() || null,
            stepId: logForm.stepId || null,
            tags,
          }),
        "Non sono riuscito a salvare la voce.",
        lostSaveLabel("Voce del registro", logFormOpened.message, task.title),
      );
      if (saved) closeLogDialog();
      return;
    }

    if (!logForm.message.trim()) return;
    const created = await logSave.save(
      () =>
        createWorkLog({
          taskId: task.id,
          stepId: logForm.stepId || undefined,
          message: logForm.message.trim(),
          tags,
          type: logForm.type,
          timestamp: new Date().toISOString(),
        }),
      "Non sono riuscito a registrare la voce.",
      lostSaveLabel("Nuova voce del registro", logForm.message, task.title),
    );
    if (created) closeLogDialog();
  };

  const handleStart = (step?: Step) => {
    if (!task) return;
    setStartError(null);
    const result = startTimer({
      taskId: task.id,
      taskTitle: task.title,
      stepId: step?.id,
      stepTitle: step?.title,
    });
    if (result.ok === false) setStartError(result.error);
  };

  const handleTaskDelete = async () => {
    if (!task) return;
    // The session on this task goes with it, and only once the task is gone: cleared first, a
    // delete that then failed — with no connection it fails at once — left the task and took the
    // minutes. Which session is read now, so that one started later is not the one that ends.
    const session =
      isTimerHere && timerState.status === "running" ? { startedAt: timerState.startedAt } : null;
    const deleted = await removeTask.run(
      () => deleteTask(task.id),
      "Non sono riuscito a eliminare il task.",
    );
    if (deleted && session) clearTimer(session);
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

  if (!task || !reading) {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-3xl px-6 py-16">
          <h1 className="cs-verdict max-w-none text-ink">
            Questo task non c&apos;è più
            <span aria-hidden="true" className="text-ink-muted">
              .
            </span>
          </h1>
          <p className="mt-4 max-w-measure font-prose text-prose text-ink-muted">
            {loadError
              ? "Potrebbe anche essere che non sia riuscito a leggere i dati: in quel caso riprova fra un attimo."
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
          scade {formatDueDate(task.dueDate, { day: "numeric", month: "long" })}
        </span>
      ) : null}
      {task.tags?.length ? <TagList tags={task.tags} /> : null}
    </div>
  );

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        {loadError ? (
          <div className="mb-8">
            <ErrorNote onRetry={() => void refresh()}>
              Non sono riuscito a rileggere i dati: quello che vedi potrebbe essere vecchio.
            </ErrorNote>
          </div>
        ) : null}

        <Verdict verdict={reading.verdict} dateline={dateline} headingAs="p">
          {/*
            Read-only accounts get no actions at all here. The band in the chrome has already said
            why; repeating it beside every control would be nagging, and leaving the controls up
            would be worse — they cannot work.
          */}
          <div className="flex flex-wrap items-center gap-3">
            {!isReadOnly && !isTimerHere ? (
              <Button
                variant="primary"
                // It quotes a step's title, which may be one long word.
                className="[overflow-wrap:anywhere]"
                onClick={() => handleStart(reading.nextStep)}
              >
                {reading.nextStep ? `Avvia su «${reading.nextStep.title}»` : "Avvia una sessione"}
              </Button>
            ) : null}
            {!isReadOnly ? (
              <>
                <Button onClick={openTaskDialog}>Modifica</Button>
                <Button variant="quiet" onClick={() => setIsTaskDeleteOpen(true)}>
                  Elimina
                </Button>
              </>
            ) : null}
          </div>
        </Verdict>

        {startError ? (
          <div className="mt-6">
            <ErrorNote>{startError}</ErrorNote>
          </div>
        ) : null}


        {task.description ? (
          <p className="mt-8 max-w-measure font-prose text-prose text-ink-muted">
            {task.description}
          </p>
        ) : null}

        <div className="mt-12 grid gap-12 lg:grid-cols-[1.15fr_1fr]">
          {/* ── Step ───────────────────────────────────────────────────── */}
          <section data-cs="section" aria-labelledby="titolo-step">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3">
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
                Non ci sono step, e va benissimo così: un task può restare una riga sola. Aggiungine
                uno quando ti accorgi che il lavoro si divide in pezzi.
              </p>
            ) : visibleSteps.length === 0 ? (
              <p className="mt-6 font-prose text-base text-ink-muted">Nessuno step in questo stato.</p>
            ) : (
              <ul data-cs="rows" className="mt-1">
                {visibleSteps.map(({ step, depth, numbering, dimmed }) => {
                  const isTimerStep = isWorkingHere && runningStepId === step.id;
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
                        `basis-24`: where the cluster would leave the title less than 6rem (two
                        columns from 1024px: every row up to about 1038px, a nested one up to
                        about 1083, one two levels down up to about 1127, deeper ones always;
                        and a step four levels down just above 640px), the cluster goes to a
                        line of its own, starting at the row's indent as on a phone, and the
                        title has the rest of the row. Decided by the owner on 2026-12-31. `basis-40` sent
                        every row's cluster down at every desktop width: two columns never leave
                        a title 10rem.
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
                          The running badge and the due date live in the title column. Between the
                          title and the select they were variable-width, so the select started at a
                          different x on almost every row and the tree read as two columns.
                        */}
                        {isTimerStep || step.dueDate ? (
                          <span className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
                            {isTimerStep ? (
                              <span className="cs-label text-good">
                                in corso
                              </span>
                            ) : null}
                            {step.dueDate ? (
                              <span data-numeric className="font-mono text-tiny text-ink-muted">
                                scade{" "}
                                {formatDueDate(step.dueDate, { day: "numeric", month: "short" })}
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
                        second line. With the three boxes fixed the cluster was 344px: wider than a
                        phone leaves a step, so the page scrolled sideways, and from about 456px,
                        where it fitted beside the title, it left that title next to nothing.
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

                        <span className="w-12 shrink-0">
                          {!isReadOnly && !isTimerHere && step.status !== "done" ? (
                            <button
                              type="button"
                              onClick={() => handleStart(step)}
                              className="cs-label text-ink-muted underline underline-offset-4 hover:text-ink"
                            >
                              Avvia
                            </button>
                          ) : null}
                        </span>

                        {/*
                          Editing and deleting are rare next to changing a status or starting a
                          session; leaving all four permanently visible put thirty-two controls on a
                          tree of eight rows. They stay reachable by keyboard through focus-within.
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
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3">
              <h2
                id="titolo-log"
                className="cs-label text-ink-muted"
              >
                Work log
                {reading.minutesSpent > 0 ? (
                  <span data-numeric className="ml-3 font-mono normal-case tracking-normal text-ink">
                    {formatMinutes(reading.minutesSpent)} in tutto
                  </span>
                ) : null}
              </h2>
              {!isReadOnly ? (
                <button
                  type="button"
                  onClick={() => {
                    const opened = { ...emptyLogForm, tags: task.tags?.join(", ") ?? "" };
                    setLogForm(opened);
                    setLogFormOpened(opened);
                    saveLog.clearError();
                    logSave.turned();
                    setLogDialog({ mode: "create" });
                  }}
                  className="cs-control text-tiny text-ink underline underline-offset-4"
                >
                  Aggiungi
                </button>
              ) : null}
            </div>

            {orderedLogs.length === 0 ? (
              <p className="mt-6 max-w-measure font-prose text-base text-ink-muted">
                Ancora niente. Avvia una sessione dallo step su cui stai lavorando, oppure annota a
                mano cosa hai fatto.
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
                            {formatMinutes(minutes)}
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
                            onClick={() => {
                              const opened = {
                                type: log.type,
                                message: log.message ?? "",
                                stepId: log.stepId ?? "",
                                tags: log.tags.join(", "),
                              };
                              setLogForm(opened);
                              setLogFormOpened(opened);
                              saveLog.clearError();
                              logSave.turned();
                              setLogDialog({ mode: "edit", logId: log.id });
                            }}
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
                <Field label="Scadenza" hint="Svuota il campo per togliere la scadenza.">
                  {(props) => (
                    <DateInput
                      {...props}
                      value={taskForm.dueDate}
                      onChange={(event) => setTaskForm({ ...taskForm, dueDate: event.target.value })}
                    />
                  )}
                </Field>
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
                <Field label="Scadenza">
                  {(props) => (
                    <DateInput
                      {...props}
                      value={stepForm.dueDate}
                      onChange={(event) => setStepForm({ ...stepForm, dueDate: event.target.value })}
                    />
                  )}
                </Field>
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
                    autoFocus
                  />
                )}
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Tipo">
                  {(props) => (
                    <Select
                      {...props}
                      value={logForm.type}
                      onChange={(event) =>
                        setLogForm({ ...logForm, type: event.target.value as WorkLogType })
                      }
                    >
                      {WORKLOG_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Step">
                  {(props) => (
                    <Select
                      {...props}
                      value={logForm.stepId}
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
              </div>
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
            «{pendingStepDelete?.title}» sparisce insieme ai suoi substep e alle voci di work log
            registrate su di lui.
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
            I minuti registrati in questa voce escono dal totale del task e dal report.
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
            step e{" "}
            <span data-numeric className="font-mono">
              {taskLogs.length}
            </span>{" "}
            voci di work log, per un totale di{" "}
            <span data-numeric className="font-mono">
              {formatMinutes(taskActivity.get(task.id)?.totalMinutes ?? 0)}
            </span>
            .
          </p>
          {isTimerHere ? (
            <p className="mt-3 font-prose text-base text-warn">
              C&apos;è una sessione {isWorkingHere ? "in corso" : "fermata e non ancora salvata"} su
              questo task: verrà scartata senza essere registrata.
            </p>
          ) : null}
        </Dialog>
      </main>
    </AppShell>
  );
};

export default TaskDetailPage;
