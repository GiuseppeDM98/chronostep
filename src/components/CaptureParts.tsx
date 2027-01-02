/**
 * What the page of Cattura and its box say with the same words.
 *
 * A reason the write is held, or a row that was not written, must not read one way on one screen and
 * another way on the other. Only the margins are the caller's.
 */
import { ErrorNote } from "./controls";
import { planIsEmpty } from "../lib/aiCapture";
import type { InterviewEntry } from "../lib/aiInterview";
import type { CaptureFlow } from "../hooks/useCapture";

/** Said after twenty seconds of a write: see `write.slow`. */
export const SLOW_WRITE =
  "La scrittura non è ancora finita. Se manca la connessione riparte da sola quando torna: non chiudere né ricaricare la scheda.";

/**
 * The archive could not be read. Nothing is sent without it, and the note says so, because the button
 * it holds may be out of view; not while a reading is on its way, which left before the archive
 * failed, nor to an account without the AI, that sends nothing anyway.
 */
export const UnreadArchive = ({ flow }: { flow: CaptureFlow }) => (
  <ErrorNote onRetry={() => void flow.refresh()}>
    {flow.access === "allowed" && !flow.read.pending
      ? "Non sono riuscito a leggere i tuoi task. Senza, l'AI non riconoscerebbe quelli che esistono già: finché non li leggo non le mando niente."
      : "Non sono riuscito a leggere i tuoi task."}
  </ErrorNote>
);

/** Beside a button held by it: the note may be out of view above. */
export const HELD_BY_ARCHIVE = "Prima vanno letti i tuoi task: «Riprova» è in alto.";

/** Under the notes while questions are open: a held control says why, and what going back costs. */
export const HELD_NOTES =
  "Le note restano ferme finché ci sono domande aperte. Per cambiarle usa «Torna alle note», qui sotto: chiude le domande e scarta le risposte date.";

/** Whether the proposal as it stands can go to the archive. What it says no to, `WhatHolds` explains. */
export const canWrite = (flow: CaptureFlow): boolean =>
  flow.selected !== undefined &&
  !planIsEmpty(flow.selected) &&
  flow.blankTitles === 0 &&
  flow.unwritableCount === 0 &&
  flow.futureLogCount === 0 &&
  flow.unreadableDateCount === 0 &&
  flow.impossibleDurationCount === 0;

/**
 * Why «Scrivi in archivio» is off, a sentence for each reason.
 *
 * A blank title cannot be written — firestore.rules refuse it — and the refusal would arrive only
 * after the rest of the plan had already landed and the screen had been cleared. Saying so here,
 * with the button held, is the difference between a rule and an apology.
 */
export const WhatHolds = ({ flow, className }: { flow: CaptureFlow; className: string }) => {
  const reasons: Array<[count: number, one: string, many: string]> = [
    [
      flow.blankTitles,
      "Una riga è rimasta senza titolo. Riempila, oppure toglile la spunta: senza titolo non si può scrivere.",
      `${flow.blankTitles} righe sono rimaste senza titolo. Riempile, oppure toglile la spunta: senza titolo non si possono scrivere.`,
    ],
    [
      flow.unwritableCount,
      "Un campo non si può scrivere così: correggilo, oppure togli la spunta alla sua riga.",
      `${flow.unwritableCount} campi non si possono scrivere così: correggili, oppure togli la spunta alle loro righe.`,
    ],
    [
      flow.futureLogCount,
      "Una nota porta una data che non è ancora arrivata. Correggila, oppure togli la spunta alla nota.",
      `${flow.futureLogCount} note portano una data che non è ancora arrivata. Correggile, oppure togli la spunta alle note.`,
    ],
    [
      flow.unreadableDateCount,
      "Una data ha un anno che non torna, come 26 al posto di 2026. Correggila, oppure togli la spunta alla sua riga.",
      `${flow.unreadableDateCount} date hanno un anno che non torna, come 26 al posto di 2026. Correggile, oppure togli la spunta alle loro righe.`,
    ],
    [
      flow.impossibleDurationCount,
      "Una nota ha una durata che non si può scrivere: va da 1 minuto a 720, cioè 12 ore. Correggila, oppure togli la spunta alla nota.",
      `${flow.impossibleDurationCount} note hanno una durata che non si può scrivere: va da 1 minuto a 720, cioè 12 ore. Correggile, oppure togli la spunta alle note.`,
    ],
  ];
  return (
    <>
      {reasons.map(([count, one, many], index) =>
        count > 0 ? (
          <p key={index} role="status" className={`max-w-measure font-prose text-base text-bad ${className}`}>
            {count === 1 ? one : many}
          </p>
        ) : null,
      )}
    </>
  );
};

/** The questions a proposal was made from, readable beside it. Nothing when there were none. */
export const GivenAnswers = ({
  answers,
  className,
}: {
  answers: InterviewEntry[] | null;
  className: string;
}) =>
  answers ? (
    <section aria-label="Le tue risposte" className={`max-w-prose ${className}`}>
      <h2 className="cs-control text-tiny uppercase tracking-wider text-ink-muted">
        Le tue risposte
      </h2>
      <dl className="mt-3 space-y-2 font-prose text-small">
        {answers.map((entry) => (
          <div key={entry.question}>
            <dt className="text-ink-muted">{entry.question}</dt>
            <dd>{entry.answer ?? "— lasciata senza risposta"}</dd>
          </div>
        ))}
      </dl>
    </section>
  ) : null;

/** What of a proposal did not land, by name. Nothing when everything did. */
export const Unwritten = ({ failures, className }: { failures: string[]; className: string }) =>
  failures.length > 0 ? (
    <section data-cs="section" className={className} aria-labelledby="non-scritto">
      <h2 id="non-scritto" className="cs-label text-ink-muted">
        Non è stato scritto
      </h2>
      <ul data-cs="rows" className="mt-3 border-t border-line">
        {/* By position: two steps of the same name fail with the same sentence. */}
        {failures.map((failure, index) => (
          <li key={index} className="border-b border-line py-3">
            <p className="max-w-measure font-prose text-base text-ink [overflow-wrap:anywhere]">{failure}</p>
          </li>
        ))}
      </ul>
    </section>
  ) : null;
