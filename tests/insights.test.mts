/**
 * Verification of src/lib/insights.ts: the minutes each log entry states, and how old sessions pair.
 *
 * Run with: npm run test:insights
 *
 * Each pairing case below is a bug that shipped: sessions colliding across steps, the timer's stop
 * double-counting against a manual start, a forgotten stop billing four days to one session. What the
 * screens add up from these minutes is held by test:worked.
 */
import assert from "node:assert/strict";
import { buildTaskActivity, highlightsByTask, isBoundToItsStep } from "../src/lib/insights.ts";
import type { WorkLog } from "../src/lib/types.ts";

let counter = 0;
const log = (fields: Partial<WorkLog> & Pick<WorkLog, "type" | "timestamp">): WorkLog => ({
  id: `log-${(counter += 1)}`,
  userId: "alice",
  taskId: "task-1",
  tags: [],
  ...fields,
});

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, run: () => void) => {
  try {
    run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, detail: (error as Error).message.split("\n").slice(0, 3).join(" ") });
  }
};

check("due step dello stesso task non si sovrascrivono a vicenda", () => {
  // Sessione su step-a (60 min) e poi su step-b (30 min). Prima erano indicizzate per solo taskId,
  // quindi il secondo start cancellava il primo e i 60 minuti sparivano.
  const logs = [
    log({ type: "start", timestamp: "2026-08-27T08:00:00.000Z", stepId: "step-a" }),
    log({ type: "start", timestamp: "2026-08-27T08:30:00.000Z", stepId: "step-b" }),
    log({ type: "stop", timestamp: "2026-08-27T09:00:00.000Z", stepId: "step-b" }),
    log({ type: "stop", timestamp: "2026-08-27T09:00:00.000Z", stepId: "step-a" }),
  ];
  const { taskActivity } = buildTaskActivity(logs);
  assert.equal(taskActivity.get("task-1")?.totalMinutes, 90);
});

check("una voce che conta solo in coppia resta sul suo step, una con la sua durata può cambiarlo", () => {
  const start = log({ type: "start", timestamp: "2026-08-27T08:00:00.000Z", stepId: "step-a" });
  const stop = log({ type: "stop", timestamp: "2026-08-27T09:30:00.000Z", stepId: "step-a" });
  const timed = log({ type: "stop", timestamp: "2026-08-27T11:00:00.000Z", stepId: "step-a", durationMinutes: 50 });
  const note = log({ type: "note", timestamp: "2026-08-27T12:00:00.000Z", stepId: "step-a", durationMinutes: 20 });
  const all = [start, stop, timed, note];
  const totalOf = (logs: WorkLog[]) => buildTaskActivity(logs).taskActivity.get("task-1")?.totalMinutes;
  assert.equal(totalOf(all), 160);
  // L'elenco delle voci ferme è proprio quello di chi, spostato, cambia il totale.
  for (const entry of all) {
    const moved = totalOf(all.map((other) => (other === entry ? { ...other, stepId: "step-b" } : other)));
    assert.equal(isBoundToItsStep(entry), moved !== 160, entry.type);
  }
  assert.equal(isBoundToItsStep(log({ type: "note", timestamp: "2026-08-27T13:00:00.000Z" })), false);
});

check("uno stop del timer chiude la sessione manuale rimasta aperta", () => {
  // Start manuale alle 08:00, poi il timer scrive uno stop con durationMinutes=45: 45 minuti in
  // tutto. Se quello stop non chiudesse la sessione, lo start delle 08:00 resterebbe aperto e si
  // accoppierebbe con il prossimo stop — qui alle 10:00 — aggiungendo altri 120 minuti mai lavorati.
  const logs = [
    log({ type: "start", timestamp: "2026-08-27T08:00:00.000Z" }),
    log({ type: "stop", timestamp: "2026-08-27T08:45:00.000Z", durationMinutes: 45 }),
    log({ type: "stop", timestamp: "2026-08-27T10:00:00.000Z" }),
  ];
  const { taskActivity } = buildTaskActivity(logs);
  assert.equal(taskActivity.get("task-1")?.totalMinutes, 45); // non 165
});

check("uno start seguito da uno stop del timer e poi da uno nuovo conta entrambe le sessioni", () => {
  const logs = [
    log({ type: "start", timestamp: "2026-08-27T08:00:00.000Z" }),
    log({ type: "stop", timestamp: "2026-08-27T08:45:00.000Z", durationMinutes: 45 }),
    log({ type: "start", timestamp: "2026-08-27T10:00:00.000Z" }),
    log({ type: "stop", timestamp: "2026-08-27T10:30:00.000Z" }),
  ];
  const { taskActivity } = buildTaskActivity(logs);
  assert.equal(taskActivity.get("task-1")?.totalMinutes, 75);
});

check("uno stop dimenticato non fattura giorni interi", () => {
  // Start lunedì mattina, nessuno stop; il prossimo stop è giovedì.
  const logs = [
    log({ type: "start", timestamp: "2026-08-24T09:00:00.000Z" }),
    log({ type: "stop", timestamp: "2026-08-27T18:00:00.000Z" }),
  ];
  const { taskActivity } = buildTaskActivity(logs);
  assert.equal(taskActivity.get("task-1")?.totalMinutes ?? 0, 0); // non 4860 minuti
});

check("una sessione lunga ma plausibile viene conteggiata", () => {
  const logs = [
    log({ type: "start", timestamp: "2026-08-27T08:00:00.000Z" }),
    log({ type: "stop", timestamp: "2026-08-27T16:00:00.000Z" }),
  ];
  const { taskActivity } = buildTaskActivity(logs);
  assert.equal(taskActivity.get("task-1")?.totalMinutes, 480);
});

check("un orologio che va indietro non produce minuti", () => {
  const logs = [
    log({ type: "start", timestamp: "2026-08-27T10:00:00.000Z" }),
    log({ type: "stop", timestamp: "2026-08-27T09:00:00.000Z" }),
  ];
  const { taskActivity } = buildTaskActivity(logs);
  // Lo stop precede lo start una volta ordinati, quindi non c'è nessuna sessione da chiudere.
  assert.equal(taskActivity.get("task-1")?.totalMinutes ?? 0, 0);
});

check("gli ultimi testi di un task, dal più recente, ognuno una volta", () => {
  const note = (day: number, message?: string, taskId = "task-1") =>
    log({ type: "note", taskId, message, timestamp: `2026-08-${String(day).padStart(2, "0")}T10:00:00.000Z` });
  const highlights = highlightsByTask([
    note(1, "primo"),
    note(5, "quinto"),
    note(3, " ripetuto "),
    note(4, "ripetuto"),
    note(2, "secondo"),
    note(6),
    note(6, "altrove", "task-2"),
    note(7, undefined, "task-3"),
  ]);
  assert.deepEqual(highlights.get("task-1"), ["quinto", "ripetuto", "secondo"]);
  assert.deepEqual(highlights.get("task-2"), ["altrove"]);
  assert.equal(highlights.has("task-3"), false);
});

const failed = results.filter((result) => !result.ok);
console.log("");
for (const result of results) {
  console.log(`   ${result.ok ? "PASS" : "FAIL"}  ${result.name}`);
  if (!result.ok) console.log(`         ${result.detail}`);
}
console.log(`\n  ${results.length - failed.length}/${results.length} verifiche superate\n`);
process.exit(failed.length > 0 ? 1 : 0);
