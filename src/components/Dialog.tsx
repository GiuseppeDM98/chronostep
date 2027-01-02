/**
 * A dialog that behaves like one.
 *
 * The previous modals were `<div>`s with a fixed overlay: no role, no `aria-modal`, no focus trap,
 * no focus restore, no way to dismiss by backdrop, the page behind still scrolling, and a fixed
 * height that clipped the form at both ends on a short viewport with no way to scroll to the
 * clipped parts. Everything here exists to close one of those.
 *
 * The unsaved-changes behaviour is a deliberate departure from the old one. Escape used to be
 * REFUSED while a text field differed from its opening value, leaving the X button — which
 * discarded everything without asking — as the only exit. Both halves were wrong: the guard blocked
 * the safe gesture and left the destructive one unguarded. Now every dismissal routes through the
 * same confirmation, and the confirmation offers both answers explicitly. A form's «Annulla» is in
 * the caller's footer: it reaches the confirmation through the `requestClose` the footer is given.
 * Calling `onClose` from there closes at once, which is right only for a dialog with no form.
 */
"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

const isField = (element: unknown): element is HTMLElement =>
  element instanceof HTMLInputElement ||
  element instanceof HTMLTextAreaElement ||
  element instanceof HTMLSelectElement;

/**
 * Whether the focus comes back here after the discard band, or after the control was off for a while.
 * A field does. So does what the caller marks as sending (`data-sends`) or as a place to read from
 * (`data-returns`): where a field sends on Enter, going back to that field instead would make the
 * next Enter send.
 */
const takesFocusBack = (element: unknown): element is HTMLElement =>
  isField(element) ||
  (element instanceof HTMLElement && element.closest("[data-sends]") !== null) ||
  (element instanceof HTMLElement && element.hasAttribute("data-returns"));

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type DialogProps = {
  open: boolean;
  title: string;
  /** A short line under the title. Optional; the title carries the weight. */
  description?: string;
  /** True while the form holds edits that dismissing would throw away. */
  hasUnsavedChanges?: boolean;
  onClose: () => void;
  children: ReactNode;
  /**
   * The actions under the form. A function receives the dialog's own way out, which asks before
   * discarding edits: a form's «Annulla» calls it, so it asks like Escape and the cross do.
   */
  footer?: ReactNode | ((requestClose: () => void) => ReactNode);
  /** Where the focus goes on open. Without it, see the effect that runs on open. */
  initialFocusRef?: RefObject<HTMLElement>;
  /** Called when the dialog gives the focus back by itself: after the discard band, or a control was off. */
  onFocusReturned?: () => void;
};

const Dialog = ({
  open,
  title,
  description,
  hasUnsavedChanges = false,
  onClose,
  children,
  footer,
  initialFocusRef,
  onFocusReturned,
}: DialogProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const titleId = useId();
  const descriptionId = useId();

  const requestClose = useCallback(() => {
    if (hasUnsavedChanges) {
      setConfirmingDiscard(true);
      return;
    }
    onClose();
  }, [hasUnsavedChanges, onClose]);

  // Remember who opened the dialog, and give that element the focus back on close. Without this a
  // keyboard user lands back at the top of the document every time they dismiss one.
  // The opener is read here, while rendering, on the render that opens the dialog: by the time an effect
  // runs, a field with `autoFocus` inside the dialog already holds the focus, and what was
  // remembered was that field, which is gone at close.
  const wasOpenRef = useRef(false);
  if (open && !wasOpenRef.current && typeof document !== "undefined") {
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
  }
  wasOpenRef.current = open;

  // The band is there only while there is something to discard: put the field back as it was, or
  // send the form, and it goes.
  const asking = confirmingDiscard && hasUnsavedChanges;
  const askingRef = useRef(false);
  askingRef.current = asking;
  // Nothing left to discard: the question is withdrawn, not kept for the next edit to bring back.
  useEffect(() => {
    if (!hasUnsavedChanges) setConfirmingDiscard(false);
  }, [hasUnsavedChanges]);

  // A form switches its fields off while it is sent, and the one that held the focus loses it to
  // <body>. When the save fails the fields come back, and so does the focus: whoever saved with
  // Enter is in the field again, to correct it or to press Enter once more.
  // Not every control: a button of the discard band is gone when it has answered, and «Salva» is not
  // where whoever has just read an error wants to be. See `takesFocusBack`.
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  // Walking to the band's buttons with Tab passes over other controls: those are not where the
  // person was when it asked. True only while that key is down, so that a focus moved by a script
  // meanwhile, to a proposal that has just arrived, does count.
  const isWalkingRef = useRef(false);
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const remember = (event: FocusEvent) => {
      if (askingRef.current && isWalkingRef.current) return;
      if (takesFocusBack(event.target)) lastFocusedRef.current = event.target;
    };
    // Who stops on the way to write in a field is there, and no longer walking.
    const settle = (event: Event) => {
      isWalkingRef.current = false;
      if (isField(event.target)) lastFocusedRef.current = event.target;
    };
    panel?.addEventListener("focusin", remember);
    panel?.addEventListener("input", settle);
    // A field with `autoFocus` took the focus before this listener was there.
    const now = document.activeElement;
    if (panel && takesFocusBack(now) && panel.contains(now)) lastFocusedRef.current = now;
    return () => {
      panel?.removeEventListener("focusin", remember);
      panel?.removeEventListener("input", settle);
      lastFocusedRef.current = null;
    };
  }, [open]);
  useEffect(() => {
    const last = lastFocusedRef.current;
    if (!open || !last || document.activeElement !== document.body) return;
    // A place to read from can be taller than the window: the focus must not scroll it to its top.
    if (last.isConnected && !last.matches(":disabled")) {
      last.focus({ preventScroll: last.hasAttribute("data-returns") });
      onFocusReturned?.();
    }
  });

  // Whether a press of the pointer began in the dialog. The second of a double click whose first
  // opened it did not: it belongs to the button underneath, and here it would dismiss the dialog, press
  // its cross or take the focus from its field.
  const pressedHereRef = useRef(false);

  // True from an opening until Enter is pressed afresh or comes up: see the Enter branch below.
  const enterFromOpeningRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setConfirmingDiscard(false);
    enterFromOpeningRef.current = true;
    pressedHereRef.current = false;

    // The element the caller names comes first. Without one, a field that asked for the focus with
    // `autoFocus` already holds it and keeps it; otherwise the first control takes it, which is the
    // cross that closes the dialog.
    const panel = panelRef.current;
    if (initialFocusRef?.current) initialFocusRef.current.focus();
    else if (!panel?.contains(document.activeElement)) {
      const firstFocusable = panel?.querySelector<HTMLElement>(FOCUSABLE);
      (firstFocusable ?? panel)?.focus();
    }

    return () => {
      restoreFocusRef.current?.focus?.();
      // Not left for the next opening to clear: that one would paint the band once before it did.
      setConfirmingDiscard(false);
    };
    // The ref is read at the opening alone: one handed over later must not move the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // The page behind a modal must not scroll: on a trackpad it is otherwise impossible to tell which
  // of the two surfaces is moving.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      // A letter still being composed out of several keys: Escape and Enter are the keyboard's own.
      // Safari ends the composition before that key, and tells it only by the code 229.
      if (event.isComposing || event.keyCode === 229) return;

      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
        return;
      }

      // While the band asks, a key must not answer with a third thing on what the caller marks as
      // sending (`data-sends`): Escape from a button that writes leaves the focus on that button,
      // and the next Enter would write what the band is asking whether to discard.
      if (askingRef.current && (event.key === "Enter" || (event.key === " " && !isField(event.target)))) {
        if ((event.target as Element).closest?.("[data-sends]")) {
          event.preventDefault();
          return;
        }
      }

      // A key held down counts once. The dialog opens with the focus in a field of its form, so
      // the repeats of the Enter that opened it would submit that form untouched: «Modifica»
      // saved by itself. A textarea keeps them, there they are new lines — but not the repeats of
      // the Enter that opened the dialog: they filled a note nobody had touched with empty lines.
      if (event.key === "Enter") {
        // While the band asks «scartare o continuare?», Enter in a one-line field would answer
        // with a third thing: it would submit the form.
        if (askingRef.current && event.target instanceof HTMLInputElement) {
          event.preventDefault();
          return;
        }
        if (!event.repeat) enterFromOpeningRef.current = false;
        else if (enterFromOpeningRef.current || !(event.target instanceof HTMLTextAreaElement)) {
          event.preventDefault();
        }
        return;
      }

      if (event.key !== "Tab") return;
      isWalkingRef.current = true;

      // Focus trap. Tab must not reach the page behind, which is inert to a mouse but perfectly
      // reachable by keyboard without this.
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        // `:disabled` and not the attribute: a field switched off by its fieldset has none.
        (element) => !element.matches(":disabled") && element.offsetParent !== null,
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      // The focus can be nowhere, on the panel itself after a click on its ground, on a field that
      // was disabled while its form is sent, or on a heading that took it by script. Tab goes on
      // from there, and never to the page behind.
      const active = document.activeElement;
      if (!focusable.includes(active as HTMLElement)) {
        event.preventDefault();
        const side = event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
        const ahead = focusable.filter((element) => active && active.compareDocumentPosition(element) & side);
        (event.shiftKey ? ahead[ahead.length - 1] ?? last : ahead[0] ?? first).focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Enter") enterFromOpeningRef.current = false;
      if (event.key === "Tab") isWalkingRef.current = false;
      // Some browsers press a button when Space comes up, whatever became of the key going down.
      if (askingRef.current && event.key === " " && !isField(event.target)) {
        if ((event.target as Element).closest?.("[data-sends]")) event.preventDefault();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keyup", onKeyUp, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("keyup", onKeyUp, true);
    };
  }, [open, requestClose]);

  // The same held Enter outlives the dialog it closed: the focus is back on the opener, and the
  // next repeat would open the dialog again. Repeats are swallowed until the key comes up.
  useEffect(() => {
    if (!open) return;
    return () => {
      const swallow = (event: KeyboardEvent) => {
        if (event.key !== "Enter") return;
        if (event.repeat) event.preventDefault();
        else release();
      };
      const release = () => {
        document.removeEventListener("keydown", swallow, true);
        document.removeEventListener("keyup", release, true);
      };
      document.addEventListener("keydown", swallow, true);
      document.addEventListener("keyup", release, true);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-scrim px-4 py-6 sm:py-12"
      onMouseDown={(event) => {
        // Only a click that both starts and ends on the backdrop dismisses; otherwise a drag that
        // began inside a text field and released outside would throw the form away.
        if (event.target === event.currentTarget) requestClose();
      }}
      onMouseDownCapture={(event) => {
        isWalkingRef.current = false;
        if (event.detail <= 1) pressedHereRef.current = true;
        if (pressedHereRef.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onClickCapture={(event) => {
        if (pressedHereRef.current || event.detail <= 1) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        data-cs="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        // max-height plus internal scrolling is what keeps a long form reachable on a short screen.
        // Where the window is small both ways (a page zoomed to 400%) title and foot would leave the
        // form a slit: there the whole panel scrolls, in the veil around it.
        className="flex max-h-[calc(100dvh-3rem)] max-sm:[@media(max-height:30rem)]:max-h-none w-full max-w-2xl flex-col border border-line bg-panel shadow-panel outline-none"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <h2 id={titleId} data-cs="title" className="font-prose text-title text-ink">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 cs-control text-tiny text-ink-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Chiudi"
            className="-mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center text-ink-muted transition-colors hover:text-ink"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4">
              <path
                d="M5 5l10 10M15 5L5 15"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        {asking ? (
          // An alert: «Annulla» is at the foot and the band appears at the top, where the focus is not.
          <div role="alert" className="border-b border-warn bg-warn-field px-6 py-4">
            <p className="font-prose text-base text-ink">
              Ci sono modifiche non salvate. Se chiudi adesso vanno perse.
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                data-cs="compact"
                onClick={onClose}
                className="border border-line-strong px-3 py-2 cs-control text-tiny font-medium text-ink transition-colors hover:bg-sunken"
              >
                Scarta le modifiche
              </button>
              <button
                type="button"
                data-cs="compact"
                data-variant="primary"
                onClick={() => setConfirmingDiscard(false)}
                className="bg-inverse-ground px-3 py-2 cs-control text-tiny font-medium text-inverse-ink transition-opacity hover:opacity-90"
              >
                Continua a modificare
              </button>
            </div>
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer ? (
          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-6 py-4">
            {typeof footer === "function" ? footer(requestClose) : footer}
          </footer>
        ) : null}
      </div>
    </div>
  );
};

export default Dialog;
