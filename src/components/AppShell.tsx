/**
 * The application chrome: the auth wall, the navigation, the Cattura box and its key, the band of
 * the read-only account and the notes of saves that failed. What it holds is true of the whole application, not of the page that
 * happens to be open.
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DEMO_EMAIL, READ_ONLY_MESSAGE } from "../lib/demoAccount";
import { lostSaves, lostSavesOf } from "../lib/lostSaves";
import { useAsyncAction } from "../hooks/useAsyncAction";
import { useAuth } from "../hooks/useAuth";
import { useTaskStore } from "../hooks/useTaskStore";
import CaptureBox from "./CaptureBox";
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

// ─── Salvataggi perduti ──────────────────────────────────────────────────────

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
        Un diario operativo: task, step annidati e i giorni di lavoro che ci hai messo.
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
 * In the chrome rather than on a page, because it is true of the whole application, not of
 * whatever screen happens to be open. It is set in `warn` — the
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

// ─── Cattura ─────────────────────────────────────────────────────────────────

const CaptureBoxContext = createContext<{ open: () => void }>({ open: () => {} });

/**
 * Opens the Cattura box. Only below the shell: a page renders `AppShell` and so stands above the
 * provider, where this opens nothing. `OpenCaptureButton` is how a page offers it.
 */
export const useCaptureBox = () => useContext(CaptureBoxContext);

/**
 * A quiet way into the box, for a page to put first among its own actions. A quiet button has no
 * edge, so its padding would read as an indent under the paragraph: it is pulled back by as much.
 */
export const OpenCaptureButton = ({ children }: { children: ReactNode }) => {
  const { open } = useCaptureBox();
  return (
    <Button variant="quiet" onClick={open} data-part="lead" className="-ml-4">
      {children}
    </Button>
  );
};

/** ⌘ on Apple's systems, where Ctrl+K in a field deletes to the end of the line; Ctrl elsewhere. */
export const isApple = () => typeof navigator !== "undefined" && /^(Mac|iP)/.test(navigator.platform);

// ─── Shell ───────────────────────────────────────────────────────────────────

type AppShellProps = {
  children: ReactNode;
  /** The task on screen: a line typed in the box may call it «questo». */
  focusTaskId?: string;
  /** What the key and the buttons do instead of opening the box, on the page that already is Cattura. */
  onCapture?: () => void;
};

const AppShell = ({ children, focusTaskId, onCapture }: AppShellProps) => {
  const { user, loading, signOutUser } = useAuth();
  const pathname = usePathname();

  const [captureOpen, setCaptureOpen] = useState(false);
  const openCapture = () => (onCapture ? onCapture() : setCaptureOpen(true));
  const openCaptureNow = useRef(openCapture);
  openCaptureNow.current = openCapture;
  const captureBox = useMemo(() => ({ open: () => openCaptureNow.current() }), []);

  // Nobody signed in, or another page: the box goes, or it would open by itself at the next sign-in.
  // Only on a change: an effect that closed at every run also closed a box opened as the page
  // appeared. This and the key are settled before the screen is drawn, for the same instant.
  const isSignedIn = user !== null && user !== undefined;
  const place = `${isSignedIn} ${pathname}`;
  const lastPlace = useRef(place);
  useLayoutEffect(() => {
    if (lastPlace.current === place) return;
    lastPlace.current = place;
    setCaptureOpen(false);
  }, [place]);

  useLayoutEffect(() => {
    if (!isSignedIn) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const { metaKey, ctrlKey, altKey, shiftKey } = event;
      const hasModifier = isApple() ? metaKey && !ctrlKey : ctrlKey && !metaKey;
      if (event.key?.toLowerCase() !== "k" || !hasModifier || altKey || shiftKey) return;
      // Always, or the browser takes it for its address bar when a dialog is open.
      event.preventDefault();
      if (!document.querySelector('[role="dialog"]')) openCaptureNow.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSignedIn]);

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
    <CaptureBoxContext.Provider value={captureBox}>
    <div className="flex min-h-screen flex-col">
      <header data-cs="header" className="border-b border-line bg-panel">
        {/* Below 640px the five do not fit on one line: it breaks once, after «Cattura», because
            what follows asks for the whole width. */}
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-2 px-6 pt-3 sm:flex-nowrap sm:gap-4">
          <Link
            href="/"
            data-cs="wordmark"
            className="cs-control shrink-0 text-micro uppercase tracking-[0.2em] text-ink no-underline"
          >
            ChronoStep
          </Link>
          <Button
            compact
            onClick={openCapture}
            aria-keyshortcuts={isApple() ? "Meta+K" : "Control+K"}
            className="ml-auto shrink-0 sm:ml-0"
          >
            Cattura
            <span aria-hidden="true" className="hidden cs-control text-tiny text-ink-muted sm:inline">
              {isApple() ? "⌘K" : "Ctrl K"}
            </span>
          </Button>
          <div className="flex min-w-0 grow basis-full items-center justify-end gap-2 sm:basis-0 sm:gap-4">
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
      <LostSaveNotes uid={user.uid} />

      <div className="flex-1">{children}</div>

      {/* Mounted only while it is open: closing is what forgets the line, and a closed box must not
          count an outcome as seen. Never inside the header, where a world re-maps the colours, and
          last, because a world looks for the read-only band right after the header. */}
      {captureOpen ? (
        <CaptureBox onClose={() => setCaptureOpen(false)} focusTaskId={focusTaskId} />
      ) : null}
    </div>
    </CaptureBoxContext.Provider>
  );
};

export default AppShell;
