/**
 * Whatever a page holds belongs to the account that put it there.
 *
 * A page outlives a sign-out: `AppShell` swaps only what is inside it for the sign-in wall, and
 * the page component above keeps its state — a search, a half-written form, an open dialog, the
 * proposal on the capture screen, an action still pending. The next account to sign in in the
 * same tab used to find all of it. Emptying each page by hand is a list somebody forgets to
 * extend, so this does it once for every page: when a different account arrives, everything
 * below is mounted again from nothing.
 *
 * Only a *different* account does that. Signing out does not, and neither does the same account
 * coming back — «La sessione è scaduta. Esci e rientra» is this app's own advice, and following
 * it must not cost what was just typed (`screenChangesHands`).
 *
 * A remount also settles what no page could settle for itself: a reply or a write that ends
 * after the change sets state on a component that is gone, so it can neither show the previous
 * account's result to the next one nor take something newer off the screen. What it does not
 * reach is anything kept above this component — the store, the timer, the settings — which answer
 * for the account themselves, and the address: a different account is taken to the home page, because
 * `/tasks/<an id>` or `?tag=<a tag>` names something of the account before. The browser's own
 * history is out of reach: Back can still lead to such an address, which then shows nothing of
 * that account but the name in it.
 */
"use client";

import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../hooks/useAuth";
import { nextScreenEpoch } from "../lib/aiAccess";

const AccountBoundary = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  // Read and advanced during render, not in an effect: an effect runs after the next account has
  // already been shown the previous one's screen once. Rendering twice with the same account
  // changes nothing, so Strict Mode is safe.
  const screen = useRef<{ owner: string | null; epoch: number }>({ owner: null, epoch: 0 });
  screen.current = nextScreenEpoch(screen.current, user?.uid ?? null);
  const epoch = screen.current.epoch;

  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    // Epoch 0 is the tab as it was opened: a link followed from outside keeps its destination.
    if (epoch > 0 && pathname !== "/") router.replace("/");
    // Only the change of hands sends anyone anywhere; moving around afterwards does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [epoch]);
  return <Fragment key={epoch}>{children}</Fragment>;
};

export default AccountBoundary;
