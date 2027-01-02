/**
 * Cattura, from anywhere: one field over whatever screen is open.
 *
 * A typed line does one of two things. It finds a task or a step by its title and opens it, in the
 * browser, with no AI involved; or it goes to the AI and comes back as the same reviewable proposal
 * as on the page, drawn by the same components. The flow is `useCapture`; what is decided here is
 * only what a dialog adds: what Enter means in the field, and where the focus goes at each step.
 *
 * Closing it loses everything but a write in progress: a text worth keeping is written on the page.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { useCapture } from "../hooks/useCapture";
import { useNow } from "../hooks/useNow";
import { useTaskStore } from "../hooks/useTaskStore";
import { MAX_NOTES_LENGTH } from "../lib/aiPrompt";
import { planIsEmpty } from "../lib/aiCapture";
import { todayKey } from "../lib/dates";
import { MAX_HITS, isSearchable, searchJobs, type SearchHit } from "../lib/search";
import { GivenAnswers, HELD_BY_ARCHIVE, HELD_NOTES, SLOW_WRITE, UnreadArchive, Unwritten, WhatHolds, canWrite } from "./CaptureParts";
import CaptureQuestions from "./CaptureQuestions";
import CaptureReview from "./CaptureReview";
import Dialog from "./Dialog";
import Verdict from "./Verdict";
import { Button, ErrorNote, Field, StatusChip, TextArea } from "./controls";

/**
 * How long something new stays on screen before a key or a click can answer it. An Enter meant for
 * the line, pressed while it was being read, must not confirm what nobody has seen yet.
 */
const UNREAD_MS = 500;

/** Nothing is highlighted: Enter belongs to the line, not to a result. */
const NO_RESULT = -1;

/** Lines the field grows to: beyond them it scrolls. */
const FIELD_MAX_LINES = 6;

// ─── The results ─────────────────────────────────────────────────────────────

type ResultsProps = {
  id: string;
  hits: SearchHit[];
  highlighted: number;
  onOpen: (hit: SearchHit) => void;
};

/** A task and a step could share an id: they are two collections. */
const hitId = (hit: SearchHit) => (hit.kind === "step" ? `step-${hit.step.id}` : `task-${hit.task.id}`);

const optionId = (listId: string, index: number) => `${listId}-${index}`;

/**
 * The tasks and steps found. The focus never comes here: the field keeps it and names the
 * highlighted row (`aria-activedescendant`), so typing goes on refining the search.
 */
const Results = ({ id, hits, highlighted, onOpen }: ResultsProps) => {
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    row.current?.scrollIntoView({ block: "nearest" });
  }, [highlighted]);
  return (
    <div className="mt-5">
      <p id={`${id}-label`} className="cs-label text-ink-muted">
        Apri
      </p>
      <ul
        id={id}
        role="listbox"
        aria-labelledby={`${id}-label`}
        data-cs="rows"
        className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 border-t border-line"
      >
        {hits.map((hit, index) => {
          const active = index === highlighted;
          const item = hit.kind === "step" ? hit.step : hit.task;
          return (
            <li
              key={hitId(hit)}
              id={optionId(id, index)}
              ref={active ? row : undefined}
              role="option"
              aria-selected={active}
              onClick={() => onOpen(hit)}
              className={`col-span-full grid cursor-pointer grid-cols-subgrid items-baseline border-b border-line px-2 py-2.5 transition-colors hover:bg-sunken ${
                active ? "bg-sunken outline outline-2 -outline-offset-2 outline-focus" : ""
              }`}
            >
              <StatusChip status={item.status} />
              <span className="min-w-0 font-prose text-base text-ink">
                {item.title}
                {hit.kind === "step" ? <span className="text-ink-muted"> · {hit.task.title}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/** What a reader of the screen hears of the list. Six is where the search stops, not what it found. */
const countResults = (count: number) =>
  count === 1 ? "1 risultato." : count === MAX_HITS ? `I primi ${count} risultati.` : `${count} risultati.`;

// ─── The box ─────────────────────────────────────────────────────────────────

type CaptureBoxProps = {
  onClose: () => void;
  /** The task open on the screen behind, which «questo» then means. */
  focusTaskId?: string;
};

const CaptureBox = ({ onClose, focusTaskId }: CaptureBoxProps) => {
  const router = useRouter();
  const today = todayKey(useNow());
  const { tasks, steps } = useTaskStore();
  const flow = useCapture({ focusTaskId, emptyNotesWhenWritten: true });
  const { notes, interview, plan, selected, written, read, write, resuming } = flow;

  const field = useRef<HTMLTextAreaElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const reply = useRef<HTMLDivElement>(null);
  const review = useRef<HTMLDivElement>(null);
  const questions = useRef<HTMLDivElement>(null);
  const listId = useId();
  const noteId = useId();
  const replyId = useId();

  const isAllowed = flow.access === "allowed";
  const hasText = notes.trim() !== "";
  const isReplying = interview !== null || plan !== null;
  const canSend =
    isAllowed && flow.canAsk && hasText && !interview && !read.pending && !write.pending && !resuming;
  const isWritable = canWrite(flow);

  // ── The search ─────────────────────────────────────────────────────────────

  // Kept by what it names and not by its place: a re-read of the archive can move the results.
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const hits = useMemo(() => searchJobs(notes, tasks, steps), [notes, tasks, steps]);
  const highlighted = hits.findIndex((hit) => hitId(hit) === highlightedId);
  const showsResults = hits.length > 0 && !read.pending && !isReplying;
  // In a text of several lines the arrows are the caret's.
  const canChoose = showsResults && !notes.includes("\n");
  useEffect(() => {
    if (!showsResults) setHighlightedId(null);
  }, [showsResults]);
  const openHit = (hit: SearchHit) => {
    onClose();
    router.push(`/tasks/${hit.task.id}`);
  };

  // ── The field ──────────────────────────────────────────────────────────────

  // As tall as what it holds. Measured again when the window changes width, which wraps the lines anew.
  useLayoutEffect(() => {
    const fit = () => {
      const element = field.current;
      if (!element) return;
      const style = getComputedStyle(element);
      // The scroll height counts the padding and leaves the border out.
      const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const most = FIELD_MAX_LINES * parseFloat(style.lineHeight) + padding + border;
      element.style.height = "auto";
      const wanted = element.scrollHeight + border;
      element.style.height = `${Math.min(wanted, most)}px`;
      element.style.overflowY = wanted > most ? "auto" : "hidden";
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [notes]);

  const handleFieldKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Cancelled by the dialog already, or a keyboard that composes a letter out of several keys.
    // Safari ends the composition before its Enter, and tells it only by the code 229.
    if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
    const { key, shiftKey, altKey, ctrlKey, metaKey } = event;
    if (key === "Enter" && !shiftKey) {
      event.preventDefault();
      // Here the unit is a line, so Enter sends it; on the page it is a pasted text, and breaks the line.
      // Held down it is one Enter, and the first has been answered.
      if (event.repeat) return;
      if (showsResults && hits[highlighted]) openHit(hits[highlighted]);
      else if (canSend) read.run();
      return;
    }
    if (!canChoose || shiftKey || altKey || ctrlKey || metaKey) return;
    if (key === "ArrowDown") {
      event.preventDefault();
      setHighlightedId(hitId(hits[Math.min(highlighted + 1, hits.length - 1)]));
    } else if (key === "ArrowUp" && highlighted !== NO_RESULT) {
      event.preventDefault();
      setHighlightedId(highlighted === 0 ? null : hitId(hits[highlighted - 1]));
    }
  };

  // ── Where the focus goes ───────────────────────────────────────────────────

  // Once per proposal, and only when the read is over: it arrives while the read is still pending,
  // and a button that is off takes no focus. Left in the field, Enter would read again: so an empty
  // proposal gives it to the way back, and one held by something to correct to the review itself,
  // where Enter does nothing, because going back would throw it away.
  const focusedSerial = useRef(0);
  const shownAt = useRef(Number.NEGATIVE_INFINITY);
  useEffect(() => {
    if (!plan || !selected || read.pending || focusedSerial.current === flow.planSerial) return;
    focusedSerial.current = flow.planSerial;
    shownAt.current = performance.now();
    if (isWritable) confirm.current?.focus();
    else if (planIsEmpty(selected)) back.current?.focus();
    else review.current?.focus({ preventScroll: true });
    // The questions may have been scrolled to their end, and the body keeps its place.
    reply.current?.scrollIntoView({ block: "nearest" });
  }, [plan, selected, read.pending, flow.planSerial, isWritable]);

  const isUnread = () => performance.now() - shownAt.current < UNREAD_MS;
  const spaceBeganHere = useRef(false);
  const heldSpace = useRef(false);
  const holdUnreadKeys = (event: KeyboardEvent) => {
    const { key } = event;
    if (key === "Enter" || key === " ") {
      const isHeld = event.repeat || isUnread();
      // A Space pressed here on purpose and let go late still counts, when it comes up; one that was
      // already down when the button took the focus does not.
      if (!event.repeat) spaceBeganHere.current = key === " " && !isUnread();
      heldSpace.current = key === " " && !spaceBeganHere.current;
      if (isHeld) event.preventDefault();
    } else if (key.length === 1 && !event.metaKey && !event.ctrlKey) {
      // Whoever is still typing the sentence has not seen that it was answered, and the next space
      // would press the button: the wait starts again at every letter.
      shownAt.current = performance.now();
    }
  };
  // Some browsers press a button when Space comes up, whatever became of the key going down.
  const holdUnreadSpace = (event: KeyboardEvent) => {
    if (event.key !== " ") return;
    if (heldSpace.current) event.preventDefault();
    heldSpace.current = false;
    spaceBeganHere.current = false;
  };
  // After «Continua a modificare»: a second Enter meant for that button must not press this one.
  const restartWait = () => {
    shownAt.current = performance.now();
  };
  // The buttons of one moment stand where those of the moment before stood.
  const holdUnreadClicks = (event: MouseEvent) => {
    if (!isUnread()) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const isAsking = interview !== null;
  useEffect(() => {
    if (!isAsking) return;
    shownAt.current = performance.now();
    // On a phone the questions begin below the fold, and nothing says that there is more. Only as far
    // as the first answer: further, and the sentence they are about would go out of view for it.
    questions.current?.querySelector("li label")?.scrollIntoView({ block: "nearest" });
  }, [isAsking]);

  // The outcome of a write confirmed here takes the focus of the button that confirmed it. The one of
  // a write found going does not: whoever is typing meanwhile has not asked for it.
  const wroteHere = useRef(false);
  useEffect(() => {
    if (write.pending) wroteHere.current = true;
    else if (write.error) {
      wroteHere.current = false;
      confirm.current?.focus();
    }
  }, [write.pending, write.error]);
  useEffect(() => {
    if (!written || !wroteHere.current) return;
    wroteHere.current = false;
    shownAt.current = performance.now();
    close.current?.focus();
    reply.current?.scrollIntoView({ block: "nearest" });
  }, [written]);

  const goBack = () => {
    flow.reset();
    field.current?.focus();
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  const renderActions = (requestClose: () => void) => {
    // Keyed: without it the button of one moment would become, as the same element, that of the
    // next, and a focus remembered on «Continua con le risposte» would come back on «Torna alla frase».
    if (interview) {
      return (
        <Fragment key="questions">
          {read.error ? (
            <div className="w-full">
              <ErrorNote>{read.error}</ErrorNote>
            </div>
          ) : null}
          {flow.loadError && !read.pending ? (
            <p role="status" className="w-full font-prose text-base text-ink-muted">
              {HELD_BY_ARCHIVE}
            </p>
          ) : flow.answered === 0 ? (
            <p className="w-full font-prose text-base text-ink-muted">
              Nessuna risposta ancora: scegline almeno una per continuare, oppure salta le domande e la
              proposta si fa con le sole note.
            </p>
          ) : null}
          <Button variant="quiet" onClick={goBack} disabled={read.pending}>
            Torna alle note
          </Button>
          <Button
            onClick={() => read.run({ skipQuestions: true })}
            pending={read.pending && flow.skipping}
            pendingLabel="Preparo la proposta…"
            disabled={!flow.canAsk || read.pending}
          >
            Salta le domande
          </Button>
          <Button
            variant="primary"
            onClick={() => read.run()}
            pending={read.pending && !flow.skipping}
            pendingLabel="Preparo la proposta…"
            disabled={!flow.canAsk || flow.answered === 0 || read.pending}
          >
            Continua con le risposte
          </Button>
        </Fragment>
      );
    }
    if (plan) {
      return (
        <Fragment key="proposal">
          <WhatHolds flow={flow} className="w-full" />
          {write.error ? (
            <div className="w-full">
              <ErrorNote>{write.error}</ErrorNote>
            </div>
          ) : null}
          {write.slow ? (
            <p role="status" className="w-full font-prose text-small text-ink-muted">
              {SLOW_WRITE}
            </p>
          ) : null}
          {read.pending ? (
            <p role="status" className="cs-control text-tiny text-ink-muted">
              Leggo…
            </p>
          ) : null}
          <Button
            ref={back}
            variant="quiet"
            onClick={goBack}
            disabled={write.pending || read.pending}
            aria-describedby={replyId}
          >
            Torna alla frase
          </Button>
          <Button
            ref={confirm}
            variant="primary"
            onClick={write.run}
            pending={write.pending}
            pendingLabel="Scrivo…"
            disabled={read.pending || !isWritable}
            aria-describedby={replyId}
          >
            Scrivi in archivio
          </Button>
        </Fragment>
      );
    }
    return (
      <Fragment key="line">
        {write.slow ? (
          <p role="status" className="w-full font-prose text-small text-ink-muted">
            {SLOW_WRITE}
          </p>
        ) : null}
        {isAllowed && hasText && flow.loadError && !read.pending ? (
          <p role="status" className="mr-auto font-prose text-base text-ink-muted">
            {HELD_BY_ARCHIVE}
          </p>
        ) : null}
        {isAllowed ? null : (
          <p role="status" className="mr-auto font-prose text-base text-ink-muted">
            {flow.access === "checking"
              ? "Sto controllando se questo account può usare l'AI."
              : flow.verdict.headline}
          </p>
        )}
        {resuming ? (
          <p role="status" className="mr-auto font-prose text-base text-ink-muted">
            Sto ancora scrivendo quello di prima.
          </p>
        ) : null}
        {written ? (
          <Button ref={close} onClick={requestClose} aria-describedby={replyId}>
            Chiudi
          </Button>
        ) : null}
        {isAllowed && (!written || hasText) ? (
          <Button
            variant="primary"
            onClick={() => read.run()}
            pending={read.pending}
            pendingLabel="Leggo…"
            disabled={!canSend}
          >
            Leggi
          </Button>
        ) : null}
      </Fragment>
    );
  };

  const renderFooter = (requestClose: () => void) => (
    // `data-sends`: what the dialog holds back while it asks whether to discard.
    <div
      data-sends
      className="contents"
      onKeyDownCapture={holdUnreadKeys}
      onKeyUpCapture={holdUnreadSpace}
      onClickCapture={holdUnreadClicks}
    >
      {renderActions(requestClose)}
    </div>
  );

  const showsNote = isAllowed && !isReplying;

  return (
    <Dialog
      open
      title="Cattura"
      initialFocusRef={field}
      onFocusReturned={restartWait}
      // A write under way is not lost by closing, and neither is a line: it was typed a moment ago.
      hasUnsavedChanges={(plan !== null || flow.answered > 0) && !write.pending}
      onClose={onClose}
      footer={renderFooter}
    >
      <Field label="Che cosa è successo, o che cosa cerchi" labelHidden>
        {(props) => (
          <TextArea
            {...props}
            ref={field}
            data-sends
            rows={1}
            maxLength={MAX_NOTES_LENGTH}
            value={notes}
            // Never `disabled`, which would drop the focus: after an error the caret is still here.
            readOnly={read.pending || write.pending || interview !== null}
            onChange={(event) => {
              flow.setNotes(event.target.value);
              setHighlightedId(null);
            }}
            onKeyDown={handleFieldKey}
            enterKeyHint="send"
            placeholder="Scrivi che cosa è successo, o cerca un task"
            aria-autocomplete="list"
            aria-controls={showsResults ? listId : undefined}
            aria-activedescendant={
              showsResults && hits[highlighted] ? optionId(listId, highlighted) : undefined
            }
            aria-describedby={showsNote || interview ? noteId : undefined}
            className="block read-only:text-ink-muted max-sm:placeholder:text-small"
            style={{ resize: "none" }}
          />
        )}
      </Field>

      {showsNote ? (
        <div id={noteId} className="mt-2">
          <p className="hidden cs-control text-tiny text-ink-muted sm:block">
            {highlighted === NO_RESULT ? "Invio per leggere" : "Invio per aprire"} · Maiusc+Invio per andare a capo
            {canChoose ? " · Freccia giù per scegliere" : null}
          </p>
          {/* The link opens in its own tab: here it would close the box, and lose the line of who only asks. */}
          <p className="mt-1 font-prose text-tiny text-ink-muted">
            La frase e l&apos;elenco dei tuoi task vanno alla Claude API.{" "}
            <Link href="/capture" target="_blank" className="underline underline-offset-4 hover:text-ink">
              Che cosa viene inviato
              <span className="sr-only"> (si apre in un&apos;altra scheda)</span>
            </Link>
          </p>
        </div>
      ) : null}

      {interview ? (
        <p id={noteId} className="mt-2 font-prose text-tiny text-ink-muted">
          {HELD_NOTES}
        </p>
      ) : null}
      {/* A text pasted too long is cut by the field, and six lines do not show where. */}
      {notes.length >= MAX_NOTES_LENGTH ? (
        <p role="status" className="mt-2 font-prose text-tiny text-ink-muted">
          Il campo tiene al massimo{" "}
          <span data-numeric className="font-mono">
            {MAX_NOTES_LENGTH}
          </span>{" "}
          caratteri: se il testo era più lungo, la fine non c&apos;è.
        </p>
      ) : null}

      {read.error && !interview ? (
        <div className="mt-4">
          <ErrorNote>{read.error}</ErrorNote>
        </div>
      ) : null}

      {flow.loadError ? (
        <div className="mt-4">
          <UnreadArchive flow={flow} />
        </div>
      ) : !flow.isHydrated ? (
        <p role="status" className="mt-4 font-prose text-base text-ink-muted">
          Leggo i tuoi task…
        </p>
      ) : null}
      {isAllowed && hasText && flow.isHydrated && !flow.loadError && !flow.canAsk ? (
        <p role="status" className="mt-4 font-prose text-small text-ink-muted">
          Aspetto le tue impostazioni: servono per le ore dei task chiusi.
        </p>
      ) : null}

      {/* Always there, or a reader of the screen would not hear its first words. */}
      <p role="status" className="sr-only">
        {showsResults ? countResults(hits.length) : ""}
        {canChoose ? " Freccia giù per scegliere." : ""}
      </p>
      {showsResults ? (
        <Results id={listId} hits={hits} highlighted={highlighted} onOpen={openHit} />
      ) : null}
      {/* Only where there is no AI: elsewhere a line that finds nothing is a sentence to send. */}
      {(flow.access === "not-allowed" || flow.access === "not-configured") &&
      flow.isHydrated &&
      !flow.loadError &&
      isSearchable(notes) &&
      hits.length === 0 ? (
        <p role="status" className="mt-4 font-prose text-base text-ink-muted">
          Nessun task con queste parole.
        </p>
      ) : null}

      {isAllowed && (isReplying || written) ? (
        <div ref={reply} id={replyId} className="mt-6">
          <Verdict verdict={flow.verdict} headingAs="p" />
        </div>
      ) : null}

      {interview ? (
        <div ref={questions}>
          <CaptureQuestions
            note={interview.note}
            questions={interview.questions}
            answers={flow.answers}
            disabled={read.pending}
            onAnswer={flow.setAnswer}
          />
        </div>
      ) : null}

      {written ? <Unwritten failures={written.failures} className="mt-8" /> : null}

      {plan && selected ? (
        <div
          ref={review}
          role="group"
          data-returns
          aria-labelledby={replyId}
          tabIndex={-1}
          className="focus:outline-none"
        >
          <GivenAnswers answers={flow.answeredWith} className="mt-8" />
          <CaptureReview
            key={flow.planSerial}
            plan={plan}
            excluded={flow.excluded}
            disabled={write.pending}
            narrow
            today={today}
            written={selected}
            closing={flow.closedByCascade}
            tasksById={flow.tasksById}
            stepsById={flow.stepsById}
            onToggle={flow.toggle}
            onChangeChange={flow.patch.change}
            onTaskChange={flow.patch.task}
            onTaskStepChange={flow.patch.taskStep}
            onAdditionStepChange={flow.patch.additionStep}
            onLogChange={flow.patch.log}
          />
        </div>
      ) : null}
    </Dialog>
  );
};

export default CaptureBox;
