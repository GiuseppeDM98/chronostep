/**
 * Oggi — the home route.
 *
 * The app opens on the question its user actually arrives with: what do I do now. The verdict
 * answers it in a sentence; the list under it offers only the decisions that are live, each with
 * what it costs. Everything else on this screen is deliberately quiet, and there is no row of
 * counters: the figures are already in the paragraph.
 */
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AppShell, { OpenCaptureButton } from "../components/AppShell";
import ArchiveUnread from "../components/ArchiveUnread";
import HoursLabel from "../components/HoursLabel";
import Verdict, { Runs } from "../components/Verdict";
import WorkdayUnreadNote from "../components/WorkdayUnreadNote";
import { Button, StatusChip, TagList } from "../components/controls";
import { useAiAccess } from "../hooks/useAiAccess";
import { useAuth } from "../hooks/useAuth";
import { useNow } from "../hooks/useNow";
import { useSettings } from "../hooks/useSettings";
import { useTaskStore } from "../hooks/useTaskStore";
import { useWorked } from "../hooks/useWorked";
import { formatDayKey, todayKey } from "../lib/dates";
import { nextDecisions, readToday, restOfTheDesk, waitingRuns } from "../lib/verdicts";
import { describeDue } from "../lib/workdays";
import { formatHours } from "../lib/worked";

const greeting = (hour: number) => {
  if (hour < 13) return "Buongiorno";
  if (hour < 18) return "Buon pomeriggio";
  return "Buonasera";
};

/** How many decisions the screen opens on: a short list is the point, see `nextDecisions`. */
const FIRST_DECISIONS = 5;

const TodayPage = () => {
  const { user } = useAuth();
  const aiAccess = useAiAccess();
  const { tasks, steps, isHydrated, isReadOnly, isArchiveUnread, loadError, refresh } = useTaskStore();
  const worked = useWorked();
  const { settings } = useSettings();
  const now = useNow();
  const today = todayKey(now);

  const reading = useMemo(
    () => readToday({ tasks, steps, worked, now, remindAfterDays: settings.remindAfterDays }),
    [tasks, steps, worked, now, settings.remindAfterDays],
  );

  const tasksById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);
  const stepsById = useMemo(() => new Map(steps.map((step) => [step.id, step])), [steps]);

  // Everything late or due today, in order; the screen opens on the first few and offers the others.
  // What is to be chased comes after them, outside that cut and that count: it is neither.
  const [showsAll, setShowsAll] = useState(false);
  const allDecisions = useMemo(
    () =>
      nextDecisions(
        reading,
        { stepsById, tasksById, worked },
        now,
        Number.POSITIVE_INFINITY,
      ),
    [reading, stepsById, tasksById, worked, now],
  );
  const dated = allDecisions.filter((decision) => !decision.waiting);
  const toChase = allDecisions.filter((decision) => decision.waiting);
  const decisions = [...(showsAll ? dated : dated.slice(0, FIRST_DECISIONS)), ...toChase];
  const leftOut = dated.length - FIRST_DECISIONS;
  const chaseLeftOut = reading.toChaseTasks.length + reading.toChaseSteps.length - toChase.length;

  const rest = useMemo(
    // Not among what can wait, even the ones the five rows left out.
    () => restOfTheDesk(tasks.filter((task) => !reading.toChaseTasks.includes(task)), steps, allDecisions, now),
    [tasks, steps, allDecisions, now, reading],
  );

  const displayName = user?.displayName?.split(" ")[0] ?? "";
  const dateline = `${greeting(now.getHours())}${displayName ? ` ${displayName}` : ""} · ${formatDayKey(
    today,
    { weekday: "long", day: "numeric", month: "long" },
  )}`;

  if (isArchiveUnread) {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-6xl px-6 py-10">
          <ArchiveUnread dateline={dateline} size="large" />
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        {isHydrated && loadError ? (
          <div role="alert" data-cs="note" className="mb-8 border border-bad bg-bad-field px-4 py-3">
            <p className="font-prose text-base text-ink">
              Non sono riuscito a leggere i tuoi dati, quindi quello che vedi sotto potrebbe non
              essere aggiornato.
            </p>
            <p className="mt-1 cs-control text-tiny text-ink-muted">{loadError}</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="mt-2 cs-control text-tiny font-medium text-ink underline underline-offset-4"
            >
              Riprova
            </button>
          </div>
        ) : null}

        <WorkdayUnreadNote show={worked.workdayUnread} />

        {!isHydrated ? (
          <p className="cs-control text-tiny uppercase tracking-wider text-ink-muted">Leggo i dati…</p>
        ) : (
          <>
            <Verdict verdict={reading.verdict} dateline={dateline} size="large">
              {/*
                Cattura is offered here as well as in the header because this is the screen the user
                arrives on, and the moment they have something in their head to write down is this
                one — not the moment they think to go looking for a control.

                These words promise the AI, so they are offered only to an account known to be able
                to use it: not to the demo account, nor when the check itself failed
                («unreachable»). The header's button is there for everyone, because the box also
                finds a task without the AI.
              */}
              <div className="flex flex-wrap items-center gap-6">
                {reading.verdict.isSparse && !isReadOnly ? (
                  <Link href="/tasks">
                    <Button variant="primary">Crea il primo task</Button>
                  </Link>
                ) : null}
                {aiAccess.allowed && aiAccess.reason !== "unreachable" ? (
                  <OpenCaptureButton>Scrivi che cosa è successo</OpenCaptureButton>
                ) : null}
              </div>
            </Verdict>

            {decisions.length > 0 ? (
              <section data-cs="section" className="mt-10" aria-labelledby="prossime-decisioni">
                <h2
                  id="prossime-decisioni"
                  className="cs-label text-ink-muted"
                >
                  Da qui si riparte
                </h2>
                <ul data-cs="rows" className="mt-4 border-t border-line">
                  {decisions.map((decision) => (
                    <li key={decision.id} className="border-b border-line">
                      {/*
                        Below lg the meta drops under the title. One wrapping flex row squeezed the
                        title into a narrow column while the context held the first line, and the two
                        ran into each other. Not sm: «in ritardo di 12 giorni lavorativi» does not
                        shrink, and on a tablet it leaves the title less room than one word.
                      */}
                      <Link
                        href={decision.href}
                        className="flex gap-3 py-4 no-underline transition-colors hover:bg-sunken"
                      >
                        {/* The text colour colours no word: the span is empty, and a world that rings
                            its markers draws the ring in `currentColor`, the marker's own judgement. */}
                        <span
                          aria-hidden="true"
                          data-cs="marker"
                          className={`mt-2 h-2 w-2 shrink-0 ${
                            decision.sentiment === "bad"
                              ? "bg-bad text-bad"
                              : decision.sentiment === "warn"
                              ? "bg-warn text-warn"
                              : "bg-line-strong text-line-strong"
                          }`}
                        />
                        <span className="flex min-w-0 flex-1 flex-col gap-1 lg:flex-row lg:items-baseline lg:gap-4">
                          {/* A floor from 1024px, where the row is one line: beside a long context or two long tags the title was left no width at all. */}
                          <span className="min-w-0 flex-1 font-prose text-lead text-ink lg:min-w-[10rem]">
                            {decision.label}
                          </span>
                          {/* Where the step sits is a sentence about the work, so it is prose. */}
                          {decision.context ? (
                            <span className="font-prose text-tiny text-ink-muted">
                              {decision.context}
                            </span>
                          ) : null}
                          {/* Two, as in the list below: the title gives way first when the row runs out of room, down to its floor; then the tags do. */}
                          {decision.tags?.length ? <TagList tags={decision.tags} limit={2} /> : null}
                          {/*
                            What it has cost so far belongs on THIS list — the one the user is being
                            told to act from — not on the quiet list below, which is where it used
                            to be and where nobody needs it.

                            Zero is a value, so it is drawn. An em dash is how this interface already
                            says "nothing here" (the six-month chart uses the same mark), and leaving
                            the slot blank instead made the never-started row look like a row whose
                            cost had gone missing.
                          */}
                          <span data-numeric className="shrink-0 font-mono text-tiny text-ink-muted">
                            {formatHours(decision.hours) ? (
                              `${formatHours(decision.hours)} finora`
                            ) : (
                              <>
                                <span aria-hidden="true">—</span>
                                <span className="sr-only">
                                  {worked.hoursKnown ? "ancora nessuna ora" : "ore non ancora lette"}
                                </span>
                              </>
                            )}
                          </span>
                          {decision.waiting ? (
                            // A name the person typed is in here, so it may wrap; the title keeps its floor.
                            <span className="min-w-0 font-prose text-tiny text-warn lg:max-w-[24rem]">
                              <Runs runs={waitingRuns(decision.waiting, "warn")} />
                            </span>
                          ) : (
                            <span
                              data-numeric
                              className={`shrink-0 font-mono text-tiny ${
                                decision.sentiment === "bad"
                                  ? "text-bad"
                                  : decision.sentiment === "warn"
                                  ? "text-warn"
                                  : "text-ink-muted"
                              }`}
                            >
                              {decision.due ? describeDue(decision.due, today) : null}
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {leftOut > 0 ? (
                  <p className="mt-3 font-prose text-base text-ink-muted">
                    {showsAll ? null : leftOut === 1 ? (
                      "Un'altra cosa è scaduta o scade oggi. "
                    ) : (
                      <>
                        Altre{" "}
                        <span data-numeric className="font-mono text-ink">
                          {leftOut}
                        </span>{" "}
                        cose sono scadute o scadono oggi.{" "}
                      </>
                    )}
                    <button
                      type="button"
                      aria-expanded={showsAll}
                      onClick={() => setShowsAll(!showsAll)}
                      className="cs-control text-tiny text-ink underline underline-offset-4"
                    >
                      {showsAll ? "Mostra solo le prime" : leftOut === 1 ? "Mostrala" : "Mostrale"}
                    </button>
                  </p>
                ) : null}
                {/* The paragraph counts them all: a list that stops short of it has to say so. */}
                {chaseLeftOut > 0 ? (
                  <p className="mt-3 font-prose text-base text-ink-muted">
                    {chaseLeftOut === 1 ? (
                      "Un'altra cosa è da sollecitare. "
                    ) : (
                      <>
                        Altre{" "}
                        <span data-numeric className="font-mono text-ink">
                          {chaseLeftOut}
                        </span>{" "}
                        cose sono da sollecitare.{" "}
                      </>
                    )}
                    <Link href="/tasks" className="cs-control text-tiny text-ink underline underline-offset-4">
                      Vai ai task
                    </Link>
                  </p>
                ) : null}
              </section>
            ) : null}

            {rest.length > 0 ? (
              <section data-cs="section" className="mt-12" aria-labelledby="resto">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 id="resto" className="cs-label text-ink-muted">
                    Il resto
                  </h2>
                  <Link href="/tasks" className="cs-control text-tiny text-ink-muted no-underline hover:text-ink">
                    Tutti i task →
                  </Link>
                </div>
                <ul data-cs="rows" className="mt-4 border-t border-line">
                  {rest.map(({ task, due, dueStep }) => {
                    const hours = worked.byTask.get(task.id);
                    return (
                      <li key={task.id} className="border-b border-line">
                        <Link
                          href={`/tasks/${task.id}`}
                          className="flex flex-col gap-1 py-3 no-underline transition-colors hover:bg-sunken lg:flex-row lg:items-baseline lg:gap-4"
                        >
                          <span className="min-w-0 flex-1 font-prose text-base text-ink lg:min-w-[10rem]">
                            {task.title}
                          </span>
                          {/* Whose deadline the date is, when it is not the task's own. */}
                          {dueStep ? (
                            <span className="min-w-0 font-prose text-tiny text-ink-muted">
                              step: {dueStep.title}
                            </span>
                          ) : null}
                          <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                            {task.tags?.length ? <TagList tags={task.tags} limit={2} /> : null}
                            <StatusChip status={task.status} />
                            {/* The date, as in the task list, and not the distance: this list is read, not acted on. An empty slot keeps its column only where there are columns. */}
                            <span
                              data-numeric
                              className={`shrink-0 font-mono text-tiny text-ink-muted whitespace-nowrap lg:block lg:min-w-20 lg:text-right ${
                                due ? "" : "hidden"
                              }`}
                            >
                              {due ? (
                                <>
                                  <span className="sr-only">scade </span>
                                  {formatDayKey(due, {
                                    weekday: "short",
                                    day: "numeric",
                                    month: "short",
                                    year: due.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
                                  })}
                                </>
                              ) : null}
                            </span>
                            <span
                              data-numeric
                              className={`shrink-0 font-mono text-tiny text-ink-muted whitespace-nowrap lg:block lg:w-28 lg:text-right ${
                                formatHours(hours) ? "" : "hidden"
                              }`}
                            >
                              <HoursLabel hours={hours} />
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </main>
    </AppShell>
  );
};

export default TodayPage;
