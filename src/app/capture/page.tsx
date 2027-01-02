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
import { useEffect, useRef } from "react";
import AppShell from "../../components/AppShell";
import { GivenAnswers, HELD_BY_ARCHIVE, HELD_NOTES, SLOW_WRITE, UnreadArchive, Unwritten, WhatHolds, canWrite } from "../../components/CaptureParts";
import CaptureQuestions from "../../components/CaptureQuestions";
import CaptureReview from "../../components/CaptureReview";
import Verdict from "../../components/Verdict";
import { Button, ErrorNote, Field, TextArea } from "../../components/controls";
import { useCapture } from "../../hooks/useCapture";
import { useNow } from "../../hooks/useNow";
import { MAX_NOTES_LENGTH } from "../../lib/aiPrompt";
import { formatDayKey, todayKey } from "../../lib/dates";

const CapturePage = () => {
  const flow = useCapture();
  const { interview, plan, selected, written, read, write } = flow;
  const now = useNow();
  const notesField = useRef<HTMLTextAreaElement>(null);

  const review = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (flow.focusReviewSerial === flow.planSerial) review.current?.focus();
  }, [flow.focusReviewSerial, flow.planSerial]);

  const dateline = formatDayKey(todayKey(now), { weekday: "long", day: "numeric", month: "long" });

  return (
    // While the answer is no, the page has no field to take the caret: the shell opens its box then.
    <AppShell
      onCapture={
        flow.access === "allowed" || flow.access === "checking"
          ? () => notesField.current?.focus()
          : undefined
      }
    >
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        {flow.loadError ? (
          <div className="mb-8">
            <UnreadArchive flow={flow} />
          </div>
        ) : null}

        <Verdict verdict={flow.verdict} dateline={dateline} />

        {/*
          An account that cannot use the feature is shown the verdict and nothing else. Rendering a
          disabled textarea under it would still invite someone to type into it; the sentence above
          has already said everything there is to say.
        */}
        {flow.access !== "allowed" ? null : (
        <section data-cs="section" className="mt-10" aria-labelledby="note">
          <h2 id="note" className="cs-label text-ink-muted">
            Le tue note
          </h2>
          <div className="mt-3 max-w-measure">
            <Field
              label="Note da trasformare"
              labelHidden
              hint="Alla Claude API vengono inviati: le note che scrivi qui, le risposte che dai alle domande che può farti prima della proposta, la data di oggi, e — perché possa riconoscere un task e proporre una stima — titolo, stato, identificativo, scadenza, priorità e stima dei tuoi task, con chi o che cosa aspettano; titolo, stato, identificativo e scadenza dei loro step; titolo, tag, giorni di lavoro, ore e stima degli ultimi task chiusi; e i tag che usi già. Le note del work log non vengono inviate. Se scrivi dalla casella Cattura sulla pagina di un task, parte anche quale task è aperto. Niente viene scritto finché non lo confermi."
            >
              {(props) => (
                <TextArea
                  {...props}
                  ref={notesField}
                  rows={10}
                  maxLength={MAX_NOTES_LENGTH}
                  value={flow.notes}
                  disabled={read.pending || write.pending || interview !== null}
                  onChange={(event) => flow.setNotes(event.target.value)}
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
              onClick={() => read.run()}
              pending={read.pending && !interview}
              pendingLabel="Leggo…"
              disabled={
                !flow.canAsk ||
                flow.notes.trim().length === 0 ||
                write.pending ||
                flow.resuming ||
                interview !== null
              }
            >
              Leggi le note
            </Button>
            <span data-numeric className="font-mono text-tiny text-ink-muted">
              {flow.notes.length}/{MAX_NOTES_LENGTH}
            </span>
            {/* Its hours go with the notes, and they wait for the settings: said only to whoever has
                written something, or it would flash at every opening. */}
            {flow.notes.trim() && !flow.isHydrated && !flow.loadError ? (
              <span role="status" className="font-prose text-small text-ink-muted">
                Leggo i tuoi task…
              </span>
            ) : null}
            {flow.notes.trim() && flow.loadError && !read.pending && !interview ? (
              <span role="status" className="font-prose text-small text-ink-muted">
                {HELD_BY_ARCHIVE}
              </span>
            ) : null}
            {flow.notes.trim() && flow.isHydrated && !flow.loadError && !flow.canAsk ? (
              <span role="status" className="font-prose text-small text-ink-muted">
                Aspetto le tue impostazioni: servono per le ore dei task chiusi.
              </span>
            ) : null}
            {flow.resuming ? (
              <span role="status" className="font-prose text-small text-ink-muted">
                Sto ancora scrivendo in archivio la proposta di prima: l'esito arriva qui.
              </span>
            ) : null}
            {/* While this page waits for a write begun elsewhere; the one begun here says it
                beside its own button, below. Never both: it would be read twice. */}
            {write.slow && !write.pending ? (
              <span role="status" className="w-full font-prose text-small text-ink-muted">
                {SLOW_WRITE}
              </span>
            ) : null}
          </div>

          {/*
            A held control says why. With questions open, the notes and their button are held on
            purpose, and the way back to them is named here because it costs the answers given.
          */}
          {interview ? (
            <p className="mt-3 max-w-measure font-prose text-base text-ink-muted">
              {HELD_NOTES}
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

        {interview && flow.access === "allowed" ? (
          <>
            <CaptureQuestions
              note={interview.note}
              questions={interview.questions}
              answers={flow.answers}
              disabled={read.pending}
              onAnswer={flow.setAnswer}
            />

            {read.error ? (
              <div className="mt-6 max-w-measure">
                <ErrorNote>{read.error}</ErrorNote>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Button
                variant="primary"
                onClick={() => read.run()}
                pending={read.pending && !flow.skipping}
                pendingLabel="Preparo la proposta…"
                // Held like «Leggi le note», while what the request carries is still being read. If
                // the read of the archive failed, the note at the top of the screen says so.
                disabled={!flow.canAsk || flow.answered === 0 || read.pending}
              >
                Continua con le risposte
              </Button>
              <Button
                onClick={() => read.run({ skipQuestions: true })}
                pending={read.pending && flow.skipping}
                pendingLabel="Preparo la proposta…"
                disabled={!flow.canAsk || read.pending}
              >
                Salta le domande
              </Button>
              <Button variant="quiet" onClick={flow.reset} disabled={read.pending}>
                Torna alle note
              </Button>
            </div>
            {/* With no answer there is nothing to continue with, and the held button says so; with no
                archive there is no going on either way. */}
            {flow.loadError && !read.pending ? (
              <p role="status" className="mt-3 max-w-measure font-prose text-base text-ink-muted">
                {HELD_BY_ARCHIVE}
              </p>
            ) : flow.answered === 0 ? (
              <p className="mt-3 max-w-measure font-prose text-base text-ink-muted">
                Nessuna risposta ancora: scegline almeno una per continuare, oppure salta le domande
                e la proposta si fa con le sole note.
              </p>
            ) : null}
          </>
        ) : null}

        {written ? <Unwritten failures={written.failures} className="mt-10" /> : null}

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
            <GivenAnswers answers={flow.answeredWith} className="mb-8 mt-12" />
            <CaptureReview
              key={flow.planSerial}
              plan={plan}
              excluded={flow.excluded}
              disabled={write.pending}
              today={todayKey(now)}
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

            {write.error ? (
              <div className="mt-8 max-w-measure">
                <ErrorNote>{write.error}</ErrorNote>
              </div>
            ) : null}

            <WhatHolds flow={flow} className="mt-8" />

            <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-6">
              <Button
                variant="primary"
                onClick={() => write.run()}
                pending={write.pending}
                pendingLabel="Scrivo…"
                disabled={read.pending || !canWrite(flow)}
              >
                Scrivi in archivio
              </Button>
              {/*
                No counter beside these buttons. What the plan amounts to is already the verdict's
                own sentence at the top of the screen, and repeating a figure it has already stated
                is the tile this design refuses.
              */}
              <Button variant="quiet" onClick={flow.reset} disabled={write.pending}>
                Scarta la proposta
              </Button>
              {write.slow && write.pending ? (
                <span role="status" className="w-full font-prose text-small text-ink-muted">
                  {SLOW_WRITE}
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
