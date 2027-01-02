/**
 * «Cambia»: what a proposal changes of what already exists, each thing as «before → after».
 *
 * The «before» is the archive's, never the model's word, and is not editable; the «after» is a
 * control. A row edited back to what it was is dimmed, because `selectedPlan` has dropped it, and
 * the steps a closing takes with it are the ones `closingSteps` answers: this screen decides
 * neither.
 */
"use client";

import { useRef, useState, type ReactNode } from "react";
import {
  changeKey,
  changeStepKey,
  changesSomething,
  closingSteps,
  isDatedChange,
  isReasonedChange,
  isWritableDay,
  type CaptureChangeDraft,
  type CapturePlan,
} from "../lib/aiCapture";
import { isReadable } from "../lib/courseForm";
import { formatDayKey, type DayKey } from "../lib/dates";
import type { Step, TaskPriority, TaskStatus } from "../lib/types";
import { formatHours } from "../lib/worked";
import { EstimateControl, Row, Section, Toggle } from "./CaptureRow";
import { DateInput, Field, Select, StatusChip, TASK_STATUS_LABELS, TextInput } from "./controls";

const STATUSES: TaskStatus[] = ["todo", "in_progress", "blocked", "done"];
export const PRIORITIES: Array<{ value: TaskPriority; label: string }> = [
  { value: "high", label: "Alta" },
  { value: "medium", label: "Media" },
  { value: "low", label: "Bassa" },
];

const PROSE = "font-prose text-base";

/** What is stored in a field: a figure in the mono face, a word in prose, or the word for nothing. */
const Before = ({ figure, word, none }: { figure?: string; word?: string; none: string }) =>
  figure ? (
    <span data-numeric className="font-mono text-small text-ink">
      {figure}
    </span>
  ) : (
    <span className={`min-w-0 ${PROSE} ${word ? "text-ink" : "text-ink-muted"}`}>{word ?? none}</span>
  );

/** As tall as a control, so that what stands beside one is on its middle, refused or not. */
const SLOT = "flex min-h-[2.75rem] items-center";

/**
 * One field of a row. The name, what is stored, the control; what stands after the control says
 * what an empty one will do.
 */
const Line = ({
  label,
  before,
  note,
  width = "field",
  children,
}: {
  label: string;
  /** Absent for what has no stored value to start from: the day and the reason. */
  before?: ReactNode;
  note?: ReactNode;
  /** A date or a menu, a text that can be a sentence, or no wider than what is in it. */
  width?: "field" | "text" | "fit";
  children: ReactNode;
}) => (
  <div className="flex flex-wrap items-start gap-x-3">
    <span
      aria-hidden="true"
      className="w-full pb-1 cs-label text-ink-muted sm:flex sm:pb-0 sm:min-h-[2.75rem] sm:w-32 sm:items-center"
    >
      {label}
    </span>
    {before ? (
      <>
        <span className={`${SLOT} max-w-full sm:w-36`}>{before}</span>
        <span aria-hidden="true" className={`${SLOT} w-4 font-mono text-small text-ink-muted`}>
          →
        </span>
      </>
    ) : (
      // Nothing was there before: the two columns stay empty, or the control would read as what was.
      <>
        <span className="hidden sm:block sm:w-36" />
        <span className="hidden sm:block sm:w-4" />
      </>
    )}
    <div
      className={
        width === "text" ? "min-w-0 flex-1 basis-48 sm:max-w-md" : width === "fit" ? "min-w-0" : "w-44"
      }
    >
      {children}
    </div>
    {note ? (
      <span className="flex items-center self-center py-1 font-prose text-small text-ink-muted sm:min-h-[2.75rem] sm:self-auto sm:py-0">
        {note}
      </span>
    ) : null}
  </div>
);

/** The year is said only when it is not this one. */
const dayLabel = (day: DayKey | undefined, today: DayKey) =>
  day &&
  formatDayKey(day, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
  });

type ChangePatcher = (patch: Partial<CaptureChangeDraft>) => void;

/**
 * The deadline. Emptied it is a deadline taken away, so the control stays, says so, and offers the
 * day back: the one proposed, or the stored one when it was the proposal that took it away.
 */
const DueLine = ({
  change,
  proposed,
  today,
  disabled,
  onChange,
}: {
  change: CaptureChangeDraft;
  proposed: DayKey | null;
  today: DayKey;
  disabled: boolean;
  onChange: ChangePatcher;
}) => {
  const input = useRef<HTMLDivElement>(null);
  const stored = change.before.dueDate;
  const back = proposed ?? stored;
  return (
    <Line
      label="Scadenza"
      before={<Before figure={dayLabel(stored, today)} none="nessuna" />}
      note={
        change.dueDate ? null : (
          <>
            {stored ? "tolta" : "nessuna"}
            {back && !disabled ? (
              <button
                type="button"
                onClick={() => {
                  onChange({ dueDate: back });
                  // The button goes with the click: the focus goes to the field it has filled.
                  input.current?.querySelector("input")?.focus();
                }}
                className="ml-3 cs-control text-tiny text-ink underline underline-offset-4"
              >
                Rimetti
              </button>
            ) : null}
          </>
        )
      }
    >
      <div ref={input}>
        <Field label="Nuova scadenza" labelHidden>
          {(props) => (
            <DateInput
              {...props}
              value={change.dueDate ?? ""}
              aria-invalid={(!disabled && change.dueDate && !isReadable(change.dueDate)) || undefined}
              disabled={disabled}
              onChange={(event) => onChange({ dueDate: event.target.value || null })}
            />
          )}
        </Field>
      </div>
    </Line>
  );
};

/** Whom it waits for and when to chase, while the status of the row is «In attesa». */
const WaitingLines = ({
  change,
  today,
  isClosing,
  disabled,
  onChange,
}: {
  change: CaptureChangeDraft;
  today: DayKey;
  /** Whether another row of the proposal closes this step. */
  isClosing: boolean;
  disabled: boolean;
  onChange: ChangePatcher;
}) => {
  const { before, waitingFor, remindOn } = change;
  // What an empty control does: it leaves what is stored, or it stays empty and that is allowed. Of
  // a step that another row closes it promises nothing: a closed step waits for nobody.
  const emptyNote = (stored?: string) => (!stored ? "facoltativo" : isClosing ? null : "resta com'è");
  return (
    <>
      <Line
        label="In attesa di"
        before={<Before word={before.waitingFor} none="nessuno" />}
        note={waitingFor?.trim() ? null : emptyNote(before.waitingFor)}
        width="text"
      >
        <Field label="In attesa di" labelHidden>
          {(props) => (
            <TextInput
              {...props}
              value={waitingFor ?? ""}
              maxLength={200}
              disabled={disabled}
              onChange={(event) => onChange({ waitingFor: event.target.value || undefined })}
            />
          )}
        </Field>
      </Line>
      <Line
        label="Risentire il"
        before={<Before figure={dayLabel(before.remindOn, today)} none="nessuna data" />}
        note={remindOn ? null : emptyNote(before.remindOn)}
      >
        <Field label="Risentire il" labelHidden>
          {(props) => (
            <DateInput
              {...props}
              value={remindOn ?? ""}
              aria-invalid={(!disabled && remindOn && !isReadable(remindOn)) || undefined}
              disabled={disabled}
              onChange={(event) => onChange({ remindOn: event.target.value || undefined })}
            />
          )}
        </Field>
      </Line>
    </>
  );
};

/** The day a fact happened on: today when it is left empty. */
export const DayField = ({
  day,
  today,
  disabled,
  onChange,
}: {
  day?: DayKey;
  today: DayKey;
  disabled: boolean;
  onChange: (day?: DayKey) => void;
}) => (
  <div className="flex flex-col gap-1">
    <Field
      label="Quando"
      labelHidden
      // Of a year that cannot be meant the sentence above the buttons speaks, and not this one.
      error={
        !disabled && day && isReadable(day) && !isWritableDay(day, today)
          ? "Un giorno già passato, o oggi."
          : undefined
      }
    >
      {(props) => (
        <DateInput
          {...props}
          value={day ?? ""}
          max={today}
          aria-invalid={
            props["aria-invalid"] || (!disabled && day && !isReadable(day)) || undefined
          }
          disabled={disabled}
          onChange={(event) => onChange(event.target.value || undefined)}
        />
      )}
    </Field>
  </div>
);

/** Which lines a row shows: fixed when the proposal arrives, so that none goes while it is edited. */
const proposedFields = (change: CaptureChangeDraft) => ({
  status: change.status !== undefined,
  due: change.dueDate,
  estimate: change.estimateMinutes !== undefined,
  priority: change.priority !== undefined,
  day: change.day !== undefined,
  reason: change.reason !== undefined,
});

/** The steps that close with it, each to be left open if the person says so. */
const ClosingRows = ({
  plan,
  changeIndex,
  excluded,
  stepsById,
  disabled,
  onToggle,
}: {
  plan: CapturePlan;
  changeIndex: number;
  excluded: Set<string>;
  stepsById: Map<string, Step>;
  /** The whole row is out, or is being written. */
  disabled: boolean;
  onToggle: (key: string) => void;
}) => {
  const closing = closingSteps(plan, excluded, changeIndex);
  const isOut = excluded.has(changeKey(changeIndex));
  if (closing.length === 0) return null;
  return (
    <div className="mt-1">
      <p className="cs-label text-ink-muted">chiude anche</p>
      <ul data-cs="rows" className="mt-2 border-t border-line">
        {closing.map((entry) => {
          const key = changeStepKey(changeIndex, entry.index);
          // Held open by something under it, and not by its own tick: there is nothing to tick.
          const isHeld = !entry.kept && !excluded.has(key);
          return (
            <li
              key={key}
              className={`flex items-start gap-3 border-b border-line py-1.5 ${
                entry.kept || isOut ? "" : "opacity-50"
              }`}
              style={{ paddingLeft: `${entry.level * 1.5}rem` }}
            >
              <Toggle
                label={
                  isHeld
                    ? `«${entry.title}» resta aperto con uno step che gli sta sotto`
                    : `Chiudi anche lo step ${entry.title}`
                }
                checked={entry.kept && !isOut}
                disabled={disabled || isHeld}
                onChange={() => onToggle(key)}
              />
              <span className={`min-w-0 pt-1 ${PROSE} text-ink`}>{entry.title}</span>
              {stepsById.get(entry.stepId)?.status === "blocked" ? (
                <span className="pt-1.5">
                  <StatusChip status="blocked" />
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

type CaptureChangesProps = {
  plan: CapturePlan;
  excluded: Set<string>;
  disabled: boolean;
  today: DayKey;
  /** The tasks that close by themselves with what is ticked, from `closedByCascade`. */
  closing: string[];
  stepsById: Map<string, Step>;
  onToggle: (key: string) => void;
  onChange: (changeIndex: number, patch: Partial<CaptureChangeDraft>) => void;
};

const CaptureChanges = ({
  plan,
  excluded,
  disabled,
  today,
  closing,
  stepsById,
  onToggle,
  onChange,
}: CaptureChangesProps) => {
  const [proposed] = useState(() => plan.changes.map(proposedFields));
  const closingIds = new Set(
    plan.changes.flatMap((_, index) =>
      excluded.has(changeKey(index))
        ? []
        : closingSteps(plan, excluded, index)
            .filter((entry) => entry.kept)
            .map((entry) => entry.stepId),
    ),
  );

  return (
    <Section
      title="Cambia"
      after={closing.map((title, index) => (
        // Two tasks can have the same title.
        <p key={`${index}-${title}`} className={`mt-3 max-w-measure ${PROSE} text-ink`}>
          Con l'ultimo step si chiude anche il task «{title}».
        </p>
      ))}
    >
      {plan.changes.map((change, changeIndex) => {
        const key = changeKey(changeIndex);
        const isOut = excluded.has(key);
        const shown = proposed[changeIndex];
        const { before } = change;
        const isHeld = disabled || isOut;
        const patch: ChangePatcher = (fields) => onChange(changeIndex, fields);
        const isDated = isDatedChange(change);
        const isReasoned = isReasonedChange(change);
        // Edited back to what is stored: the writer has dropped it, so the tick is gone too. Its
        // fields stay live, because an edit is what brings it back.
        const isUnchanged = !changesSomething(change);
        return (
          <Row key={key} dropped={isOut || isUnchanged}>
            <div className="flex items-start gap-3">
              <Toggle
                label={
                  isUnchanged && !isOut
                    ? `«${change.title}» è tornato com'era: non c'è niente da scrivere`
                    : `Includi la modifica di ${change.title}`
                }
                checked={!isOut && !isUnchanged}
                disabled={disabled || (isUnchanged && !isOut)}
                onChange={() => onToggle(key)}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <p className="font-prose text-lead text-ink">
                  {change.title}
                  {change.stepId ? (
                    <span className="text-base text-ink-muted"> · {change.taskTitle}</span>
                  ) : null}
                </p>

                {shown.status ? (
                  <Line label="Stato" before={<StatusChip status={before.status} />}>
                    <Field label="Nuovo stato" labelHidden>
                      {(props) => (
                        <Select
                          {...props}
                          value={change.status}
                          disabled={isHeld}
                          onChange={(event) => patch({ status: event.target.value as TaskStatus })}
                        >
                          {STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {TASK_STATUS_LABELS[status]}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  </Line>
                ) : null}

                {(change.status ?? before.status) === "blocked" ? (
                  <WaitingLines
                    change={change}
                    today={today}
                    isClosing={change.stepId !== undefined && closingIds.has(change.stepId)}
                    disabled={isHeld}
                    onChange={patch}
                  />
                ) : null}

                {shown.due !== undefined ? (
                  <DueLine
                    change={change}
                    proposed={shown.due}
                    today={today}
                    disabled={isHeld}
                    onChange={patch}
                  />
                ) : null}

                {shown.estimate ? (
                  <Line
                    label="Stima"
                    before={
                      <Before
                        figure={formatHours({ stated: before.estimateMinutes ?? 0, attributed: 0 })}
                        none="nessuna"
                      />
                    }
                    width="fit"
                    note={
                      change.estimateMinutes === undefined && before.estimateMinutes
                        ? "resta com'è"
                        : null
                    }
                  >
                    <EstimateControl
                      label="Nuova stima, in ore"
                      minutes={change.estimateMinutes}
                      by={change.estimateBy}
                      disabled={isHeld}
                      onChange={patch}
                    />
                  </Line>
                ) : null}

                {shown.priority ? (
                  <Line
                    label="Priorità"
                    before={
                      <Before
                        word={PRIORITIES.find(({ value }) => value === before.priority)?.label}
                        none="nessuna"
                      />
                    }
                  >
                    <Field label="Nuova priorità" labelHidden>
                      {(props) => (
                        <Select
                          {...props}
                          value={change.priority ?? ""}
                          disabled={isHeld}
                          onChange={(event) =>
                            patch({
                              priority: (event.target.value || undefined) as TaskPriority | undefined,
                            })
                          }
                        >
                          {/* The way to refuse it alone, where there was none to go back to. */}
                          {before.priority ? null : <option value="">Nessuna</option>}
                          {PRIORITIES.map(({ value, label }) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  </Line>
                ) : null}

                {shown.day ? (
                  <Line
                    label="Quando"
                    note={
                      !isDated
                        ? "non serve: stato, scadenza e stima restano com'erano"
                        : change.day
                        ? null
                        : "oggi"
                    }
                  >
                    <DayField
                      day={change.day}
                      today={today}
                      disabled={isHeld || !isDated}
                      onChange={(day) => patch({ day })}
                    />
                  </Line>
                ) : null}

                {shown.reason ? (
                  <Line
                    label="Perché"
                    width="text"
                    note={isReasoned ? null : "non serve: stato e scadenza restano com'erano"}
                  >
                    <Field label="Perché" labelHidden>
                      {(props) => (
                        <TextInput
                          {...props}
                          value={change.reason ?? ""}
                          maxLength={500}
                          disabled={isHeld || !isReasoned}
                          onChange={(event) => patch({ reason: event.target.value || undefined })}
                        />
                      )}
                    </Field>
                  </Line>
                ) : null}

                <ClosingRows
                  plan={plan}
                  changeIndex={changeIndex}
                  excluded={excluded}
                  stepsById={stepsById}
                  disabled={isHeld}
                  onToggle={onToggle}
                />
              </div>
            </div>
          </Row>
        );
      })}
    </Section>
  );
};

export default CaptureChanges;
