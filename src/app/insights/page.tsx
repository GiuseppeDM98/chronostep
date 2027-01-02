/**
 * Insights — where the month goes.
 *
 * Every panel narrows the same worked days (`useWorked`), so the calendar, the breakdowns and the
 * six months agree on the minutes behind their figures. The labels are each rounded to the quarter
 * hour by themselves, and need not add up. What is drawn is days and tasks, never hours: with a day
 * of fixed length every worked day would be full.
 *
 * There is no KPI row on this page. Every figure worth stating is already in the opening paragraph,
 * and repeating it in a tile would be the dashboard this design refuses.
 *
 * The priority and tag rows are a drilldown, not a readout: picking one filters the tasks, steps and
 * work logs underneath, in place. The selection lives in the query string so a view can be linked to
 * and survives a reload.
 */
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useMemo, useState } from "react";
import AppShell from "../../components/AppShell";
import ArchiveUnread from "../../components/ArchiveUnread";
import HoursLabel, { HoursOrDash } from "../../components/HoursLabel";
import Verdict, { Runs } from "../../components/Verdict";
import WorkdayUnreadNote from "../../components/WorkdayUnreadNote";
import { ErrorNote } from "../../components/controls";
import { useNow } from "../../hooks/useNow";
import { useTaskStore } from "../../hooks/useTaskStore";
import { useWorked } from "../../hooks/useWorked";
import {
  formatDayKey,
  formatInstantTime,
  formatMonthKey,
  instantDayKey,
  todayKey,
} from "../../lib/dates";
import { hoursRuns, readInsights } from "../../lib/verdicts";
import { describeDue, dueDayOf, shiftDay } from "../../lib/workdays";
import {
  formatHours,
  tagsOfDay,
  totalInScope,
  totalMinutes,
  workedByTag,
  workedInScope,
  type Hours,
} from "../../lib/worked";
import type { Step, Task, WorkLog } from "../../lib/types";

/** The total of a day on which nothing was done. */
const NO_WORK = { stated: 0, attributed: 0, days: 0, tasks: 0 };

const WEEKDAYS = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
const PRIORITY_LABELS: Record<string, string> = {
  high: "Alta",
  medium: "Media",
  low: "Bassa",
  none: "Nessuna",
};
const PRIORITY_ORDER = ["high", "medium", "low", "none"] as const;

/** Days of `monthKey` laid out Monday-first, plus the blanks that pad the first week. */
const buildMonthGrid = (monthKey: string) => {
  const [year, month] = monthKey.split("-").map(Number);
  const firstOfMonth = new Date(year, month - 1, 1);
  // getDay() is Sunday=0; shift so Monday is 0, matching the Italian week.
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: Array<{ key: string; dayKey?: string; label?: string }> = [];
  for (let index = 0; index < startOffset; index += 1) {
    cells.push({ key: `vuoto-${index}` });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dayKey = `${monthKey}-${String(day).padStart(2, "0")}`;
    cells.push({ key: dayKey, dayKey, label: String(day) });
  }
  return cells;
};

const shiftMonth = (monthKey: string, delta: number) => {
  const [year, month] = monthKey.split("-").map(Number);
  const shifted = new Date(year, month - 1 + delta, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}`;
};

/** Hours inside a sentence: «circa» in the face of the sentence, the figure in its own. */
const ProseHours = ({ hours }: { hours: Hours }) => <Runs runs={hoursRuns(hours)} />;

const sumHours = (all: Hours[]): Hours =>
  all.reduce(
    (sum, hours) => ({
      stated: sum.stated + hours.stated,
      attributed: sum.attributed + hours.attributed,
    }),
    { stated: 0, attributed: 0 },
  );

/** What the drilldown is currently filtered by, read from the query string. */
type Focus =
  | { kind: "priority"; value: string }
  | { kind: "tag"; value: string }
  | null;

const InsightsPageContent = () => {
  const { tasks, steps, workLogs, isHydrated, isArchiveUnread, loadError, refresh } = useTaskStore();
  const now = useNow();
  const today = todayKey(now);

  const [monthKey, setMonthKey] = useState(today.slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const searchParams = useSearchParams();
  const router = useRouter();

  const focus: Focus = useMemo(() => {
    const tag = searchParams.get("tag")?.trim();
    if (tag) return { kind: "tag", value: tag };
    const priority = searchParams.get("priorita")?.trim();
    if (priority && PRIORITY_ORDER.includes(priority as (typeof PRIORITY_ORDER)[number])) {
      return { kind: "priority", value: priority };
    }
    return null;
  }, [searchParams]);

  // Selecting the row that is already selected clears it, so the same control is the way out.
  const setFocus = useCallback(
    (next: Focus) => {
      const params = new URLSearchParams();
      if (next?.kind === "tag") params.set("tag", next.value);
      if (next?.kind === "priority") params.set("priorita", next.value);
      const query = params.toString();
      router.replace(query ? `/insights?${query}` : "/insights", { scroll: false });
    },
    [router],
  );

  const worked = useWorked();
  const tagsOf = useMemo(() => tagsOfDay(tasks, workLogs), [tasks, workLogs]);
  const reading = useMemo(
    () => readInsights({ worked, tasks, workLogs, now }),
    [worked, tasks, workLogs, now],
  );

  const grid = useMemo(() => buildMonthGrid(monthKey), [monthKey]);
  /** The most tasks worked on one day of the month: what the calendar's bars are drawn against. */
  const busiestOfMonth = useMemo(() => {
    let busiest = 0;
    worked.byDay.forEach((ofDay, dayKey) => {
      if (dayKey.startsWith(monthKey)) busiest = Math.max(busiest, ofDay.size);
    });
    return busiest;
  }, [worked, monthKey]);

  /** One total per day of the month on screen, for the cells. */
  const dayTotals = useMemo(
    () =>
      new Map(
        Array.from(worked.byDay.entries())
          .filter(([day]) => day.startsWith(monthKey))
          .map(([day, ofDay]) => [day, totalInScope({ byDay: new Map([[day, ofDay]]) }, () => true)]),
      ),
    [worked, monthKey],
  );

  const activeTasks = useMemo(() => tasks.filter((task) => task.status !== "done"), [tasks]);

  /** Upcoming work, bounded at both ends: overdue items belong on Oggi, not in a "what's next" list. */
  const upcoming = useMemo(
    () =>
      activeTasks
        .filter((task) => {
          const due = dueDayOf(task.dueDate);
          return due !== undefined && due >= today && due <= shiftDay(today, 21);
        })
        .sort((a, b) => (a.dueDate as string).localeCompare(b.dueDate as string))
        .slice(0, 6),
    [activeTasks, today],
  );

  const priorityLoad = useMemo(
    () =>
      PRIORITY_ORDER.map((level) => {
        const bucket = activeTasks.filter((task) => (task.priority ?? "none") === level);
        const hours = sumHours(bucket.flatMap((task) => worked.byTask.get(task.id) ?? []));
        return { level, tasks: bucket.length, hours };
      }).filter((row) => row.tasks > 0),
    [activeTasks, worked],
  );
  const maxPriorityMinutes = Math.max(1, ...priorityLoad.map((row) => totalMinutes(row.hours)));

  const byTag = useMemo(() => workedByTag(worked, tagsOf), [worked, tagsOf]);
  const tagLoad = useMemo(
    () =>
      Array.from(byTag.entries())
        .map(([tag, hours]) => ({ tag, hours }))
        .sort((a, b) => totalMinutes(b.hours) - totalMinutes(a.hours) || a.tag.localeCompare(b.tag))
        .slice(0, 6),
    [byTag],
  );
  const maxTagMinutes = Math.max(1, ...tagLoad.map((row) => totalMinutes(row.hours)));

  const recentMonths = useMemo(
    () =>
      [5, 4, 3, 2, 1, 0].map((offset) => {
        const key = shiftMonth(today.slice(0, 7), -offset);
        return { key, total: totalInScope(worked, (day) => day.startsWith(key)) };
      }),
    [today, worked],
  );
  const maxMonthDays = Math.max(1, ...recentMonths.map((month) => month.total.days));

  const focusResult = useMemo(() => {
    if (!focus) return null;

    // The drilldown must list exactly what its bar counted, or the number and the list contradict
    // each other. "Carico per priorità" is built from ACTIVE tasks, so the priority drilldown is
    // too; "Dove è andato il tempo" is built from every worked day, done tasks included, so the tag
    // drilldown keeps them, and also takes a task without the tag that was worked on under it.
    const isUnderTag = (day: string, taskId: string) => tagsOf(day, taskId).has(focus.value);
    const workedUnderTag =
      focus.kind === "tag" ? workedInScope(worked, isUnderTag) : new Map<string, Hours>();
    const matchedTasks: Task[] =
      focus.kind === "priority"
        ? activeTasks.filter((task) => (task.priority ?? "none") === focus.value)
        : tasks.filter(
            (task) =>
              workedUnderTag.has(task.id) || task.tags?.some((tag) => tag.trim() === focus.value),
          );
    const taskIds = new Set(matchedTasks.map((task) => task.id));

    const matchedSteps: Step[] = steps
      .filter((step) => taskIds.has(step.taskId))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

    // A tag filter follows the day and the task, as the bar does; a priority filter the task.
    const matchedLogs: WorkLog[] = (
      focus.kind === "tag"
        ? workLogs.filter((log) => isUnderTag(instantDayKey(log.timestamp), log.taskId))
        : workLogs.filter((log) => taskIds.has(log.taskId))
    ).sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    const hours =
      focus.kind === "tag"
        ? byTag.get(focus.value)
        : sumHours(matchedTasks.flatMap((task) => worked.byTask.get(task.id) ?? []));
    const label = focus.kind === "tag" ? `#${focus.value}` : PRIORITY_LABELS[focus.value];

    return { matchedTasks, matchedSteps, matchedLogs, hours, label };
  }, [activeTasks, byTag, focus, steps, tagsOf, tasks, workLogs, worked]);

  const taskTitles = useMemo(() => new Map(tasks.map((task) => [task.id, task.title])), [tasks]);

  const selected = useMemo(
    () => (selectedDay ? totalInScope(worked, (day) => day === selectedDay) : null),
    [selectedDay, worked],
  );
  const selectedTasks: Task[] = useMemo(
    () => (selectedDay ? tasks.filter((task) => task.dueDate === selectedDay) : []),
    [selectedDay, tasks],
  );

  if (isArchiveUnread) {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-5xl px-6 py-10">
          <ArchiveUnread />
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-5xl px-6 py-10">
        {isHydrated && loadError ? (
          <div className="mb-8">
            <ErrorNote onRetry={() => void refresh()}>
              Non sono riuscito a rileggere i dati: quello che vedi potrebbe essere vecchio.
            </ErrorNote>
          </div>
        ) : null}

        <WorkdayUnreadNote show={worked.workdayUnread} />

        {!isHydrated ? (
          <p className="cs-control text-tiny uppercase tracking-wider text-ink-muted">Leggo i dati…</p>
        ) : (
          <>
            <Verdict verdict={reading.verdict} />

            {!reading.verdict.isSparse ? (
              <>
                {/* ── Calendario ────────────────────────────────────── */}
                {/* Headed by a month: `day`, as a day of Timeline, so no world numbers it. */}
                <section data-cs="day" className="mt-12" aria-labelledby="titolo-calendario">
                  <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
                    <div className="flex flex-wrap items-baseline gap-x-3">
                      <h2 id="titolo-calendario" className="cs-label text-ink-muted">
                        {formatMonthKey(monthKey)}
                      </h2>
                      <span className="cs-control text-tiny text-ink-muted">la barra conta i task</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        data-cs="compact"
                        onClick={() => setMonthKey(shiftMonth(monthKey, -1))}
                        aria-label="Mese precedente"
                        className="min-h-[2rem] border border-line px-2.5 cs-control text-tiny text-ink-muted hover:text-ink"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        data-cs="compact"
                        onClick={() => setMonthKey(shiftMonth(monthKey, 1))}
                        aria-label="Mese successivo"
                        className="min-h-[2rem] border border-line px-2.5 cs-control text-tiny text-ink-muted hover:text-ink"
                      >
                        →
                      </button>
                    </div>
                  </div>

                  {/*
                    Seven columns fit a 390px phone once the hours of a day drop out below sm: the
                    ink bar still carries how crowded it was, and the figure is one tap away in the
                    day panel. Forcing a 32rem minimum instead pushed Saturday and Sunday off the edge
                    inside a scroll container with no visible affordance — two days a week silently
                    missing is worse than a coarser cell.
                  */}
                  <div className="overflow-x-auto">
                    <div className="min-w-0 sm:min-w-[32rem]">
                      <div className="mt-4 grid grid-cols-7 gap-1">
                        {WEEKDAYS.map((day) => (
                          <span
                            key={day}
                            className="pb-1 text-center cs-label text-ink-muted"
                          >
                            {day}
                          </span>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {grid.map((cell) => {
                          if (!cell.dayKey) return <span key={cell.key} />;
                          const ofDay = dayTotals.get(cell.dayKey) ?? NO_WORK;
                          const intensity = busiestOfMonth > 0 ? ofDay.tasks / busiestOfMonth : 0;
                          const isToday = cell.dayKey === today;
                          const isSelected = cell.dayKey === selectedDay;
                          return (
                            <button
                              key={cell.key}
                              type="button"
                              onClick={() => setSelectedDay(isSelected ? null : cell.dayKey ?? null)}
                              aria-pressed={isSelected}
                              aria-label={`${formatDayKey(cell.dayKey, {
                                day: "numeric",
                                month: "long",
                              })}: ${
                                ofDay.tasks > 0
                                  ? [`${ofDay.tasks} task`, formatHours(ofDay)].filter(Boolean).join(", ")
                                  : "niente"
                              }`}
                              className={`flex h-14 flex-col items-stretch justify-between border p-1 text-left transition-colors sm:h-20 sm:p-1.5 ${
                                isSelected ? "border-ink" : "border-line hover:border-line-strong"
                              }`}
                            >
                              <span
                                data-numeric
                                className={`font-mono text-tiny ${
                                  isToday ? "font-semibold text-ink underline" : "text-ink-muted"
                                }`}
                              >
                                {cell.label}
                              </span>
                              {/*
                                Quantity is drawn as rule length in ink, not as a green fill. Green
                                means "on track" everywhere else in this interface; spending it on
                                "many tasks" would make every other green ambiguous. Leaving the
                                cell unfilled also keeps the day number on a known background, so
                                its contrast is the guaranteed one.
                              */}
                              {ofDay.tasks > 0 ? (
                                <span className="flex flex-col gap-1">
                                  <span
                                    data-numeric
                                    className="hidden font-mono text-micro font-medium text-ink sm:block"
                                  >
                                    <HoursLabel hours={ofDay} stacked />
                                  </span>
                                  <span
                                    aria-hidden="true"
                                    className="h-1 bg-ink"
                                    style={{ width: `${Math.max(8, Math.round(intensity * 100))}%` }}
                                  />
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {selectedDay ? (
                    <div className="mt-4 border-t border-line pt-4">
                      <h3 className="font-prose text-lead text-ink">
                        {formatDayKey(selectedDay, {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                        })}
                      </h3>
                      <p className="mt-1 font-prose text-base text-ink-muted">
                        {selected.tasks > 0 ? (
                          <>
                            Hai messo mano a{" "}
                            <span data-numeric className="font-mono text-ink">
                              {selected.tasks}
                            </span>{" "}
                            task
                            {formatHours(selected) ? (
                              <>
                                , per <ProseHours hours={selected} />
                              </>
                            ) : null}
                          </>
                        ) : (
                          "Nessun task toccato"
                        )}
                        {selectedTasks.length > 0
                          ? `. È la scadenza di ${selectedTasks.length === 1 ? "un task" : `${selectedTasks.length} task`}.`
                          : "."}
                      </p>
                      {selectedTasks.length > 0 ? (
                        <ul className="mt-2 flex flex-col gap-1">
                          {selectedTasks.map((task) => (
                            <li key={task.id}>
                              <Link
                                href={`/tasks/${task.id}`}
                                className="font-prose text-base text-ink no-underline hover:underline"
                              >
                                {task.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                </section>

                {/* ── Ripartizioni ──────────────────────────────────── */}
                {/* Totals over the whole archive, under the calendar of one month: each says so, or they read as the month's. */}
                <div className="mt-12 grid gap-12 md:grid-cols-2">
                  {priorityLoad.length > 0 ? (
                    <section data-cs="section" aria-labelledby="titolo-priorita">
                      <div className="flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2">
                        <h2 id="titolo-priorita" className="cs-label text-ink-muted">
                          Carico per priorità
                        </h2>
                        <span className="cs-control text-tiny text-ink-muted">ore di sempre, task aperti</span>
                      </div>
                      <ul className="mt-3 flex flex-col gap-3">
                        {priorityLoad.map((row) => {
                          const active = focus?.kind === "priority" && focus.value === row.level;
                          return (
                            <li key={row.level}>
                              <button
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setFocus(active ? null : { kind: "priority", value: row.level })
                                }
                                className="w-full text-left"
                              >
                                <span className="flex items-baseline justify-between gap-4">
                                  <span
                                    className={`font-prose text-base ${
                                      active ? "text-ink underline underline-offset-4" : "text-ink"
                                    }`}
                                  >
                                    {PRIORITY_LABELS[row.level]}
                                  </span>
                                  <span data-numeric className="font-mono text-tiny text-ink-muted">
                                    {row.tasks} task ·{" "}
                                    <span className="text-ink">
                                      <HoursOrDash hours={row.hours} known={worked.hoursKnown} />
                                    </span>
                                  </span>
                                </span>
                                <span className="mt-1 block h-1 bg-sunken">
                                  <span
                                    className="block h-1 bg-ink"
                                    style={{ width: `${(totalMinutes(row.hours) / maxPriorityMinutes) * 100}%` }}
                                  />
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ) : null}

                  {tagLoad.length > 0 ? (
                    <section data-cs="section" aria-labelledby="titolo-tag">
                      <div className="flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2">
                        <h2 id="titolo-tag" className="cs-label text-ink-muted">
                          Dove è andato il tempo
                        </h2>
                        <span className="cs-control text-tiny text-ink-muted">ore di sempre, per tag</span>
                      </div>
                      <ul className="mt-3 flex flex-col gap-3">
                        {tagLoad.map((row) => {
                          const active = focus?.kind === "tag" && focus.value === row.tag;
                          return (
                            <li key={row.tag}>
                              <button
                                type="button"
                                aria-pressed={active}
                                onClick={() => setFocus(active ? null : { kind: "tag", value: row.tag })}
                                className="w-full text-left"
                              >
                                <span className="flex items-baseline justify-between gap-4">
                                  {/* Inside a button, whose own words stay whole: a tag may be one long word. */}
                                  <span
                                    className={`font-mono text-small text-ink [overflow-wrap:anywhere] ${
                                      active ? "underline underline-offset-4" : ""
                                    }`}
                                  >
                                    #{row.tag}
                                  </span>
                                  <span data-numeric className="shrink-0 font-mono text-tiny text-ink">
                                    <HoursOrDash hours={row.hours} known={worked.hoursKnown} />
                                  </span>
                                </span>
                                <span className="mt-1 block h-1 bg-sunken">
                                  <span
                                    className="block h-1 bg-ink"
                                    style={{ width: `${(totalMinutes(row.hours) / maxTagMinutes) * 100}%` }}
                                  />
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ) : null}
                </div>

                {/* ── Dettaglio della selezione ─────────────────────── */}
                {focusResult ? (
                  <section data-cs="section" className="mt-12" aria-labelledby="titolo-dettaglio">
                    <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-line pb-2">
                      <h2
                        id="titolo-dettaglio"
                        className="min-w-0 cs-label text-ink-muted"
                      >
                        Dettaglio ·{" "}
                        {/* A tag is the person's own word: as typed, in the face of data. */}
                        {focus?.kind === "tag" ? (
                          <span className="font-mono [overflow-wrap:anywhere]">{focusResult.label}</span>
                        ) : (
                          focusResult.label
                        )}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setFocus(null)}
                        className="cs-control text-tiny text-ink underline underline-offset-4"
                      >
                        Azzera
                      </button>
                    </div>

                    <p className="mt-3 max-w-measure font-prose text-base text-ink-muted">
                      <span data-numeric className="font-mono text-ink">
                        {focusResult.matchedTasks.length}
                      </span>{" "}
                      task,{" "}
                      <span data-numeric className="font-mono text-ink">
                        {focusResult.matchedSteps.length}
                      </span>{" "}
                      step e{" "}
                      <span data-numeric className="font-mono text-ink">
                        {focusResult.matchedLogs.length}
                      </span>{" "}
                      voci di work log
                      {formatHours(focusResult.hours) ? (
                        <>
                          , per <ProseHours hours={focusResult.hours} />
                        </>
                      ) : null}
                      .
                    </p>

                    {focusResult.matchedTasks.length === 0 ? (
                      <p className="mt-4 font-prose text-base text-ink-muted">
                        Niente corrisponde a questa selezione.
                      </p>
                    ) : (
                      <div className="mt-4 grid gap-8 lg:grid-cols-3">
                        <div>
                          <h3 className="cs-label text-ink-muted">
                            Task
                          </h3>
                          <ul data-cs="rows" className="mt-2 border-t border-line">
                            {focusResult.matchedTasks.map((task) => (
                              <li key={task.id} className="border-b border-line py-2">
                                <Link
                                  href={`/tasks/${task.id}`}
                                  className="font-prose text-base text-ink no-underline hover:underline"
                                >
                                  {task.title}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <h3 className="cs-label text-ink-muted">
                            Step
                          </h3>
                          {focusResult.matchedSteps.length === 0 ? (
                            <p className="mt-2 font-prose text-base text-ink-muted">Nessuno step.</p>
                          ) : (
                            <ul data-cs="rows" className="mt-2 border-t border-line">
                              {focusResult.matchedSteps.slice(0, 12).map((step) => (
                                <li key={step.id} className="border-b border-line py-2">
                                  <Link
                                    href={`/tasks/${step.taskId}`}
                                    className="font-prose text-base text-ink no-underline hover:underline"
                                  >
                                    {step.title}
                                  </Link>
                                  <span className="block font-mono text-tiny text-ink-muted">
                                    {taskTitles.get(step.taskId) ?? "Task eliminato"}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div>
                          <h3 className="cs-label text-ink-muted">
                            Work log
                          </h3>
                          {focusResult.matchedLogs.length === 0 ? (
                            <p className="mt-2 font-prose text-base text-ink-muted">Nessuna voce.</p>
                          ) : (
                            <ul data-cs="rows" className="mt-2 border-t border-line">
                              {focusResult.matchedLogs.slice(0, 12).map((log) => (
                                <li key={log.id} className="border-b border-line py-2">
                                  <span data-numeric className="font-mono text-tiny text-ink-muted">
                                    {formatDayKey(instantDayKey(log.timestamp), {
                                      day: "numeric",
                                      month: "short",
                                    })}{" "}
                                    {formatInstantTime(log.timestamp)}
                                  </span>
                                  {log.message ? (
                                    <span className="block font-prose text-base text-ink [overflow-wrap:anywhere]">
                                      {log.message}
                                    </span>
                                  ) : log.type === "mark" ? (
                                    <span className="block font-prose text-base text-ink-muted">
                                      Ci hai lavorato
                                    </span>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                ) : null}

                {/* ── Ultimi sei mesi ───────────────────────────────── */}
                <section data-cs="section" className="mt-12" aria-labelledby="titolo-trend">
                  <div className="flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2">
                    <h2 id="titolo-trend" className="cs-label text-ink-muted">
                      Ultimi sei mesi
                    </h2>
                    <span className="cs-control text-tiny text-ink-muted">giorni di lavoro</span>
                  </div>
                  <ul className="mt-4 flex items-end gap-3">
                    {recentMonths.map(({ key, total }) => {
                      const height = Math.round((total.days / maxMonthDays) * 100);
                      return (
                        <li key={key} className="flex flex-1 flex-col items-center gap-2">
                          <span
                            data-numeric
                            className="flex flex-col items-center font-mono text-micro text-ink-muted"
                          >
                            <span className={total.days > 0 ? "text-small font-medium text-ink" : ""}>
                              {total.days > 0 ? (
                                total.days
                              ) : (
                                <>
                                  <span aria-hidden="true">—</span>
                                  <span className="sr-only">nessuno</span>
                                </>
                              )}
                            </span>
                            <span className="hidden sm:block">
                              <HoursLabel hours={total} />
                            </span>
                          </span>
                          {/*
                            A month with nothing in it gets a dashed baseline, not a two-pixel bar.
                            A hairline the height of a rounding error reads as a broken chart; a
                            dashed rule reads as "nothing here", which is what it means.
                          */}
                          {total.days > 0 ? (
                            <div
                              className={`w-full ${key === today.slice(0, 7) ? "bg-ink" : "bg-line-strong"}`}
                              style={{ height: `${Math.max(4, height)}px` }}
                            />
                          ) : (
                            <div className="w-full border-t border-dashed border-line-strong" />
                          )}
                          <span className="cs-label text-ink-muted">
                            {formatMonthKey(key, { month: "short" })}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                {/* ── In arrivo ─────────────────────────────────────── */}
                {upcoming.length > 0 ? (
                  <section data-cs="section" className="mt-12" aria-labelledby="titolo-arrivo">
                    <h2
                      id="titolo-arrivo"
                      className="border-b border-line pb-2 cs-label text-ink-muted"
                    >
                      Nelle prossime tre settimane
                    </h2>
                    <ul data-cs="rows">
                      {upcoming.map((task) => (
                        <li key={task.id} className="border-b border-line">
                          <Link
                            href={`/tasks/${task.id}`}
                            className="flex flex-wrap items-baseline gap-x-4 py-3 no-underline transition-colors hover:bg-sunken"
                          >
                            {/* A floor, so that on a narrow phone the due phrase goes to its own line instead of squeezing the title until its words break. */}
                            <span className="min-w-[8rem] flex-1 font-prose text-base text-ink">
                              {task.title}
                            </span>
                            <span data-numeric className="font-mono text-tiny text-ink-muted">
                              {describeDue(dueDayOf(task.dueDate), today)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </main>
    </AppShell>
  );
};

/**
 * useSearchParams opts a route into client-side rendering; the boundary is what keeps the rest of
 * the page prerenderable rather than failing the build.
 */
const InsightsPage = () => (
  <Suspense
    fallback={
      <AppShell>
        <main className="mx-auto w-full max-w-5xl px-6 py-10">
          <p className="cs-control text-tiny uppercase tracking-wider text-ink-muted">Leggo i dati…</p>
        </main>
      </AppShell>
    }
  >
    <InsightsPageContent />
  </Suspense>
);

export default InsightsPage;
