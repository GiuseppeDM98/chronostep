/**
 * The pieces a proposal's rows are made of, shared by what changes and by what is new: the tick, the
 * ruled section, the row that dims when it has been left out, the estimate.
 */
"use client";

import { useId, type ReactNode } from "react";
import { isWritableEstimate } from "../lib/aiCapture";
import { hoursText, parseHours } from "../lib/dates";
import type { EstimateSource } from "../lib/types";
import { Field, TextInput } from "./controls";

/**
 * The include/exclude control.
 *
 * A checkbox, unstyled beyond its accent colour: it is already a square in the form language of
 * this interface, and its unchecked state has to read as "this will not be written" without a
 * legend.
 */
export const Toggle = ({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
}) => {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="mt-2 h-4 w-4 shrink-0 accent-ink"
      />
    </>
  );
};

export const Section = ({
  title,
  after,
  children,
}: {
  title: string;
  /** Sentences about the whole list, under it. */
  after?: ReactNode;
  children: ReactNode;
}) => (
  <section data-cs="section" className="mt-10">
    <h2 className="cs-label text-ink-muted">{title}</h2>
    <ul data-cs="rows" className="mt-3 border-t border-line">{children}</ul>
    {after}
  </section>
);

/** A row whose content is greyed once it has been dropped, so the list keeps its shape. */
export const Row = ({ dropped, children }: { dropped: boolean; children: ReactNode }) => (
  <li className={`border-b border-line py-3 ${dropped ? "opacity-50" : ""}`}>{children}</li>
);

/**
 * A control with its name before it, which go to the next line together: a name left at the end of a
 * line is nobody's.
 */
export const Labelled = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex max-w-full items-center gap-x-3">
    {/* The control's own label says it to a screen reader. */}
    <span aria-hidden="true" className="shrink-0 cs-label text-ink-muted">
      {label}
    </span>
    {children}
  </div>
);

export type EstimatePatch = { estimateMinutes?: number; estimateBy?: EstimateSource };

/**
 * The minutes a typed number of hours stands for. What cannot be an estimate is kept as it is, and
 * not dropped like an empty field: the button is held on it (`unwritableCount`). Nor is it rounded,
 * as the dialogs do: the field would go on showing «1,1» over an hour.
 */
const readTyped = (typed: string): number | undefined => {
  const minutes = parseHours(typed);
  return minutes === null ? undefined : minutes ?? NaN;
};

/**
 * An estimate in hours, with whose it is. Once it is typed over it is the person's.
 *
 * Uncontrolled, as the tags field is and for the same reason: a figure typed halfway («1,») must
 * not be rewritten. A text field, because a number one hands over nothing for a comma in a browser
 * that is not Italian.
 */
export const EstimateControl = ({
  label,
  minutes,
  by,
  stacked = false,
  disabled,
  onChange,
}: {
  label: string;
  minutes?: number;
  by?: EstimateSource;
  /** Whose it is on a line of its own, where the row has no room beside. */
  stacked?: boolean;
  disabled: boolean;
  onChange: (patch: EstimatePatch) => void;
}) => (
  <div className="flex min-w-0 max-w-xs flex-col gap-1">
    <Field
      label={label}
      labelHidden
      error={
        disabled || isWritableEstimate(minutes)
          ? undefined
          : "Un numero di ore da 0,25 a 2000, a quarti d'ora."
      }
    >
      {(props) => (
        <div className={`flex gap-2 ${stacked ? "flex-wrap items-center gap-y-0.5" : "items-center"}`}>
          <div className={`shrink-0 ${stacked ? "w-20" : "w-16"}`}>
            <TextInput
              {...props}
              inputMode="decimal"
              // In a row of bare controls there is no word beside it to say what the figure is.
              placeholder={stacked ? "stima" : "—"}
              className="font-mono text-small"
              defaultValue={hoursText(minutes)}
              disabled={disabled}
              onChange={(event) => {
                const typed = readTyped(event.target.value);
                onChange({ estimateMinutes: typed, estimateBy: typed === undefined ? undefined : "me" });
              }}
            />
          </div>
          <span className="font-prose text-small text-ink-muted">
            ore{by === "ai" && !stacked ? " · stima dell'AI" : ""}
          </span>
          {by === "ai" && stacked ? (
            <span className="w-full font-prose text-tiny text-ink-muted">stima dell'AI</span>
          ) : null}
        </div>
      )}
    </Field>
  </div>
);
