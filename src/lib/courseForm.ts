/**
 * The part of a task's or a step's form that is about its course: whom it waits for, the estimate,
 * why a deadline moves, when it began and ended.
 *
 * Three dialogs hold it, and two of them both create and edit. What each field means when it is
 * empty, which of them are on screen and what is refused are decided here once, so that a field
 * cannot be sent by one dialog and forgotten by another.
 */
import type { DayKey } from "./dates";
import { parseEstimate } from "./facts";
import type { Course, TaskStatus } from "./types";
import { dueDayOf } from "./workdays";

/** Every field as its control holds it: text, or a `YYYY-MM-DD` day, or nothing. */
export type CourseForm = {
  waitingFor: string;
  remindOn: string;
  /** In hours, with a comma. */
  estimate: string;
  reason: string;
  startedOn: string;
  closedOn: string;
};

export const emptyCourseForm: CourseForm = {
  waitingFor: "",
  remindOn: "",
  estimate: "",
  reason: "",
  startedOn: "",
  closedOn: "",
};

/** Minutes as the hours a person types: 75 → «1,25». */
const hoursText = (minutes?: number): string =>
  minutes === undefined ? "" : String(Math.round((minutes / 60) * 100) / 100).replace(".", ",");

export const courseFormOf = (course: Course): CourseForm => ({
  waitingFor: course.waitingFor ?? "",
  remindOn: course.remindOn ?? "",
  estimate: hoursText(course.estimateMinutes),
  reason: "",
  startedOn: course.startedOn ?? "",
  closedOn: course.closedOn ?? "",
});

/** What the rest of the form holds that decides which of these fields are on screen. */
export type CourseSetting = { status: TaskStatus; dueDate: string };

/**
 * Which fields are on screen.
 *
 * @param opened - What the form held when it opened on something that exists; null while creating.
 */
export const shownCourseFields = (
  form: CourseForm & CourseSetting,
  opened: (CourseForm & CourseSetting) | null,
) => ({
  waiting: form.status === "blocked",
  reason: opened !== null && opened.dueDate !== "" && form.dueDate !== opened.dueDate,
  startedOn: opened !== null && (form.status !== "todo" || opened.startedOn !== ""),
  closedOn: opened !== null && form.status === "done",
});

/**
 * Whether a day typed in a date field can be meant. The field takes a year of five digits and one of
 * two («26» is the year 26), and both can be placed on a calendar or compared as text, wrongly.
 */
const isReadable = (day: string): boolean => dueDayOf(day) !== undefined && day >= "1900";

export type CourseInput = {
  status?: TaskStatus;
  dueDate?: DayKey | null;
  waitingFor?: string | null;
  remindOn?: DayKey | null;
  estimateMinutes?: number | null;
  startedOn?: DayKey | null;
  closedOn?: DayKey | null;
  reason?: string;
};

/**
 * The keys to send, or the sentence that says why nothing can be sent.
 *
 * Only what is on screen is sent: a name typed for a wait that was then called off is nobody's. An
 * emptied field is sent as null, which clears.
 *
 * And only what the person touched, the status and the deadline included when something that exists
 * is edited. The writer compares what it is sent with what is stored now, so a form left open while
 * another window moved the deadline would move it back, and leave in the history a change that
 * nobody made.
 */
export const readCourseForm = (
  form: CourseForm & CourseSetting,
  opened: (CourseForm & CourseSetting) | null,
  today: DayKey,
): { ok: true; input: CourseInput } | { ok: false; error: string } => {
  const shown = shownCourseFields(form, opened);
  const input: CourseInput = {};

  const touched = (field: keyof CourseForm) => form[field] !== (opened?.[field] ?? "");

  // In the history it would read as a deadline taken away, or moved by centuries.
  if (form.dueDate && form.dueDate !== opened?.dueDate && !isReadable(form.dueDate)) {
    return { ok: false, error: "Non riesco a leggere la data della scadenza." };
  }
  if (opened !== null) {
    // A field that exists only in one status brings that status with it, or it would be dropped
    // without a word when another window has moved the status meanwhile.
    const speaksOfStatus =
      (shown.waiting && (touched("waitingFor") || touched("remindOn"))) ||
      (shown.closedOn && touched("closedOn"));
    if (form.status !== opened.status || speaksOfStatus) input.status = form.status;
    if (form.dueDate !== opened.dueDate) input.dueDate = form.dueDate || null;
  }

  if (shown.waiting) {
    if (touched("waitingFor")) input.waitingFor = form.waitingFor.trim() || null;
    if (touched("remindOn")) {
      if (form.remindOn && !isReadable(form.remindOn)) {
        return { ok: false, error: "Non riesco a leggere la data di «Risentire il»." };
      }
      input.remindOn = form.remindOn || null;
    }
  }

  // Read back from its rounded text, an estimate that is not on the quarter hour would come back as
  // another one.
  if (touched("estimate")) {
    const minutes = parseEstimate(form.estimate);
    if (minutes === undefined) {
      return { ok: false, error: "Scrivi le ore in cifre, da 0,25 a 2000: per esempio 1,25." };
    }
    input.estimateMinutes = minutes;
  }

  if (shown.reason && form.reason.trim()) input.reason = form.reason.trim();

  const startedOn = shown.startedOn ? form.startedOn : "";
  const closedOn = shown.closedOn ? form.closedOn : "";
  const isRefused = (day: string) => day !== "" && !isReadable(day);
  if (isRefused(startedOn) || isRefused(closedOn)) {
    return { ok: false, error: "Non riesco a leggere la data d'inizio o di chiusura." };
  }
  const isPast = (day: string) => day === "" || day <= today;
  if (!isPast(startedOn) || !isPast(closedOn)) {
    return { ok: false, error: "Una data d'inizio o di chiusura non può essere nel futuro." };
  }
  if (startedOn && closedOn && closedOn < startedOn) {
    return { ok: false, error: "La chiusura viene prima dell'inizio." };
  }
  if (shown.startedOn && touched("startedOn")) input.startedOn = startedOn || null;
  if (shown.closedOn && touched("closedOn")) input.closedOn = closedOn || null;

  return { ok: true, input };
};
