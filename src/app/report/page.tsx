/**
 * Report — how the month's work divides across tasks, in days and in hours.
 *
 * The days and hours are worked out over the COMPLETE history and only then narrowed to the period
 * and the tag, by day and by task. Narrowing the log first is what this page once did, and a session
 * begun on the last evening of a month was worth nothing in either.
 *
 * The total row is not the sum of the column above it: two tasks worked on the same Monday are one
 * day, and every label of hours is rounded to the quarter by itself.
 */
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AppShell from "../../components/AppShell";
import ArchiveUnread from "../../components/ArchiveUnread";
import { HoursOrDash } from "../../components/HoursLabel";
import Verdict from "../../components/Verdict";
import WorkdayUnreadNote from "../../components/WorkdayUnreadNote";
import { ErrorNote, TagList } from "../../components/controls";
import { useNow } from "../../hooks/useNow";
import { useTaskStore } from "../../hooks/useTaskStore";
import { useWorked } from "../../hooks/useWorked";
import { aOrAd, instantDayKey, todayKey } from "../../lib/dates";
import { highlightsByTask } from "../../lib/insights";
import { readSlice } from "../../lib/verdicts";
import {
  tagsOfDay,
  totalInScope,
  totalMinutes,
  workedByTag,
  workedInScope,
  type WorkedScope,
} from "../../lib/worked";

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

const ReportPage = () => {
  const { workLogs, tasks, isHydrated, isArchiveUnread, loadError, refresh } = useTaskStore();
  const now = useNow();
  const today = todayKey(now);

  const [year, setYear] = useState(today.slice(0, 4));
  const [month, setMonth] = useState(today.slice(5, 7));
  const [tag, setTag] = useState("tutti");

  const worked = useWorked();
  const tagsOf = useMemo(() => tagsOfDay(tasks, workLogs), [tasks, workLogs]);
  const taskTitles = useMemo(() => new Map(tasks.map((task) => [task.id, task.title])), [tasks]);

  const availableYears = useMemo(() => {
    const years = new Set(Array.from(worked.byDay.keys()).map((day) => day.slice(0, 4)));
    years.add(today.slice(0, 4));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [today, worked]);

  const availableTags = useMemo(
    () => Array.from(workedByTag(worked, tagsOf).keys()).sort((a, b) => a.localeCompare(b)),
    [worked, tagsOf],
  );

  const scope = useMemo<WorkedScope>(
    () => (day, taskId) =>
      day.slice(0, 4) === year &&
      (month === "tutti" || day.slice(5, 7) === month) &&
      (tag === "tutti" || tagsOf(day, taskId).has(tag)),
    [month, tag, tagsOf, year],
  );

  const scopedLogs = useMemo(
    () => workLogs.filter((log) => scope(instantDayKey(log.timestamp), log.taskId)),
    [scope, workLogs],
  );
  const rows = useMemo(
    () =>
      Array.from(workedInScope(worked, scope).entries()).sort(
        ([idA, a], [idB, b]) =>
          totalMinutes(b) - totalMinutes(a) || b.days - a.days || idA.localeCompare(idB),
      ),
    [scope, worked],
  );
  const total = useMemo(() => totalInScope(worked, scope), [scope, worked]);
  const highlightsOf = useMemo(() => highlightsByTask(scopedLogs), [scopedLogs]);
  /** A row shows the tags the filter would find it by: the task's, and those of its days in view. */
  const tagsInView = useMemo(() => {
    const found = new Map<string, Set<string>>();
    worked.byDay.forEach((ofDay, day) => {
      ofDay.forEach((_, taskId) => {
        if (!scope(day, taskId)) return;
        const tags = found.get(taskId) ?? new Set<string>();
        tagsOf(day, taskId).forEach((name) => tags.add(name));
        found.set(taskId, tags);
      });
    });
    return found;
  }, [scope, tagsOf, worked]);

  const scopeLabel = useMemo(() => {
    const monthName = month === "tutti" ? "" : MONTHS[Number(month) - 1].toLowerCase();
    const monthLabel = monthName ? `${aOrAd(monthName)} ${monthName} ` : "";
    const tagLabel = tag === "tutti" ? "" : ` su #${tag}`;
    // «a gennaio 2027», but «nel 2027»: a year alone needs its own preposition.
    return `${monthLabel || "nel "}${year}${tagLabel}`;
  }, [month, tag, year]);

  const verdict = useMemo(
    () => readSlice(worked, scope, scopeLabel),
    [scope, scopeLabel, worked],
  );

  const filterClasses = "max-w-full border border-line bg-panel px-2 py-1.5 font-mono text-tiny text-ink";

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
                <label htmlFor="report-anno" className="sr-only">
                  Anno
                </label>
                <select
                  id="report-anno"
                  data-cs="compact"
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                  className={filterClasses}
                >
                  {availableYears.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>

                <label htmlFor="report-mese" className="sr-only">
                  Mese
                </label>
                <select
                  id="report-mese"
                  data-cs="compact"
                  value={month}
                  onChange={(event) => setMonth(event.target.value)}
                  className={filterClasses}
                >
                  <option value="tutti">Tutto l&apos;anno</option>
                  {MONTHS.map((label, index) => (
                    <option key={label} value={String(index + 1).padStart(2, "0")}>
                      {label}
                    </option>
                  ))}
                </select>

                <label htmlFor="report-tag" className="sr-only">
                  Tag
                </label>
                <select
                  id="report-tag"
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

            {rows.length > 0 ? (
              <table className="mt-10 w-full border-collapse text-left">
                <caption className="sr-only">
                  Giorni di lavoro e ore per task {scopeLabel}
                </caption>
                <thead>
                  <tr className="border-b border-line-strong">
                    <th
                      scope="col"
                      className="pb-2 cs-label text-ink-muted"
                    >
                      Task
                    </th>
                    <th
                      scope="col"
                      className="pb-2 pl-4 text-right cs-label text-ink-muted"
                    >
                      Giorni
                    </th>
                    <th
                      scope="col"
                      className="pb-2 pl-4 text-right cs-label text-ink-muted"
                    >
                      Tempo
                    </th>
                  </tr>
                </thead>
                <tbody data-cs="rows">
                  {rows.map(([taskId, row]) => {
                    // The tag of the filter first: it is why the row is here, and only three are shown.
                    const tags = Array.from(tagsInView.get(taskId) ?? []).sort(
                      (a, b) => Number(b === tag) - Number(a === tag),
                    );
                    const highlights = highlightsOf.get(taskId) ?? [];
                    return (
                      <tr key={taskId} className="border-b border-line align-top">
                        <td className="py-3 pr-4">
                          <Link
                            href={`/tasks/${taskId}`}
                            className="font-prose text-base text-ink no-underline hover:underline"
                          >
                            {taskTitles.get(taskId) ?? "Task eliminato"}
                          </Link>
                          {tags.length > 0 ? (
                            <div className="mt-1">
                              <TagList tags={tags} limit={3} />
                            </div>
                          ) : null}
                          {highlights.length > 0 ? (
                            <ul className="mt-2 flex flex-col gap-1">
                              {highlights.map((highlight) => (
                                <li
                                  key={highlight}
                                  className="max-w-measure font-prose text-tiny text-ink-muted [overflow-wrap:anywhere]"
                                >
                                  {highlight}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </td>
                        <td
                          data-numeric
                          className="py-3 pl-4 text-right font-mono text-tiny text-ink-muted"
                        >
                          {row.days}
                        </td>
                        <td
                          data-numeric
                          className="py-3 pl-4 text-right font-mono text-small font-medium text-ink"
                        >
                          <HoursOrDash hours={row} known={worked.hoursKnown} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="align-top">
                    <th
                      scope="row"
                      className="pt-3 text-left cs-label text-ink-muted"
                    >
                      Totale
                    </th>
                    {/* Distinct days: fewer than the column adds up to when a day had two tasks. */}
                    <td data-numeric className="pl-4 pt-3 text-right font-mono text-tiny text-ink">
                      {total.days}
                    </td>
                    <td
                      data-numeric
                      className="pl-4 pt-3 text-right font-mono text-small font-semibold text-ink"
                    >
                      <HoursOrDash hours={total} known={worked.hoursKnown} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            ) : null}
          </>
        )}
      </main>
    </AppShell>
  );
};

export default ReportPage;
