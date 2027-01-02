/**
 * The form of a work-log entry: which of its fields are on screen, what is refused, what is sent.
 *
 * Old sessions are why this is not obvious. A `start` and a `stop` count through their pair, by
 * task, step and instant: moving one of them to another day, or to another step while it has no
 * duration of its own, changes minutes that no screen shows being changed.
 */
import { isReadable } from "./courseForm";
import { hoursText, instantDayKey, logTimestamp, parseHours, todayKey, type DayKey } from "./dates";
import { isBoundToItsStep } from "./insights";
import type { WorkLog } from "./types";

/** Every field as its control holds it. */
export type LogForm = {
  message: string;
  stepId: string;
  tags: string;
  /** `YYYY-MM-DD`. */
  day: string;
  /** In hours, with a comma. */
  duration: string;
};

export const newLogForm = (taskTags: string[] | undefined, today: DayKey): LogForm => ({
  message: "",
  stepId: "",
  tags: taskTags?.join(", ") ?? "",
  day: today,
  duration: "",
});

export const logFormOf = (log: WorkLog): LogForm => ({
  message: log.message ?? "",
  stepId: log.stepId ?? "",
  tags: log.tags.join(", "),
  day: instantDayKey(log.timestamp),
  duration: hoursText(log.durationMinutes),
});

/** Which fields are on screen for an entry; for a new one, every field. */
export const shownLogFields = (log?: WorkLog) => ({
  day: log === undefined || (log.type !== "start" && log.type !== "stop"),
  duration: log?.type !== "start",
});

/**
 * Whether the entry must stay on its step, asked of it as the form would save it: a `stop` whose
 * duration is being emptied goes back to counting through its pair, and back to its step with it.
 */
export const isStepFixed = (log: WorkLog | undefined, form: LogForm): boolean => {
  if (!log) return false;
  if (!shownLogFields(log).duration) return isBoundToItsStep(log);
  const isTyped = form.duration.trim() !== "";
  return isBoundToItsStep({ ...log, durationMinutes: isTyped ? log.durationMinutes ?? 0 : undefined });
};

/** What one sitting can be, as in Cattura: from a minute to twelve hours. */
const MAX_DURATION_MINUTES = 12 * 60;

export type LogInput = {
  message: string | null;
  tags: string[];
  stepId?: string | null;
  timestamp?: string;
  durationMinutes?: number | null;
};

/** Why nothing was sent, and the field it stands beside. */
export type LogRefusal = { field: "day" | "duration"; message: string };

/**
 * The keys to send, or the sentence that says why nothing can be sent.
 *
 * Of an entry that exists the day and the duration go only when they were changed: the day on
 * screen has lost the hour the entry was written at, and the duration is the minutes rounded to two
 * decimals of an hour.
 *
 * @param opened - What the form held when it opened on `log`; ignored for a new entry.
 */
export const readLogForm = (
  form: LogForm,
  opened: LogForm,
  log: WorkLog | undefined,
  now: Date,
): { ok: true; input: LogInput } | { ok: false; refusal: LogRefusal } => {
  const shown = shownLogFields(log);
  const today = todayKey(now);
  const input: LogInput = {
    message: form.message.trim() || null,
    tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
  };
  if (!isStepFixed(log, form)) input.stepId = form.stepId || null;

  if (shown.day && (!log || form.day !== opened.day)) {
    if (!form.day || !isReadable(form.day)) {
      return { ok: false, refusal: { field: "day", message: "Non riesco a leggere questa data." } };
    }
    if (form.day > today) {
      return { ok: false, refusal: { field: "day", message: "Un giorno già passato, oppure oggi." } };
    }
    input.timestamp = logTimestamp(form.day === today ? undefined : form.day, now);
  }

  if (shown.duration && (!log || form.duration !== opened.duration)) {
    const minutes = parseHours(form.duration);
    if (minutes === undefined || (minutes !== null && (minutes < 1 || minutes > MAX_DURATION_MINUTES))) {
      return {
        ok: false,
        refusal: { field: "duration", message: "Fra 1 minuto e 12 ore: per esempio 1,25." },
      };
    }
    if (log || minutes !== null) input.durationMinutes = minutes;
  }

  return { ok: true, input };
};
