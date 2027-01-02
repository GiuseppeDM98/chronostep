/**
 * The worked days and hours of the account: the one place that computes them.
 *
 * No page adds up minutes by itself. A page that needs a total takes this and narrows it with
 * `workedInScope`, `totalInScope` or `workedByTag`.
 */
"use client";

import { useMemo } from "react";
import { buildTaskActivity } from "../lib/insights";
import { DEFAULT_WORKDAY_MINUTES, buildWorked, collectWorkFacts, type Worked } from "../lib/worked";
import { useSettings } from "./useSettings";
import { useTaskStore } from "./useTaskStore";

export type WorkedStore = Worked & {
  /** The settings could not be read, and the hours stand on the default day. */
  workdayUnread: boolean;
  /**
   * False until the settings have been read or have failed: there are no hours then, and a screen
   * that says so must say that they are not read yet, not that there are none.
   */
  hoursKnown: boolean;
};

export const useWorked = (): WorkedStore => {
  const { workLogs, changes } = useTaskStore();
  const { settings, isLoaded, loadError } = useSettings();
  const workdayUnread = loadError !== null;
  const isKnown = isLoaded || workdayUnread;
  const workdayMinutes = settings.workdayMinutes ?? DEFAULT_WORKDAY_MINUTES;

  return useMemo(() => {
    const facts = collectWorkFacts(workLogs, changes);
    // Until the length of the day has been read the days are known and the hours are not: a day of
    // no length says exactly that, and every screen drops its hours without a rule of its own.
    const worked = isKnown
      ? buildWorked(facts, workLogs, buildTaskActivity(workLogs).logDurations, workdayMinutes)
      : buildWorked(facts, [], new Map(), 0);
    return { ...worked, workdayUnread, hoursKnown: isKnown };
  }, [workLogs, changes, isKnown, workdayMinutes, workdayUnread]);
};
