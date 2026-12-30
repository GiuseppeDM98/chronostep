/**
 * The keyboard of a group of buttons that behaves as radios: one stop for Tab, then the arrows,
 * which move the focus and choose at once. It is what a native radio group does, and what
 * `role="radiogroup"` promises to whoever hears it announced.
 */
"use client";

import { useRef, type KeyboardEvent } from "react";

const STEP_BY_KEY: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

export const useRadioGroup = <T extends string>(
  values: readonly T[],
  selected: T,
  choose: (next: T) => void,
) => {
  const buttons = useRef(new Map<T, HTMLButtonElement>());

  /** The props of the button that stands for `value`. */
  return (value: T) => ({
    ref: (element: HTMLButtonElement | null) => {
      if (element) buttons.current.set(value, element);
      else buttons.current.delete(value);
    },
    type: "button" as const,
    role: "radio",
    "aria-checked": value === selected,
    tabIndex: value === selected ? 0 : -1,
    onClick: () => choose(value),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      // A key held down would choose, and save, many times a second.
      if (event.repeat && (event.key === "Enter" || event.key in STEP_BY_KEY)) {
        event.preventDefault();
        return;
      }
      const step = STEP_BY_KEY[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const next = values[(values.indexOf(value) + step + values.length) % values.length];
      buttons.current.get(next)?.focus();
      choose(next);
    },
  });
};
