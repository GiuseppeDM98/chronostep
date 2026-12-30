/**
 * A save belongs to the opening of the dialog it was sent from.
 *
 * A form dialog can be dismissed while its save is still on its way, and another opened. The
 * handlers used to end with «saved → close the dialog», whichever dialog that was by then: the one
 * opened meanwhile closed without a question, with what had been typed in it, or showed the first
 * one's error as its own. Here every opening and every closing takes a number; a save remembers
 * the number it left from and, when it lands, speaks to that dialog only. If the dialog is gone
 * — dismissed, or its page left — and the save failed, the failure goes to `lostSaves`, which the
 * shell shows above every page, with what it was about and why.
 *
 * `savingHere` is for the discard question: while this opening's save is on its way, what the
 * form holds has been sent, so dismissing the dialog does not discard it and nothing is asked.
 * The form's fields are disabled meanwhile, so that nothing can be typed that was not sent.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { describeLostSave, lostSaves } from "../lib/lostSaves";
import { useAuth } from "./useAuth";

type AsyncAction = {
  run: (action: () => Promise<unknown>, fallbackMessage: string) => Promise<boolean>;
  clearError: () => void;
};

export const useFormDialogSave = (action: AsyncAction) => {
  const { user } = useAuth();
  const turnRef = useRef(0);
  const [turn, setTurn] = useState(0);
  const [savingTurn, setSavingTurn] = useState<number | null>(null);
  // A page that is gone has no dialog either, whatever the number says.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Call when the dialog opens and when it closes: either ends the opening before it. */
  const turned = useCallback(() => {
    turnRef.current += 1;
    setTurn(turnRef.current);
  }, []);

  /**
   * Runs the save. True only when it succeeded and its dialog is still the one open: close it.
   *
   * @param what - What is being saved, from `lostSaveLabel`.
   */
  const save = useCallback(
    async (work: () => Promise<unknown>, fallbackMessage: string, what: string) => {
      const mine = turnRef.current;
      const uid = user?.uid ?? null;
      setSavingTurn(mine);
      // `run` keeps the reason in its own state, which belongs to whatever dialog is open by then.
      let reason = fallbackMessage;
      const saved = await action.run(async () => {
        try {
          await work();
        } catch (error) {
          reason = describeLostSave(error, fallbackMessage);
          throw error;
        }
      }, fallbackMessage);
      setSavingTurn((current) => (current === mine ? null : current));
      if (mounted.current && turnRef.current === mine) return saved;
      if (!saved) {
        // The error belongs to a dialog that is gone: not the next one's to show.
        action.clearError();
        if (uid) lostSaves.add(uid, `${what}: ${reason}`);
      }
      return false;
    },
    [action, user?.uid],
  );

  return { turned, save, savingHere: savingTurn !== null && savingTurn === turn };
};
