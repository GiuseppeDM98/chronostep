/**
 * Saves that failed after the dialog they were sent from was gone.
 *
 * Such a failure has no dialog left to show it. Kept on the page that sent it, it was above the
 * fold for whoever had scrolled, and gone with the page for whoever had left it: so it is kept
 * here, above the pages, and the shell shows it wherever the person is. Each note belongs to the
 * account that made the save, since it carries a title that account typed, and it stays until it
 * is dismissed: a later save must not take it away unread. In memory only: a reload loses it.
 */
export type LostSave = { id: number; uid: string; text: string };

export const createLostSaves = () => {
  let notes: LostSave[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((listener) => listener());
  return {
    add: (uid: string, text: string): void => {
      notes = [...notes, { id: nextId, uid, text }];
      nextId += 1;
      changed();
    },
    /** By id, not by position: the note under a dismissed one slides into its place. */
    dismiss: (id: number): void => {
      notes = notes.filter((note) => note.id !== id);
      changed();
    },
    /** The same array until something changes, as `useSyncExternalStore` asks. */
    all: (): LostSave[] => notes,
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

const isConnectionCode = (code: unknown) => code === "unavailable" || code === "deadline-exceeded";

/**
 * What the note says went wrong: the app's own sentence when the failure has one, otherwise the
 * fallback and why, when it is known. The database's own words are not repeated («evaluation
 * error at L150:22…», which an open dialog still shows); its code is read instead. A refusal
 * does not say why: the rules refuse a thing that is gone and a title that is too long with the
 * same code. A write does not fail for a missing connection, it waits; only a read does, and a
 * change to a task or a step begins with one.
 */
export const describeLostSave = (error: unknown, fallbackMessage: string): string => {
  if (!(error instanceof Error)) return fallbackMessage;
  if (error.name !== "FirebaseError") return error.message || fallbackMessage;
  const code = (error as { code?: unknown }).code;
  if (code === "permission-denied") return `${fallbackMessage} Il database ha rifiutato il salvataggio.`;
  if (code === "not-found") return `${fallbackMessage} Non c'è più: è stato eliminato.`;
  if (isConnectionCode(code)) return `${fallbackMessage} La connessione non c'era.`;
  return fallbackMessage;
};

/**
 * What a control still on screen says of its failure: the failure's own words, but for a missing
 * connection, which the SDK says in English.
 */
export const describeFailure = (error: unknown, fallbackMessage: string): string => {
  if (isConnectionCode((error as { code?: unknown } | null)?.code)) return describeLostSave(error, fallbackMessage);
  return error instanceof Error && error.message ? error.message : fallbackMessage;
};

/**
 * What the note is about, as the person would name it: the only thing that tells two lost saves
 * apart once their dialogs are gone. A title is cut, by code points and not by code units, so
 * that a pasted paragraph does not make a note taller than the window.
 *
 * @param kind - «Step», «Nuovo task», «Voce del registro»…
 * @param title - The words of that thing, as stored, or as typed for a new one. May be empty.
 * @param of - The task it belongs to, when the thing is not a task.
 */
export const lostSaveLabel = (kind: string, title: string, of?: string): string => {
  const cut = (text: string) => {
    const letters = Array.from(text.trim().replace(/\s+/g, " "));
    return letters.length > 60 ? `${letters.slice(0, 60).join("")}…` : letters.join("");
  };
  const named = cut(title) ? `${kind} «${cut(title)}»` : kind;
  return of && cut(of) ? `${named} di «${cut(of)}»` : named;
};

/** What an account is shown: its own notes, never another's in the same tab. */
export const lostSavesOf = (notes: LostSave[], uid: string | null): LostSave[] =>
  uid === null ? [] : notes.filter((note) => note.uid === uid);

export const lostSaves = createLostSaves();
