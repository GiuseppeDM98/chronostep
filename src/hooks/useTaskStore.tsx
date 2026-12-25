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
  setDoc,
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
  CreateStepInput,
  CreateTaskInput,
  CreateWorkLogInput,
  Step,
  Task,
  TaskStoreSnapshot,
  UpdateStepInput,
  UpdateTaskInput,
  UpdateWorkLogInput,
  WorkLog,
} from "../lib/types";
import {
  logTimestamp,
  resolveOutline,
  type CapturePlan,
  type CaptureStepDraft,
  type CaptureWriteResult,
} from "../lib/aiCapture";
import { belongsTo } from "../lib/aiAccess";
import { emptyLedger, sessionLogId, settleRead, type ReadLedger } from "../lib/readLedger";
import { normalizeDayKey } from "../lib/dates";
import { READ_ONLY_MESSAGE, isDemoAccount } from "../lib/demoAccount";
import { firebaseApp } from "../lib/firebaseClient";
import { useAuth } from "./useAuth";

type TaskStoreState = TaskStoreSnapshot;

const defaultState: TaskStoreState = {
  tasks: [],
  steps: [],
  workLogs: [],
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

const tasksCollection = (db: Firestore) => collection(db, "tasks");
const stepsCollection = (db: Firestore) => collection(db, "steps");
const workLogsCollection = (db: Firestore) => collection(db, "workLogs");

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
  const [taskSnapshot, stepSnapshot, workLogSnapshot] = await Promise.all([
    getDocsFromServer(query(tasksCollection(db), where("userId", "==", userId))),
    getDocsFromServer(query(stepsCollection(db), where("userId", "==", userId))),
    getDocsFromServer(query(workLogsCollection(db), where("userId", "==", userId))),
  ]);

  return {
    tasks: taskSnapshot.docs
      .map(toTaskModel)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    steps: stepSnapshot.docs.map(toStepModel),
    workLogs: workLogSnapshot.docs
      .map(toWorkLogModel)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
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
 * Delete a step subtree depth-first, so children and their logs go before their parent.
 *
 * `visited` is not defensive decoration. `parentStepId` is a plain string field with nothing
 * enforcing acyclicity, and a cycle (A parents B, B parents A) sent the old version into unbounded
 * recursion: the tab froze and Firestore reads climbed until the quota stopped them. Skipping an
 * already-seen id turns that into a terminating, if incomplete, delete.
 */
const deleteStepWithChildren = async (
  db: Firestore,
  stepId: string,
  visited: Set<string> = new Set(),
) => {
  if (visited.has(stepId)) return;
  visited.add(stepId);

  const childSnapshot = await getDocsFromServer(
    query(stepsCollection(db), where("parentStepId", "==", stepId)),
  );
  for (const child of childSnapshot.docs) {
    await deleteStepWithChildren(db, child.id, visited);
  }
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

/**
 * Write one proposed outline under a task, parents before children.
 *
 * @param rootStartOrder - Where the first top-level step lands. 1 for a task being created now,
 *   `nextRootOrder(...)` for a task that already has steps.
 * @param failures - Appended to, one sentence per step that did not land.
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
  failures: string[],
): Promise<number> => {
  const resolved = resolveOutline(drafts, rootStartOrder);
  const idByIndex = new Map<number, string>();
  const now = new Date().toISOString();
  let created = 0;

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
      const ref = await addDoc(stepsCollection(db), {
        userId,
        taskId,
        parentStepId,
        title: draft.title,
        description: draft.description ?? null,
        status: draft.status,
        order,
        dueDate: draft.dueDate ?? null,
        createdAt: now,
        updatedAt: now,
      });
      idByIndex.set(index, ref.id);
      created += 1;
    } catch {
      failures.push(`Non sono riuscito a creare lo step «${draft.title}».`);
    }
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
  createTask: (input: CreateTaskInput) => Promise<void>;
  updateTask: (id: string, input: UpdateTaskInput) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  createStep: (input: CreateStepInput) => Promise<void>;
  updateStep: (id: string, input: UpdateStepInput) => Promise<void>;
  updateStepOrders: (updates: Array<{ id: string; order: number }>) => Promise<void>;
  deleteStep: (id: string) => Promise<void>;
  /** With `session`, the log is the save of that stopped session: saving it twice writes one log. */
  createWorkLog: (input: CreateWorkLogInput, session?: { startedAt: string }) => Promise<void>;
  /**
   * Whether the server holds the log of the session that began at `startedAt`. Asked before a
   * stopped session is saved a second time; throws when the server cannot be asked.
   */
  hasSessionLog: (startedAt: string) => Promise<boolean>;
  updateWorkLog: (id: string, input: UpdateWorkLogInput) => Promise<void>;
  deleteWorkLog: (id: string) => Promise<void>;
  /** Write a whole reviewed capture plan. Once writing has begun it reports what landed and what did not, rather than rejecting. */
  applyCapturePlan: (plan: CapturePlan) => Promise<CaptureWriteResult>;
  refresh: () => Promise<void>;
};

/**
 * The store implementation. Not exported: every consumer goes through the context below.
 *
 * Calling this hook directly from each page — which is what the app used to do — gives every route
 * its own copy of the data and its own three Firestore queries, so navigating re-reads everything
 * and two mounted consumers can hold different snapshots of the same account. One provider at the
 * root fixes both, and it is what lets the app chrome write (the global Stop button needs the store
 * from outside any page).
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
   * so about the write: the dialog stayed open, the session stayed running, and a second click
   * created the task, the step or the minutes a second time — or tried to delete what was already
   * gone. A re-read that fails is tried once more; if that fails too it is in `loadError`, which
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
      const now = new Date().toISOString();
      await addDoc(tasksCollection(db), {
        userId: uid,
        title: input.title,
        // undefined is omitted by Firestore; null is stored. Optional fields are written explicitly
        // so "cleared" and "never set" look the same on read.
        description: input.description ?? null,
        status: input.status,
        priority: input.priority ?? null,
        tags: input.tags ?? [],
        dueDate: input.dueDate ?? null,
        createdAt: now,
        updatedAt: now,
      });
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const updateTask = useCallback(
    async (id: string, input: UpdateTaskInput) => {
      ensureCanWrite();
      // Presence of the KEY decides whether a field is written; its value decides what to write.
      // Testing `!== undefined` instead made every "svuota il campo" edit a silent no-op: callers
      // express a cleared control as `{ dueDate: undefined }` — a key that is present but carries no
      // value — and that was indistinguishable from never mentioning the field at all. The modal
      // reported a successful save and the old value was still there afterwards.
      // See UpdatePayload in src/lib/types.ts.
      const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
      if ("title" in input) data.title = input.title;
      if ("description" in input) data.description = input.description ?? null;
      if ("status" in input) data.status = input.status;
      if ("priority" in input) data.priority = input.priority ?? null;
      if ("tags" in input) data.tags = input.tags ?? [];
      if ("dueDate" in input) data.dueDate = input.dueDate ?? null;
      await updateDoc(doc(db, "tasks", id), data);
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      ensureCanWrite();
      // Children first, root last. Any order can fail halfway without transactions; this one at
      // least never leaves steps and logs stranded under a task that no longer exists, because the
      // task document is the last thing to go.
      await deleteWorkLogsWhere(db, "taskId", id);
      const stepSnapshot = await getDocsFromServer(query(stepsCollection(db), where("taskId", "==", id)));
      const visited = new Set<string>();
      for (const step of stepSnapshot.docs) {
        await deleteStepWithChildren(db, step.id, visited);
      }
      await deleteDoc(doc(db, "tasks", id));
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  const createStep = useCallback(
    async (input: CreateStepInput) => {
      const uid = ensureCanWrite();
      const now = new Date().toISOString();
      await addDoc(stepsCollection(db), {
        userId: uid,
        taskId: input.taskId,
        parentStepId: input.parentStepId ?? null,
        title: input.title,
        description: input.description ?? null,
        status: input.status,
        order: input.order,
        dueDate: input.dueDate ?? null,
        createdAt: now,
        updatedAt: now,
      });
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

  /**
   * Promote parent steps to done once every substep is done. Only ever upward, never a reset.
   *
   * The `visited` set terminates a `parentStepId` cycle. Without it the while-loop below never
   * exits, hanging the tab and issuing Firestore reads until something else stops it.
   */
  const completeAncestorStepsIfReady = useCallback(
    async (startingStepId?: string) => {
      let currentStepId = startingStepId;
      const visited = new Set<string>();

      while (currentStepId && !visited.has(currentStepId)) {
        visited.add(currentStepId);

        const stepSnapshot = await getDocFromServer(doc(db, "steps", currentStepId));
        if (!stepSnapshot.exists()) return;
        const stepData = stepSnapshot.data();

        const childrenSnapshot = await getDocsFromServer(
          query(stepsCollection(db), where("parentStepId", "==", currentStepId)),
        );
        if (childrenSnapshot.empty) return;

        const allChildrenDone = childrenSnapshot.docs.every(
          (child) => child.data().status === "done",
        );
        if (!allChildrenDone) return;

        if (stepData.status !== "done") {
          await updateDoc(doc(db, "steps", currentStepId), {
            status: "done",
            updatedAt: new Date().toISOString(),
          });
        }

        currentStepId = (stepData.parentStepId as string | null) ?? undefined;
      }
    },
    [db],
  );

  /** Mark a task done once all of its steps are. Tasks with no steps are always closed by hand. */
  const completeTaskIfReady = useCallback(
    async (taskId: string) => {
      const stepsSnapshot = await getDocsFromServer(
        query(stepsCollection(db), where("taskId", "==", taskId)),
      );
      if (stepsSnapshot.empty) return;

      const allStepsDone = stepsSnapshot.docs.every((step) => step.data().status === "done");
      if (!allStepsDone) return;

      const taskSnapshot = await getDocFromServer(doc(db, "tasks", taskId));
      if (!taskSnapshot.exists()) return;
      if (taskSnapshot.data().status === "done") return;

      await updateDoc(doc(db, "tasks", taskId), {
        status: "done",
        updatedAt: new Date().toISOString(),
      });
    },
    [db],
  );

  const updateStep = useCallback(
    async (id: string, input: UpdateStepInput) => {
      ensureCanWrite();
      // Read the previous parent from Firestore rather than from the React snapshot: the snapshot
      // can be a refresh behind, and a stale parent id sends the completion cascade up the wrong
      // branch.
      const previousStep = await readStepMetadata(id);
      const previousParentId = previousStep?.parentStepId;

      // Key-presence semantics, as in updateTask. This is also what lets a substep be promoted back
      // to top level: the edit form sends `{ parentStepId: undefined }` for "Step principale", which
      // the old guard skipped, so the step stayed nested however the user set the control.
      const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
      if ("title" in input) data.title = input.title;
      if ("description" in input) data.description = input.description ?? null;
      if ("status" in input) data.status = input.status;
      if ("order" in input) data.order = input.order;
      if ("parentStepId" in input) data.parentStepId = input.parentStepId ?? null;
      if ("dueDate" in input) data.dueDate = input.dueDate ?? null;
      await updateDoc(doc(db, "steps", id), data);

      // The step is saved. What follows completes what stands above it, and a failure here must
      // not be reported as the save having failed — the control would go back to the old value
      // over a step that has the new one. A parent left open this way is on screen after the
      // re-read, and can be closed by hand.
      try {
        const currentStep = await readStepMetadata(id);
        if (currentStep) {
          await completeAncestorStepsIfReady(currentStep.parentStepId);
          // A move touches two hierarchies: the new parent may now be completable, and the old
          // one may not be any more.
          if (previousParentId && previousParentId !== currentStep.parentStepId) {
            await completeAncestorStepsIfReady(previousParentId);
          }
          await completeTaskIfReady(currentStep.taskId);
        }
      } catch {
        // Left to the re-read below, and to `loadError` if that fails too.
      }
      await rereadAfterWrite();
    },
    [
      db,
      ensureCanWrite,
      rereadAfterWrite,
      readStepMetadata,
      completeAncestorStepsIfReady,
      completeTaskIfReady,
    ],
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
      ensureCanWrite();
      await deleteStepWithChildren(db, id);
      await rereadAfterWrite();
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  // The archive in memory cannot answer this: it is as old as this tab's last read, and a log
  // saved by another tab, or corrected on another device since, is not in it. Nor can a read of
  // the one document: the rules refuse the read of a log that does not exist. So the account's
  // logs are asked for with the query every refresh already makes, and a write of this tab that
  // the server has not accepted yet does not count as being there.
  const hasSessionLog = useCallback(
    async (startedAt: string) => {
      const uid = ensureUserId();
      const id = sessionLogId(uid, startedAt);
      const found = await getDocsFromServer(query(workLogsCollection(db), where("userId", "==", uid)));
      return found.docs.some((entry) => entry.id === id && !entry.metadata.hasPendingWrites);
    },
    [db, ensureUserId],
  );

  const createWorkLog = useCallback(
    async (input: CreateWorkLogInput, session?: { startedAt: string }) => {
      const uid = ensureCanWrite();
      const now = new Date().toISOString();
      // A stopped session is saved under an id of its own (`sessionLogId`), so a second save of
      // the same session rewrites the same log instead of adding its minutes again.
      const write = (data: DocumentData) =>
        session
          ? setDoc(doc(db, "workLogs", sessionLogId(uid, session.startedAt)), data)
          : addDoc(workLogsCollection(db), data);
      await write({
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
      // A stopped session does not wait for the re-read: its caller ends the session as soon as
      // the log is in the archive. While it waited — two reads and a pause, when the first
      // failed — the session was still «running» for a reload or another tab to stop again.
      const reread = rereadAfterWrite();
      if (!session) await reread;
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

  /**
   * Write a reviewed capture plan: new tasks with their outlines, outlines appended to tasks that
   * already exist, and notes for the work log.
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
      let createdTasks = 0;
      let createdSteps = 0;
      let createdLogs = 0;

      // The id Firestore generated for each proposed task, keyed by the handle its notes point at.
      const idByRef = new Map<string, string>();

      // New tasks, each with its own outline hanging off the id Firestore just generated.
      for (const draft of plan.tasks) {
        let taskId: string | undefined;
        try {
          const ref = await addDoc(tasksCollection(db), {
            userId: uid,
            title: draft.title,
            description: draft.description ?? null,
            status: draft.status,
            priority: draft.priority ?? null,
            tags: draft.tags,
            dueDate: draft.dueDate ?? null,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          taskId = ref.id;
          idByRef.set(draft.ref, ref.id);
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
          createdSteps += await writeOutline(db, uid, taskId, draft.steps, 1, failures);
        }
      }

      // Outlines appended to a task that already exists, after whatever is already there.
      for (const addition of plan.additions) {
        try {
          const startOrder = await nextRootOrder(db, addition.taskId);
          createdSteps += await writeOutline(
            db,
            uid,
            addition.taskId,
            addition.steps,
            startOrder,
            failures,
          );
        } catch {
          // By name: the proposal is gone from the screen by the time this is read.
          const titles = addition.steps.map((step) => `«${step.title}»`).join(", ");
          failures.push(`Non sono riuscito ad aggiungere a un task esistente gli step ${titles}.`);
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
            // Always a note. A start/stop pair is the record of a timer that ran; see
            // CaptureLogDraft in src/lib/aiCapture.ts.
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

      // The writes happened. A re-read that fails is not one of the things that were not
      // written — listed among them it read «Una parte non è stata scritta» over a plan that was
      // all in the archive, and invited doing it again. It is `loadError`, which the capture
      // screen shows with «Riprova» like every other.
      await rereadAfterWrite();

      return { createdTasks, createdSteps, createdLogs, failures };
    },
    [db, ensureCanWrite, rereadAfterWrite],
  );

  // Only what was read for the account signed in now is handed out: until its own read has ended
  // that is an empty archive still loading, and after a read that failed an empty one with its
  // error. See the three states at the top.
  const uid = user?.uid ?? null;
  return {
    ...(belongsTo(stateUid, uid) ? state : defaultState),
    isHydrated: uid === null ? isHydrated : isHydrated && belongsTo(hydratedUid, uid),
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
    hasSessionLog,
    updateWorkLog,
    deleteWorkLog,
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
