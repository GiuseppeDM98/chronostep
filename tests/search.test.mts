/**
 * Search verification: finding a task or a step by its title, in the Cattura box.
 *
 * Run with: npm run test:search
 *
 * Each check was seen red against a copy of the code it covers with the defect put back.
 */
import assert from "node:assert/strict";
import { foldText, isSearchable, searchJobs } from "../src/lib/search.ts";
import type { Step, Task } from "../src/lib/types.ts";

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, run: () => void) => {
  try {
    run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, detail: error instanceof Error ? error.message : String(error) });
  }
};

const base = { userId: "u", createdAt: "2026-01-01T08:00:00.000Z", updatedAt: "2026-01-01T08:00:00.000Z" };
const task = (id: string, title: string, extra: Partial<Task> = {}): Task => ({
  ...base, id, title, status: "todo", tags: [], ...extra,
});
const step = (id: string, taskId: string, title: string, extra: Partial<Step> = {}): Step => ({
  ...base, id, taskId, title, status: "todo", order: 1, ...extra,
});
/** The ids found, a step's as its own. */
const found = (query: string, tasks: Task[], steps: Step[] = [], limit?: number) =>
  searchJobs(query, tasks, steps, limit).map((hit) => (hit.kind === "step" ? hit.step.id : hit.task.id));

const catalogue = [task("cat", "Revisione del catalogo"), task("caffe", "Perché il caffè è finito")];

check("maiuscole e accenti non contano, da nessuna delle due parti", () => {
  for (const query of ["catalogo", "CATALOGO", "catàlogo", "  catalogo "]) assert.deepEqual(found(query, catalogue), ["cat"], query);
  for (const query of ["perche", "caffe", "CAFFÈ"]) assert.deepEqual(found(query, catalogue), ["caffe"], query);
  assert.equal(foldText("Già È"), "gia e");
});

check("sotto i due caratteri non si cerca", () => {
  for (const query of ["", " ", "c", " c "]) {
    assert.deepEqual(found(query, catalogue), [], JSON.stringify(query));
    assert.equal(isSearchable(query), false);
  }
  assert.equal(isSearchable("ca"), true);
});

check("serve ogni parola scritta, in qualsiasi ordine", () => {
  for (const query of ["rev cat", "cat rev", "rev   cat"]) assert.deepEqual(found(query, catalogue), ["cat"], query);
  assert.deepEqual(found("rev xyz", catalogue), []);
});

check("uno step porta il suo task, e senza il task non si mostra", () => {
  const steps = [step("s1", "cat", "Codici delle scatole"), step("s2", "di-un-altro", "Codici dei sacchetti")];
  const hits = searchJobs("codici", catalogue, steps);
  assert.equal(hits.length, 1);
  assert.ok(hits[0].kind === "step" && hits[0].step.id === "s1" && hits[0].task.id === "cat");
});

check("prima ciò che è aperto, poi chi comincia così, poi il più recente", () => {
  const at = (day: number) => ({ updatedAt: `2026-02-0${day}T08:00:00.000Z` });
  const tasks = [
    task("chiuso", "Listino A", { status: "done", ...at(9) }),
    task("dentro-nuovo", "Nuovo listino", at(8)),
    task("dentro-vecchio", "Il listino", at(1)),
    task("inizia", "Listino ricambi", at(2)),
  ];
  const steps = [step("passo", "inizia", "Listino da rivedere", at(5))];
  assert.deepEqual(found("listino", tasks, steps), ["passo", "inizia", "dentro-nuovo", "dentro-vecchio", "chiuso"]);
});

check("il limite vale, e i risultati non portano i campi dell'ordine", () => {
  const many = Array.from({ length: 9 }, (_, index) => task(`t${index}`, `Listino ${index}`));
  assert.equal(found("listino", many).length, 6);
  assert.equal(found("listino", many, [], 2).length, 2);
  assert.deepEqual(Object.keys(searchJobs("listino", many, [])[0]).sort(), ["kind", "task"]);
  assert.deepEqual(Object.keys(searchJobs("codici", catalogue, [step("s1", "cat", "Codici")])[0]).sort(), ["kind", "step", "task"]);
});

const failed = results.filter((result) => !result.ok);
console.log("");
for (const result of results) {
  console.log(`   ${result.ok ? "PASS" : "FAIL"}  ${result.name}`);
  if (!result.ok) console.log(`         ${result.detail}`);
}
console.log(`\n  ${results.length - failed.length}/${results.length} verifiche superate\n`);
process.exit(failed.length > 0 ? 1 : 0);
