/**
 * Working-day arithmetic.
 *
 * Every distance between two days that a person reads in ChronoStep is in working days, Monday to
 * Friday. The calendar still decides WHETHER something is late or due today; this module only says
 * how far. How many days somebody worked is another count, and is never called «lavorativi».
 * Holidays are not known here: a week with one counts five days. That is a stated limit, chosen
 * over a calendar somebody would have to keep.
 *
 * All functions but `dueDayOf` take day keys, and go through `dayKeyToLocalDate`, so a DST change between two
 * days cannot move either of them.
 */
import {
  dayKeyToLocalDate,
  daysBetweenKeys,
  dueDateKey,
  formatDayKey,
  localDayKey,
  type DayKey,
} from "./dates";

/** The day `days` calendar days after `day`, or before it when `days` is negative. */
export const shiftDay = (day: DayKey, days: number): DayKey => {
  const date = dayKeyToLocalDate(day);
  date.setDate(date.getDate() + days);
  return localDayKey(date);
};

export const isWorkday = (day: DayKey): boolean => {
  const weekday = dayKeyToLocalDate(day).getDay();
  return weekday !== 0 && weekday !== 6;
};

/**
 * Working days after `from`, up to and including `to`. Negative when `to` is before `from`.
 *
 * Friday to the following Monday is 1; Friday to Saturday is 0; a day to itself is 0.
 *
 * Any seven days in a row hold five working ones, so whole weeks are multiplied and only what is
 * left of them is walked. Walking the whole distance, compared as strings, froze the page for half
 * a minute on a due date of 31 December 9999: the year 10000 sorts before it.
 */
export const workdaysBetween = (from: DayKey, to: DayKey): number => {
  if (from === to) return 0;
  // Subtracted from 0, not negated: the opposite of no days is 0, never -0.
  if (to < from) return 0 - workdaysBetween(to, from);
  const days = daysBetweenKeys(from, to);
  const rest = days % 7;
  let count = ((days - rest) / 7) * 5;
  // The days left over fall on the same weekdays as the first ones after `from`.
  for (let offset = 1; offset <= rest; offset += 1) {
    if (isWorkday(shiftDay(from, offset))) count += 1;
  }
  return count;
};

/** Working days from `from` to `to`, both included. 0 when `to` is before `from`. */
export const workdaysSpan = (from: DayKey, to: DayKey): number =>
  to < from ? 0 : (isWorkday(from) ? 1 : 0) + workdaysBetween(from, to);

/**
 * The day `count` working days after `day`. It only goes forward: with a `count` of 0 or less the
 * answer is `day` itself, working or not.
 */
export const addWorkdays = (day: DayKey, count: number): DayKey => {
  let cursor = day;
  for (let left = count; left > 0; ) {
    cursor = shiftDay(cursor, 1);
    if (isWorkday(cursor)) left -= 1;
  }
  return cursor;
};

/** `day` if it is a working day, otherwise the next Monday. */
export const workdayOnOrAfter = (day: DayKey): DayKey => {
  let cursor = day;
  while (!isWorkday(cursor)) cursor = shiftDay(cursor, 1);
  return cursor;
};

/** `day` if it is a working day, otherwise the Friday before. */
export const workdayOnOrBefore = (day: DayKey): DayKey => {
  let cursor = day;
  while (!isWorkday(cursor)) cursor = shiftDay(cursor, -1);
  return cursor;
};

/**
 * The day a stored due date names; undefined when there is none or it cannot be placed.
 *
 * Days are compared as strings, which orders them only while the year has four digits: the date
 * field takes «20266» too, and that year would sort before today and be called late. Whoever compares or counts a stored due date takes it from here.
 */
export const dueDayOf = (stored?: string): DayKey | undefined => {
  const day = stored ? dueDateKey(stored) : "";
  return Number.isNaN(Date.parse(`${day}T00:00:00.000Z`)) ? undefined : day;
};

/**
 * Where a due date stands against today.
 *
 * `workdays` can be 0 on both sides of today: due on Sunday and read on Friday is ahead by none;
 * due on Friday and read on Saturday is late by none. Those are real states, not rounding.
 */
export type DueReading =
  | { kind: "today" }
  | { kind: "ahead"; workdays: number }
  | { kind: "late"; workdays: number };

export const readDue = (due: DayKey, today: DayKey): DueReading => {
  if (due === today) return { kind: "today" };
  return due > today
    ? { kind: "ahead", workdays: workdaysBetween(today, due) }
    : { kind: "late", workdays: workdaysBetween(due, today) };
};

const workdaysWord = (count: number) => (count === 1 ? "giorno lavorativo" : "giorni lavorativi");

/** The short phrase a row carries beside a due date. */
export const describeDue = (due: DayKey, today: DayKey): string => {
  const reading = readDue(due, today);
  if (reading.kind === "today") return "scade oggi";
  const weekday = formatDayKey(due, { weekday: "long" });
  if (reading.kind === "ahead") {
    return reading.workdays === 0
      ? `scade ${weekday}`
      : `fra ${reading.workdays} ${workdaysWord(reading.workdays)}`;
  }
  return reading.workdays === 0
    ? `scaduto ${weekday}`
    : `in ritardo di ${reading.workdays} ${workdaysWord(reading.workdays)}`;
};
