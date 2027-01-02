/**
 * The proposal, before it becomes data.
 *
 * This screen exists because of what sits on the other side of the button. A task written wrongly is
 * a nuisance; a work-log note carrying an invented duration is a lie in next month's report, and
 * `buildTaskActivity` counts it exactly like any other duration. So nothing here is
 * read-only: every proposed row can be corrected in place or dropped, and everything arrives ticked
 * so the path with no questions asked stays two clicks — read the notes, write the plan.
 *
 * Dropping a proposed step drops what is nested under it, and leaving open a step that exists keeps
 * open what stands above it. Both rules live in `aiCapture.ts`, not here, so what the screen shows
 * and what the writer writes cannot drift apart.
 */
"use client";

import { useState } from "react";
import {
  additionKey,
  additionStepKey,
  droppedSteps,
  isPossibleDuration,
  logKey,
  outlineRows,
  taskKey,
  taskStepKey,
  type CaptureChangeDraft,
  type CaptureLogDraft,
  type CapturePlan,
  type CaptureStepDraft,
  type CaptureTaskDraft,
} from "../lib/aiCapture";
import { isReadable } from "../lib/courseForm";
import type { DayKey } from "../lib/dates";
import type { Step, StepStatus, Task, TaskStatus } from "../lib/types";
import CaptureChanges, { DayField, PRIORITIES } from "./CaptureChanges";
import { EstimateControl, Labelled, Row, Section, Toggle } from "./CaptureRow";
import {
  DateInput,
  Field,
  STEP_STATUS_LABELS,
  Select,
  TASK_STATUS_LABELS,
  TextInput,
} from "./controls";

const TASK_STATUSES: TaskStatus[] = ["todo", "in_progress", "done", "blocked"];
const STEP_STATUSES: StepStatus[] = ["todo", "in_progress", "done", "blocked"];

/** `MAX_DURATION_MINUTES` in aiCapture.ts, as the bound of the control that edits it. */
const MAX_DURATION_MINUTES = 12 * 60;

// ─── Steps ───────────────────────────────────────────────────────────────────

type StepRowsProps = {
  steps: CaptureStepDraft[];
  disabled: boolean;
  keyOf: (stepIndex: number) => string;
  excluded: Set<string>;
  onToggle: (key: string) => void;
  onChange: (stepIndex: number, patch: Partial<CaptureStepDraft>) => void;
};

const StepRows = ({ steps, disabled, keyOf, excluded, onToggle, onChange }: StepRowsProps) => {
  const rows = outlineRows(steps);
  // The same answer the writer uses, not a second implementation of it. A row is out either because
  // it was unticked or because something it hangs off was, and both have to look the same.
  const dropFlags = droppedSteps(steps, (stepIndex) => excluded.has(keyOf(stepIndex)));

  return (
    <ul data-cs="rows" className="mt-2 border-t border-line">
      {steps.map((step, stepIndex) => {
        const key = keyOf(stepIndex);
        const dropped = dropFlags[stepIndex];
        // Dropped because an ancestor was: the checkbox is locked, since including a substep whose
        // parent is out has no meaning the writer could honour.
        const droppedByAncestor = dropped && !excluded.has(key);
        const { numbering, level } = rows[stepIndex];
        return (
          <li
            key={key}
            className={`flex flex-wrap items-start gap-3 border-b border-line py-2 ${
              dropped ? "opacity-50" : ""
            }`}
            // The gutter carries the depth, exactly as on the task screen.
            style={{ paddingLeft: `${level * 1.5}rem` }}
          >
            <Toggle
              label={
                droppedByAncestor
                  ? `«${step.title}» è escluso insieme allo step da cui dipende`
                  : `Includi lo step ${step.title}`
              }
              checked={!dropped}
              disabled={disabled || droppedByAncestor}
              onChange={() => onToggle(key)}
            />
            <span data-numeric className="mt-2 w-8 shrink-0 font-mono text-tiny text-ink-muted">
              {numbering}
            </span>
            {/*
              Each control sits in a box that carries its width. The controls themselves are
              `w-full`, and a width class passed to one loses to that or wins depending on the
              order Tailwind happens to emit them in — which is how the status menu once took the
              whole row and left the title a few pixels wide.
              On a phone the row wraps: the title keeps the first line, and the status and the date
              share the one below instead of each being squeezed beside it. The title's basis is
              small enough to hold that at the deepest indent on a 360px screen (164px are left
              there); a wider one sent the title of a nested step under its own checkbox.
            */}
            <div className="min-w-0 flex-1 basis-40">
            <Field label="Titolo dello step" labelHidden>
              {(props) => (
                <TextInput
                  {...props}
                  value={step.title}
                  required
                  aria-invalid={step.title.trim() ? undefined : true}
                  disabled={disabled || dropped}
                  onChange={(event) => onChange(stepIndex, { title: event.target.value })}
                />
              )}
            </Field>
            </div>
            <div className="flex-1 basis-28 sm:w-32 sm:flex-none">
            <Field label="Stato dello step" labelHidden>
              {(props) => (
                <Select
                  {...props}
                  value={step.status}
                  disabled={disabled || dropped}
                  onChange={(event) =>
                    onChange(stepIndex, { status: event.target.value as StepStatus })
                  }
                >
                  {STEP_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STEP_STATUS_LABELS[status]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            </div>
            {/* A step's own date: a day the notes put on this piece of the work, not on the whole. */}
            <div className="flex-1 basis-36 sm:w-40 sm:flex-none">
            <Field label="Scadenza dello step" labelHidden>
              {(props) => (
                <DateInput
                  {...props}
                  value={step.dueDate ?? ""}
                  aria-invalid={(!disabled && !dropped && step.dueDate && !isReadable(step.dueDate)) || undefined}
                  disabled={disabled || dropped}
                  onChange={(event) =>
                    onChange(stepIndex, { dueDate: event.target.value || undefined })
                  }
                />
              )}
            </Field>
            </div>
            <div className="sm:w-32">
              <EstimateControl
                label="Stima dello step, in ore"
                minutes={step.estimateMinutes}
                by={step.estimateBy}
                stacked
                disabled={disabled || dropped}
                onChange={(patch) => onChange(stepIndex, patch)}
              />
            </div>
            {step.status === "blocked" ? (
              <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 sm:pl-[4.25rem]">
                <span aria-hidden="true" className="cs-label text-ink-muted">
                  In attesa di
                </span>
                <div className="min-w-0 flex-1 basis-40 sm:max-w-sm">
                  <Field label="Chi o che cosa aspetta lo step" labelHidden>
                    {(props) => (
                      <TextInput
                        {...props}
                        value={step.waitingFor ?? ""}
                        maxLength={200}
                        disabled={disabled || dropped}
                        onChange={(event) =>
                          onChange(stepIndex, { waitingFor: event.target.value || undefined })
                        }
                      />
                    )}
                  </Field>
                </div>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
};

// ─── A new task's course ─────────────────────────────────────────────────────

type TaskCourseProps = {
  task: CaptureTaskDraft;
  today: DayKey;
  disabled: boolean;
  onChange: (patch: Partial<CaptureTaskDraft>) => void;
};

/** What a new task is estimated at, whom it waits for, and the day it was started or finished. */
const TaskCourse = ({ task, today, disabled, onChange }: TaskCourseProps) => {
  // Whether the proposal gave a day, asked once: an emptied field stays where it is.
  const [hasDay] = useState(task.day !== undefined);
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <Labelled label="Stima">
        <EstimateControl
          label="Stima del task, in ore"
          minutes={task.estimateMinutes}
          by={task.estimateBy}
          disabled={disabled}
          onChange={onChange}
        />
      </Labelled>
      {task.status === "blocked" ? (
        <>
          <Labelled label="In attesa di">
            <div className="w-56 min-w-0">
              <Field label="Chi o che cosa aspetta il task" labelHidden>
                {(props) => (
                  <TextInput
                    {...props}
                    value={task.waitingFor ?? ""}
                    maxLength={200}
                    disabled={disabled}
                    onChange={(event) => onChange({ waitingFor: event.target.value || undefined })}
                  />
                )}
              </Field>
            </div>
          </Labelled>
          <Labelled label="Risentire il">
            <div className="w-44 min-w-0">
              <Field label="Risentire il" labelHidden>
                {(props) => (
                  <DateInput
                    {...props}
                    value={task.remindOn ?? ""}
                    aria-invalid={
                      (!disabled && task.remindOn && !isReadable(task.remindOn)) || undefined
                    }
                    disabled={disabled}
                    onChange={(event) => onChange({ remindOn: event.target.value || undefined })}
                  />
                )}
              </Field>
            </div>
          </Labelled>
        </>
      ) : null}
      {hasDay ? (
        <Labelled label="Quando">
          <div className="w-44 min-w-0">
            <DayField
              day={task.day}
              today={today}
              disabled={disabled || task.status === "todo"}
              onChange={(day) => onChange({ day })}
            />
          </div>
          {task.status === "todo" || !task.day ? (
            <span className="font-prose text-small text-ink-muted">
              {task.status === "todo" ? "non serve: è ancora da fare" : "oggi"}
            </span>
          ) : null}
        </Labelled>
      ) : null}
    </div>
  );
};

// ─── The review ──────────────────────────────────────────────────────────────

export type CaptureReviewProps = {
  plan: CapturePlan;
  excluded: Set<string>;
  /** True while the plan is being written: every control freezes rather than racing the writes. */
  disabled: boolean;
  /** In a dialog, where four controls abreast would cut the longest of their words. */
  narrow?: boolean;
  /** No note can be dated after it: see `futureLogCount`. */
  today: DayKey;
  /** What will be written, from `selectedPlan`: a note of a task left out is not in it. */
  written: CapturePlan;
  /** The tasks that would close by themselves, from `closedByCascade`. */
  closing: string[];
  tasksById: Map<string, Task>;
  stepsById: Map<string, Step>;
  onToggle: (key: string) => void;
  onChangeChange: (changeIndex: number, patch: Partial<CaptureChangeDraft>) => void;
  onTaskChange: (taskIndex: number, patch: Partial<CaptureTaskDraft>) => void;
  onTaskStepChange: (
    taskIndex: number,
    stepIndex: number,
    patch: Partial<CaptureStepDraft>,
  ) => void;
  onAdditionStepChange: (
    additionIndex: number,
    stepIndex: number,
    patch: Partial<CaptureStepDraft>,
  ) => void;
  onLogChange: (logIndex: number, patch: Partial<CaptureLogDraft>) => void;
};

const CaptureReview = ({
  plan,
  excluded,
  disabled,
  narrow = false,
  today,
  written,
  closing,
  tasksById,
  stepsById,
  onToggle,
  onChangeChange,
  onTaskChange,
  onTaskStepChange,
  onAdditionStepChange,
  onLogChange,
}: CaptureReviewProps) => (
  <>
    {plan.changes.length > 0 ? (
      <CaptureChanges
        plan={plan}
        excluded={excluded}
        disabled={disabled}
        today={today}
        closing={closing}
        stepsById={stepsById}
        onToggle={onToggle}
        onChange={onChangeChange}
      />
    ) : null}

    {plan.tasks.length > 0 ? (
      <Section title="Task nuovi">
        {plan.tasks.map((task, taskIndex) => {
          const key = taskKey(taskIndex);
          const dropped = excluded.has(key);
          return (
            <Row key={key} dropped={dropped}>
              <div className="flex items-start gap-3">
                <Toggle
                  label={`Includi il task ${task.title}`}
                  checked={!dropped}
                  disabled={disabled}
                  onChange={() => onToggle(key)}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <Field label="Titolo del task" labelHidden>
                    {(props) => (
                      <TextInput
                        {...props}
                        value={task.title}
                        required
                        aria-invalid={task.title.trim() ? undefined : true}
                        disabled={disabled || dropped}
                        onChange={(event) => onTaskChange(taskIndex, { title: event.target.value })}
                      />
                    )}
                  </Field>

                  <div className={`grid gap-3 ${narrow ? "sm:grid-cols-2" : "sm:grid-cols-4"}`}>
                    <Field label="Stato" labelHidden>
                      {(props) => (
                        <Select
                          {...props}
                          value={task.status}
                          disabled={disabled || dropped}
                          onChange={(event) =>
                            onTaskChange(taskIndex, { status: event.target.value as TaskStatus })
                          }
                        >
                          {TASK_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {TASK_STATUS_LABELS[status]}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>

                    <Field label="Priorità" labelHidden>
                      {(props) => (
                        <Select
                          {...props}
                          value={task.priority ?? ""}
                          disabled={disabled || dropped}
                          onChange={(event) =>
                            onTaskChange(taskIndex, {
                              priority: (event.target.value ||
                                undefined) as CaptureTaskDraft["priority"],
                            })
                          }
                        >
                          <option value="">Nessuna priorità</option>
                          {PRIORITIES.map((priority) => (
                            <option key={priority.value} value={priority.value}>
                              {priority.label}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>

                    <Field label="Scadenza" labelHidden>
                      {(props) => (
                        <DateInput
                          {...props}
                          value={task.dueDate ?? ""}
                          aria-invalid={(!dropped && task.dueDate && !isReadable(task.dueDate)) || undefined}
                          disabled={disabled || dropped}
                          onChange={(event) =>
                            onTaskChange(taskIndex, { dueDate: event.target.value || undefined })
                          }
                        />
                      )}
                    </Field>

                    <Field label="Tag, separati da virgola" labelHidden>
                      {(props) => (
                        <TextInput
                          {...props}
                          className="font-mono text-small"
                          placeholder="tag, separati, da virgola"
                          /*
                            Uncontrolled, and it has to be. The stored
                            value is an array; deriving `value` from it on every keystroke normalised
                            the separator away before the next render, so typing a comma put it in
                            the DOM and React took it straight back out — a second tag could never be
                            entered at all. The field holds the raw text, the plan holds the array,
                            and they only need to agree at the moment of writing. The rest of the app
                            solves the same problem by keeping the raw string in form state until
                            submit; here the row IS the form.
                          */
                          defaultValue={task.tags.join(", ")}
                          disabled={disabled || dropped}
                          onChange={(event) =>
                            onTaskChange(taskIndex, {
                              tags: event.target.value
                                .split(",")
                                .map((tag) => tag.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      )}
                    </Field>
                  </div>

                  <TaskCourse
                    task={task}
                    today={today}
                    disabled={disabled || dropped}
                    onChange={(patch) => onTaskChange(taskIndex, patch)}
                  />

                  {task.steps.length > 0 ? (
                    <StepRows
                      steps={task.steps}
                      disabled={disabled || dropped}
                      excluded={excluded}
                      keyOf={(stepIndex) => taskStepKey(taskIndex, stepIndex)}
                      onToggle={onToggle}
                      onChange={(stepIndex, patch) => onTaskStepChange(taskIndex, stepIndex, patch)}
                    />
                  ) : null}
                </div>
              </div>
            </Row>
          );
        })}
      </Section>
    ) : null}

    {plan.additions.length > 0 ? (
      <Section title="Step da aggiungere a task che esistono già">
        {plan.additions.map((addition, additionIndex) => {
          const key = additionKey(additionIndex);
          const dropped = excluded.has(key);
          const target = tasksById.get(addition.taskId);
          return (
            <Row key={key} dropped={dropped}>
              <div className="flex items-start gap-3">
                <Toggle
                  label={`Includi gli step per ${target?.title ?? "questo task"}`}
                  checked={!dropped}
                  disabled={disabled}
                  onChange={() => onToggle(key)}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-prose text-lead text-ink">{target?.title ?? addition.taskId}</p>
                  <StepRows
                    steps={addition.steps}
                    disabled={disabled || dropped}
                    excluded={excluded}
                    keyOf={(stepIndex) => additionStepKey(additionIndex, stepIndex)}
                    onToggle={onToggle}
                    onChange={(stepIndex, patch) =>
                      onAdditionStepChange(additionIndex, stepIndex, patch)
                    }
                  />
                </div>
              </div>
            </Row>
          );
        })}
      </Section>
    ) : null}

    {plan.logs.length > 0 ? (
      <Section title="Work log">
        {plan.logs.map((log, logIndex) => {
          const key = logKey(logIndex);
          const dropped = excluded.has(key);
          // The note hangs off a task that exists, or off one further up this same proposal. In
          // the second case the title has to come from the plan — there is no document to look up
          // yet, which is the whole reason `taskRef` exists.
          const proposed = log.taskRef
            ? plan.tasks.find((task) => task.ref === log.taskRef)
            : undefined;
          const target = log.taskId ? tasksById.get(log.taskId) : undefined;
          const targetTitle = target?.title ?? proposed?.title ?? log.taskId ?? "";
          const step = log.stepId ? stepsById.get(log.stepId) : undefined;
          return (
            <Row key={key} dropped={dropped}>
              <div className="flex items-start gap-3">
                <Toggle
                  label={`Includi la nota su ${targetTitle || "questo task"}`}
                  checked={!dropped}
                  disabled={disabled}
                  onChange={() => onToggle(key)}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <p className="font-prose text-base text-ink">
                    {targetTitle}
                    {/* A task that does not exist yet is worth marking: this note lands only if
                        the proposal above it is written too. */}
                    {proposed ? (
                      <span className="cs-control text-tiny text-ink-muted"> · task nuovo</span>
                    ) : null}
                    {step ? <span className="text-ink-muted"> · {step.title}</span> : null}
                  </p>
                  <Field label="Nota" labelHidden>
                    {(props) => (
                      <TextInput
                        {...props}
                        value={log.message}
                        disabled={disabled || dropped}
                        onChange={(event) => onLogChange(logIndex, { message: event.target.value })}
                      />
                    )}
                  </Field>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    {/*
                      Minutes that will be read back as fact, so the field is named and its unit is
                      said: the estimates on this same screen are in hours.
                    */}
                    <Labelled label="Durata">
                    {/* The width is the box's, not the control's: see the comment on the step rows. */}
                    <div className="w-24">
                    <Field label="Durata in minuti" labelHidden>
                      {(props) => (
                        <TextInput
                          {...props}
                          type="number"
                          min={1}
                          max={MAX_DURATION_MINUTES}
                          step={1}
                          placeholder="—"
                          className="font-mono text-small"
                          value={log.durationMinutes ?? ""}
                          aria-invalid={
                            (written.logs.includes(log) &&
                              log.durationMinutes !== undefined &&
                              !isPossibleDuration(log.durationMinutes)) ||
                            undefined
                          }
                          disabled={disabled || dropped}
                          onChange={(event) =>
                            onLogChange(logIndex, {
                              durationMinutes: event.target.value
                                ? Number(event.target.value)
                                : undefined,
                            })
                          }
                        />
                      )}
                    </Field>
                    </div>
                    <span className="font-prose text-small text-ink-muted">minuti</span>
                    </Labelled>
                    <Labelled label="Giorno">
                    <div className="w-44">
                    <Field label="Giorno della nota" labelHidden>
                      {(props) => (
                        <DateInput
                          {...props}
                          value={log.dayKey ?? ""}
                          max={today}
                          aria-invalid={(written.logs.includes(log) && log.dayKey && (log.dayKey > today || !isReadable(log.dayKey))) ||
                            undefined}
                          disabled={disabled || dropped}
                          onChange={(event) =>
                            onLogChange(logIndex, { dayKey: event.target.value || undefined })
                          }
                        />
                      )}
                    </Field>
                    </div>
                    </Labelled>
                  </div>
                </div>
              </div>
            </Row>
          );
        })}
      </Section>
    ) : null}

    {plan.unclear.length > 0 ? (
      <Section title="Da sapere prima di scrivere">
        {/* Keyed by position: the model can legitimately raise the same doubt twice. */}
        {plan.unclear.map((note, index) => (
          <li key={`${index}-${note}`} className="border-b border-line py-3">
            <p className="max-w-measure font-prose text-base text-ink-muted">{note}</p>
          </li>
        ))}
      </Section>
    ) : null}
  </>
);

export default CaptureReview;
