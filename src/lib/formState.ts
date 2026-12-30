/**
 * Whether a form still holds what it was opened with.
 *
 * A dialog asks before discarding edits, and "edits" used to mean a few text fields picked by
 * hand: a status, a due date or a tag changed and dismissed was lost without a question, and an
 * edited work-log entry was not counted at all. A form is compared whole, field by field, with the
 * value it had when its dialog opened, so a field added to a form is counted without anyone
 * remembering to.
 */
export const sameFields = <T extends Record<string, unknown>>(form: T, opened: T): boolean =>
  Object.keys(opened).every((key) => form[key] === opened[key]) &&
  Object.keys(form).every((key) => key in opened);
