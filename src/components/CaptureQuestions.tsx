/**
 * The questions Cattura asks before it proposes.
 *
 * One round, and every part of it optional: each question can be left alone, and the whole set can
 * be skipped. The answers are ready-made options plus a free one, because the point of asking is to
 * save typing, not to move it from the notes into four more boxes.
 *
 * The screen holds the answers as ticks and typed text (`CaptureAnswer`); what the model later
 * reads is produced from them by `describeAnswer`, in one place. One case is deliberately not an
 * answer: «Altro» ticked with nothing typed. It is shown ticked, and it is sent as unanswered.
 */
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { TextInput } from "./controls";
import {
  MAX_OTHER_LENGTH,
  blankAnswer,
  type CaptureAnswer,
  type CaptureQuestion,
} from "../lib/aiInterview";

type QuestionProps = {
  index: number;
  question: CaptureQuestion;
  answer: CaptureAnswer;
  disabled: boolean;
  onChange: (answer: CaptureAnswer) => void;
};

const optionInput = "mt-1.5 h-4 w-4 shrink-0 accent-ink";

const Question = ({ index, question, answer, disabled, onChange }: QuestionProps) => {
  const id = useId();
  /**
   * «Altro» is an option like the others, and its text is kept here rather than in the answer.
   *
   * In a single-choice question, picking a ready answer after typing one has to stop the typed one
   * from being sent — without throwing it away, because the next click may well be back on «Altro».
   * So the text lives beside the answer and enters it only while «Altro» is the option picked.
   *
   * Both start from the answer, never from blank: if this row is mounted again over an answer that
   * already holds typed text, the text has to be on screen, or it would be sent without being seen.
   */
  const [otherPicked, setOtherPicked] = useState(answer.other !== "");
  const [otherText, setOtherText] = useState(answer.other);

  const answered = answer.choices.length > 0 || otherPicked;

  const pickOption = (optionIndex: number) => {
    if (question.multiple) {
      const has = answer.choices.includes(optionIndex);
      onChange({
        ...answer,
        choices: has
          ? answer.choices.filter((choice) => choice !== optionIndex)
          : [...answer.choices, optionIndex].sort((a, b) => a - b),
      });
      return;
    }
    setOtherPicked(false);
    onChange({ choices: [optionIndex], other: "" });
  };

  const pickOther = () => {
    if (question.multiple) {
      const next = !otherPicked;
      setOtherPicked(next);
      onChange({ ...answer, other: next ? otherText : "" });
      return;
    }
    setOtherPicked(true);
    onChange({ choices: [], other: otherText });
  };

  const clear = () => {
    setOtherPicked(false);
    onChange(blankAnswer());
  };

  const inputType = question.multiple ? "checkbox" : "radio";

  return (
    <li className="border-b border-line py-5">
      <fieldset disabled={disabled} aria-describedby={question.why ? `${id}-why` : undefined}>
        <legend className="max-w-measure font-prose text-prose text-ink">
          <span data-numeric className="mr-3 font-mono text-tiny text-ink-muted">
            {index + 1}
          </span>
          {question.text}
        </legend>
        {question.why ? (
          <p id={`${id}-why`} className="mt-1 max-w-measure font-prose text-base text-ink-muted">
            {question.why}
          </p>
        ) : null}
        {/* Round or square boxes are the only other sign of this, and not everyone reads them. */}
        {question.multiple ? (
          <p className="mt-1 max-w-measure font-mono text-tiny text-ink-muted">
            Puoi scegliere più di una risposta.
          </p>
        ) : null}

        <div className="mt-3 flex max-w-measure flex-col gap-2">
          {question.options.map((option, optionIndex) => (
            <label key={option} className="flex items-start gap-3 font-prose text-base text-ink">
              <input
                type={inputType}
                name={`${id}-answer`}
                className={optionInput}
                checked={answer.choices.includes(optionIndex)}
                onChange={() => pickOption(optionIndex)}
              />
              <span>{option}</span>
            </label>
          ))}

          <label className="flex items-start gap-3 font-prose text-base text-ink">
            <input
              type={inputType}
              name={`${id}-answer`}
              className={optionInput}
              checked={otherPicked}
              onChange={pickOther}
            />
            <span>Altro, lo scrivo io</span>
          </label>

          {otherPicked ? (
            <div className="pl-7">
              <label htmlFor={`${id}-other`} className="sr-only">
                La tua risposta alla domanda {index + 1}
              </label>
              <TextInput
                id={`${id}-other`}
                value={otherText}
                maxLength={MAX_OTHER_LENGTH}
                placeholder="Scrivi la tua risposta"
                onChange={(event) => {
                  setOtherText(event.target.value);
                  onChange({ ...answer, other: event.target.value });
                }}
              />
            </div>
          ) : null}
        </div>

        {/*
          A radio cannot be unticked, so without this a single-choice question, once touched, could
          never go back to "left alone" — and leaving a question alone is a promise this screen makes.
        */}
        {answered ? (
          <button
            type="button"
            onClick={clear}
            className="mt-3 font-mono text-tiny text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            Togli la risposta
          </button>
        ) : null}
      </fieldset>
    </li>
  );
};

type Props = {
  /** What the model says it has understood so far. May be empty. */
  note: string;
  questions: CaptureQuestion[];
  answers: CaptureAnswer[];
  disabled: boolean;
  onAnswer: (index: number, answer: CaptureAnswer) => void;
};

const CaptureQuestions = ({ note, questions, answers, disabled, onAnswer }: Props) => {
  /**
   * The questions arrive in place of a proposal, under a button that has just gone inert.
   *
   * Focus is moved to their heading so that a keyboard or a screen reader lands on what the screen
   * is now waiting for, instead of staying on a control that no longer does anything.
   */
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
  <section className="mt-10" aria-labelledby="domande">
    <h2
      id="domande"
      ref={heading}
      tabIndex={-1}
      className="font-mono text-micro uppercase tracking-wider text-ink-muted focus:outline-none"
    >
      Prima della proposta
    </h2>
    {note ? <p className="mt-3 max-w-measure font-prose text-base text-ink">{note}</p> : null}
    <ol className="mt-3 border-t border-line">
      {questions.map((question, index) => (
        <Question
          // By position: the list is never reordered, and two questions may share their words.
          key={index}
          index={index}
          question={question}
          answer={answers[index] ?? blankAnswer()}
          disabled={disabled}
          onChange={(answer) => onAnswer(index, answer)}
        />
      ))}
    </ol>
  </section>
  );
};

export default CaptureQuestions;
