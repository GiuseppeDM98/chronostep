/**
 * Cattura — notes in, a proposal out.
 *
 * The one screen in ChronoStep where something other than the user writes the first draft. It is
 * built as three moments rather than as a chat: you paste, you read what came back and correct it,
 * you write it. There is no conversation to keep and no history to scroll: the notes are the state,
 * with two things beside them — the answers a proposal was made from, and a write of this
 * account's that has not ended yet, which the page waits for wherever it was started.
 *
 * Between the first two moments there may be a fourth, and only when the notes call for it: a few
 * questions, asked once, whose answers go back with the same notes. It is still not a chat — the
 * questions are a form, every one of them can be left alone, and one reading of the notes asks at
 * most once: the reply to the answers is a proposal, or an error that leaves the answers in place.
 *
 * The proposal is never written on arrival. Everything comes back ticked, so when nothing is asked
 * the path is still two clicks, but the button that commits it says what it is about to do first. That
 * matters most for what it changes, a task closed or a deadline moved that were already there, and
 * for the work-log notes, whose duration is counted in the monthly report like any other.
 */
"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import AppShell from "../../components/AppShell";
import CaptureQuestions from "../../components/CaptureQuestions";
import CaptureReview from "../../components/CaptureReview";
import Verdict from "../../components/Verdict";
import { Button, ErrorNote, Field, TextArea } from "../../components/controls";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { useAiAccess } from "../../hooks/useAiAccess";
import { useAuth } from "../../hooks/useAuth";
import { useNow } from "../../hooks/useNow";
import { useTaskStore } from "../../hooks/useTaskStore";
import { useWorked } from "../../hooks/useWorked";
import {
  blankTitleCount,
  futureLogCount,
  buildCaptureContext,
  closedByCascade,
  normalizeCapturePlan,
  planIsEmpty,
  selectedPlan,
  type CaptureChangeDraft,
  type CaptureLogDraft,
  type CapturePlan,
  type CaptureStepDraft,
  type CaptureTaskDraft,
  type CaptureWriteResult,
  impossibleDurationCount,
  unreadableDateCount,
  unwritableCount,
} from "../../lib/aiCapture";
import { createPending } from "../../lib/aiAccess";
import {
  answeredCount,
  blankAnswer,
  buildInterviewEntries,
  readQuestions,
  type CaptureAnswer,
  type CaptureQuestion,
  type InterviewEntry,
} from "../../lib/aiInterview";
import { MAX_NOTES_LENGTH, buildCapturePayload } from "../../lib/aiPrompt";
import { formatDayKey, todayKey } from "../../lib/dates";
import { readCapture, type CaptureAccess } from "../../lib/verdicts";

/** The write each account has going, whichever page started it. See `createPending`. */
const writes = createPending<CaptureWriteResult>();

/**
 * How long the page waits for a proposal before giving up on it. The route stops by itself well
 * before this (8 seconds for the identity check, 50 for Claude, inside Vercel's 60); this is for a
 * connection that dropped without saying so, which used to leave «Leggo…» on and «Scrivi in
 * archivio» off until the browser gave up, minutes later.
 */
const READ_DEADLINE_MS = 75_000;
/** How long an outcome found waiting stays on a page before it counts as shown. */
const OUTCOME_SEEN_MS = 2_000;
/** After this long on a write, the screen says what it may be waiting for. */
const SLOW_WRITE_MS = 20_000;
const READ_TIMED_OUT = "La risposta non è arrivata in tempo. Le note sono ancora qui: riprova.";

const CapturePage = () => {
  const { user } = useAuth();
  const { tasks, steps, workLogs, isHydrated, loadError, refresh, applyCapturePlan } =
    useTaskStore();
  const worked = useWorked();
  const now = useNow();
  // The request carries the archive, and the hours of the closed tasks with it.
  const canAsk = isHydrated && worked.hoursKnown;

  const [notes, setNotes] = useState("");
  const [plan, setPlan] = useState<CapturePlan | null>(null);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [written, setWritten] = useState<CaptureWriteResult | null>(null);
  /** Whether `written` is the outcome of a write this page started, from the notes in its field. */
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

  const read = useAsyncAction();
  const write = useAsyncAction();

  /**
   * Everything on this screen belongs to the account that typed it.
   *
   * The page stays mounted across a sign-out — only what is inside `AppShell` is replaced by the
   * sign-in wall. When a *different* account signs in, `AccountBoundary` mounts the page again
   * from nothing, so nothing here has to be emptied by hand and nothing that ends late can reach
   * the next account. What is left for this page is the same account going out and coming back:
   * its notes, questions and answers stay; a request in flight is cancelled and its reply dropped
   * (`sameReader`), because the token it was asked with is gone; and the outcome of a write still
   * lands (`stillOwner`).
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

  /**
   * A write of this account's started on a page that is gone — the owner went to another page and
   * came back, or another account had the tab meanwhile. This page waits for it: the notes cannot
   * be read again until it ends, and its outcome is shown here as it would have been there.
   */
  const [resuming, setResuming] = useState(false);
  /** The write whose outcome this page is showing, until it has been there long enough. */
  const [shown, setShown] = useState<Promise<CaptureWriteResult> | null>(null);
  useEffect(() => {
    const waiting = uid ? writes.of(uid) : null;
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
        () => writes.settle(uid, waiting),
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
    const left = SLOW_WRITE_MS - (Date.now() - (writes.since(uid) ?? Date.now()));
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

  // An outcome leaves the list above the pages only once a page has had it on screen for a
  // moment — and «on screen» means the verdict is saying it, which it does only for an account
  // that may use the screen and once the check of that is over. A different account signing in
  // on this address mounts this page and is taken to the home page at once; the same account
  // coming back reads «Un attimo.» while it is checked again. Removed at once, the outcome went
  // with a page nobody saw.
  useEffect(() => {
    if (!shown || !uid || accessState !== "allowed") return;
    const timer = window.setTimeout(() => writes.settle(uid, shown), OUTCOME_SEEN_MS);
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
          context: buildCapturePayload(tasks, steps, workLogs, worked),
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
      // that arrives after the page has given up on it has already been answered for.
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
      // After questions, the button that was pressed is about to disappear with them: the review
      // takes the focus, or a keyboard is left on nothing.
      focusReview.current = asked !== undefined;
      setAnsweredWith(asked && answeredCount(asked) > 0 ? asked : null);
      setPlanSerial((current) => current + 1);
      setInterview(null);
      setAnswers([]);
    };
    await read.run(
      () => Promise.race([ask(), deadline]).finally(() => clearTimeout(timer)),
      "Non sono riuscito a leggere le note.",
    );
  };

  const focusReview = useRef(false);
  const review = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusReview.current) return;
    focusReview.current = false;
    review.current?.focus();
  }, [planSerial]);

  const handleRead = () => requestProposal(notes, todayKey(now));

  const entries = useMemo(
    () => (interview ? buildInterviewEntries(interview.questions, answers) : []),
    [interview, answers],
  );
  const answered = answeredCount(entries);

  /** Go on to the proposal. `skip` sends every question back unanswered, whatever was ticked. */
  const handleContinue = (skip: boolean) => {
    if (!interview) return Promise.resolve();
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
    if (!user || !selected || planIsEmpty(selected) || blankTitleCount(selected) > 0) return;
    if (unwritableCount(selected, todayKey(now)) > 0) return;
    const startedBy = user.uid;
    const outcome: { value?: CaptureWriteResult } = {};
    // Known above the page from its first moment: see `createPending`.
    const writing = applyCapturePlan(selected);
    writes.begin(startedBy, writing);
    const done = await write.run(async () => {
      outcome.value = await writing;
    }, "Non sono riuscito a scrivere la proposta.");

    // Taken away only by a page that shows it to its account: this one, if it is still here and
    // the account still signed in. Whoever pressed the button is looking, so it goes at once —
    // unless the account left and came back meanwhile and is being checked again («Un attimo.»):
    // then it waits its moment like an outcome found waiting (`shown`). Otherwise it stays for
    // the next capture page of that account. A write that threw has no outcome to show.
    if (!done) writes.settle(startedBy, writing);
    else if (write.isMounted() && sameReader(startedBy)) {
      if (accessNow.current === "allowed") writes.settle(startedBy, writing);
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
    }
  };

  const discard = () => {
    setPlan(null);
    setExcluded(new Set());
    write.clearError();
  };

  const dateline = formatDayKey(todayKey(now), { weekday: "long", day: "numeric", month: "long" });

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        {loadError ? (
          <div className="mb-8">
            <ErrorNote onRetry={() => void refresh()}>
              Non sono riuscito a leggere i tuoi task, quindi l'AI non saprebbe riconoscere quelli
              che esistono già.
            </ErrorNote>
          </div>
        ) : null}

        <Verdict verdict={verdict} dateline={dateline} />

        {/*
          An account that cannot use the feature is shown the verdict and nothing else. Rendering a
          disabled textarea under it would still invite someone to type into it; the sentence above
          has already said everything there is to say.
        */}
        {accessState !== "allowed" ? null : (
        <section data-cs="section" className="mt-10" aria-labelledby="note">
          <h2 id="note" className="cs-label text-ink-muted">
            Le tue note
          </h2>
          <div className="mt-3 max-w-measure">
            <Field
              label="Note da trasformare"
              labelHidden
              hint="Alla Claude API vengono inviati: le note che scrivi qui, le risposte che dai alle domande che può farti prima della proposta, la data di oggi, e — perché possa riconoscere un task e proporre una stima — titolo, stato, identificativo, scadenza, priorità e stima dei tuoi task, con chi o che cosa aspettano; titolo, stato, identificativo e scadenza dei loro step; titolo, tag, giorni di lavoro, ore e stima degli ultimi task chiusi; e i tag che usi già. Le note del work log non vengono inviate. Niente viene scritto finché non lo confermi."
            >
              {(props) => (
                <TextArea
                  {...props}
                  rows={10}
                  maxLength={MAX_NOTES_LENGTH}
                  value={notes}
                  disabled={read.pending || write.pending || interview !== null}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder={
                    "Preventivo per Rossi entro venerdì: raccogliere i costi dei materiali, chiedere il listino al fornitore, poi scrivere il documento.\nIeri due ore sulla revisione del catalogo."
                  }
                />
              )}
            </Field>
          </div>

          {/*
            The hint above is rendered by Field and wired through aria-describedby; this line is the
            visible one, and it sits beside the action because the count is only interesting while
            you are about to press it.
          */}
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Button
              variant="primary"
              onClick={() => void handleRead()}
              pending={read.pending && !interview}
              pendingLabel="Leggo…"
              disabled={
                !canAsk ||
                notes.trim().length === 0 ||
                write.pending ||
                resuming ||
                interview !== null
              }
            >
              Leggi le note
            </Button>
            <span data-numeric className="font-mono text-tiny text-ink-muted">
              {notes.length}/{MAX_NOTES_LENGTH}
            </span>
            {/* Its hours go with the notes, and they wait for the settings: said only to whoever has
                written something, or it would flash at every opening. */}
            {notes.trim() && isHydrated && !worked.hoursKnown ? (
              <span role="status" className="font-prose text-small text-ink-muted">
                Aspetto le tue impostazioni: servono per le ore dei task chiusi.
              </span>
            ) : null}
            {resuming ? (
              <span role="status" className="font-prose text-small text-ink-muted">
                Sto ancora scrivendo in archivio la proposta di prima: l'esito arriva qui.
              </span>
            ) : null}
            {/* While this page waits for a write begun elsewhere; the one begun here says it
                beside its own button, below. Never both: it would be read twice. */}
            {slowWrite && !write.pending ? (
              <span role="status" className="w-full font-prose text-small text-ink-muted">
                La scrittura non è ancora finita. Se manca la connessione riparte da sola quando
                torna: non chiudere né ricaricare la scheda.
              </span>
            ) : null}
          </div>

          {/*
            A held control says why. With questions open, the notes and their button are held on
            purpose, and the way back to them is named here because it costs the answers given.
          */}
          {interview ? (
            <p className="mt-3 max-w-measure font-prose text-base text-ink-muted">
              Le note restano ferme finché ci sono domande aperte. Per cambiarle usa «Torna alle
              note», qui sotto: chiude le domande e scarta le risposte date.
            </p>
          ) : null}

          {/* While questions are open the error belongs beside their buttons, further down. */}
          {read.error && !interview ? (
            <div className="mt-4 max-w-measure">
              <ErrorNote>{read.error}</ErrorNote>
            </div>
          ) : null}
        </section>
        )}

        {interview && accessState === "allowed" ? (
          <>
            <CaptureQuestions
              note={interview.note}
              questions={interview.questions}
              answers={answers}
              disabled={read.pending}
              onAnswer={(index, answer) =>
                setAnswers((current) =>
                  current.map((existing, position) => (position === index ? answer : existing)),
                )
              }
            />

            {read.error ? (
              <div className="mt-6 max-w-measure">
                <ErrorNote>{read.error}</ErrorNote>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Button
                variant="primary"
                onClick={() => void handleContinue(false)}
                pending={read.pending && !skipping}
                pendingLabel="Preparo la proposta…"
                // Held like «Leggi le note», while what the request carries is still being read. If
                // the read of the archive failed, the note at the top of the screen says so.
                disabled={!canAsk || answered === 0 || read.pending}
              >
                Continua con le risposte
              </Button>
              <Button
                onClick={() => void handleContinue(true)}
                pending={read.pending && skipping}
                pendingLabel="Preparo la proposta…"
                disabled={!canAsk || read.pending}
              >
                Salta le domande
              </Button>
              <Button variant="quiet" onClick={leaveQuestions} disabled={read.pending}>
                Torna alle note
              </Button>
            </div>
            {/* With no answer there is nothing to continue with, and the held button says so. */}
            {answered === 0 ? (
              <p className="mt-3 max-w-measure font-prose text-base text-ink-muted">
                Nessuna risposta ancora: scegline almeno una per continuare, oppure salta le domande
                e la proposta si fa con le sole note.
              </p>
            ) : null}
          </>
        ) : null}

        {written && written.failures.length > 0 ? (
          <section data-cs="section" className="mt-10" aria-labelledby="non-scritto">
            <h2
              id="non-scritto"
              className="cs-label text-ink-muted"
            >
              Non è stato scritto
            </h2>
            <ul data-cs="rows" className="mt-3 border-t border-line">
              {/* By position: two steps of the same name fail with the same sentence. */}
              {written.failures.map((failure, index) => (
                <li key={index} className="border-b border-line py-3">
                  <p className="max-w-measure font-prose text-base text-ink [overflow-wrap:anywhere]">{failure}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {written && written.failures.length === 0 ? (
          <p className="mt-6 cs-control text-tiny text-ink-muted">
            <Link href="/tasks" className="underline underline-offset-4">
              Vai ai task →
            </Link>
          </p>
        ) : null}

        {plan && selected ? (
          <>
            <div ref={review} tabIndex={-1} className="focus:outline-none">
            {answeredWith ? (
              <section aria-label="Le tue risposte" className="mb-8 mt-12 max-w-prose">
                <h2 className="cs-control text-tiny uppercase tracking-wider text-ink-muted">
                  Le tue risposte
                </h2>
                <dl className="mt-3 space-y-2 font-prose text-small">
                  {answeredWith.map((entry) => (
                    <div key={entry.question}>
                      <dt className="text-ink-muted">{entry.question}</dt>
                      <dd>{entry.answer ?? "— lasciata senza risposta"}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}
            <CaptureReview
              key={planSerial}
              plan={plan}
              excluded={excluded}
              disabled={write.pending}
              today={todayKey(now)}
              written={selected}
              closing={closing}
              tasksById={tasksById}
              stepsById={stepsById}
              onToggle={toggle}
              onChangeChange={patchChange}
              onTaskChange={patchTask}
              onTaskStepChange={patchTaskStep}
              onAdditionStepChange={patchAdditionStep}
              onLogChange={patchLog}
            />
            </div>

            {write.error ? (
              <div className="mt-8 max-w-measure">
                <ErrorNote>{write.error}</ErrorNote>
              </div>
            ) : null}

            {/*
              A blank title cannot be written — firestore.rules refuse it — and the refusal would
              arrive only after the rest of the plan had already landed and this screen had been
              cleared. Saying so here, with the button held, is the difference between a rule and an
              apology.
            */}
            {blankTitles > 0 ? (
              <p role="status" className="mt-8 max-w-measure font-prose text-base text-bad">
                {blankTitles === 1
                  ? "Una riga è rimasta senza titolo. Riempila, oppure toglile la spunta: senza titolo non si può scrivere."
                  : `${blankTitles} righe sono rimaste senza titolo. Riempile, oppure toglile la spunta: senza titolo non si possono scrivere.`}
              </p>
            ) : null}

            {unwritable > 0 ? (
              <p role="status" className="mt-8 max-w-measure font-prose text-base text-bad">
                {unwritable === 1
                  ? "Un campo non si può scrivere così: correggilo, oppure togli la spunta alla sua riga."
                  : `${unwritable} campi non si possono scrivere così: correggili, oppure togli la spunta alle loro righe.`}
              </p>
            ) : null}

            {futureLogs > 0 ? (
              <p role="status" className="mt-8 max-w-measure font-prose text-base text-bad">
                {futureLogs === 1
                  ? "Una nota porta una data che non è ancora arrivata. Correggila, oppure togli la spunta alla nota."
                  : `${futureLogs} note portano una data che non è ancora arrivata. Correggile, oppure togli la spunta alle note.`}
              </p>
            ) : null}

            {unreadableDates > 0 ? (
              <p role="status" className="mt-8 max-w-measure font-prose text-base text-bad">
                {unreadableDates === 1
                  ? "Una data ha un anno che non torna, come 26 al posto di 2026. Correggila, oppure togli la spunta alla sua riga."
                  : `${unreadableDates} date hanno un anno che non torna, come 26 al posto di 2026. Correggile, oppure togli la spunta alle loro righe.`}
              </p>
            ) : null}

            {impossibleDurations > 0 ? (
              <p role="status" className="mt-8 max-w-measure font-prose text-base text-bad">
                {impossibleDurations === 1
                  ? "Una nota ha una durata che non si può scrivere: va da 1 minuto a 720, cioè 12 ore. Correggila, oppure togli la spunta alla nota."
                  : `${impossibleDurations} note hanno una durata che non si può scrivere: va da 1 minuto a 720, cioè 12 ore. Correggile, oppure togli la spunta alle note.`}
              </p>
            ) : null}

            <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-6">
              <Button
                variant="primary"
                onClick={() => void handleWrite()}
                pending={write.pending}
                pendingLabel="Scrivo…"
                disabled={read.pending || planIsEmpty(selected) || blankTitles > 0 || unwritable > 0 || futureLogs > 0 || unreadableDates > 0 || impossibleDurations > 0}
              >
                Scrivi in archivio
              </Button>
              {/*
                No counter beside these buttons. What the plan amounts to is already the verdict's
                own sentence at the top of the screen, and repeating a figure it has already stated
                is the tile this design refuses.
              */}
              <Button variant="quiet" onClick={discard} disabled={write.pending}>
                Scarta la proposta
              </Button>
              {slowWrite && write.pending ? (
                <span role="status" className="w-full font-prose text-small text-ink-muted">
                  La scrittura non è ancora finita. Se manca la connessione riparte da sola quando
                  torna: non chiudere né ricaricare la scheda.
                </span>
              ) : null}
            </div>
          </>
        ) : null}
      </main>
    </AppShell>
  );
};

export default CapturePage;
