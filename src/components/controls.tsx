/**
 * Form and action primitives.
 *
 * Two rules are enforced here rather than left to each call site, because both were violated
 * everywhere in the previous build:
 *
 * 1. **Every control is programmatically labelled.** `Field` generates the id and wires
 *    `htmlFor`/`id` itself, so a control cannot be rendered with a label that is merely adjacent.
 * 2. **Every async action shows that it is running and cannot be fired twice.** `Button` takes
 *    `pending` and disables itself; the previous submit buttons stayed live through a multi-second
 *    write and a second click created a duplicate row with a colliding order.
 *
 * Status is carried by a drawn glyph as well as by colour, so it survives a monochrome print, a
 * colour-blind reader, and the moment a user is comparing two rows at a glance.
 */
"use client";

import { forwardRef, useId, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import type { StepStatus, TaskStatus } from "../lib/types";

// ─── Field ───────────────────────────────────────────────────────────────────

type FieldProps = {
  label: string;
  /** A sentence; a figure in it takes `data-numeric` and the mono face, as anywhere else. */
  hint?: ReactNode;
  /** Why what is in the control was refused, said beside it. */
  error?: string;
  required?: boolean;
  /**
   * Take the label off the screen without taking it away.
   *
   * For a ruled row of controls where a column heading already says what each one is: printing
   * "Titolo" beside forty inputs is noise, and dropping the label instead would be the exact
   * failure this component exists to make impossible.
   */
  labelHidden?: boolean;
  children: (props: {
    id: string;
    "aria-describedby"?: string;
    "aria-invalid"?: true;
  }) => ReactNode;
};

export const Field = ({ label, hint, error, required, labelHidden = false, children }: FieldProps) => {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(" ");
  return (
    <div className={labelHidden ? "contents" : "flex flex-col gap-1.5"}>
      <label
        htmlFor={id}
        className={
          labelHidden ? "sr-only" : "cs-label text-ink-muted"
        }
      >
        {label}
        {required ? <span className="text-bad"> *</span> : null}
      </label>
      {children({
        id,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {error ? (
        <p id={errorId} role="alert" className="font-prose text-tiny text-bad">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="font-prose text-tiny text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

// No face in here: of `font-prose` and `font-mono` on one element the first wins whatever the order
// of the classes, and every date and select came out in the face of prose.
const controlClasses =
  "w-full border border-line bg-panel px-3 py-2.5 text-ink transition-colors placeholder:text-ink-muted hover:border-line-strong focus:border-focus aria-[invalid=true]:border-bad focus:aria-[invalid=true]:border-focus";

/** Prose, unless the caller says that what is typed is data. */
const faceOf = (className?: string) =>
  className?.includes("font-mono") ? "" : "font-prose text-base";

export const TextInput = (props: InputHTMLAttributes<HTMLInputElement>) => (
  <input
    {...props}
    data-cs="field"
    className={`${controlClasses} ${faceOf(props.className)} ${props.className ?? ""}`}
  />
);

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  (props, ref) => (
    <textarea
      {...props}
      ref={ref}
      data-cs="field"
      className={`${controlClasses} ${faceOf(props.className)} resize-y ${props.className ?? ""}`}
    />
  ),
);
TextArea.displayName = "TextArea";

export const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select
    {...props}
    data-cs="field"
    className={`${controlClasses} font-mono text-small ${props.className ?? ""}`}
  />
);

/** A date control. Values are plain `YYYY-MM-DD` day keys, in and out — see src/lib/dates.ts. */
export const DateInput = (props: InputHTMLAttributes<HTMLInputElement>) => (
  <input
    {...props}
    type="date"
    data-cs="field"
    className={`${controlClasses} font-mono text-small ${props.className ?? ""}`}
  />
);

// ─── Button ──────────────────────────────────────────────────────────────────

type ButtonProps = {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  /** Id of the form this button submits, for a submit control rendered outside its <form>. */
  form?: string;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  pending?: boolean;
  pendingLabel?: string;
  disabled?: boolean;
  /**
   * The small one, as tall as the mode toggle it stands beside in the header. A variant and not a
   * `className`: of two paddings on one control the one that wins is Tailwind's emission order.
   */
  compact?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-keyshortcuts"?: string;
  "aria-describedby"?: string;
  /** A name a costume may reach it by, when it stands somewhere special: see `globals.css`. */
  "data-part"?: string;
};

const VARIANTS: Record<NonNullable<ButtonProps["variant"]>, string> = {
  // The primary action is ink, never a hue: colour in this interface means judgement, and spending
  // it on a button would make every green thing ambiguous. One world bends it: Fucina dresses the
  // primary as an armour plate (globals.css), a red that sits only on surfaces and that the theme
  // suite keeps apart from the red of judgement, which is only ever a word, a hairline or a marker.
  primary: "bg-inverse-ground text-inverse-ink hover:opacity-90",
  secondary: "border border-line-strong text-ink hover:bg-sunken",
  quiet: "text-ink-muted hover:text-ink",
  danger: "border border-bad text-bad hover:bg-bad-field",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({
  children,
  onClick,
  type = "button",
  form,
  variant = "secondary",
  pending = false,
  pendingLabel,
  disabled = false,
  compact = false,
  className = "",
  ...rest
}, ref) => (
  <button
    {...rest}
    ref={ref}
    data-cs="button"
    data-variant={variant}
    type={type}
    form={form}
    onClick={onClick}
    // `pending` disables as well as announces: a live button during a write is how duplicates happen.
    disabled={disabled || pending}
    aria-busy={pending || undefined}
    className={`inline-flex items-center justify-center gap-2 ${compact ? "min-h-[2.125rem] px-3 py-1" : "min-h-[2.5rem] px-4 py-2"} cs-control text-tiny font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
  >
    {pending ? (
      <>
        <span
          aria-hidden="true"
          className="h-3 w-3 animate-spin rounded-full border border-current border-t-transparent"
        />
        {pendingLabel ?? children}
      </>
    ) : (
      children
    )}
  </button>
));
Button.displayName = "Button";

// ─── Status ──────────────────────────────────────────────────────────────────

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "Da fare",
  in_progress: "In corso",
  done: "Fatto",
  blocked: "In attesa",
};

export const STEP_STATUS_LABELS: Record<StepStatus, string> = {
  todo: "Da fare",
  in_progress: "In corso",
  done: "Fatto",
  blocked: "In attesa",
};

const STATUS_TONE: Record<TaskStatus, string> = {
  todo: "text-ink-muted",
  in_progress: "text-warn",
  done: "text-good",
  // Waiting for somebody is not a failure. It turns amber on Oggi, when it is time to chase.
  blocked: "text-ink-muted",
};

/**
 * A drawn glyph per status: empty square, half-filled, solid, two bars.
 *
 * Colour alone is not a channel. These read correctly in greyscale and to anyone who cannot
 * separate the green from the amber.
 */
const StatusGlyph = ({ status }: { status: TaskStatus }) => (
  <svg viewBox="0 0 12 12" aria-hidden="true" className="h-3 w-3 shrink-0">
    <rect x="1.5" y="1.5" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="1.25" />
    {status === "in_progress" ? <rect x="1.5" y="1.5" width="4.5" height="9" fill="currentColor" /> : null}
    {status === "done" ? <rect x="1.5" y="1.5" width="9" height="9" fill="currentColor" /> : null}
    {status === "blocked" ? (
      <path d="M4.5 3.5v5M7.5 3.5v5" fill="none" stroke="currentColor" strokeWidth="1.25" />
    ) : null}
  </svg>
);

export const StatusChip = ({ status }: { status: TaskStatus }) => (
  <span
    className={`inline-flex items-center gap-1.5 cs-label ${STATUS_TONE[status]}`}
  >
    <StatusGlyph status={status} />
    {TASK_STATUS_LABELS[status]}
  </span>
);

// ─── Feedback ────────────────────────────────────────────────────────────────

/**
 * An error the user must see.
 *
 * There is no server tier behind this app: a write that fails and says nothing is simply lost, and
 * the user finds out later, or never. Every write path in the UI renders one of these.
 */
export const ErrorNote = ({
  children,
  onRetry,
  onDismiss,
}: {
  children: ReactNode;
  onRetry?: () => void;
  /** For a note about something that is over: it stays until the person has read it. */
  onDismiss?: () => void;
}) => (
  <div role="alert" data-cs="note" className="border border-bad bg-bad-field px-4 py-3">
    <p className="break-words font-prose text-base text-ink">{children}</p>
    {onRetry ? (
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 cs-control text-tiny font-medium text-ink underline underline-offset-4"
      >
        Riprova
      </button>
    ) : null}
    {onDismiss ? (
      <button
        type="button"
        // A second click of a double click would land on the note that slid into this one's place.
        onClick={(event) => {
          if (event.detail <= 1) onDismiss();
        }}
        className="mt-2 cs-control text-tiny font-medium text-ink underline underline-offset-4"
      >
        Ho capito
      </button>
    ) : null}
  </div>
);

/** Tag chips. Tags are the user's own vocabulary, so they are never restyled by meaning. */
export const TagList = ({ tags, limit }: { tags: string[]; limit?: number }) => {
  const shown = limit ? tags.slice(0, limit) : tags;
  const overflow = tags.length - shown.length;
  if (tags.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      {/* The index is in the key: a tag typed twice by hand is saved twice. */}
      {shown.map((tag, index) => (
        <span key={`${tag}-${index}`} className="font-mono text-tiny text-ink-muted">
          #{tag}
        </span>
      ))}
      {overflow > 0 ? <span className="font-mono text-tiny text-ink-muted">+{overflow}</span> : null}
    </span>
  );
};
