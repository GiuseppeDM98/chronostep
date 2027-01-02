/**
 * What a page says in place of its verdict when the archive was never read.
 *
 * With nothing read the store is empty, and every verdict of an empty store is a sentence about an
 * account with no work in it: «Non c'è ancora niente qui», «Questo task non c'è più». A page that
 * asks `isArchiveUnread` first shows this instead, and no figure, filter or button that stands on
 * data it does not have. An archive read before, whose re-read failed, is another case: the page
 * stays, with a note that says it may be old.
 */
"use client";

import type { ReactNode } from "react";
import { useAsyncAction } from "../hooks/useAsyncAction";
import { useTaskStore } from "../hooks/useTaskStore";
import { ARCHIVE_UNREAD } from "../lib/verdicts";
import Verdict from "./Verdict";
import { Button } from "./controls";

/** With no connection a read fails in a few hundredths of a second, and the click looked ignored. */
const RETRY_SHOWN_MS = 600;

/** @param size - `large` on Oggi alone, as for its verdict. */
const ArchiveUnread = ({ dateline, size }: { dateline?: ReactNode; size?: "regular" | "large" }) => {
  const { refresh } = useTaskStore();
  const retry = useAsyncAction();
  return (
    // Not atomic: «Riprovo…» is read out by itself, not with the whole sentence again.
    <div role="alert" aria-atomic="false">
      <Verdict verdict={ARCHIVE_UNREAD} dateline={dateline} size={size}>
        <Button
          variant="primary"
          // `refresh` never rejects: a retry that fails leaves this same sentence on screen.
          onClick={() => {
            if (retry.pending) return;
            void retry.run(
              () => Promise.all([refresh(), new Promise((resolve) => setTimeout(resolve, RETRY_SHOWN_MS))]),
              "",
            );
          }}
          // Not `pending`, which disables: the focus was lost, and a second Enter did nothing.
          aria-disabled={retry.pending || undefined}
          // Forced: the variant, and Fucina, brighten a button under the pointer.
          className={retry.pending ? "!opacity-50" : ""}
        >
          {retry.pending ? "Riprovo…" : "Riprova"}
        </Button>
      </Verdict>
    </div>
  );
};

export default ArchiveUnread;
