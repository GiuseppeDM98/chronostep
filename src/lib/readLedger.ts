/**
 * Which of several reads of the same archive gets to say what is on screen.
 *
 * Reads overlap — the first one of a page load, one after every write, one for «Riprova» — and
 * they do not end in the order they started. Two questions have to be kept apart, and one counter
 * cannot answer both: an archive may be shown when nothing newer has been shown, while an error
 * may be shown, or taken down, only by the newest read that has ended. With one counter a slow
 * first read that succeeds after a newer one failed was thrown away, leaving an empty archive
 * under the error although the data had arrived; with none for the error, an old read that ended
 * late took down the error of a newer one, or raised one over fresh data.
 */

export type ReadLedger = {
  /** The newest read whose archive has been shown. */
  applied: number;
  /** The newest read that has ended at all, well or badly. */
  settled: number;
};

export const emptyLedger: ReadLedger = { applied: 0, settled: 0 };

export type ReadVerdict = {
  ledger: ReadLedger;
  /** Show this read's archive. Never true for a failure. */
  apply: boolean;
  /** Take the error down: this read succeeded and nothing newer has failed. */
  clearError: boolean;
  /** Show this read's error: it failed and nothing newer has ended. */
  setError: boolean;
};

/**
 * @param ledger - What has been shown and settled so far.
 * @param sequence - The number this read took when it started; later reads take higher ones.
 * @param succeeded - Whether it came back with an archive.
 */
export const settleRead = (ledger: ReadLedger, sequence: number, succeeded: boolean): ReadVerdict => {
  const newest = sequence >= ledger.settled;
  const settled = newest ? sequence : ledger.settled;
  if (!succeeded) {
    return { ledger: { ...ledger, settled }, apply: false, clearError: false, setError: newest };
  }
  const apply = sequence >= ledger.applied;
  return {
    ledger: { applied: apply ? sequence : ledger.applied, settled },
    apply,
    clearError: newest,
    setError: false,
  };
};

/**
 * The id of the work log a stopped session is saved under.
 *
 * Derived from the session rather than generated, so that saving the same session twice — a second
 * tab, a reload during «Salvo…», a retry after a save that had in fact gone through — writes one
 * document instead of logging the minutes twice. That the second save carries the same minutes
 * as the first is not this id's doing: it is `stoppedAt`, kept with the session in `useTimer`.
 */
export const sessionLogId = (uid: string, startedAt: string): string =>
  `session_${uid}_${startedAt.replace(/[^0-9A-Za-z]/g, "")}`;
