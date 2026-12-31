/**
 * The application chrome: the auth wall, the navigation, and the running session.
 *
 * The running-session bar lives here rather than on the task page for a reason that used to be a
 * bug: a session could only be stopped from the detail page of the task it belonged to, so deleting
 * that task stranded a timer that could never be stopped and blocked every future one. A bar that
 * is always on screen, and that offers to discard a session whose task no longer exists, is what
 * keeps that state from being a dead end.
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { formatElapsed, formatInstantDate, formatInstantTime } from "../lib/dates";
import { DEMO_EMAIL, READ_ONLY_MESSAGE } from "../lib/demoAccount";
import { lostSaves, lostSavesOf } from "../lib/lostSaves";
import { useAsyncAction } from "../hooks/useAsyncAction";
import { useAuth } from "../hooks/useAuth";
import { useTaskStore } from "../hooks/useTaskStore";
import { useTimer } from "../hooks/useTimer";
import { Button, ErrorNote, Field, TextInput } from "./controls";
import ThemeToggle from "./ThemeToggle";
import WorldOrnament from "./WorldOrnament";

const NAV_LINKS = [
  { href: "/", label: "Oggi" },
  { href: "/tasks", label: "Task" },
  { href: "/capture", label: "Cattura" },
  { href: "/timeline", label: "Timeline" },
  { href: "/report", label: "Report" },
  { href: "/insights", label: "Insights" },
];

// ─── Sessione in corso ───────────────────────────────────────────────────────

/** After this long on «Salvo…» the bar says why it may be taking so long. */
const SLOW_SAVE_MS = 20_000;

/**
 * The session whose task has already been looked for once more. Kept outside the bar, which is
 * mounted again with every page: inside it, a session waiting to be discarded cost one full read
 * of the archive at every page. Keyed by the session's start, which no two accounts share.
 */
const lookedAgain: { startedAt: string | null } = { startedAt: null };

/**
 * Saves that failed after their dialog was gone: see `lostSaves`. It sticks to the top of the
 * window, so it is in view wherever the page was scrolled to and on whichever page the person is
 * by then; an open dialog covers it, and it is there when the dialog closes.
 */
const NO_LOST_SAVES: ReturnType<typeof lostSaves.all> = [];
const LostSaveNotes = ({ uid }: { uid: string }) => {
  const all = useSyncExternalStore(lostSaves.subscribe, lostSaves.all, () => NO_LOST_SAVES);
  const mine = lostSavesOf(all, uid);
  if (mine.length === 0) return null;
  return (
    <div className="sticky top-0 z-40 bg-ground">
      {/* Never taller than part of the window: several notes scroll inside it. */}
      <div className="mx-auto flex max-h-[40vh] w-full max-w-6xl flex-col gap-3 overflow-y-auto px-6 py-3">
        {mine.map((note) => (
          <ErrorNote key={note.id} onDismiss={() => lostSaves.dismiss(note.id)}>
            {note.text} La sua finestra era già chiusa: controlla che cosa è stato scritto.
          </ErrorNote>
        ))}
      </div>
    </div>
  );
};

const RunningSessionBar = () => {
  const {
    timerState,
    elapsedSeconds,
    previewStop,
    clearTimer,
    isSession,
    stopping,
    stoppingSince,
    retryStop,
    claimRetry,
    stopError,
    beginStop,
    endStop,
  } = useTimer();
  const { tasks, isHydrated, loadError, refresh, createWorkLog, hasSessionLog } = useTaskStore();
  const [lookedAgainFor, setLookedAgainFor] = useState(lookedAgain.startedAt);
  const [slow, setSlow] = useState(false);

  const startedAt = timerState.status === "running" ? timerState.startedAt : null;
  const taskId = timerState.status === "running" ? timerState.taskId : null;
  const task = taskId ? tasks.find((candidate) => candidate.id === taskId) : undefined;
  const archiveIsRead = isHydrated && !loadError;
  const missing = startedAt !== null && archiveIsRead && !task;
  // Both come from the timer, not from here: see `stopping` in useTimer.
  const saving = startedAt !== null && stopping === startedAt;
  const failure = stopError && stopError.startedAt === startedAt ? stopError : null;

  // A task made in another tab is not in this tab's archive until it is read again, and a session
  // on it would be offered for discarding: so the archive is read once more before saying so.
  useEffect(() => {
    if (!missing || lookedAgainFor === startedAt) return;
    let active = true;
    void refresh().finally(() => {
      lookedAgain.startedAt = startedAt;
      if (active) setLookedAgainFor(startedAt);
    });
    return () => {
      active = false;
    };
  }, [lookedAgainFor, missing, refresh, startedAt]);

  // With no connection the write neither fails nor ends: it waits, and so did the bar, in silence.
  // Counted from when the save began, which the timer knows: counted from here it started again
  // at every page.
  useEffect(() => {
    if (!saving || stoppingSince === null) {
      setSlow(false);
      return;
    }
    const left = SLOW_SAVE_MS - (Date.now() - stoppingSince);
    if (left <= 0) {
      setSlow(true);
      return;
    }
    setSlow(false);
    const timer = window.setTimeout(() => setSlow(true), left);
    return () => window.clearTimeout(timer);
  }, [saving, stoppingSince]);

  // A session found stopped when the app was opened is saved again without being asked, once,
  // as soon as its task is known. `handleStop` is declared below and reads the latest render.
  const stopRef = useRef<() => Promise<void>>(async () => undefined);
  const canRetry = startedAt !== null && retryStop === startedAt && Boolean(task) && !saving;
  useEffect(() => {
    if (!canRetry || startedAt === null) return;
    claimRetry(startedAt);
    void stopRef.current();
  }, [canRetry, claimRetry, startedAt]);

  if (timerState.status !== "running") return null;

  // What the bar may offer follows from what it knows about the session's task, and it knows it
  // only from an archive that has been read. It used to ask `tasks.length > 0 && !task`: with the
  // archive still loading, or its read failed, the stop was offered and saved the session without
  // the task's tags; and when the deleted task had been the only one, the session could be
  // neither saved (the rules refuse a log on a task that is gone) nor discarded.
  const taskIsGone = missing && lookedAgainFor === timerState.startedAt;
  const waiting = !task && !taskIsGone;
  // Stopped and not yet saved: the clock stands at the instant of the stop, and the button saves
  // those minutes however late it is pressed.
  const stopped = Boolean(timerState.stoppedAt);

  const handleStop = async () => {
    if (!task) return;
    // A second save of the same session: a stop pressed before, whose save failed or was never
    // confirmed.
    const stoppedBefore = Boolean(timerState.stoppedAt);
    const preview = previewStop();
    if (preview.ok === false) {
      // The clock went backwards: there is nothing to save, only to discard.
      endStop(timerState.startedAt, preview.error, { discard: true });
      return;
    }
    const session = preview.value;
    // Write first, clear second. The reverse order is what used to lose a session whenever the
    // write failed: the state and localStorage were already gone by the time the error arrived.
    // Only this session is cleared, and its save is kept in the timer, not here: this bar is
    // mounted again with every page, and the save may end after the page it began on is gone.
    beginStop({ startedAt: session.startedAt, stoppedAt: session.stoppedAt });
    let error: string | null = null;
    let alreadySaved = false;
    try {
      // Before a second save the server is asked whether the first one arrived and only its
      // confirmation was lost: written again, the log would go back to what it was then, over a
      // message added to it since. Asked after `beginStop`, so a double click cannot pass; and
      // when the server cannot be asked nothing is written — the session stays stopped.
      if (stoppedBefore) {
        alreadySaved = await hasSessionLog(session.startedAt).catch(() => {
          throw new Error(
            "Non sono riuscito a controllare se la sessione era già salvata. Resta fermata all'ora dello stop: riprova.",
          );
        });
        // Discarded, or ended some other way, while the server was being asked: there is no
        // session left to save, and writing now would log minutes that were thrown away.
        if (!isSession(session.startedAt)) {
          endStop(session.startedAt, null);
          return;
        }
      }
      if (!alreadySaved) {
        await createWorkLog(
          {
            taskId: session.taskId,
            stepId: session.stepId,
            tags: task.tags ?? [],
            type: "stop",
            timestamp: session.stoppedAt,
            durationMinutes: session.durationMinutes,
          },
          { startedAt: session.startedAt },
        );
      }
    } catch (caught) {
      const refused = (caught as { code?: string } | null)?.code === "permission-denied";
      error = refused
        ? "Il salvataggio è stato rifiutato: forse il task non esiste più. Riprova fra un momento."
        : caught instanceof Error && caught.message
        ? caught.message
        : "Non sono riuscito a salvare la sessione. Resta fermata all'ora dello stop: riprova.";
      // Read again after any failure. The one it is for is a refusal by the rules, which refuse
      // a log on a task that is gone — and this tab may not know it is: deleted from another
      // device, it is still in this archive. Reading again is what lets the bar offer to
      // discard the session instead of a save that can only fail.
      void refresh();
    }
    // Nothing was written, so nothing re-read the archive: without this the bar would go and
    // the minutes, saved by another tab, would not be on any page until the next read.
    if (alreadySaved) void refresh();
    if (!error) clearTimer({ startedAt: session.startedAt });
    endStop(session.startedAt, error);
  };
  stopRef.current = handleStop;

  const discard = (
    <button
      type="button"
      data-cs="compact"
      onClick={() => clearTimer({ startedAt: timerState.startedAt })}
      className="min-h-[2.25rem] border border-current px-3 py-1.5 cs-control text-tiny font-medium"
    >
      Scarta sessione
    </button>
  );

  return (
    // On an inverted ground the focus colour of most looks is too close to it to be seen.
    <div className="bg-inverse-ground text-inverse-ink [--focus:var(--inverse-ink)]">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-3">
        <span className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            // The dot pulses for a live session only: a stopped one is not being worked in.
            className={`h-2 w-2 shrink-0 rounded-full bg-good ${stopped ? "opacity-50" : "animate-pulse"}`}
          />
          <span data-numeric className="font-mono text-lead font-medium tabular-nums">
            {formatElapsed(elapsedSeconds)}
          </span>
        </span>

        {/*
          `basis-40`: with a base of nothing the title took the 3 to 30px that the clock and the
          button left it on a phone, one letter to a line. With it the button goes to the next
          line, and the title too in a window narrower than about 346px.
        */}
        <span className="min-w-0 flex-1 basis-40 font-prose text-base">
          {taskIsGone ? (
            <span>Il task di questa sessione non esiste più.</span>
          ) : (
            <Link
              href={`/tasks/${timerState.taskId}`}
              // A link is `ink` by default, which is this bar's own ground: it takes the bar's text colour.
              className="text-inherit underline decoration-1"
            >
              {timerState.taskTitle}
              {timerState.stepTitle ? (
                <span className="opacity-80"> · {timerState.stepTitle}</span>
              ) : null}
            </Link>
          )}
        </span>

        {/* `ml-auto`: on a line of its own the action stays at the right edge, where it is on a wide window. */}
        <span className="ml-auto flex items-center gap-2">
          {taskIsGone ? (
            discard
          ) : (
            <>
              <button
                type="button"
                data-cs="compact"
                onClick={handleStop}
                disabled={saving || waiting}
                aria-busy={saving || undefined}
                className="min-h-[2.25rem] bg-inverse-ink px-4 py-1.5 cs-control text-tiny font-medium text-inverse-ground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {saving ? "Salvo…" : stopped ? "Salva la sessione" : "Ferma e registra"}
              </button>
              {/* A save that failed, or that has been waiting long, needs a way out that is not
                  saving: the clock sentence says to discard, and a save the rules keep refusing,
                  or one that waits for a connection that does not come back, would otherwise
                  hold the session — and every new one — for good. Never beside a stop that has
                  not been tried. */}
              {(failure && !saving) || (saving && slow) ? discard : null}
            </>
          )}
        </span>

        {waiting && !saving ? (
          <p className="w-full font-prose text-small">
            {loadError ? (
              <>
                Non sono riuscito a leggere i tuoi task, quindi non posso registrare la sessione:{" "}
                {stopped ? "resta fermata all'ora dello stop." : "il tempo continua a scorrere."}{" "}
                <button type="button" onClick={() => void refresh()} className="underline">
                  Riprova
                </button>
              </>
            ) : missing ? (
              "Controllo se il task di questa sessione esiste ancora."
            ) : (
              `Leggo i dati: la sessione si può ${stopped ? "salvare" : "fermare"} fra un momento.`
            )}
          </p>
        ) : null}

        {saving && slow ? (
          <p role="status" className="w-full font-prose text-small">
            Il salvataggio non è ancora confermato: forse manca la connessione. Non chiudere né
            ricaricare la scheda. Se scarti la sessione adesso, il salvataggio già partito può
            arrivare lo stesso: in quel caso la voce compare nel work log del task, e si elimina
            da lì.
          </p>
        ) : null}

        {/* Stopped, and nothing else on the bar says why: another tab stopped it, or this one
            did and the page was left. The day too, because it may be days old. */}
        {timerState.stoppedAt && !saving && !waiting && !failure && !taskIsGone ? (
          <p className="w-full font-prose text-small">
            Fermata il {formatInstantDate(timerState.stoppedAt, { day: "numeric", month: "long" })}{" "}
            alle {formatInstantTime(timerState.stoppedAt)}: il salvataggio non è confermato.
          </p>
        ) : null}

        {/* Not beside «non esiste più», nor while the bar is finding that out: those sentences
            are the explanation of the refusal. */}
        {failure && !taskIsGone && !(waiting && missing) ? (
          <p role="alert" className="w-full font-prose text-small">
            {failure.message}
          </p>
        ) : null}
      </div>
    </div>
  );
};

// ─── Muro di autenticazione ──────────────────────────────────────────────────

const AuthWall = () => {
  const { error, signIn, signUp, clearError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const action = useAsyncAction();

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();
    await action.run(
      () => (mode === "signin" ? signIn(email, password) : signUp(email, password)),
      mode === "signin" ? "Accesso non riuscito." : "Registrazione non riuscita.",
    );
  };

  return (
    <main data-cs="auth" className="relative isolate mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-6 py-16">
      {/* A world that draws on the sign-in wall names this place in its rule; the others stay hidden. */}
      <WorldOrnament />
      <p className="cs-control text-micro uppercase tracking-[0.2em] text-ink-muted">ChronoStep</p>
      <h1 className="cs-verdict mt-4 max-w-none text-ink">
        {mode === "signin" ? "Bentornato" : "Crea il tuo diario"}
        <span aria-hidden="true" className="text-ink-muted">
          .
        </span>
      </h1>
      <p className="mt-3 font-prose text-prose text-ink-muted">
        Un diario operativo: task, step annidati e il tempo che ci hai messo davvero.
      </p>

      <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-5">
        <Field label="Email">
          {(props) => (
            <TextInput
              {...props}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          )}
        </Field>
        <Field label="Password">
          {(props) => (
            <TextInput
              {...props}
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          )}
        </Field>

        {error ? <ErrorNote>{error}</ErrorNote> : null}

        <Button type="submit" variant="primary" pending={action.pending} pendingLabel="Un attimo…">
          {mode === "signin" ? "Entra" : "Crea l'account"}
        </Button>

        <button
          type="button"
          className="self-start cs-control text-tiny text-ink-muted underline underline-offset-4 transition-colors hover:text-ink"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            clearError();
          }}
        >
          {mode === "signin" ? "Non hai un account? Registrati." : "Hai già un account? Accedi."}
        </button>
      </form>

      {/*
        The demo account is a product decision, not an oversight: the app is meant to be shown to
        someone. What used to be said here was that anything typed into it is visible to everyone —
        which was honest, and was also a description of a problem. It is now read-only, enforced in
        `firestore.rules`, so the sentence changed from a warning into a fact about what it does.

        The address comes from `DEMO_EMAIL` rather than being written twice: it is the same constant
        the app reads to put itself in read-only mode, and two copies of it would eventually name
        two different accounts.
      */}
      <aside className="mt-12 border-t border-line pt-6">
        <h2 className="cs-label text-ink-muted">
          Account di prova
        </h2>
        <p className="mt-2 font-prose text-base text-ink">
          <span data-numeric className="font-mono text-small">
            {DEMO_EMAIL}
          </span>{" "}
          ·{" "}
          <span data-numeric className="font-mono text-small">
            adminEx
          </span>
        </p>
        <p className="mt-2 font-prose text-tiny text-ink-muted">
          Si guarda e basta: da questo account non si può creare, modificare né cancellare niente,
          così quello che c'è dentro resta com'è per chi arriva dopo.
        </p>
      </aside>
    </main>
  );
};

// ─── Sola lettura ────────────────────────────────────────────────────────────

/**
 * The band that says this account may only look.
 *
 * In the chrome rather than on a page, for the same reason the running-session bar is: it is true
 * of the whole application, not of whatever screen happens to be open. It is set in `warn` — the
 * colour for "this wants your attention" — because it is not an error and nothing is behind; it is
 * a condition the visitor should know about before they try to change something.
 */
const ReadOnlyBand = () => {
  const { isReadOnly } = useTaskStore();
  if (!isReadOnly) return null;

  return (
    <div data-cs="note" className="border-b border-line bg-warn-field">
      <div className="mx-auto w-full max-w-6xl px-6 py-2.5">
        <p className="font-prose text-base text-ink">
          {READ_ONLY_MESSAGE}{" "}
          <span className="text-ink-muted">
            Le credenziali sono pubbliche, quindi quello che vedi resta com'è per chi arriva dopo.
          </span>
        </p>
      </div>
    </div>
  );
};

// ─── Shell ───────────────────────────────────────────────────────────────────

const AppShell = ({ children }: { children: ReactNode }) => {
  const { user, loading, signOutUser } = useAuth();
  const pathname = usePathname();

  const isActive = useMemo(
    () => (href: string) =>
      href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`),
    [pathname],
  );

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="cs-control text-tiny uppercase tracking-wider text-ink-muted">
          Verifico la sessione…
        </p>
      </main>
    );
  }

  if (!user) return <AuthWall />;

  return (
    <div className="flex min-h-screen flex-col">
      <header data-cs="header" className="border-b border-line bg-panel">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-6 pt-3 sm:gap-4">
          <Link
            href="/"
            data-cs="wordmark"
            className="cs-control shrink-0 text-micro uppercase tracking-[0.2em] text-ink no-underline"
          >
            ChronoStep
          </Link>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-4">
            <ThemeToggle />
            <Link
              href="/settings"
              title="Impostazioni"
              aria-current={isActive("/settings") ? "page" : undefined}
              className={`cs-control grid h-8 w-8 shrink-0 place-items-center text-tiny no-underline transition-colors hover:text-ink sm:block sm:h-auto sm:w-auto ${
                isActive("/settings") ? "font-medium text-ink" : "text-ink-muted"
              }`}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4 sm:hidden">
                <path d="M2 5h6M12 5h2M2 11h2M8 11h6" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
                <circle cx="10" cy="5" r="2" fill="none" stroke="currentColor" strokeWidth="1.25" />
                <circle cx="6" cy="11" r="2" fill="none" stroke="currentColor" strokeWidth="1.25" />
              </svg>
              <span className="sr-only sm:not-sr-only">Impostazioni</span>
            </Link>
            <span
              className="hidden min-w-0 truncate font-mono text-tiny text-ink-muted sm:block"
              title={user.email ?? user.uid}
            >
              {user.email ?? user.uid}
            </span>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="cs-control shrink-0 text-tiny text-ink-muted underline underline-offset-4 transition-colors hover:text-ink"
            >
              Esci
            </button>
          </div>
        </div>

        {/*
          The nav has a row of its own at every width and scrolls sideways inside it: wrapping turned
          the links into a column one line per link tall. The fixed height leaves the focus ring its
          room, because a box that scrolls sideways also clips what sticks out above and below; the
          scroll padding does the same at the sides. No scrollbar: where one takes room, it takes the ring's.
        */}
        <nav
          aria-label="Sezioni"
          data-cs="nav"
          onFocus={(event) => {
            // The browser leaves a link that is only partly in view where it is, ring cut. Keyboard
            // focus only: scrolling under a pointer would take the link away in the middle of a click.
            if (event.target.matches(":focus-visible")) {
              event.target.scrollIntoView({ block: "nearest", inline: "nearest" });
            }
          }}
          className="mx-auto flex h-10 w-full max-w-6xl items-center gap-x-5 scroll-px-6 overflow-x-auto px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {NAV_LINKS.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 border-b-2 py-1 cs-control text-tiny no-underline transition-colors ${
                  active
                    ? "border-accent font-medium text-ink"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <ReadOnlyBand />
      <RunningSessionBar />
      <LostSaveNotes uid={user.uid} />

      <div className="flex-1">{children}</div>
    </div>
  );
};

export default AppShell;
