/**
 * «Storia»: what happened to something, one dated record a row, newest first.
 *
 * A record is never edited. What a person can say about one is that it was a mistake, and take it
 * back: the row stays where it is, quieter, and stops counting in the sentences of the page.
 */
"use client";

import { useMemo, useState } from "react";
import { useAsyncAction } from "../hooks/useAsyncAction";
import { formatDayKey, type DayKey } from "../lib/dates";
import { readChange } from "../lib/verdicts";
import type { Change } from "../lib/types";
import { Runs } from "./Verdict";
import { ErrorNote, TASK_STATUS_LABELS } from "./controls";

type ChangeHistoryProps = {
  /** The records of what the page is about, any order. */
  changes: Change[];
  /** The titles of the steps those records name; a record of the page's own subject needs none. */
  stepTitles?: Map<string, string>;
  today: DayKey;
  /** Leaves the button out; the section stays. */
  isReadOnly: boolean;
  onFlag: (id: string, correction: boolean) => Promise<void>;
};

const ChangeHistory = ({ changes, stepTitles, today, isReadOnly, onFlag }: ChangeHistoryProps) => {
  const flag = useAsyncAction();
  const [flaggedId, setFlaggedId] = useState<string | null>(null);
  const newestFirst = useMemo(
    () => [...changes].sort((a, b) => b.at.localeCompare(a.at)),
    [changes],
  );

  if (newestFirst.length === 0) return null;

  return (
    <section data-cs="section" className="mt-12" aria-labelledby="titolo-storia">
      <div className="border-b border-line pb-3">
        <h2 id="titolo-storia" className="cs-label text-ink-muted">
          Storia
        </h2>
      </div>

      {flag.error ? (
        <div className="mt-4">
          <ErrorNote>{flag.error}</ErrorNote>
        </div>
      ) : null}

      <ul data-cs="rows" className="mt-1">
        {newestFirst.map((change) => {
          const sentence = readChange(change, today, TASK_STATUS_LABELS);
          const stepTitle = change.stepId ? stepTitles?.get(change.stepId) : undefined;
          const action = change.correction ? "Conta di nuovo" : "Era un errore";
          const day = formatDayKey(change.day, { day: "numeric", month: "short", year: "numeric" });
          const isGoing = flag.pending && flaggedId === change.id;
          return (
            <li
              key={change.id}
              // On a phone the date and the button share the first line, as in the work log above.
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-line py-2.5 sm:flex-nowrap"
            >
              <time
                dateTime={change.day}
                data-numeric
                className="shrink-0 font-mono text-tiny text-ink-muted sm:w-24"
              >
                {day}
              </time>
              <p
                className={`order-last min-w-0 basis-full font-prose text-base sm:order-none sm:flex-1 sm:basis-0 ${
                  // The figures of a marked row go quiet with it: they no longer count.
                  change.correction ? "text-ink-muted [&_[data-numeric]]:text-ink-muted" : "text-ink"
                }`}
              >
                <Runs runs={sentence} />
                {stepTitle ? ` · ${stepTitle}` : null}
                {change.reason ? <span className="text-ink-muted">: {change.reason}</span> : null}
                {change.correction ? (
                  // Only a change of status makes a day of work, so only there is there one to lose.
                  <span className="text-tiny text-ink-muted">
                    {change.field === "status"
                      ? " (segnato come errore: non conta come giorno di lavoro)"
                      : " (segnato come errore)"}
                  </span>
                ) : null}
              </p>
              {isReadOnly ? null : (
                <button
                  type="button"
                  // Not `disabled`: that would drop the keyboard focus at every press, in a list
                  // made to be gone through. A press while one is on its way does nothing.
                  aria-disabled={flag.pending || undefined}
                  aria-busy={isGoing || undefined}
                  // Two rows can hold the same sentence: the step and the day tell them apart.
                  aria-label={`${action}: ${[sentence.map((run) => run.text).join(""), stepTitle, day].filter(Boolean).join(", ")}`}
                  onClick={() => {
                    if (flag.pending) return;
                    setFlaggedId(change.id);
                    void flag.run(
                      () => onFlag(change.id, !change.correction),
                      "Non sono riuscito a segnare questa voce.",
                    );
                  }}
                  className="ml-auto shrink-0 cs-control text-tiny text-ink-muted underline underline-offset-4 hover:text-ink aria-disabled:cursor-not-allowed aria-disabled:opacity-50 sm:ml-0"
                >
                  {isGoing ? "Un attimo…" : action}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default ChangeHistory;
