/**
 * The flow of Cattura: notes in, a proposal out, its write.
 *
 * Everything between «the person typed» and «the write ended», with nothing about how it looks. Two
 * screens draw it: the page (`src/app/capture/page.tsx`), for a pasted text, and the box
 * (`src/components/CaptureBox.tsx`), for a line typed from anywhere. They are never both able to
 * read or write at once: a flow looks for a write already going once, when it mounts or the account changes, so
 * two of them side by side would not see each other's. On the page the box opens only for an account
 * that cannot use the AI, where neither can do either.
 *
 * What it holds belongs to one mount and dies with it, except a write in progress and its outcome,
 * which live above the pages in `captureWrites`.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  blankTitleCount,
  buildCaptureContext,
  closedByCascade,
  futureLogCount,
  impossibleDurationCount,
  normalizeCapturePlan,
  planIsEmpty,
  selectedPlan,
  unreadableDateCount,
  unwritableCount,
  type CaptureChangeDraft,
  type CaptureLogDraft,
  type CapturePlan,
  type CaptureStepDraft,
  type CaptureTaskDraft,
  type CaptureWriteResult,
} from "../lib/aiCapture";
import {
  answeredCount,
  blankAnswer,
  buildInterviewEntries,
  readQuestions,
  type CaptureAnswer,
  type CaptureQuestion,
  type InterviewEntry,
} from "../lib/aiInterview";
import { buildCapturePayload } from "../lib/aiPrompt";
import { captureWrites } from "../lib/capturePending";
import { todayKey } from "../lib/dates";
import type { Step, Task } from "../lib/types";
import { readCapture, type CaptureAccess, type Verdict } from "../lib/verdicts";
import { useAiAccess } from "./useAiAccess";
import { useAsyncAction } from "./useAsyncAction";
import { useAuth } from "./useAuth";
import { useNow } from "./useNow";
import { useTaskStore } from "./useTaskStore";
import { useWorked } from "./useWorked";

/**
 * How long the flow waits for a proposal before giving up on it. The route stops by itself well
 * before this (8 seconds for the identity check, 50 for Claude, inside Vercel's 60); this is for a
 * connection that dropped without saying so, which used to leave «Leggo…» on and «Scrivi in
 * archivio» off until the browser gave up, minutes later.
 */
const READ_DEADLINE_MS = 75_000;
/** How long an outcome found waiting stays on screen before it counts as shown. */
const OUTCOME_SEEN_MS = 2_000;
/** After this long on a write, the screen says what it may be waiting for. */
const SLOW_WRITE_MS = 20_000;
const READ_TIMED_OUT = "La risposta non è arrivata in tempo. Le note sono ancora qui: riprova.";

export type CaptureFlow = {
  notes: string;
  setNotes: (value: string) => void;
  access: CaptureAccess;
  /**
   * False until this account's archive has been read: nothing is sent before. Nor before
   * `worked.hoursKnown`, nor while `loadError` stands: the buttons are held on all three (`canAsk`), or the closed tasks would
   * leave without their hours, and says «Aspetto le tue impostazioni…» while only those are missing.
   */
  isHydrated: boolean;
  canAsk: boolean;
  loadError: string | null;
  /** «Riprova» beside `loadError`. */
  refresh: () => Promise<void>;
  verdict: Verdict;
  plan: CapturePlan | null;
  /** Goes up with every proposal; the review's React key. 0 before the first. */
  planSerial: number;
  /** The serial of the proposal on screen when it followed questions, otherwise null. */
  focusReviewSerial: number | null;
  /** What would be written, exclusions applied. */
  selected: CapturePlan | undefined;
  excluded: Set<string>;
  toggle: (key: string) => void;
  /** Rows of `selected` with an empty title: while there is one, nothing can be written. */
  blankTitles: number;
  /** Fields of `selected` whose value cannot be written as it stands: they hold the write too. */
  unwritableCount: number;
  /** The other three counts that hold it, each with the page's own sentence. */
  futureLogCount: number;
  unreadableDateCount: number;
  impossibleDurationCount: number;
  /** Titles of the tasks that confirming would close by itself, said before the confirmation. */
  closedByCascade: string[];
  tasksById: Map<string, Task>;
  stepsById: Map<string, Step>;
  patch: {
    change: (changeIndex: number, patch: Partial<CaptureChangeDraft>) => void;
    task: (taskIndex: number, patch: Partial<CaptureTaskDraft>) => void;
    taskStep: (taskIndex: number, stepIndex: number, patch: Partial<CaptureStepDraft>) => void;
    additionStep: (
      additionIndex: number,
      stepIndex: number,
      patch: Partial<CaptureStepDraft>,
    ) => void;
    log: (logIndex: number, patch: Partial<CaptureLogDraft>) => void;
  };
  interview: { note: string; questions: CaptureQuestion[] } | null;
  answers: CaptureAnswer[];
  setAnswer: (index: number, answer: CaptureAnswer) => void;
  /** How many questions have an answer that would be sent. */
  answered: number;
  /** The questions and answers the proposal on screen was made from. */
  answeredWith: InterviewEntry[] | null;
  /** Which way forward was pressed last: true for «Salta le domande». */
  skipping: boolean;
  /**
   * With no question open, `run` reads the notes. With questions open it goes on to the proposal:
   * with the answers given, or with none of them when `skipQuestions` is true.
   */
  read: {
    pending: boolean;
    error: string | null;
    run: (options?: { skipQuestions?: boolean }) => void;
  };
  /**
   * `pending` is true only for a write this flow started. `slow` is true after twenty seconds of
   * either that one or the one being waited for (`resuming`).
   */
  write: { pending: boolean; slow: boolean; error: string | null; run: () => void };
  /** A write of this account's, started on another screen, that has not ended yet. */
  resuming: boolean;
  written: CaptureWriteResult | null;
  /**
   * Back to the notes, text kept. With questions open it drops them and the answers, with the
   * read's error; otherwise it drops the proposal, with the write's error.
   */
  reset: () => void;
};

export type CaptureOptions = {
  /** The task open on the screen, sent with every request. */
  focusTaskId?: string;
  /** Empty the notes once the proposal made from them is written with no failure. */
  emptyNotesWhenWritten?: boolean;
};

export const useCapture = ({
  focusTaskId,
  emptyNotesWhenWritten = false,
}: CaptureOptions = {}): CaptureFlow => {
  const { user } = useAuth();
  const { tasks, steps, workLogs, isHydrated, loadError, refresh, applyCapturePlan } =
    useTaskStore();
  const worked = useWorked();
  const now = useNow();
  // The request carries the archive, and the hours of the closed tasks with it.
  // An archive that could not be read is no archive: the same notes would propose again what exists.
  const canAsk = isHydrated && !loadError && worked.hoursKnown;

  const [notes, setNotes] = useState("");
  const [plan, setPlan] = useState<CapturePlan | null>(null);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [written, setWritten] = useState<CaptureWriteResult | null>(null);
  /** Whether `written` is the outcome of a write this flow started, from the notes in its field. */
  const [writtenHere, setWrittenHere] = useState(false);
  /** The notes the proposal on screen was made from: the field stays editable beside it. */
  const [planNotes, setPlanNotes] = useState("");
  /**
   * The questions waiting for an answer, with the notes they were asked about.
   *
   * The notes are kept beside the questions, and the textarea is locked while they are open: the
   * answers are answers about that text, and sending them back with different notes would be
   * answering a question nobody asked.
   */
  const [interview, setInterview] = useState<{
    note: string;
    notes: string;
    /** The day the questions were asked on: «domani» in an answer means the day after this one. */
    today: string;
    questions: CaptureQuestion[];
  } | null>(null);
  const [answers, setAnswers] = useState<CaptureAnswer[]>([]);
  /**
   * The questions and answers the proposal on screen was made from, kept so they can be read
   * beside it: what the model was told is part of checking what it proposed.
   */
  const [answeredWith, setAnsweredWith] = useState<InterviewEntry[] | null>(null);
  /** Which of the two ways forward was pressed, so the spinner turns on the button that was. */
  const [skipping, setSkipping] = useState(false);
  /**
   * Bumped on every fresh proposal and used as the review's React key.
   *
   * The tags and the estimates are uncontrolled — they have to be, see the comments on them — and a
   * row decides which of its lines to show once, so a new plan arriving into the same mounted rows
   * would leave the previous proposal's values and lines in place.
   * Remounting the subtree is the honest way to say "this is a different proposal".
   */
  const [planSerial, setPlanSerial] = useState(0);
  const lastSerial = useRef(0);
  const [focusReviewSerial, setFocusReviewSerial] = useState<number | null>(null);

  const read = useAsyncAction();
  const write = useAsyncAction();

  /**
   * Everything in the flow belongs to the account that typed it.
   *
   * The page stays mounted across a sign-out — only what is inside `AppShell` is replaced by the
   * sign-in wall, the box among it: what follows is the page's. When a *different* account signs
   * in, `AccountBoundary` mounts the page again from nothing, so nothing here has to be emptied by
   * hand and nothing that ends late can reach the next account. What is left for this page is the
   * same account going out and coming back: its notes, questions and answers stay; a request in
   * flight is cancelled and its reply dropped (`sameReader`), because the token it was asked with is
   * gone; and the outcome of a write still lands (`stillOwner`).
   */
  const uid = user?.uid ?? null;
  const uidNow = useRef(uid);
  uidNow.current = uid;
  const owner = useRef<string | null>(null);
  const inFlight = useRef<AbortController | null>(null);
  /** Whether the account that started something is still the one signed in. Asked after every wait. */
  const sameReader = (startedBy: string) => uidNow.current === startedBy;
  /**
   * Whether the screen is still that account's, signed in or not. A write that ends while its
   * account is signed out still has to take the proposal off the screen: the same account coming
   * back would find it there, already in the archive, with the button ready to write it twice.
   */
  const stillOwner = (startedBy: string) => owner.current === startedBy;
  useEffect(() => {
    inFlight.current?.abort();
    // An error is about one attempt. «La sessione è scaduta. Esci e rientra» must not still be
    // there for whoever did exactly that.
    read.clearError();
    write.clearError();
    if (uid) owner.current = uid;
    // The two actions are stable for the life of the page; only the account matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  // Gone with its request still out: the box was closed, the page left. Nobody is there to read the
  // reply. In an effect of its own: the one above runs again at every change of account.
  useEffect(() => () => inFlight.current?.abort(), []);

  /**
   * A write of this account's started on a screen that is gone — the owner went to another page, or
   * closed the box, or another account had the tab meanwhile. This flow waits for it: the notes cannot
   * be read again until it ends, and its outcome is shown here as it would have been there.
   */
  const [resuming, setResuming] = useState(false);
  /** The write whose outcome this screen is showing, until it has been there long enough. */
  const [shown, setShown] = useState<Promise<CaptureWriteResult> | null>(null);
  useEffect(() => {
    const waiting = uid ? captureWrites.of(uid) : null;
    if (!uid || !waiting) return;
    let active = true;
    setResuming(true);
    waiting
      .then(
        (outcome) => {
          if (!active) return;
          // Shown, not yet seen: see `shown`.
          setShown(waiting);
          setWritten(outcome);
          setPlan(null);
          setExcluded(new Set());
        },
        () => captureWrites.settle(uid, waiting),
      )
      .finally(() => {
        if (active) setResuming(false);
      });
    return () => {
      active = false;
    };
  }, [uid]);

  // With no connection the creation of a task or of a log entry neither fails nor ends, and «Scrivo…» said nothing about it.
  // Counted from when the write began, wherever that was.
  const [slowWrite, setSlowWrite] = useState(false);
  const writing = write.pending || resuming;
  useEffect(() => {
    if (!writing || !uid) {
      setSlowWrite(false);
      return;
    }
    const left = SLOW_WRITE_MS - (Date.now() - (captureWrites.since(uid) ?? Date.now()));
    if (left <= 0) {
      setSlowWrite(true);
      return;
    }
    setSlowWrite(false);
    const timer = window.setTimeout(() => setSlowWrite(true), left);
    return () => window.clearTimeout(timer);
  }, [writing, uid]);

  const tasksById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);
  const stepsById = useMemo(() => new Map(steps.map((step) => [step.id, step])), [steps]);

  // What would actually be written, exclusions applied. The verdict reads this, not the proposal:
  // a plan the user has emptied by unticking everything is an empty plan, and should say so.
  const selected = useMemo(
    () => (plan ? selectedPlan(plan, excluded) : undefined),
    [plan, excluded],
  );
  const context = useMemo(() => buildCaptureContext(tasks, steps), [tasks, steps]);
  const closing = useMemo(
    () => (selected ? closedByCascade(selected, context) : []),
    [selected, context],
  );

  const access = useAiAccess();
  // "unreachable" means the check itself failed, not that the answer was no: the controls stay
  // live and the real request produces the real error.
  const accessState: CaptureAccess = access.checking
    ? "checking"
    : access.allowed
    ? "allowed"
    : access.reason === "not-configured"
    ? "not-configured"
    : "not-allowed";
  const accessNow = useRef(accessState);
  accessNow.current = accessState;

  // An outcome leaves the list above the pages only once a screen has had it in view for a
  // moment — and «on screen» means the verdict is saying it, which it does only for an account
  // that may use the screen and once the check of that is over. A different account signing in
  // on this address mounts this page and is taken to the home page at once; the same account
  // coming back reads «Un attimo.» while it is checked again. Removed at once, the outcome went
  // with a page nobody saw.
  useEffect(() => {
    if (!shown || !uid || accessState !== "allowed") return;
    const timer = window.setTimeout(() => captureWrites.settle(uid, shown), OUTCOME_SEEN_MS);
    return () => window.clearTimeout(timer);
  }, [shown, uid, accessState]);

  const verdict = useMemo(
    () =>
      readCapture({
        access: accessState,
        selected,
        written: written ?? undefined,
        questions: interview?.questions.length,
        notesKept: writtenHere && notes.trim() !== "" && notes.trim() === planNotes.trim(),
      }),
    [accessState, selected, written, interview, writtenHere, notes, planNotes],
  );

  const toggle = (key: string) =>
    setExcluded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const patchChange = (changeIndex: number, patch: Partial<CaptureChangeDraft>) =>
    setPlan((current) =>
      current
        ? {
            ...current,
            changes: current.changes.map((change, index) =>
              index === changeIndex ? { ...change, ...patch } : change,
            ),
          }
        : current,
    );

  const patchTask = (taskIndex: number, patch: Partial<CaptureTaskDraft>) =>
    setPlan((current) =>
      current
        ? {
            ...current,
            tasks: current.tasks.map((task, index) =>
              index === taskIndex ? { ...task, ...patch } : task,
            ),
          }
        : current,
    );

  const patchSteps = (
    steps: CaptureStepDraft[],
    stepIndex: number,
    patch: Partial<CaptureStepDraft>,
  ) => steps.map((step, index) => (index === stepIndex ? { ...step, ...patch } : step));

  const patchTaskStep = (
    taskIndex: number,
    stepIndex: number,
    patch: Partial<CaptureStepDraft>,
  ) =>
    setPlan((current) =>
      current
        ? {
            ...current,
            tasks: current.tasks.map((task, index) =>
              index === taskIndex ? { ...task, steps: patchSteps(task.steps, stepIndex, patch) } : task,
            ),
          }
        : current,
    );

  const patchAdditionStep = (
    additionIndex: number,
    stepIndex: number,
    patch: Partial<CaptureStepDraft>,
  ) =>
    setPlan((current) =>
      current
        ? {
            ...current,
            additions: current.additions.map((addition, index) =>
              index === additionIndex
                ? { ...addition, steps: patchSteps(addition.steps, stepIndex, patch) }
                : addition,
            ),
          }
        : current,
    );

  const patchLog = (logIndex: number, patch: Partial<CaptureLogDraft>) =>
    setPlan((current) =>
      current
        ? {
            ...current,
            logs: current.logs.map((log, index) =>
              index === logIndex ? { ...log, ...patch } : log,
            ),
          }
        : current,
    );

  /**
   * Ask for a proposal: once from the notes alone, and once more when there were questions.
   *
   * @param today - The day relative dates resolve against. The second round reuses the first's.
   * @param asked - The questions already put to the person with what they answered. Its presence
   *   is what tells the route this is the second round, and the route then never returns
   *   questions, whatever the model does. One reading asks once; reading the notes again, after
   *   «Torna alle note», is a new reading and may ask again.
   */
  const requestProposal = async (
    sourceNotes: string,
    today: string,
    asked?: InterviewEntry[],
  ) => {
    if (!user || !sourceNotes.trim()) return;
    const startedBy = user.uid;
    const controller = new AbortController();
    inFlight.current = controller;
    setWritten(null);
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new Error(READ_TIMED_OUT));
      }, READ_DEADLINE_MS);
    });
    const ask = async () => {
      // A fresh token every time: the request may be the first in a tab that has been open for
      // hours, and a stale one comes back as an unexplained 401.
      const idToken = await user.getIdToken().catch((error) => {
        if (!sameReader(startedBy)) return null;
        throw error;
      });
      if (!idToken || !sameReader(startedBy) || timedOut) return;
      const response = await fetch("/api/ai/capture", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          notes: sourceNotes.trim(),
          // The day is the caller's, not the server's: "entro venerdì" has to resolve against the
          // calendar the user is looking at.
          today,
          context: buildCapturePayload(tasks, steps, workLogs, worked, focusTaskId),
          ...(asked ? { interview: asked } : {}),
        }),
      }).catch((error) => {
        // Cancelled because the account changed: there is nobody left to tell.
        if (controller.signal.aborted) return null;
        throw error;
      });
      if (!response) return;

      const payload = (await response.json().catch(() => null)) as {
        plan?: unknown;
        note?: unknown;
        questions?: unknown;
        error?: string;
      } | null;
      // The reply belongs to whoever asked. If they are gone, so is it — error included. And one
      // that arrives after the flow has given up on it has already been answered for.
      if (!sameReader(startedBy) || timedOut) return;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Non sono riuscito a leggere le note.");
      }
      // A success that cannot be read is not an empty proposal: shown as one, it would say «Da
      // queste note non esce niente» about a reply nobody saw.
      if (!payload) {
        throw new Error("La risposta è arrivata incompleta. Riprova.");
      }

      // Read again here, like the plan below: what came through the route is somebody else's text
      // until this side has bounded it. And only on the first round — a second set of questions is
      // not something this screen can be made to show.
      const questions = asked ? [] : readQuestions(payload.questions);
      if (questions.length > 0) {
        setInterview({
          note: typeof payload.note === "string" ? payload.note : "",
          notes: sourceNotes,
          today,
          questions,
        });
        setAnswers(questions.map(() => blankAnswer()));
        setPlan(null);
        setExcluded(new Set());
        return;
      }

      // Normalized HERE, against this account's real ids, rather than trusting what came back
      // through the route. See the module comment in src/lib/aiCapture.ts.
      setPlan(normalizeCapturePlan(payload.plan, context, todayKey(now)));
      setPlanNotes(sourceNotes);
      setExcluded(new Set());
      setAnsweredWith(asked && answeredCount(asked) > 0 ? asked : null);
      lastSerial.current += 1;
      setPlanSerial(lastSerial.current);
      // After questions, the button that was pressed is about to disappear with them: the review
      // takes the focus, or a keyboard is left on nothing.
      setFocusReviewSerial(asked ? lastSerial.current : null);
      setInterview(null);
      setAnswers([]);
    };
    await read.run(
      () => Promise.race([ask(), deadline]).finally(() => clearTimeout(timer)),
      "Non sono riuscito a leggere le note.",
    );
  };

  const handleRead = () => {
    // Nothing leaves without the archive, or while something it would contradict is going.
    if (!canAsk || read.pending || write.pending || resuming) return Promise.resolve();
    return requestProposal(notes, todayKey(now));
  };

  const entries = useMemo(
    () => (interview ? buildInterviewEntries(interview.questions, answers) : []),
    [interview, answers],
  );
  const answered = answeredCount(entries);

  /** Go on to the proposal. `skip` sends every question back unanswered, whatever was ticked. */
  const handleContinue = (skip: boolean) => {
    if (!interview || !canAsk || read.pending) return Promise.resolve();
    setSkipping(skip);
    return requestProposal(
      interview.notes,
      interview.today,
      skip ? entries.map((entry) => ({ ...entry, answer: null })) : entries,
    );
  };

  const leaveQuestions = () => {
    setInterview(null);
    setAnswers([]);
    read.clearError();
  };

  const blankTitles = selected ? blankTitleCount(selected) : 0;
  const unreadableDates = selected ? unreadableDateCount(selected) : 0;
  const impossibleDurations = selected ? impossibleDurationCount(selected) : 0;
  const unwritable = selected ? unwritableCount(selected, todayKey(now)) : 0;
  const futureLogs = selected ? futureLogCount(selected, todayKey(now)) : 0;

  const handleWrite = async () => {
    // Not while the notes are being read again: the proposal on screen is about to be replaced,
    // and one written meanwhile would either take the new one down with it or be proposed twice.
    if (read.pending) return;
    if (write.pending || !user || !selected || planIsEmpty(selected)) return;
    if (blankTitles + unwritable + futureLogs + unreadableDates + impossibleDurations > 0) return;
    const startedBy = user.uid;
    const outcome: { value?: CaptureWriteResult } = {};
    // Known above the pages from its first moment: see `createPending`.
    const writing = applyCapturePlan(selected);
    captureWrites.begin(startedBy, writing);
    const done = await write.run(async () => {
      outcome.value = await writing;
    }, "Non sono riuscito a scrivere la proposta.");

    // Taken away only by a screen that shows it to its account: this one, if it is still here and
    // the account still signed in. Whoever pressed the button is looking, so it goes at once —
    // unless the account left and came back meanwhile and is being checked again («Un attimo.»):
    // then it waits its moment like an outcome found waiting (`shown`). Otherwise it stays for
    // the next screen of Cattura that account opens, page or box. A write that threw has no outcome to show.
    if (!done) captureWrites.settle(startedBy, writing);
    else if (write.isMounted() && sameReader(startedBy)) {
      if (accessNow.current === "allowed") captureWrites.settle(startedBy, writing);
      else setShown(writing);
    }
    if (!write.isMounted()) return;
    // Signed out is not gone — see `stillOwner`.
    if (done && outcome.value && stillOwner(startedBy)) {
      setWrittenHere(true);
      setWritten(outcome.value);
      // The proposal is cleared even when part of it failed. Leaving it on screen would invite a
      // second press, and a retry would duplicate everything that did land the first time.
      setPlan(null);
      setExcluded(new Set());
      // Only what is all in the archive: after a partial failure the text is what says what is
      // missing. And only the text it was made from, which can be edited beside a proposal.
      if (emptyNotesWhenWritten && outcome.value.failures.length === 0) {
        setNotes((current) => (current.trim() === planNotes.trim() ? "" : current));
      }
    }
  };

  const discard = () => {
    setPlan(null);
    setExcluded(new Set());
    write.clearError();
  };

  return {
    notes,
    setNotes,
    access: accessState,
    isHydrated,
    canAsk,
    loadError,
    refresh,
    verdict,
    plan,
    planSerial,
    focusReviewSerial,
    selected,
    excluded,
    toggle,
    blankTitles,
    unwritableCount: unwritable,
    futureLogCount: futureLogs,
    unreadableDateCount: unreadableDates,
    impossibleDurationCount: impossibleDurations,
    closedByCascade: closing,
    tasksById,
    stepsById,
    patch: {
      change: patchChange,
      task: patchTask,
      taskStep: patchTaskStep,
      additionStep: patchAdditionStep,
      log: patchLog,
    },
    interview,
    answers,
    setAnswer: (index, answer) =>
      setAnswers((current) =>
        current.map((existing, position) => (position === index ? answer : existing)),
      ),
    answered,
    answeredWith,
    skipping,
    read: {
      pending: read.pending,
      error: read.error,
      run: (options) =>
        void (interview ? handleContinue(options?.skipQuestions === true) : handleRead()),
    },
    write: {
      pending: write.pending,
      slow: slowWrite,
      error: write.error,
      run: () => void handleWrite(),
    },
    resuming,
    written,
    reset: () => (interview ? leaveQuestions() : discard()),
  };
};
