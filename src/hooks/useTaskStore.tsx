"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  getFirestore,
  query,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import type {
  Change,
  Course,
  CreateStepInput,
  CreateTaskInput,
  CreateWorkLogInput,
  Step,
  StepStatus,
  Task,
  TaskStoreSnapshot,
  UpdateStepInput,
  UpdateTaskInput,
  UpdateWorkLogInput,
  WorkLog,
} from "../lib/types";
import {
  changedPriority,
  changePatch,
  logTimestamp,
  resolveOutline,
  stillAsShown,
  writingOrder,
  type CaptureChangeDraft,
  type CapturePlan,
  type CaptureStepDraft,
  type CaptureTaskDraft,
  type CaptureWriteResult,
} from "../lib/aiCapture";
import { belongsTo } from "../lib/aiAccess";
import {
  beginningOf,
  beginningUnder,
  creationRecords,
  deriveFacts,
  toChangeRecord,
  type CourseState,
  type FactContext,
  type FactPatch,
} from "../lib/facts";
import { emptyLedger, settleRead, type ReadLedger } from "../lib/readLedger";
import { normalizeDayKey, todayKey, type DayKey } from "../lib/dates";
import { dueDayOf } from "../lib/workdays";
import { READ_ONLY_MESSAGE, isDemoAccount } from "../lib/demoAccount";
import { firebaseApp } from "../lib/firebaseClient";
import { useAuth } from "./useAuth";

type TaskStoreState = TaskStoreSnapshot;

const defaultState: TaskStoreState = {
  tasks: [],
  steps: [],
  workLogs: [],
  changes: [],
};

/**
 * Firestore's writeBatch rejects past 500 operations. A cascade delete is unbounded by nature — a
 * task tracked for a year has more than 500 work logs — so every batch here is chunked. The old
 * code committed one batch of everything, which meant a long-lived task could not be deleted at all
 * and said nothing about why.
 */
const BATCH_LIMIT = 400;

/** How long a failed re-read waits before its one second try. */
const REREAD_RETRY_MS = 1500;

// Normalize Firestore optional arrays so callers can treat "empty" as undefined.
const normalizeArray = <T,>(value?: T[] | null) => (value && value.length > 0 ? value : undefined);

/** Due dates are calendar days. Documents from the previous build hold a UTC instant instead. */
const normalizeDueDate = (value?: string | null) => {
  if (!value) return undefined;
  return normalizeDayKey(value) || undefined;
};

/** What a task and a step keep about their own course. A day that cannot be placed is no day. */
const toCourse = (data: DocumentData): Course => ({
  startedOn: dueDayOf(data.startedOn),
  closedOn: dueDayOf(data.closedOn),
  waitingFor: data.waitingFor ?? undefined,
  waitingSince: dueDayOf(data.waitingSince),
  remindOn: dueDayOf(data.remindOn),
  estimateMinutes: data.estimateMinutes ?? undefined,
  estimateBy: data.estimateBy ?? undefined,
});

// Map Firestore task documents into the canonical Task shape with safe defaults.
const toTaskModel = (docSnap: QueryDocumentSnapshot<DocumentData>): Task => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    userId: data.userId,
    title: data.title ?? "",
    description: data.description ?? undefined,
    status: data.status,
    priority: data.priority ?? undefined,
    tags: normalizeArray<string>(data.tags),
    createdAt: data.createdAt ?? new Date().toISOString(),
    updatedAt: data.updatedAt ?? new Date().toISOString(),
    dueDate: normalizeDueDate(data.dueDate),
    ...toCourse(data),
  };
};

const toStepModel = (docSnap: QueryDocumentSnapshot<DocumentData>): Step => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    userId: data.userId,
    taskId: data.taskId,
    parentStepId: data.parentStepId ?? undefined,
    title: data.title ?? "",
    description: data.description ?? undefined,
    status: data.status,
    order: data.order ?? 0,
    createdAt: data.createdAt ?? new Date().toISOString(),
    updatedAt: data.updatedAt ?? new Date().toISOString(),
    dueDate: normalizeDueDate(data.dueDate),
    ...toCourse(data),
  };
};

const toWorkLogModel = (docSnap: QueryDocumentSnapshot<DocumentData>): WorkLog => {
  const data = docSnap.data();
  const tags = Array.isArray(data.tags) ? data.tags.filter(Boolean) : [];
  return {
    id: docSnap.id,
    userId: data.userId,
    taskId: data.taskId,
    stepId: data.stepId ?? undefined,
    message: data.message ?? undefined,
    tags,
    type: data.type,
    timestamp: data.timestamp ?? new Date().toISOString(),
    durationMinutes: data.durationMinutes ?? undefined,
  };
};

const toChangeModel = (docSnap: QueryDocumentSnapshot<DocumentData>): Change => {
  const data = docSnap.data();
  // A deadline that cannot be placed (a year of five digits, a slip of the hand) has no distance on
  // the task, and is no end to count a move from.
  const end = (value: string | number | null | undefined) =>
    data.field === "dueDate" ? dueDayOf(value as string) ?? null : value ?? null;
  return {
    id: docSnap.id,
    userId: data.userId,
    taskId: data.taskId,
    stepId: data.stepId ?? undefined,
    field: data.field,
    from: end(data.from),
    to: end(data.to),
    at: data.at,
    day: data.day,
    reason: data.reason ?? undefined,
    correction: data.correction ?? false,
    via: data.via,
    cause: data.cause ?? undefined,
  };
};

const tasksCollection = (db: Firestore) => collection(db, "tasks");
const stepsCollection = (db: Firestore) => collection(db, "steps");
const workLogsCollection = (db: Firestore) => collection(db, "workLogs");
const changesCollection = (db: Firestore) => collection(db, "changes");

/**
 * Every read in this file asks the server and never the SDK's cache (`getDocsFromServer`,
 * `getDocFromServer`).
 *
 * No persistence is configured, so the cache holds nothing to count on (writes still waiting,
 * at most); and once the
 * client considers itself offline, a plain `getDocs` answers from it instead of failing — with an
 * empty result for a query it has never run. Here that meant an archive replaced by an empty one
 * with the error taken down, and a cascade delete that found no steps and no logs to delete and
 * left them orphaned. A read that cannot reach the server has to fail, so that it is shown.
 */
const fetchTaskStoreSnapshot = async (db: Firestore, userId: string): Promise<TaskStoreSnapshot> => {
  const [taskSnapshot, stepSnapshot, workLogSnapshot, changeSnapshot] = await Promise.all([
    getDocsFromServer(query(tasksCollection(db), where("userId", "==", userId))),
    getDocsFromServer(query(stepsCollection(db), where("userId", "==", userId))),
    getDocsFromServer(query(workLogsCollection(db), where("userId", "==", userId))),
    getDocsFromServer(query(changesCollection(db), where("userId", "==", userId))),
  ]);

  return {
    tasks: taskSnapshot.docs
      .map(toTaskModel)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    steps: stepSnapshot.docs.map(toStepModel),
    workLogs: workLogSnapshot.docs
      .map(toWorkLogModel)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    changes: changeSnapshot.docs.map(toChangeModel).sort((a, b) => b.at.localeCompare(a.at)),
  };
};

/** Delete documents in batches small enough to commit. */
const deleteAll = async (db: Firestore, refs: Array<{ id: string; path: string }>) => {
  for (let index = 0; index < refs.length; index += BATCH_LIMIT) {
    const chunk = refs.slice(index, index + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach((ref) => batch.delete(doc(db, ref.path, ref.id)));
    await batch.commit();
  }
};

const deleteWorkLogsWhere = async (db: Firestore, field: "taskId" | "stepId", value: string) => {
  const snapshot = await getDocsFromServer(query(workLogsCollection(db), where(field, "==", value)));
  if (snapshot.empty) return;
  await deleteAll(
    db,
    snapshot.docs.map((docSnap) => ({ id: docSnap.id, path: "workLogs" })),
  );
};

/**
 * Delete the history of a task or of one step.
 *
 * `userId` is in the query because the rules read a record by its owner alone: without it they
 * cannot prove the answer holds nobody else's, and refuse the whole query.
 */
const deleteChangesWhere = async (
  db: Firestore,
  userId: string,
  field: "taskId" | "stepId",
  value: string,
) => {
  const snapshot = await getDocsFromServer(
    query(changesCollection(db), where("userId", "==", userId), where(field, "==", value)),
  );
  await deleteAll(
    db,
    snapshot.docs.map((docSnap) => ({ id: docSnap.id, path: "changes" })),
  );
};

/**
 * Delete a step subtree depth-first, so children, their logs and their history go before their
 * parent.
 *
 * `visited` is not defensive decoration. `parentStepId` is a plain string field with nothing
 * enforcing acyclicity, and a cycle (A parents B, B parents A) sent the old version into unbounded
 * recursion: the tab froze and Firestore reads climbed until the quota stopped them. Skipping an
 * already-seen id turns that into a terminating, if incomplete, delete.
 */
const deleteStepWithChildren = async (
  db: Firestore,
  userId: string,
  stepId: string,
  visited: Set<string> = new Set(),
) => {
  if (visited.has(stepId)) return;
  visited.add(stepId);

  const childSnapshot = await getDocsFromServer(
    query(stepsCollection(db), where("parentStepId", "==", stepId)),
  );
  for (const child of childSnapshot.docs) {
    await deleteStepWithChildren(db, userId, child.id, visited);
  }
  await deleteChangesWhere(db, userId, "stepId", stepId);
  await deleteWorkLogsWhere(db, "stepId", stepId);
  await deleteDoc(doc(db, "steps", stepId));
};

/**
 * The next `order` a new top-level step of this task should take.
 *
 * Read from Firestore rather than from the React snapshot: the snapshot can be a refresh behind,
 * and a stale maximum produces two steps claiming the same position — which the tree then sorts by
 * title, silently reordering work the user just wrote.
 */
const nextRootOrder = async (db: Firestore, taskId: string): Promise<number> => {
  const snapshot = await getDocsFromServer(query(stepsCollection(db), where("taskId", "==", taskId)));
  const rootOrders = snapshot.docs
    .map((docSnap) => docSnap.data())
    .filter((data) => !data.parentStepId)
    .map((data) => (typeof data.order === "number" ? data.order : 0));
  return rootOrders.length > 0 ? Math.max(...rootOrders) + 1 : 1;
};

/** The keys of an update that decide facts: `deriveFacts` reads them, and nothing else writes them. */
const FACT_KEYS = [
  "status",
  "dueDate",
  "estimateMinutes",
  "estimateBy",
  "waitingFor",
  "remindOn",
  "startedOn",
  "closedOn",
] as const;

/**
 * The facts an input sets. Presence of the key decides, as in every update payload: a key that is
 * there with nothing in it clears, and becomes an explicit null.
 */
const factPatchOf = (input: Partial<Record<(typeof FACT_KEYS)[number], unknown>>): FactPatch =>
  Object.fromEntries(
    FACT_KEYS.filter((key) => key in input).map((key) => [key, input[key] ?? null]),
  ) as FactPatch;

const beginningOfDocs = (steps: Array<QueryDocumentSnapshot<DocumentData>>, parentStepId?: string) => {
  const read = steps.map((step) => {
    const { status, startedOn, parentStepId: parent } = step.data();
    return { id: step.id, parentStepId: parent, status, startedOn };
  });
  return parentStepId === undefined ? beginningOf(read) : beginningUnder(parentStepId, read);
};

/** When a task began, or one of its parent steps, as the steps under it are stored now. */
const readBeginning = async (db: Firestore, taskId: string, parentStepId?: string) => {
  const snapshot = await getDocsFromServer(query(stepsCollection(db), where("taskId", "==", taskId)));
  return beginningOfDocs(snapshot.docs, parentStepId);
};

/**
 * Apply a change to a task or a step together with the records it leaves, in one batch.
 *
 * Read from the server first: the React snapshot can be a refresh behind, and a stale «before»
 * would record a change that did not happen or miss one that did. Another window can still write
 * between this read and the commit; the record then carries the older «before».
 */
const writeWithFacts = async (
  db: Firestore,
  userId: string,
  target: { kind: "task"; id: string } | { kind: "step"; id: string },
  patch: FactPatch,
  other: Record<string, unknown>,
  context: Omit<FactContext, "today">,
): Promise<void> => {
  const ref = doc(db, target.kind === "task" ? "tasks" : "steps", target.id);
  const snapshot = await getDocFromServer(ref);
  if (!snapshot.exists()) throw new Error("Questo elemento non esiste più.");
  const stored = snapshot.data();
  const before: CourseState = {
    status: stored.status,
    dueDate: normalizeDueDate(stored.dueDate),
    startedOn: stored.startedOn ?? undefined,
    closedOn: stored.closedOn ?? undefined,
    waitingFor: stored.waitingFor ?? undefined,
    waitingSince: stored.waitingSince ?? undefined,
    remindOn: stored.remindOn ?? undefined,
    estimateMinutes: stored.estimateMinutes ?? undefined,
    estimateBy: stored.estimateBy ?? undefined,
  };
  const mayStart =
    target.kind === "task" &&
    before.status === "todo" &&
    !before.startedOn &&
    patch.status !== undefined &&
    patch.status !== "todo" &&
    context.cause === undefined;
  const begun = mayStart ? await readBeginning(db, target.id) : context.begun;
  const now = new Date();
  const effects = deriveFacts(before, patch, { ...context, begun, today: todayKey(now) });
  const taskId = target.kind === "task" ? target.id : (stored.taskId as string);
  const stepId = target.kind === "step" ? target.id : null;
  const batch = writeBatch(db);
  batch.update(ref, { ...other, ...effects.data, updatedAt: now.toISOString() });
  effects.changes.forEach((change) => {
    batch.set(doc(changesCollection(db)), {
      ...toChangeRecord(userId, taskId, stepId, change),
      at: now.toISOString(),
    });
  });
  await batch.commit();
};

/**
 * Create a task or a step together with its first records, in one batch.
 *
 * @param data - Every field that is not a fact; a step's names its `taskId`. It may carry its own
 *   `createdAt` and `updatedAt`: the documents of one proposal share one instant.
 * @returns The new document's id.
 */
const createWithFacts = async (
  db: Firestore,
  userId: string,
  kind: "task" | "step",
  data: Record<string, unknown>,
  patch: FactPatch,
  context: Omit<FactContext, "today">,
): Promise<string> => {
  const now = new Date();
  const at = now.toISOString();
  const ref = doc(collection(db, kind === "task" ? "tasks" : "steps"));
  const taskId = kind === "task" ? ref.id : (data.taskId as string);
  const created = creationRecords(userId, taskId, kind === "step" ? ref.id : null, patch, {
    ...context,
    today: todayKey(now),
  });
  const batch = writeBatch(db);
  batch.set(ref, { createdAt: at, updatedAt: at, ...data, ...created.data, userId });
  created.records.forEach((record) => {
    batch.set(doc(changesCollection(db)), { ...record, at });
  });
  await batch.commit();
  return ref.id;
};

/**
 * A task still «Da fare» has begun when the first of its steps has: it takes that day as its start,
 * and none when that day is not known. Its status is the person's to change, and the date is not a
 * fact, so no record is left.
 *
 * Call it after the step is written: the day is read from the steps.
 */
const startTaskFromStep = async (
  db: Firestore,
  userId: string,
  taskId: string,
  via: FactContext["via"],
): Promise<void> => {
  const snapshot = await getDocFromServer(doc(db, "tasks", taskId));
  if (!snapshot.exists()) return;
  const task = snapshot.data();
  if (task.status !== "todo" || task.startedOn) return;
  const startedOn = await readBeginning(db, taskId);
  if (!startedOn) return;
  await writeWithFacts(db, userId, { kind: "task", id: taskId }, { startedOn }, {}, { via });
};

/**
 * The day something closes because all that is under it has: the day of the change that closed the
 * last piece, unless another piece was closed later. A task does not end before its own steps do.
 */
const lastClosing = (day: DayKey | undefined, closed: Array<QueryDocumentSnapshot<DocumentData>>) =>
  closed.reduce((last, piece) => {
    const closedOn = dueDayOf(piece.data().closedOn);
    return closedOn && closedOn > last ? closedOn : last;
  }, day ?? todayKey());

/**
 * Promote parent steps to done once every substep is done. Only ever upward, never a reset, and
 * never over a parent «In attesa»: somebody else still has the next move there.
 *
 * The `visited` set terminates a `parentStepId` cycle. Without it the while-loop below never
 * exits, hanging the tab and issuing Firestore reads until something else stops it.
 *
 * @param settled - Steps the same proposal speaks for beside this closing: given a status, refused
 *   one, or said to stay open. That stands, and the walk ends there.
 */
const completeAncestorSteps = async (
  db: Firestore,
  userId: string,
  parentStepId: string | undefined,
  context: Omit<FactContext, "today">,
  settled: Set<string> = new Set(),
): Promise<void> => {
  let currentStepId = parentStepId;
  const visited = new Set<string>();

  while (currentStepId && !visited.has(currentStepId) && !settled.has(currentStepId)) {
    visited.add(currentStepId);

    const stepSnapshot = await getDocFromServer(doc(db, "steps", currentStepId));
    if (!stepSnapshot.exists()) return;
    const stepData = stepSnapshot.data();
    if (stepData.status === "blocked") return;

    const childrenSnapshot = await getDocsFromServer(
      query(stepsCollection(db), where("parentStepId", "==", currentStepId)),
    );
    if (childrenSnapshot.empty) return;
    if (!childrenSnapshot.docs.every((child) => child.data().status === "done")) return;

    if (stepData.status !== "done") {
      await writeWithFacts(
        db,
        userId,
        { kind: "step", id: currentStepId },
        { status: "done" },
        {},
        {
          ...context,
          day: lastClosing(context.day, childrenSnapshot.docs),
          begun: await readBeginning(db, stepData.taskId as string, currentStepId),
          cause: "cascade",
        },
      );
    }

    currentStepId = (stepData.parentStepId as string | null) ?? undefined;
  }
};

/**
 * Mark a task done once all of its steps are. A task with no steps is always closed by hand, and
 * so is one «In attesa».
 */
const completeTask = async (
  db: Firestore,
  userId: string,
  taskId: string,
  context: Omit<FactContext, "today">,
): Promise<void> => {
  const stepsSnapshot = await getDocsFromServer(
    query(stepsCollection(db), where("taskId", "==", taskId)),
  );
  if (stepsSnapshot.empty) return;
  if (!stepsSnapshot.docs.every((step) => step.data().status === "done")) return;

  const taskSnapshot = await getDocFromServer(doc(db, "tasks", taskId));
  if (!taskSnapshot.exists()) return;
  const { status } = taskSnapshot.data();
  if (status === "done" || status === "blocked") return;

  await writeWithFacts(
    db,
    userId,
    { kind: "task", id: taskId },
    { status: "done" },
    {},
    {
      ...context,
      day: lastClosing(context.day, stepsSnapshot.docs),
      begun: beginningOfDocs(stepsSnapshot.docs),
      cause: "cascade",
    },
  );
};

/** A step created in one of these has left «Da fare». One created «Fatto» has too, but nobody knows when. */
const isUnderWay = (status: StepStatus) => status === "in_progress" || status === "blocked";

/**
 * What a step's change of status does to what stands above it, on the day and by the hand of that
 * change. The start comes first: the last step closed in one move both starts its task and
 * completes it. It is asked at every change but one back to «Da fare», not only at a step's own
 * start: a step under way since before the dates were kept may have been given its day by hand.
 */
const settleAboveStep = async (
  db: Firestore,
  userId: string,
  step: { taskId: string; parentStepId?: string },
  moved: { from: StepStatus; to: StepStatus },
  context: Omit<FactContext, "today">,
): Promise<void> => {
  if (moved.from === moved.to) return;
  const above = { via: context.via, day: context.day };
  if (moved.to !== "todo") await startTaskFromStep(db, userId, step.taskId, context.via);
  if (moved.to !== "done") return;
  await completeAncestorSteps(db, userId, step.parentStepId, above);
  await completeTask(db, userId, step.taskId, above);
};

/** A step a proposal closed by name: where the completion cascade starts from, and on which day. */
type ClosedStep = { taskId: string; parentStepId?: string; day?: DayKey };

/** What a change that could not be written leaves undone, by name. */
const changeFailure = (change: CaptureChangeDraft): string => {
  const left = changePatch(change).status === "done" ? change.alsoClose.length : 0;
  if (left === 0) return `Non sono riuscito a cambiare «${change.title}».`;
  return `Non sono riuscito a chiudere «${change.title}», e ${
    left === 1 ? "il suo step resta aperto" : `i suoi ${left} step restano aperti`
  }.`;
};

/**
 * Write one confirmed change, and after it the open steps it closes with it.
 *
 * Only over the state the proposal showed: a task moved meanwhile, in another window, is not
 * written over on the strength of a «before» that is no longer true.
 *
 * @param failures - Appended to, one sentence per thing that did not land.
 * @returns The ids of what was changed; whether a step left «Da fare»; and the step it closed, when
 *   the change was about one.
 */
const writeChange = async (
  db: Firestore,
  userId: string,
  change: CaptureChangeDraft,
  failures: string[],
): Promise<{ changed: string[]; hasMovedStep: boolean; closed?: ClosedStep }> => {
  const { taskId, stepId, day } = change;
  const patch = changePatch(change);
  let parentStepId: string | undefined;

  try {
    let stored: Task | Step;
    if (stepId) {
      const step = toStepModel(await getDocFromServer(doc(db, "steps", stepId)));
      parentStepId = step.parentStepId;
      stored = step;
    } else {
      stored = toTaskModel(await getDocFromServer(doc(db, "tasks", taskId)));
    }
    if (!stillAsShown(change.before, stored)) {
      failures.push(`«${change.title}» è cambiato nel frattempo: guardalo e cambialo a mano.`);
      return { changed: [], hasMovedStep: false };
    }
    const priority = changedPriority(change);
    await writeWithFacts(
      db,
      userId,
      stepId ? { kind: "step", id: stepId } : { kind: "task", id: taskId },
      patch,
      priority ? { priority } : {},
      { via: "capture", day, reason: change.reason },
    );
  } catch {
    failures.push(changeFailure(change));
    return { changed: [], hasMovedStep: false };
  }

  const changed = [stepId ?? taskId];
  let hasMovedStep = stepId !== undefined && patch.status !== undefined && patch.status !== "todo";
  for (const step of patch.status === "done" ? change.alsoClose : []) {
    try {
      const stored = toStepModel(await getDocFromServer(doc(db, "steps", step.stepId)));
      // Closed meanwhile by somebody else: it is as the person asked, and keeps the day it has.
      if (stored.status !== "done") {
        await writeWithFacts(
          db,
          userId,
          { kind: "step", id: step.stepId },
          { status: "done" },
          {},
          { via: "capture", day },
        );
        hasMovedStep = true;
      }
      changed.push(step.stepId);
    } catch {
      failures.push(`Non sono riuscito a chiudere lo step «${step.title}».`);
    }
  }

  return {
    changed,
    hasMovedStep,
    closed: stepId && patch.status === "done" ? { taskId, parentStepId, day } : undefined,
  };
};

/** The facts of something a proposal creates. What the draft does not say is null, which writes nothing. */
const draftFacts = (draft: CaptureTaskDraft | CaptureStepDraft): FactPatch => ({
  status: draft.status,
  dueDate: draft.dueDate ?? null,
  estimateMinutes: draft.estimateMinutes ?? null,
  estimateBy: draft.estimateBy,
  waitingFor: draft.waitingFor ?? null,
  remindOn: "remindOn" in draft ? draft.remindOn ?? null : null,
});

/**
 * Write one proposed outline under a task, parents before children.
 *
 * @param rootStartOrder - Where the first top-level step lands. 1 for a task being created now,
 *   `nextRootOrder(...)` for a task that already has steps.
 * @param writtenAt - The instant every document of the proposal shares as its creation.
 * @param failures - Appended to, one sentence per step that did not land.
 * @param day - The day the notes gave for the task these steps are born with, when it is not today.
 * @returns How many steps were written.
 *
 * Sequential rather than parallel because a child needs its parent's generated id, and because a
 * cascade of concurrent writes reports its failures as one rejected Promise.all instead of as the
 * three specific steps that are missing.
 */
const writeOutline = async (
  db: Firestore,
  userId: string,
  taskId: string,
  drafts: CaptureStepDraft[],
  rootStartOrder: number,
  writtenAt: string,
  failures: string[],
  day?: DayKey,
): Promise<number> => {
  const resolved = resolveOutline(drafts, rootStartOrder);
  const idByIndex = new Map<number, string>();
  let created = 0;
  let hasStarted = false;

  for (let index = 0; index < resolved.length; index += 1) {
    const { draft, parentIndex, order } = resolved[index];
    const parentStepId = parentIndex === null ? null : idByIndex.get(parentIndex) ?? null;
    // Writing a substep whose parent failed would quietly promote it to top level, under a heading
    // the user never approved. It is dropped instead, and said out loud.
    if (parentIndex !== null && !parentStepId) {
      failures.push(`«${draft.title}» dipendeva da uno step che non è stato creato.`);
      continue;
    }

    try {
      const stepId = await createWithFacts(
        db,
        userId,
        "step",
        {
          taskId,
          parentStepId,
          title: draft.title,
          description: draft.description ?? null,
          order,
          createdAt: writtenAt,
          updatedAt: writtenAt,
        },
        draftFacts(draft),
        { via: "capture", day },
      );
      idByIndex.set(index, stepId);
      created += 1;
      if (isUnderWay(draft.status)) hasStarted = true;
    } catch {
      failures.push(`Non sono riuscito a creare lo step «${draft.title}».`);
    }
  }

  if (hasStarted) {
    // The steps are all there. A start the task did not get is not one of the things that were not
    // written, and can be given by hand.
    await startTaskFromStep(db, userId, taskId, "capture").catch(() => undefined);
  }
  return created;
};

export type TaskStore = TaskStoreState & {
  isHydrated: boolean;
  /**
   * True for the public demo account, whose every write the Firestore rules refuse.
   *
   * Screens read it to stop OFFERING what cannot be done. They are not deciding anything by it:
   * the decision is in `firestore.rules`, and `ensureCanWrite` refuses in the store regardless of
   * what any screen chose to render.
   */
  isReadOnly: boolean;
  /** Set when the snapshot could not be read. The UI must say so rather than render an empty account. */
  loadError: string | null;
  /**
   * The reading has ended and no archive of this account was ever read: what is handed out is empty
   * because nothing is known, not because there is nothing. A page that describes the archive shows
   * `ArchiveUnread` then. False when only a re-read failed: the archive of the one before stands.
   */
  isArchiveUnread: boolean;
  createTask: (input: CreateTaskInput) => Promise<void>;
  updateTask: (id: string, input: UpdateTaskInput) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  createStep: (input: CreateStepInput) => Promise<void>;
  updateStep: (id: string, input: UpdateStepInput) => Promise<void>;
  updateStepOrders: (updates: Array<{ id: string; order: number }>) => Promise<void>;
  deleteStep: (id: string) => Promise<void>;
  createWorkLog: (input: CreateWorkLogInput) => Promise<void>;
  updateWorkLog: (id: string, input: UpdateWorkLogInput) => Promise<void>;
  deleteWorkLog: (id: string) => Promise<void>;
  /** Mark a record of the history as a mistake, or take the mark back. It touches nothing else. */
  flagChange: (id: string, correction: boolean) => Promise<void>;
  /** Write a whole reviewed capture plan. Once writing has begun it reports what landed and what did not, rather than rejecting. */
  applyCapturePlan: (plan: CapturePlan) => Promise<CaptureWriteResult>;
  refresh: () => Promise<void>;
};

/**
 * The store implementation. Not exported: every consumer goes through the context below.
 *
 * Calling this hook directly from each page — which is what the app used to do — gives every route
 * its own copy of the data and its own Firestore queries, so navigating re-reads everything
 * and two mounted consumers can hold different snapshots of the same account. One provider at the
 * root fixes both, and it is what lets the app chrome, which is outside any page, ask whether the
 * account is read-only.
 */
const useTaskStoreState = (): TaskStore => {
  const { user } = useAuth();
  const [state, setState] = useState<TaskStoreState>(defaultState);
  const [isHydrated, setIsHydrated] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Whose archive, whose error and whose "loaded" the three states above are. What this store
  // hands out is decided against them while rendering (`belongsTo`, at the bottom), because every
  // other guard runs too late or not at all: the effect that reads for a new account runs after
  // that account's first render, a read that fails leaves the previous archive in place, and a
  // re-read started by the previous account can land after it has signed out.
  const [stateUid, setStateUid] = useState<string | null>(null);
  const [loadErrorUid, setLoadErrorUid] = useState<string | null>(null);
  const [hydratedUid, setHydratedUid] = useState<string | null>(null);
  // The account signed in at this render, for a re-read that ends after it has changed.
  const uidNow = useRef<string | null>(null);
  uidNow.current = user?.uid ?? null;
  const db = useMemo(() => getFirestore(firebaseApp), []);

  /**
   * Guards against an older snapshot landing after a newer one.
   *
   * Two writes in flight produce two refreshes, and nothing guarantees they resolve in order. With
   * no realtime listener to correct it afterwards, a late-arriving stale snapshot silently reverts
   * the screen to pre-write data and stays there until the next write. Which read may show its
   * archive, and which may show or take down an error, is `settleRead`'s to say.
   */
  const requestSequence = useRef(0);
  const ledger = useRef<ReadLedger>(emptyLedger);

  const ensureUserId = useCallback(() => {
    if (!user) {
      throw new Error("Devi essere autenticato.");
    }
    return user.uid;
  }, [user]);

  /**
   * The uid, and the right to write with it.
   *
   * Every write in this store goes through here rather than through `ensureUserId`, so the demo
   * account cannot write by way of a control somebody forgot to hide. That is the point of putting
   * it in one place: the interface has a few dozen write affordances and this has one.
   *
   * It is not the boundary — `firestore.rules` is, and it would refuse these writes anyway. What
   * this adds is a sentence the user can read instead of a permission error from a database.
   */
  const ensureCanWrite = useCallback(() => {
    const uid = ensureUserId();
    if (isDemoAccount(user?.email)) {
      throw new Error(READ_ONLY_MESSAGE);
    }
    return uid;
  }, [ensureUserId, user]);

  const isReadOnly = isDemoAccount(user?.email);

  /** One read has ended: put on screen what `settleRead` lets it, and nothing else. */
  const settle = useCallback(
    (sequence: number, uid: string, outcome: { snapshot: TaskStoreSnapshot } | { error: string }) => {
      const verdict = settleRead(ledger.current, sequence, "snapshot" in outcome);
      ledger.current = verdict.ledger;
      if ("snapshot" in outcome) {
        if (verdict.apply) {
          setState(outcome.snapshot);
          setStateUid(uid);
        }
        if (verdict.clearError) setLoadError(null);
        return;
      }
      if (verdict.setError) {
        setLoadErrorUid(uid);
        setLoadError(outcome.error);
      }
    },
    [],
  );

  const refreshState = useCallback(async () => {
    if (!user) {
      setState(defaultState);
      return;
    }
    const sequence = (requestSequence.current += 1);
    try {
      const snapshot = await fetchTaskStoreSnapshot(db, user.uid);
      // Asked for by an account that has since left: its archive is nobody's to show, and it
      // must not push aside — by its higher number, or by clearing the error — what the account
      // signed in now has read.
      if (uidNow.current !== user.uid) return;
      settle(sequence, user.uid, { snapshot });
    } catch (error) {
      // Still thrown when the account has left, so that `rereadAfterWrite` and `refresh` end the
      // same way whoever is signed in. Only the screen is no longer that account's.
      if (uidNow.current !== user.uid) throw error;
      // Surfaced, not swallowed: without a server tier nothing else will notice.
      settle(sequence, user.uid, {
        error: error instanceof Error ? error.message : "Impossibile rileggere i dati.",
      });
      throw error;
    }
  }, [db, settle, user]);

  /**
   * The re-read a screen asks for («Riprova»). It never throws: its failure is `loadError`, which
   * is what the screen that asked is already showing.
   */
  const refresh = useCallback(async () => {
    await refreshState().catch(() => undefined);
  }, [refreshState]);

  /**
   * The re-read that follows a single write. It never throws.
   *
   * The write has gone through by the time this runs, and a caller that heard an error here said
   * so about the write: the dialog stayed open, and a second click created the task, the step or the
   * log entry a second time — or tried to delete what was already gone. A re-read that fails is tried once more; if that fails too it is in `loadError`, which
   * every page shows with «Riprova», and the write is reported as what it was.
   */
  const rereadAfterWrite = useCallback(async () => {
    try {
      await refreshState();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, REREAD_RETRY_MS));
      await refreshState().catch(() => undefined);
    }
  }, [refreshState]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setState(defaultState);
      setStateUid(null);
      setLoadError(null);
      setLoadErrorUid(null);
      setHydratedUid(null);
      setIsHydrated(true);
      return () => {
        active = false;
      };
    }

    setIsHydrated(false);
    setLoadError(null);
    const sequence = (requestSequence.current += 1);

    fetchTaskStoreSnapshot(db, user.uid)
      .then((snapshot) => {
        if (!active) return;
        settle(sequence, user.uid, { snapshot });
      })
      .catch((error: unknown) => {
        if (!active) return;
        // The old version had no catch at all: a rejected read left the store empty and marked
        // hydrated, so a connectivity failure rendered as "you have no tasks" — indistinguishable
        // from a genuinely empty account, and quietly wrong.
        settle(sequence, user.uid, {
          error: error instanceof Error ? error.message : "Impossibile leggere i dati dell'account.",
        });
      })
      .finally(() => {
        if (!active) return;
        setHydratedUid(user.uid);
        setIsHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [db, settle, user]);

  const createTask = useCallback(
    async (input: CreateTaskInput) => {
      const uid = ensureCanWrite();
      await createWithFacts(
        db,
        uid,
        "task",
        {
          title: input.title,
          // undefined is omitted by Firestore; null is stored. Optional fields are written explicitly
          // so "cleared" and "never set" look the same on read.
          description: input.description ?? null,
          priority: input.priority ?? null,
          tags: input.tags ?? [],
        },
        factPatchOf(input),
        { via: "hand" },
      );
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const updateTask = useCallback(
    async (id: string, input: UpdateTaskInput) => {
      const uid = ensureCanWrite();
      // Presence of the KEY decides whether a field is written; its value decides what to write.
      // Testing `!== undefined` instead made every "svuota il campo" edit a silent no-op: callers
      // express a cleared control as `{ dueDate: undefined }` — a key that is present but carries no
      // value — and that was indistinguishable from never mentioning the field at all. The modal
      // reported a successful save and the old value was still there afterwards.
      // See UpdatePayload in src/lib/types.ts.
      const other: Record<string, unknown> = {};
      if ("title" in input) other.title = input.title;
      if ("description" in input) other.description = input.description ?? null;
      if ("priority" in input) other.priority = input.priority ?? null;
      if ("tags" in input) other.tags = input.tags ?? [];
      await writeWithFacts(db, uid, { kind: "task", id }, factPatchOf(input), other, {
        via: "hand",
        reason: input.reason,
        day: input.day,
      });
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const uid = ensureCanWrite();
      // Children first, root last. Any order can fail halfway without transactions; this one at
      // least never leaves steps, logs and history stranded under a task that no longer exists,
      // because the task document is the last thing to go.
      await deleteChangesWhere(db, uid, "taskId", id);
      await deleteWorkLogsWhere(db, "taskId", id);
      const stepSnapshot = await getDocsFromServer(query(stepsCollection(db), where("taskId", "==", id)));
      const visited = new Set<string>();
      for (const step of stepSnapshot.docs) {
        await deleteStepWithChildren(db, uid, step.id, visited);
      }
      await deleteDoc(doc(db, "tasks", id));
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const createStep = useCallback(
    async (input: CreateStepInput) => {
      const uid = ensureCanWrite();
      await createWithFacts(
        db,
        uid,
        "step",
        {
          taskId: input.taskId,
          parentStepId: input.parentStepId ?? null,
          title: input.title,
          description: input.description ?? null,
          order: input.order,
        },
        factPatchOf(input),
        { via: "hand" },
      );
      if (isUnderWay(input.status)) {
        // The step is saved: a start its task did not get must not be reported as the save failing.
        await startTaskFromStep(db, uid, input.taskId, "hand").catch(() => undefined);
      }
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const readStepMetadata = useCallback(
    async (stepId: string) => {
      const snapshot = await getDocFromServer(doc(db, "steps", stepId));
      if (!snapshot.exists()) return null;
      const data = snapshot.data();
      return {
        taskId: data.taskId as string,
        parentStepId: (data.parentStepId as string | null) ?? undefined,
        status: data.status as Step["status"],
      };
    },
    [db],
  );

  const updateStep = useCallback(
    async (id: string, input: UpdateStepInput) => {
      const uid = ensureCanWrite();
      // Read from Firestore rather than from the React snapshot: the snapshot can be a refresh
      // behind, and a stale parent id sends the completion cascade up the wrong branch.
      const previousStep = await readStepMetadata(id);

      // Key-presence semantics, as in updateTask. This is also what lets a substep be promoted back
      // to top level: the edit form sends `{ parentStepId: undefined }` for "Step principale", which
      // the old guard skipped, so the step stayed nested however the user set the control.
      const other: Record<string, unknown> = {};
      if ("title" in input) other.title = input.title;
      if ("description" in input) other.description = input.description ?? null;
      if ("order" in input) other.order = input.order;
      if ("parentStepId" in input) other.parentStepId = input.parentStepId ?? null;
      await writeWithFacts(db, uid, { kind: "step", id }, factPatchOf(input), other, {
        via: "hand",
        reason: input.reason,
        day: input.day,
      });

      // The step is saved. What follows starts and completes what stands above it, and a failure
      // here must not be reported as the save having failed — the control would go back to the old
      // value over a step that has the new one. A parent left open this way is on screen after the
      // re-read, and can be closed by hand.
      try {
        if (previousStep) {
          await settleAboveStep(
            db,
            uid,
            {
              taskId: previousStep.taskId,
              parentStepId:
                "parentStepId" in input ? input.parentStepId ?? undefined : previousStep.parentStepId,
            },
            { from: previousStep.status, to: input.status ?? previousStep.status },
            // «Chiuso il» is the day of the closing, for what closes above it too.
            { via: "hand", day: input.day ?? input.closedOn ?? undefined },
          );
        }
      } catch {
        // Left to the re-read below, and to `loadError` if that fails too.
      }
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite, readStepMetadata],
  );

  const updateStepOrders = useCallback(
    async (updates: Array<{ id: string; order: number }>) => {
      ensureCanWrite();
      if (updates.length === 0) return;
      const now = new Date().toISOString();
      for (let index = 0; index < updates.length; index += BATCH_LIMIT) {
        const chunk = updates.slice(index, index + BATCH_LIMIT);
        const batch = writeBatch(db);
        chunk.forEach(({ id, order }) => {
          batch.update(doc(db, "steps", id), { order, updatedAt: now });
        });
        await batch.commit();
      }
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const deleteStep = useCallback(
    async (id: string) => {
      const uid = ensureCanWrite();
      await deleteStepWithChildren(db, uid, id);
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const createWorkLog = useCallback(
    async (input: CreateWorkLogInput) => {
      const uid = ensureCanWrite();
      const now = new Date().toISOString();
      await addDoc(workLogsCollection(db), {
        userId: uid,
        taskId: input.taskId,
        stepId: input.stepId ?? null,
        message: input.message ?? null,
        tags: input.tags ?? [],
        type: input.type,
        timestamp: input.timestamp ?? now,
        durationMinutes: input.durationMinutes ?? null,
        createdAt: now,
        updatedAt: now,
      });
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const updateWorkLog = useCallback(
    async (id: string, input: UpdateWorkLogInput) => {
      ensureCanWrite();
      // Key-presence semantics, as in updateTask. Without it a work log could never be detached
      // from its step, nor its message emptied.
      const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
      if ("message" in input) data.message = input.message ?? null;
      if ("tags" in input) data.tags = input.tags ?? [];
      if ("type" in input) data.type = input.type;
      if ("timestamp" in input) data.timestamp = input.timestamp;
      if ("durationMinutes" in input) data.durationMinutes = input.durationMinutes ?? null;
      if ("stepId" in input) data.stepId = input.stepId ?? null;
      await updateDoc(doc(db, "workLogs", id), data);
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const deleteWorkLog = useCallback(
    async (id: string) => {
      ensureCanWrite();
      await deleteDoc(doc(db, "workLogs", id));
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const flagChange = useCallback(
    async (id: string, correction: boolean) => {
      ensureCanWrite();
      // The one field the rules let anybody touch: the rest of a record is what happened.
      await updateDoc(doc(db, "changes", id), { correction });
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  /**
   * Write a reviewed capture plan: changes to what exists, new tasks with their outlines, outlines
   * appended to tasks that already exist, and notes for the work log.
   *
   * Two things separate this from calling `createTask` and `createStep` in a loop, and both are the
   * reason it exists. It refreshes ONCE at the end — every individual create re-reads the whole
   * account, so a plan of three tasks and twelve steps would have cost fifteen full re-reads. And
   * once writing has begun it never rejects: a plan is many independent writes with no transaction around them, so the
   * honest report is which ones landed, not a single rejection that leaves the user guessing how
   * far it got.
   */
  const applyCapturePlan = useCallback(
    async (plan: CapturePlan): Promise<CaptureWriteResult> => {
      const uid = ensureCanWrite();
      const now = new Date();
      const nowIso = now.toISOString();
      const failures: string[] = [];
      // A set, because a step can have a row of its own and close with its task: it is one thing.
      const changed = new Set<string>();
      let createdTasks = 0;
      let createdSteps = 0;
      let createdLogs = 0;

      const closedSteps: ClosedStep[] = [];
      const begunTasks = new Set<string>();
      // What was not written and would have kept something open: the task does not close by itself,
      // because the screen had not said it would, nor does a step the failure says stays open.
      const halfWritten = new Set<string>();
      const heldSteps = new Set<string>();
      for (const change of writingOrder(plan.changes)) {
        const outcome = await writeChange(db, uid, change, failures);
        outcome.changed.forEach((id) => changed.add(id));
        if (outcome.hasMovedStep) begunTasks.add(change.taskId);
        if (outcome.closed) closedSteps.push(outcome.closed);
        const { status } = changePatch(change);
        if (status === "done") {
          change.alsoClose
            .filter((step) => !outcome.changed.includes(step.stepId))
            .forEach((step) => heldSteps.add(step.stepId));
        } else if (status && outcome.changed.length === 0) {
          halfWritten.add(change.taskId);
          change.above?.forEach((stepId) => heldSteps.add(stepId));
        }
      }
      for (const taskId of begunTasks) {
        // After every change, because the day is read from the steps, and because a task that has a
        // row of its own takes its start there, from the day the notes gave it too. A start the task
        // did not get is not one of the things that were not written, and can be given by hand.
        await startTaskFromStep(db, uid, taskId, "capture").catch(() => undefined);
      }

      // The id Firestore generated for each proposed task, keyed by the handle its notes point at.
      const idByRef = new Map<string, string>();

      // New tasks, each with its own outline hanging off the id Firestore just generated.
      for (const draft of plan.tasks) {
        let taskId: string | undefined;
        // A day is the day something happened: of a task put back to «Da fare» nothing has.
        const day = draft.status === "todo" ? undefined : draft.day;
        try {
          taskId = await createWithFacts(
            db,
            uid,
            "task",
            {
              title: draft.title,
              description: draft.description ?? null,
              priority: draft.priority ?? null,
              tags: draft.tags,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            draftFacts(draft),
            { via: "capture", day },
          );
          idByRef.set(draft.ref, taskId);
          createdTasks += 1;
        } catch {
          // The steps have to be named here. Writing the outline inside this try meant a failed
          // task took its whole outline with it and reported one line about the task alone, so a
          // plan could lose eight steps and mention none of them.
          failures.push(
            draft.steps.length > 0
              ? `Non sono riuscito a creare il task «${draft.title}», e con lui restano fuori i suoi ${draft.steps.length} step.`
              : `Non sono riuscito a creare il task «${draft.title}».`,
          );
        }
        if (taskId) {
          createdSteps += await writeOutline(db, uid, taskId, draft.steps, 1, nowIso, failures, day);
        }
      }

      // Outlines appended to a task that already exists, after whatever is already there.
      for (const addition of plan.additions) {
        let landed = 0;
        try {
          const startOrder = await nextRootOrder(db, addition.taskId);
          landed = await writeOutline(
            db,
            uid,
            addition.taskId,
            addition.steps,
            startOrder,
            nowIso,
            failures,
          );
        } catch {
          // By name: the proposal is gone from the screen by the time this is read.
          const titles = addition.steps.map((step) => `«${step.title}»`).join(", ");
          failures.push(`Non sono riuscito ad aggiungere a un task esistente gli step ${titles}.`);
        }
        createdSteps += landed;
        if (landed < addition.steps.length && addition.steps.some((step) => step.status !== "done")) {
          halfWritten.add(addition.taskId);
        }
      }

      for (const log of plan.logs) {
        // A note either names a task that already existed or points at one this run just created.
        // If that task failed to be written, the note has nothing to hang off and is reported
        // rather than filed under whatever else is at hand.
        const targetTaskId = log.taskId ?? (log.taskRef ? idByRef.get(log.taskRef) : undefined);
        if (!targetTaskId) {
          failures.push(
            `La nota «${log.message}» non è stata registrata: il task a cui apparteneva non è stato creato.`,
          );
          continue;
        }

        try {
          await addDoc(workLogsCollection(db), {
            userId: uid,
            taskId: targetTaskId,
            stepId: log.stepId ?? null,
            message: log.message,
            tags: log.tags,
            // Always a note: see CaptureLogDraft in src/lib/aiCapture.ts.
            type: "note",
            timestamp: logTimestamp(log.dayKey, now),
            durationMinutes: log.durationMinutes ?? null,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          createdLogs += 1;
        } catch {
          failures.push(`Non sono riuscito a registrare la voce di work log «${log.message}».`);
        }
      }

      // What stands above a closed step closes last, once every step this proposal adds is there: a
      // task that has just received work stays open. Not in a task whose own status the proposal
      // changes: what closes there was on the screen, and a step unticked stays open.
      // The same for a parent step that has a status of its own there: «In corso» was promised.
      const settledByHand = new Set(
        plan.changes
          .filter((change) => changePatch(change).status !== undefined)
          .map((change) => change.stepId ?? change.taskId),
      );
      // And for what the person refused, the task itself included.
      const staysOpen = plan.staysOpen ?? [];
      const settledSteps = new Set([
        ...Array.from(settledByHand),
        ...Array.from(heldSteps),
        ...staysOpen,
      ]);
      for (const { taskId, parentStepId, day } of closedSteps) {
        if (settledByHand.has(taskId)) continue;
        const above = { via: "capture" as const, day };
        try {
          await completeAncestorSteps(db, uid, parentStepId, above, settledSteps);
          if (!staysOpen.includes(taskId) && !halfWritten.has(taskId)) {
            await completeTask(db, uid, taskId, above);
          }
        } catch {
          // The step is saved. What was left open above it is on screen, and can be closed by hand.
        }
      }

      // The writes happened. A re-read that fails is not one of the things that were not
      // written — listed among them it read «Una parte non è stata scritta» over a plan that was
      // all in the archive, and invited doing it again. It is `loadError`, which the capture
      // screen shows with «Riprova» like every other.
      await rereadAfterWrite();

      return { changed: changed.size, createdTasks, createdSteps, createdLogs, failures };
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  // Only what was read for the account signed in now is handed out: until its own read has ended
  // that is an empty archive still loading, and after a read that failed an empty one with its
  // error. See the three states at the top.
  const uid = user?.uid ?? null;
  const hasArchive = belongsTo(stateUid, uid);
  const hasSettled = uid === null ? isHydrated : isHydrated && belongsTo(hydratedUid, uid);
  return {
    ...(hasArchive ? state : defaultState),
    isHydrated: hasSettled,
    isArchiveUnread: uid !== null && hasSettled && !hasArchive,
    isReadOnly,
    loadError: belongsTo(loadErrorUid, uid) ? loadError : null,
    createTask,
    updateTask,
    deleteTask,
    createStep,
    updateStep,
    updateStepOrders,
    deleteStep,
    createWorkLog,
    updateWorkLog,
    deleteWorkLog,
    flagChange,
    applyCapturePlan,
    refresh,
  };
};

const TaskStoreContext = createContext<TaskStore | null>(null);

export const TaskStoreProvider = ({ children }: { children: ReactNode }) => {
  const store = useTaskStoreState();
  return <TaskStoreContext.Provider value={store}>{children}</TaskStoreContext.Provider>;
};

export const useTaskStore = (): TaskStore => {
  const store = useContext(TaskStoreContext);
  if (!store) {
    throw new Error("useTaskStore must be used within a TaskStoreProvider.");
  }
  return store;
};
