/**
 * Said on every page that prints hours when the settings could not be read: the hours stand on the
 * default length of a day, which may not be this person's.
 */
"use client";

import { useSettings } from "../hooks/useSettings";
import { ErrorNote } from "./controls";

const WorkdayUnreadNote = ({ show }: { show: boolean }) => {
  const { retry } = useSettings();
  return show ? (
    <div className="mb-8">
      <ErrorNote onRetry={retry}>
        Ore calcolate su una giornata di 8: non ho letto le impostazioni.
      </ErrorNote>
    </div>
  ) : null;
};

export default WorkdayUnreadNote;
