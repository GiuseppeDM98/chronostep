/**
 * Finding a job by a piece of its title, in the browser.
 *
 * No request and no model: this is what keeps the Cattura box useful when the AI is not
 * available, and what makes opening a job faster than describing it.
 */
import type { Step, Task } from "./types";

export type SearchHit =
  | { kind: "task"; task: Task }
  | { kind: "step"; step: Step; task: Task };

/** Lower case, accents folded: «perche» finds «perché». */
export const foldText = (value: string): string =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const MIN_QUERY_LENGTH = 2;

/** How many hits are shown: a list longer than this is a page, and the page of tasks is there. */
export const MAX_HITS = 6;

/** Whether there is enough text to look for. Below it «nothing found» would be said of no search. */
export const isSearchable = (query: string): boolean =>
  foldText(query).trim().length >= MIN_QUERY_LENGTH;

/**
 * @returns Up to `limit` hits whose title contains EVERY word of the query. Open jobs first, then
 *   a title that starts with the query, then the most recently touched.
 */
export const searchJobs = (query: string, tasks: Task[], steps: Step[], limit = MAX_HITS): SearchHit[] => {
  if (!isSearchable(query)) return [];
  const folded = foldText(query).trim();
  const words = folded.split(/\s+/);
  const matches = (title: string) => {
    const haystack = foldText(title);
    return words.every((word) => haystack.includes(word));
  };
  const tasksById = new Map(tasks.map((task) => [task.id, task]));

  const hits: Array<SearchHit & { open: boolean; leads: boolean; touched: string }> = [];
  tasks.forEach((task) => {
    if (!matches(task.title)) return;
    hits.push({
      kind: "task",
      task,
      open: task.status !== "done",
      leads: foldText(task.title).startsWith(folded),
      touched: task.updatedAt,
    });
  });
  steps.forEach((step) => {
    const task = tasksById.get(step.taskId);
    if (!task || !matches(step.title)) return;
    hits.push({
      kind: "step",
      step,
      task,
      open: step.status !== "done",
      leads: foldText(step.title).startsWith(folded),
      touched: step.updatedAt,
    });
  });

  return hits
    .sort(
      (a, b) =>
        Number(b.open) - Number(a.open) ||
        Number(b.leads) - Number(a.leads) ||
        b.touched.localeCompare(a.touched),
    )
    .slice(0, limit)
    .map(({ open: _open, leads: _leads, touched: _touched, ...hit }) => hit as SearchHit);
};
