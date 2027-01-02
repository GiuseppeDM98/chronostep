/**
 * Timeline — the days worked, newest first, each with its entries.
 *
 * A day is here because something was done on it, written down or not: a task that was only set to
 * «Fatto» has its row too, after the entries.
 *
 * Grouping and labelling both use the LOCAL day. They used to disagree: logs were bucketed by UTC
 * day and the heading was formatted from the newest log's local date, so a late-evening session
 * appeared under a heading naming the following day, contradicting the time printed on its own row.
 * The day key is also the React key here, which the localized label was not — two groups could
 * produce the same label and collide.
 */
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AppShell from "../../components/AppShell";
import ArchiveUnread from "../../components/ArchiveUnread";
import HoursLabel, { HoursOrDash } from "../../components/HoursLabel";
import Verdict from "../../components/Verdict";
import WorkdayUnreadNote from "../../components/WorkdayUnreadNote";
import { ErrorNote, TagList } from "../../components/controls";
import { useTaskStore } from "../../hooks/useTaskStore";
import { useWorked } from "../../hooks/useWorked";
import {
  aOrAd,
  formatDayKey,
  formatInstantTime,
  instantDayKey,
} from "../../lib/dates";
import { buildTaskActivity } from "../../lib/insights";
import { readSlice } from "../../lib/verdicts";
import {
  formatHours,
  tagsOfDay,
  totalInScope,
  workedByTag,
  type Hours,
  type WorkedScope,
} from "../../lib/worked";
import type { WorkLog } from "../../lib/types";

const MONTHS = [
  "Gennaio",
  "Febbraio",
  "Marzo",
  "Aprile",
  "Maggio",
  "Giugno",
  "Luglio",
  "Agosto",
  "Settembre",
  "Ottobre",
  "Novembre",
  "Dicembre",
];

const TimelinePage = () => {
  const { workLogs, tasks, steps, isHydrated, isArchiveUnread, loadError, refresh } = useTaskStore();
  const [year, setYear] = useState("tutti");
  const [month, setMonth] = useState("tutti");
  const [tag, setTag] = useState("tutti");

  const worked = useWorked();
  // For the minutes an entry states on its own row, and for nothing that is added up.
  const { logDurations } = useMemo(() => buildTaskActivity(workLogs), [workLogs]);
  const tagsOf = useMemo(() => tagsOfDay(tasks, workLogs), [tasks, workLogs]);
  const taskTitles = useMemo(() => new Map(tasks.map((task) => [task.id, task.title])), [tasks]);
  const stepTitles = useMemo(() => new Map(steps.map((step) => [step.id, step.title])), [steps]);

  const availableYears = useMemo(() => {
    const years = new Set(Array.from(worked.byDay.keys()).map((day) => day.slice(0, 4)));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [worked]);

  const availableTags = useMemo(
    () => Array.from(workedByTag(worked, tagsOf).keys()).sort((a, b) => a.localeCompare(b)),
    [worked, tagsOf],
  );

  /** The one answer to «is this in view», for the verdict, the days and the entries alike. */
  const scope = useMemo<WorkedScope>(
    () => (day, taskId) =>
      (year === "tutti" || day.slice(0, 4) === year) &&
      (month === "tutti" || day.slice(5, 7) === month) &&
      (tag === "tutti" || tagsOf(day, taskId).has(tag)),
    [month, tag, tagsOf, year],
  );

  /** Groups are keyed by the day key itself — stable, unique, and sortable as a string. */
  const groups = useMemo(() => {
    const logsByDay = new Map<string, WorkLog[]>();
    workLogs.forEach((log) => {
      const dayKey = instantDayKey(log.timestamp);
      if (scope(dayKey, log.taskId)) logsByDay.set(dayKey, [...(logsByDay.get(dayKey) ?? []), log]);
    });
    const workedDays = Array.from(worked.byDay.keys()).filter((day) =>
      Array.from(worked.byDay.get(day).keys()).some((taskId) => scope(day, taskId)),
    );
    return Array.from(new Set([...workedDays, ...logsByDay.keys()]))
      .sort((a, b) => b.localeCompare(a))
      .map((dayKey) => {
        const ofDay = worked.byDay.get(dayKey) ?? new Map<string, Hours>();
        const logs = (logsByDay.get(dayKey) ?? []).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        const seen = new Set<string>();
        const entries = logs.map((log) => {
          const isFirst = !seen.has(log.taskId);
          seen.add(log.taskId);
          const ofTask = ofDay.get(log.taskId);
          // Worked-out hours are the task's and not an entry's: its first row carries them, once.
          if (ofTask?.attributed > 0) return { log, hours: isFirst ? ofTask : undefined };
          const stated = logDurations.get(log.id) ?? 0;
          // A dash says that the task has no hours that day, so it stands on one row, and only then.
          const isZero = isFirst && ofTask !== undefined && ofTask.stated === 0;
          const hours: Hours | undefined =
            stated > 0 || isZero ? { stated, attributed: 0 } : undefined;
          return { log, hours };
        });
        const unwritten = Array.from(ofDay.entries()).filter(
          ([taskId]) => !seen.has(taskId) && scope(dayKey, taskId),
        );
        const total = totalInScope({ byDay: new Map([[dayKey, ofDay]]) }, scope);
        return { dayKey, entries, unwritten, total };
      });
  }, [logDurations, scope, workLogs, worked]);

  const scopeLabel = useMemo(() => {
    const parts: string[] = [];
    if (month !== "tutti") {
      const monthName = MONTHS[Number(month) - 1].toLowerCase();
      parts.push(`${aOrAd(monthName)} ${monthName}`);
    }
    if (year !== "tutti") parts.push(`nel ${year}`);
    if (tag !== "tutti") parts.push(`su #${tag}`);
    return parts.length > 0 ? parts.join(" ") : "in tutto";
  }, [month, tag, year]);

  const verdict = useMemo(
    () => readSlice(worked, scope, scopeLabel),
    [scope, scopeLabel, worked],
  );

  const filterClasses =
    "max-w-full border border-line bg-panel px-2 py-1.5 font-mono text-tiny text-ink";

  if (isArchiveUnread) {
    return (
      <AppShell>
        <main className="mx-auto w-full max-w-4xl px-6 py-10">
          <ArchiveUnread />
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-4xl px-6 py-10">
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
            <Verdict verdict={verdict}>
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="filtro-anno" className="sr-only">
                  Anno
                </label>
                <select
                  id="filtro-anno"
                  data-cs="compact"
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                  className={filterClasses}
                >
                  <option value="tutti">Tutti gli anni</option>
                  {availableYears.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>

                <label htmlFor="filtro-mese" className="sr-only">
                  Mese
                </label>
                <select
                  id="filtro-mese"
                  data-cs="compact"
                  value={month}
                  onChange={(event) => setMonth(event.target.value)}
                  className={filterClasses}
                >
                  <option value="tutti">Tutti i mesi</option>
                  {MONTHS.map((label, index) => (
                    <option key={label} value={String(index + 1).padStart(2, "0")}>
                      {label}
                    </option>
                  ))}
                </select>

                <label htmlFor="filtro-tag" className="sr-only">
                  Tag
                </label>
                <select
                  id="filtro-tag"
                  data-cs="compact"
                  value={tag}
                  onChange={(event) => setTag(event.target.value)}
                  disabled={availableTags.length === 0}
                  className={`${filterClasses} disabled:opacity-50`}
                >
                  <option value="tutti">Tutti i tag</option>
                  {availableTags.map((value) => (
                    <option key={value} value={value}>
                      #{value}
                    </option>
                  ))}
                </select>
              </div>
            </Verdict>

            <div className="mt-10 flex flex-col gap-10">
              {groups.map((group) => (
                <section data-cs="day" key={group.dayKey} aria-labelledby={`giorno-${group.dayKey}`}>
                  <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                    <h2
                      id={`giorno-${group.dayKey}`}
                      className="cs-label text-ink-muted"
                    >
                      {formatDayKey(group.dayKey, {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </h2>
                    {formatHours(group.total) ? (
                      <span data-numeric className="whitespace-nowrap font-mono text-tiny font-medium text-ink">
                        <HoursLabel hours={group.total} />
                      </span>
                    ) : null}
                  </div>

                  <ol data-cs="rows">
                    {group.entries.map(({ log, hours }) => {
                      return (
                        <li
                          key={log.id}
                          className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-line py-3"
                        >
                          <time
                            dateTime={log.timestamp}
                            data-numeric
                            className="w-12 shrink-0 font-mono text-tiny text-ink-muted"
                          >
                            {formatInstantTime(log.timestamp)}
                          </time>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/tasks/${log.taskId}`}
                              className="font-prose text-base text-ink no-underline hover:underline"
                            >
                              {taskTitles.get(log.taskId) ?? "Task eliminato"}
                            </Link>
                            {log.stepId ? (
                              <span className="ml-2 font-mono text-tiny text-ink-muted">
                                su {stepTitles.get(log.stepId) ?? "step eliminato"}
                              </span>
                            ) : null}
                            {/* A pasted address has no space to break at. */}
                            {log.message ? (
                              <p className="mt-0.5 max-w-measure [overflow-wrap:anywhere] font-prose text-base text-ink-muted">
                                {log.message}
                              </p>
                            ) : log.type === "mark" ? (
                              <p className="mt-0.5 font-prose text-base text-ink-muted">Ci hai lavorato</p>
                            ) : null}
                            {log.tags.length > 0 ? (
                              <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                                <TagList tags={log.tags} limit={5} />
                                {/* Back into the Insights drilldown, filtered by this log's first tag. */}
                                <Link
                                  href={`/insights?tag=${encodeURIComponent(log.tags[0])}`}
                                  className="cs-label text-ink-muted no-underline hover:text-ink"
                                >
                                  Vedi in Insights
                                </Link>
                              </div>
                            ) : null}
                          </div>
                          <span
                            data-numeric
                            className="w-16 shrink-0 text-right font-mono text-tiny text-ink sm:w-28"
                          >
                            {/* Empty where another row of the task carries its hours: not a zero. */}
                            {hours ? <HoursOrDash hours={hours} known={worked.hoursKnown} /> : null}
                          </span>
                        </li>
                      );
                    })}
                    {/* Worked on that day without a line in the log: a status changed, or a step's. */}
                    {group.unwritten.map(([taskId, hours]) => (
                      <li
                        key={taskId}
                        className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-line py-3"
                      >
                        {/* No hour to show: nothing was written, only done. */}
                        <span className="w-12 shrink-0">
                          <span className="sr-only">senza una voce</span>
                        </span>
                        <Link
                          href={`/tasks/${taskId}`}
                          className="min-w-0 flex-1 font-prose text-base text-ink no-underline hover:underline"
                        >
                          {taskTitles.get(taskId) ?? "Task eliminato"}
                        </Link>
                        <span
                          data-numeric
                          className="w-16 shrink-0 text-right font-mono text-tiny text-ink sm:w-28"
                        >
                          <HoursOrDash hours={hours} known={worked.hoursKnown} />
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          </>
        )}
      </main>
    </AppShell>
  );
};

export default TimelinePage;
