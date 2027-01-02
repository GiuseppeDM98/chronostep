import type { Step } from "./types";

/**
 * A task's steps in the order the tree reads.
 *
 * `order` is scoped to siblings, so sorting the flat list by it is always wrong. Same order as the
 * task page's tree: a step whose parent is not in the list stands at the root. The steps of a cycle
 * in `parentStepId` (nothing enforces a tree) come last: an unreachable step is worse than a
 * misplaced one. Every step is returned exactly once.
 */
export const stepsInTreeOrder = (steps: Step[]): Step[] => {
  const ids = new Set(steps.map((step) => step.id));
  const childrenOf = new Map<string, Step[]>();
  steps.forEach((step) => {
    const parent = step.parentStepId;
    const key = parent && parent !== step.id && ids.has(parent) ? parent : "";
    childrenOf.set(key, [...(childrenOf.get(key) ?? []), step]);
  });
  childrenOf.forEach((bucket) =>
    bucket.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
  );
  const seen = new Set<string>();
  const ordered: Step[] = [];
  const visit = (step: Step) => {
    if (seen.has(step.id)) return;
    seen.add(step.id);
    ordered.push(step);
    (childrenOf.get(step.id) ?? []).forEach(visit);
  };
  (childrenOf.get("") ?? []).forEach(visit);
  // Whatever is left hangs off a cycle: no root leads to it.
  steps.forEach(visit);
  return ordered;
};
