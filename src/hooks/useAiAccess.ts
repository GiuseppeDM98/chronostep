/**
 * Whether this account may use the capture screen, asked before the screen offers anything.
 *
 * The rule itself lives on the server, in `isAllowed`, and is enforced there on every POST. This
 * hook exists so the interface can be honest before the fact: the demo account's credentials are
 * printed on the sign-in screen, so it is reachable by anyone with the link, and offering it a
 * working-looking button that spends someone else's money and then refuses is a worse answer than
 * a control that is visibly inert with a sentence beside it.
 *
 * Two consequences worth stating. The answer is a courtesy, never the control — a client that
 * decided this for itself would be a second copy of the rule, and the copy that matters is the one
 * on the route. And only a real answer is remembered, per account, until the tab is reloaded or
 * nobody is signed in (`useAuth` empties the memory then): a check that failed is asked again on
 * the next visit (`createAccessCache` in `src/lib/aiAccess.ts`).
 */
"use client";

import { useEffect, useState } from "react";
import { accessCache, type AiAccessReason } from "../lib/aiAccess";
import { useAuth } from "./useAuth";

export type { AiAccessReason };

export type AiAccess = {
  /** True until the answer for the signed-in account arrives. Offer nothing while it holds. */
  checking: boolean;
  allowed: boolean;
  reason: AiAccessReason;
};

const CHECKING: AiAccess = { checking: true, allowed: false, reason: null };

export const useAiAccess = (): AiAccess => {
  const { user, loading } = useAuth();
  const [access, setAccess] = useState<AiAccess>(CHECKING);

  useEffect(() => {
    // Firebase has not said yet who is signed in: that is not "nobody", and answering «not
    // allowed» here showed an enabled account a refusal for as long as the check then took.
    if (loading) {
      setAccess(CHECKING);
      return;
    }
    if (!user) {
      setAccess({ checking: false, allowed: false, reason: "not-allowed" });
      return;
    }
    let active = true;
    setAccess(CHECKING);
    accessCache
      .ask(user.uid, async () => {
        const idToken = await user.getIdToken();
        const response = await fetch("/api/ai/capture", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        // An unreadable body is handed over as it is: what it means is `readAccessAnswer`'s to say.
        return { status: response.status, body: await response.json().catch(() => undefined) };
      })
      .then((answer) => {
        if (active) setAccess({ checking: false, allowed: answer.allowed, reason: answer.reason });
      });
    return () => {
      active = false;
    };
  }, [user, loading]);

  return access;
};
