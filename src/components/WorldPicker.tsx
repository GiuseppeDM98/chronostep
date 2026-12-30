/**
 * The choice of a world, and what becomes of it.
 *
 * A choice is on screen at once and then saved on the account, so the two parts live here
 * together: `useWorldChoice` does the choosing and knows how the save is going, and the picker
 * draws the worlds and says what the save has to say. The page holds the choice, because its
 * verdict speaks of it too.
 *
 * The radios are never disabled while a save is going: a disabled one drops the focus, and with it
 * the next arrow key. Choosing twice is a change of mind, not a duplicate, and the last one wins
 * because Firestore sends one account's writes in order.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAsyncAction } from "../hooks/useAsyncAction";
import { useRadioGroup } from "../hooks/useRadioGroup";
import { useSettings } from "../hooks/useSettings";
import { useTheme } from "../hooks/useTheme";
import { WORLDS, WORLD_META, type WorldId } from "../lib/worlds";
import { ErrorNote } from "./controls";

/** After this long without an answer the picker says that the save is not confirmed. */
const SLOW_SAVE_MS = 20_000;

export type WorldChoice = {
  world: WorldId;
  choose: (next: WorldId) => void;
  /** True until the last choice has been saved or refused. */
  pending: boolean;
  error: string | null;
  isSlow: boolean;
};

export const useWorldChoice = (uid: string | null): WorldChoice => {
  const { world, setWorld } = useTheme();
  const { save, settings } = useSettings();
  const { pending, error, run, clearError } = useAsyncAction();
  const [choices, setChoices] = useState(0);
  const [isSlow, setIsSlow] = useState(false);
  const lastSave = useRef<Promise<void> | null>(null);

  const choose = useCallback(
    (next: WorldId) => {
      if (!uid) return;
      setWorld(next, uid);
      setChoices((count) => count + 1);
      lastSave.current = save({ world: next });
      // Every choice follows the saves up to the last one. Each ending on its own, an earlier save
      // would take «pending» away from a later one, or report a failure that no longer matters.
      void run(async () => {
        for (;;) {
          const followed = lastSave.current;
          try {
            await followed;
          } catch (failure) {
            if (followed === lastSave.current) throw failure;
            continue;
          }
          if (followed === lastSave.current) return;
        }
      }, "Il salvataggio sul tuo account non è riuscito.");
    },
    [run, save, setWorld, uid],
  );

  useEffect(() => {
    setIsSlow(false);
    if (!pending) return;
    const timer = setTimeout(() => setIsSlow(true), SLOW_SAVE_MS);
    return () => clearTimeout(timer);
  }, [choices, pending]);

  // A refusal is news only while the account does not hold what is on screen: reading the account
  // again can put its own world back, and the refused choice is then nowhere to be seen.
  const isSettled = settings.world === world;
  useEffect(() => {
    if (isSettled && error) clearError();
  }, [clearError, error, isSettled]);

  return { world, choose, pending, error: isSettled ? null : error, isSlow };
};

/** One mode of a world, drawn with that world's own tokens whatever is on screen around it. */
const PreviewStrip = ({ world, mode }: { world: WorldId; mode: "light" | "dark" }) => (
  <span
    aria-hidden="true"
    data-world={world}
    data-theme={mode}
    className="flex h-11 items-center gap-3 bg-ground px-3"
  >
    <span className="font-prose text-lead text-ink">Aa</span>
    <span className="h-px flex-1 bg-line-strong" />
    <span className="h-2 w-2 bg-good" />
    <span className="h-2 w-2 bg-warn" />
    <span className="h-2 w-2 bg-bad" />
  </span>
);

type WorldPickerProps = {
  choice: WorldChoice;
  /** Id of the heading that names the group. */
  labelledBy: string;
};

const WorldPicker = ({ choice, labelledBy }: WorldPickerProps) => {
  const { world, choose, error, isSlow } = choice;
  const radio = useRadioGroup(WORLDS, world, choose);

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-labelledby={labelledBy} className="grid gap-4 sm:grid-cols-2">
        {WORLDS.map((id) => {
          const selected = id === world;
          return (
            <button
              key={id}
              {...radio(id)}
              // The padding gives back the pixel the thicker border takes, so nothing moves.
              className={`flex flex-col bg-panel text-left transition-colors ${
                selected
                  ? "border-2 border-ink p-[11px]"
                  : "border border-line p-3 hover:border-line-strong"
              }`}
            >
              <PreviewStrip world={id} mode="light" />
              <PreviewStrip world={id} mode="dark" />
              <span className="mt-3 font-prose text-lead text-ink">{WORLD_META[id].name}</span>
              <span className="font-prose text-tiny text-ink-muted">
                {WORLD_META[id].description}
              </span>
            </button>
          );
        })}
      </div>

      {error ? <ErrorNote onRetry={() => choose(world)}>{error}</ErrorNote> : null}
      {/* Out of the flow while empty, not hidden: a hidden live region may not announce its first words. */}
      <p role="status" className="max-w-measure font-prose text-base text-ink-muted empty:absolute">
        {isSlow
          ? "Il tema è cambiato qui; il salvataggio sull'account non è ancora confermato."
          : null}
      </p>
    </div>
  );
};

export default WorldPicker;
