/**
 * The fields three dialogs share: whom something waits for, its estimate, why its deadline moves,
 * when it began and ended. What they mean is in `src/lib/courseForm.ts`; here they are only drawn.
 *
 * Each group is a fragment of fields, so that a dialog's grid places them like its own.
 */
"use client";

import { useEffect, useRef } from "react";
import { shownCourseFields, type CourseForm, type CourseSetting } from "../lib/courseForm";
import { DateInput, ErrorNote, Field, TextInput } from "./controls";

type CourseFieldsProps = {
  form: CourseForm & CourseSetting;
  /** What the form held when it opened on something that exists; null while creating. */
  opened: (CourseForm & CourseSetting) | null;
  onChange: (patch: Partial<CourseForm>) => void;
};

/** To be placed after the status: what it waits for, and the two days, when the status asks for them. */
export const CourseStatusFields = ({ form, opened, onChange }: CourseFieldsProps) => {
  const shown = shownCourseFields(form, opened);
  return (
    <>
      {shown.waiting ? (
        <>
          <Field label="Chi o che cosa aspetti" hint="Facoltativo.">
            {(props) => (
              <TextInput
                {...props}
                value={form.waitingFor}
                maxLength={200}
                onChange={(event) => onChange({ waitingFor: event.target.value })}
              />
            )}
          </Field>
          <Field label="Risentire il" hint="Facoltativo.">
            {(props) => (
              <DateInput
                {...props}
                value={form.remindOn}
                onChange={(event) => onChange({ remindOn: event.target.value })}
              />
            )}
          </Field>
        </>
      ) : null}
      {shown.startedOn ? (
        <Field label="Iniziato il">
          {(props) => (
            <DateInput
              {...props}
              value={form.startedOn}
              onChange={(event) => onChange({ startedOn: event.target.value })}
            />
          )}
        </Field>
      ) : null}
      {shown.closedOn ? (
        <Field label="Chiuso il">
          {(props) => (
            <DateInput
              {...props}
              value={form.closedOn}
              onChange={(event) => onChange({ closedOn: event.target.value })}
            />
          )}
        </Field>
      ) : null}
    </>
  );
};

/** To be placed under the deadline, in its own cell: why it moves. */
export const MoveReasonField = ({ form, opened, onChange }: CourseFieldsProps) =>
  shownCourseFields(form, opened).reason ? (
    <Field label="Perché si sposta" hint="Facoltativo.">
      {(props) => (
        <TextInput
          {...props}
          value={form.reason}
          maxLength={500}
          onChange={(event) => onChange({ reason: event.target.value })}
        />
      )}
    </Field>
  ) : null;

export const EstimateField = ({ form, onChange }: Omit<CourseFieldsProps, "opened">) => (
  <Field label="Stima (ore)" hint="Facoltativa.">
    {(props) => (
      // Not a number field: that one hands over an empty value for a comma or a point the browser's
      // language does not expect, and an empty value takes the estimate away.
      <TextInput
        {...props}
        inputMode="decimal"
        value={form.estimate}
        onChange={(event) => onChange({ estimate: event.target.value })}
      />
    )}
  </Field>
);

/** A refused form: why, and a new object for every attempt, so that the same refusal is shown again. */
export type Refusal = { message: string };

/**
 * Why the form was not sent, at its top. «Salva» is at the foot of a form that can be longer than
 * the window, so the note is brought into view at every attempt.
 */
export const FormRefusal = ({ refusal }: { refusal: Refusal | null }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (refusal) ref.current?.scrollIntoView({ block: "nearest" });
  }, [refusal]);
  return refusal ? (
    <div ref={ref}>
      <ErrorNote>{refusal.message}</ErrorNote>
    </div>
  ) : null;
};
