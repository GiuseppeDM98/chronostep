/**
 * Verdict engine verification.
 *
 * Run with: npm run test:verdicts
 *
 * The interesting assertions are the unflattering ones. A verdict that can only say encouraging
 * things is decoration, so the first test here checks that momentum does NOT outrank lateness, and
 * several others check that the engine refuses to judge when the data cannot support a judgement.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { emptyPlan, type CaptureWriteResult } from "../src/lib/aiCapture.ts";
import {
  nextDecisions,
  readChange,
  readInsights,
  readSettings,
  readSlice,
  readTask,
  readTaskList,
  readToday,
  restOfTheDesk,
  waitingRuns,
  type Run,
  type Waiting,
  readCapture,
} from "../src/lib/verdicts.ts";
import { buildTaskActivity } from "../src/lib/insights.ts";
import { describeDue } from "../src/lib/workdays.ts";
import { buildWorked, collectWorkFacts, formatHours, type Worked } from "../src/lib/worked.ts";
import type { Change, Step, Task, WorkLog } from "../src/lib/types.ts";

const NOW = new Date(2026, 7, 27, 11, 0, 0); // giovedì 27 agosto 2026, ora locale

let counter = 0;
const id = (prefix: string) => `${prefix}-${(counter += 1)}`;

const task = (fields: Partial<Task> = {}): Task => ({
  id: id("task"),
  userId: "alice",
  title: "Preventivo Rossi Imballaggi",
  status: "in_progress",
  createdAt: "2026-08-01T09:00:00.000Z",
  updatedAt: "2026-08-01T09:00:00.000Z",
  ...fields,
});

const step = (fields: Partial<Step> = {}): Step => ({
  id: id("step"),
  userId: "alice",
  taskId: "task-1",
  title: "Raccogliere costi materiali",
  status: "todo",
  order: 1,
  createdAt: "2026-08-01T09:00:00.000Z",
  updatedAt: "2026-08-01T09:00:00.000Z",
  ...fields,
});

const workLog = (fields: Partial<WorkLog> & Pick<WorkLog, "timestamp">): WorkLog => ({
  id: id("log"),
  userId: "alice",
  taskId: "task-1",
  tags: [],
  type: "stop",
  ...fields,
});

const workedFrom = (logs: WorkLog[], workday = 480): Worked =>
  buildWorked(collectWorkFacts(logs, []), logs, buildTaskActivity(logs).logDurations, workday);
/** An account on which nobody has worked yet. */
const NOTHING = workedFrom([]);

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, run: () => void) => {
  try {
    run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, detail: (error as Error).message.split("\n").slice(0, 3).join(" ") });
  }
};

/** Insights on `now`, from log entries alone. */
const readMonth = (logs: WorkLog[], now = NOW, tasks: Task[] = []) =>
  readInsights({ worked: workedFrom(logs), tasks, workLogs: logs, now });

const proseOf = (runs: Array<{ text: string }>) => runs.map((run) => run.text).join("");

// ── Il verdetto deve saper dare cattive notizie ──────────────────────────────

check("il ritardo batte lo slancio: ore registrate oggi ma tre cose scadute", () => {
  const reading = readToday({
    tasks: [
      task({ dueDate: "2026-08-20" }),
      task({ dueDate: "2026-08-24" }),
      task({ dueDate: "2026-09-30" }),
    ],
    steps: [step({ dueDate: "2026-08-25" })],
    worked: workedFrom([workLog({ timestamp: new Date(2026, 7, 27, 9, 30).toISOString(), durationMinutes: 72 })]),
    now: NOW,
  });
  assert.equal(reading.week.hours.stated, 72);
  assert.equal(reading.verdict.sentiment, "bad");
  assert.equal(reading.verdict.headline, "Sei in ritardo su 3 cose.");
});

// The timer is gone. A caller that still handed over a running session must be told what the data
// says: the cast is how this suite asks for a field the type no longer has.
check("Oggi non dice mai che stai lavorando, nemmeno se qualcuno glielo passa", () => {
  const read = (dueDate: string) =>
    readToday({
      tasks: [task({ dueDate })],
      steps: [],
      worked: NOTHING,
      running: { taskTitle: "X", elapsedMinutes: 72 },
      now: NOW,
    } as Parameters<typeof readToday>[0]).verdict;
  assert.equal(read("2026-08-27").headline, "Oggi scade una cosa.");
  assert.equal(read("2026-09-15").headline, "Oggi non scade niente.");
  for (const verdict of [read("2026-08-27"), read("2026-09-15")]) {
    assert.doesNotMatch(proseOf(verdict.detail), /Stai lavorando/);
  }
});

check("il dettaglio di un task non parla di una sessione aperta: vale la regola che viene dopo", () => {
  const read = (statuses: Array<Step["status"]>) =>
    readTask({
      task: task(),
      steps: statuses.map((status, index) => step({ status, order: index + 1 })),
      worked: NOTHING,
      running: { elapsedMinutes: 72 },
      now: NOW,
    } as Parameters<typeof readTask>[0]).verdict;
  const expected: Array<[Array<Step["status"]>, string]> = [
    [["done", "done"], "Tutti gli step sono chiusi."],
    [[], "È una voce singola."],
    [["todo", "todo"], "In corso."],
    [["done", "todo"], "In corso."],
  ];
  for (const [statuses, headline] of expected) {
    const verdict = read(statuses);
    assert.equal(verdict.headline, headline);
    assert.doesNotMatch(proseOf(verdict.detail), /sessione aperta/);
  }
});

check("dove mancano le ore si chiede di annotare, non di avviare qualcosa", () => {
  assert.match(
    proseOf(readToday({ tasks: [], steps: [], worked: NOTHING, now: NOW }).verdict.detail),
    /Gli step e le note si aggiungono dopo, quando servono\.$/,
  );
  assert.equal(
    proseOf(readMonth([]).verdict.detail),
    "Serve almeno un giorno di lavoro in questo mese o nel precedente. Annota su un task che cosa hai fatto, con la durata se la sai.",
  );
  assert.equal(
    proseOf(readSlice(NOTHING, () => true, "a giugno").detail),
    "Nessun giorno di lavoro a giugno. Cambia il filtro, oppure annota che cosa hai fatto.",
  );
});

check("con una sola cosa scaduta la frase resta al singolare", () => {
  const reading = readToday({
    tasks: [task({ dueDate: "2026-08-26" })],
    steps: [],
    worked: NOTHING,
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "Sei in ritardo su una cosa.");
  assert.match(proseOf(reading.verdict.detail), /la più vecchia da 1 giorno lavorativo\./);
});

check("scadenze di oggi senza ritardi danno attenzione, non allarme", () => {
  const reading = readToday({
    tasks: [task({ dueDate: "2026-08-27" })],
    steps: [step({ dueDate: "2026-08-27" })],
    worked: NOTHING,
    now: NOW,
  });
  assert.equal(reading.verdict.sentiment, "warn");
  assert.match(reading.verdict.headline, /scadono 2 cose/);
});

check("davanti a un solo elemento il verbo è al singolare, come nel titolo", () => {
  const quiet = readToday({ tasks: [task({ dueDate: "2026-09-30" })], steps: [], worked: NOTHING, now: NOW });
  assert.match(proseOf(quiet.verdict.detail), /^Resta 1 task aperto senza fretta\./);
  const two = readToday({
    tasks: [task({ dueDate: "2026-09-30" }), task({ dueDate: "2026-10-30" })],
    steps: [],
    worked: NOTHING,
    now: NOW,
  });
  assert.match(proseOf(two.verdict.detail), /^Restano 2 task aperti senza fretta\./);

  const dueToday = readToday({ tasks: [task({ dueDate: "2026-08-27" })], steps: [], worked: NOTHING, now: NOW });
  assert.match(proseOf(dueToday.verdict.detail), /Oggi scade 1 task\./);
  // Two subjects joined by «e» keep the plural, whatever each one counts.
  const withStep = readToday({
    tasks: [task({ dueDate: "2026-08-27" })],
    steps: [step({ dueDate: "2026-08-27" })],
    worked: NOTHING,
    now: NOW,
  });
  assert.match(proseOf(withStep.verdict.detail), /Oggi scadono 1 task e 1 step\./);
  // What is not due is not counted: no «0 task» before the steps.
  const stepOnly = (count: number) =>
    readToday({
      tasks: [task({ dueDate: "2026-09-30" })],
      steps: Array.from({ length: count }, () => step({ dueDate: "2026-08-27" })),
      worked: NOTHING,
      now: NOW,
    });
  assert.match(proseOf(stepOnly(1).verdict.detail), /Oggi scade 1 step\./);
  assert.match(proseOf(stepOnly(3).verdict.detail), /Oggi scadono 3 step\./);

  const tomorrow = readTask({ task: task({ dueDate: "2026-08-28" }), steps: [], worked: NOTHING, now: NOW });
  assert.match(proseOf(tomorrow.verdict.detail), /Manca 1 giorno lavorativo alla scadenza\./);
  const later = readTask({ task: task({ dueDate: "2026-09-01" }), steps: [], worked: NOTHING, now: NOW });
  assert.match(proseOf(later.verdict.detail), /Mancano 3 giorni lavorativi alla scadenza\./);

  const one = task();
  assert.match(proseOf(readTaskList([], [one], NOW).detail), /^C'è 1 task in archivio,/);
  assert.match(proseOf(readTaskList([], [one, task()], NOW).detail), /^Ci sono 2 task in archivio,/);
});

check("una decisione porta i tag come dati e il posto di uno step come frase", () => {
  const tagged = task({ title: "Listino", dueDate: "2026-08-27", tags: ["interno", "Listino 2026"] });
  const plain = task({ title: "Senza tag", dueDate: "2026-08-27" });
  const parent = step({ taskId: tagged.id, title: "Preparare la base" });
  const child = step({ taskId: tagged.id, parentStepId: parent.id, title: "Raccogliere", dueDate: "2026-08-27" });
  const reading = readToday({ tasks: [tagged, plain], steps: [parent, child], worked: NOTHING, now: NOW });
  const decisions = nextDecisions(
    reading,
    {
      stepsById: new Map([parent, child].map((item) => [item.id, item])),
      tasksById: new Map([tagged, plain].map((item) => [item.id, item])),
      worked: workedFrom([workLog({ taskId: tagged.id, timestamp: NOW.toISOString(), durationMinutes: 72 })]),
    },
    NOW,
  );
  const of = (label: string) => decisions.find((decision) => decision.label === label);
  // I tag arrivano uno per uno, com'erano scritti, e non dentro la frase di contesto.
  assert.deepEqual(of("Listino")?.tags, ["interno", "Listino 2026"]);
  assert.equal(of("Listino")?.context, undefined);
  assert.equal(of("Senza tag")?.tags, undefined);
  // Quanto è costata finora, o niente per chi non è mai stato toccato.
  assert.equal(formatHours(of("Listino")?.hours), "1h 15m");
  assert.equal(formatHours(of("Senza tag")?.hours), "");
  assert.equal(formatHours(of("Raccogliere")?.hours), "");
  // Il posto di uno step resta una frase, senza tag.
  assert.equal(of("Raccogliere")?.context, "sotto Preparare la base · Listino");
  assert.equal(of("Raccogliere")?.tags, undefined);
});

check("una giornata tranquilla non viene drammatizzata", () => {
  const reading = readToday({
    tasks: [task({ dueDate: "2026-09-30" })],
    steps: [],
    worked: NOTHING,
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "Oggi non scade niente.");
  assert.equal(reading.verdict.sentiment, "good");
});

// ── Dati magri: il verdetto si astiene ──────────────────────────────────────

check("un account nuovo non riceve un giudizio ma un'indicazione", () => {
  const reading = readToday({ tasks: [], steps: [], worked: NOTHING, now: NOW });
  assert.equal(reading.verdict.isSparse, true);
  assert.match(reading.verdict.headline, /non c'è ancora niente/i);
  assert.match(proseOf(reading.verdict.detail), /Crea il primo task/);
});

/** An entry at ten of a day, local time. */
const on = (day: string, taskId = "task-1", fields: Partial<WorkLog> = {}) => {
  const [year, month, date] = day.split("-").map(Number);
  return workLog({ taskId, type: "note", timestamp: new Date(year, month - 1, date, 10).toISOString(), ...fields });
};

// ── I mesi si raccontano, non si giudicano ───────────────────────────────────

check("senza giorni di lavoro in due mesi, Insights non legge niente", () => {
  for (const logs of [[], [on("2026-06-10")]]) {
    const { verdict } = readMonth(logs);
    assert.equal(verdict.isSparse, true);
    assert.equal(verdict.headline, "Non c'è ancora abbastanza da leggere.");
  }
});

check("nessun mese batte un altro: né titolo né cifra di Insights danno un giudizio", () => {
  const one = [on("2026-08-10", "a", { durationMinutes: 60 })];
  const many = ["2026-07-06", "2026-07-07", "2026-07-08"].map((day) => on(day, "a"));
  for (const logs of [one, many, [...one, ...many]]) {
    const { verdict } = readMonth(logs);
    assert.equal(verdict.sentiment, "neutral");
    assert.ok(!verdict.detail.some((run) => "sentiment" in run && run.sentiment));
    assert.doesNotMatch(verdict.headline + proseOf(verdict.detail), /batte|passo|contro|%/);
  }
});

check("il mese in giorni, il giorno affollato, il tag con più ore, e solo alla fine il mese prima", () => {
  const logs = [
    on("2026-07-06", "a"),
    on("2026-07-07", "b"),
    ...["a", "b", "c"].flatMap((id) => [on("2026-08-11", id), on("2026-08-04", id)]),
    on("2026-08-12", "a", { tags: ["zeta", "alfa"], durationMinutes: 600 }),
  ];
  const reading = readMonth(logs);
  assert.equal(reading.verdict.headline, "Ad agosto hai fatto 3 giorni di lavoro, su 3 task.");
  assert.equal(
    proseOf(reading.verdict.detail),
    // 150 × 3 on two days, and 600 stated. On a tie the day is the later, and the tags are both named.
    "In tutto circa 25h. Il giorno più affollato è stato l'11, con 3 task. I tag con più ore sono #alfa e #zeta, 10h ciascuno. Luglio: 2 giorni di lavoro su 2 task. ",
  );
  assert.deepEqual([reading.currentDays, reading.currentTasks, reading.previousDays], [3, 3, 2]);
  // Two tasks on a day are an ordinary day.
  assert.doesNotMatch(proseOf(readMonth([on("2026-08-04", "a"), on("2026-08-04", "b")]).verdict.detail), /affollato/);
});

check("il tag con più ore: uno, o tutti quelli alla pari, e nessuno quando sono troppi", () => {
  const said = (...logs: WorkLog[]) => proseOf(readMonth(logs).verdict.detail).match(/(Il|I) tag .*?\. /)?.[0];
  const hours = (day: string, id: string, tags: string[], durationMinutes: number) => on(day, id, { tags, durationMinutes });
  // 10 hours of 26 are the most of any tag, and not most of the hours.
  assert.equal(
    said(
      hours("2026-08-10", "a", ["alfa"], 480),
      hours("2026-08-11", "b", ["beta"], 480),
      hours("2026-08-12", "c", ["zeta"], 600),
    ),
    "Il tag con più ore è #zeta, 10h. ",
  );
  const level = (tags: string[]) => said(hours("2026-08-10", "a", tags, 480));
  assert.equal(level(["c", "a", "b"]), "I tag con più ore sono #a, #b e #c, 8h ciascuno. ");
  assert.equal(level(["a", "b", "c", "d"]), undefined);
  // 72 and 75 minutes are both read «1h 15m».
  assert.equal(
    said(hours("2026-08-10", "a", ["alfa"], 72), hours("2026-08-11", "b", ["beta"], 75)),
    "I tag con più ore sono #alfa e #beta, 1h 15m ciascuno. ",
  );
  // Level in hours, one stated and one worked out: «circa» wins.
  assert.equal(
    said(hours("2026-08-10", "a", ["alfa"], 480), on("2026-08-11", "b", { tags: ["beta"] })),
    "I tag con più ore sono #alfa e #beta, circa 8h ciascuno. ",
  );
  assert.equal(said(on("2026-08-22", "a", { tags: ["casa"] })), undefined);
});

check("un mese appena cominciato, uno al singolare, uno con la «a», e uno di soli sabati", () => {
  const first = readMonth([on("2026-07-06")], new Date(2026, 7, 1, 9));
  assert.equal(first.verdict.headline, "Agosto non ha ancora giorni di lavoro.");
  assert.equal(proseOf(first.verdict.detail), "Luglio: 1 giorno di lavoro su 1 task. ");
  assert.equal(readMonth([on("2026-07-06")], new Date(2026, 6, 9)).verdict.headline, "A luglio hai fatto 1 giorno di lavoro, su 1 task.");
  assert.match(readMonth([on("2026-04-07")], new Date(2026, 3, 9)).verdict.headline, /^Ad aprile /);
  // January looks back at the December of the year before.
  assert.equal(readMonth([on("2025-12-09")], new Date(2026, 0, 2)).previousDays, 1);
  const saturday = readMonth([on("2026-08-22", "a", { tags: ["casa"] })]);
  assert.equal(saturday.verdict.headline, "Ad agosto hai fatto 1 giorno di lavoro, su 1 task.");
  assert.equal(proseOf(saturday.verdict.detail), "");
});

check("Timeline e Report: i giorni nel titolo, le ore solo se ci sono", () => {
  const logs = [on("2026-08-03", "a"), on("2026-08-03", "b", { durationMinutes: 60 }), on("2026-08-22", "a")];
  const all = readSlice(workedFrom(logs), () => true, "ad agosto 2026");
  assert.equal(all.headline, "2 giorni di lavoro ad agosto 2026.");
  assert.equal(proseOf(all.detail), "Su 2 task, per circa 8h.");
  // «circa» is a word of the sentence; only the figure is data.
  assert.deepEqual(all.detail.map((run) => run.kind), ["text", "figure", "text", "text", "text", "figure", "text"]);
  assert.equal(readSlice(NOTHING, () => true, "a luglio").headline, "Qui non risultano giorni di lavoro.");
  const saturday = readSlice(workedFrom(logs), (day) => day === "2026-08-22", "di sabato");
  assert.deepEqual([saturday.headline, proseOf(saturday.detail)], ["1 giorno di lavoro di sabato.", "Su 1 task."]);
});

// ── La settimana di Oggi ─────────────────────────────────────────────────────

check("la settimana va da lunedì, e le ore calcolate di oggi non ci sono ancora", () => {
  const week = (logs: WorkLog[], now: Date) => {
    const reading = readToday({ tasks: [task({ dueDate: "2026-12-30" })], steps: [], worked: workedFrom(logs), now });
    return [proseOf(reading.verdict.detail).match(/Questa settimana.*$/)?.[0], reading.week] as const;
  };
  const wednesday = new Date(2026, 7, 26, 9);
  const [said, kept] = week([on("2026-08-23", "x"), on("2026-08-25", "a"), on("2026-08-26", "b")], wednesday);
  assert.equal(said, "Questa settimana hai messo mano a 2 task in 2 giorni di lavoro, per circa 8h.");
  assert.deepEqual(kept, { tasks: 2, days: 2, hours: { stated: 0, attributed: 480 } });
  // Hours somebody stated today are in at once.
  const [, stated] = week([on("2026-08-25", "a"), on("2026-08-26", "b", { durationMinutes: 60 })], wednesday);
  assert.deepEqual(stated.hours, { stated: 60, attributed: 480 });
  assert.equal(week([on("2026-08-26", "b")], wednesday)[0], "Questa settimana hai messo mano a 1 task in 1 giorno di lavoro.");
  assert.equal(week([on("2026-08-21", "a")], wednesday)[0], undefined);
  // On a Sunday the week is still the one that began six days before, and on a Monday it is new.
  assert.equal(week([on("2026-08-24", "a")], new Date(2026, 7, 30, 9))[1].days, 1);
  assert.equal(week([on("2026-08-23", "a")], new Date(2026, 7, 24, 9))[1].days, 0);
});

// ── La forbice di granularità ───────────────────────────────────────────────

check("un promemoria da una riga non sembra un task rotto", () => {
  const reading = readTask({
    task: task({ title: "Mandare la mail a Rossi", status: "todo" }),
    steps: [],
    worked: NOTHING,
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "È una voce singola.");
  assert.equal(reading.verdict.sentiment, "neutral");
});

check("un task in scadenza oggi e indietro arriva stretto", () => {
  const parent = task({ dueDate: "2026-08-27" });
  const reading = readTask({
    task: parent,
    steps: [
      step({ taskId: parent.id, status: "done", order: 1 }),
      step({ taskId: parent.id, status: "todo", order: 2, title: "Calcolare i tempi macchina" }),
      step({ taskId: parent.id, status: "todo", order: 3 }),
      step({ taskId: parent.id, status: "todo", order: 4 }),
    ],
    worked: NOTHING,
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "Arriva stretto alla scadenza.");
  assert.equal(reading.verdict.sentiment, "warn");
  // La prossima decisione è lo step successivo nell'ordine dell'albero.
  assert.equal(reading.nextStep?.title, "Calcolare i tempi macchina");
  assert.match(proseOf(reading.verdict.detail), /Il prossimo è Calcolare i tempi macchina/);
});

check("il prossimo step segue l'albero, non il campo order", () => {
  // Ogni primo figlio ha order 1, quindi un ordinamento piatto per order metteva "3.1 Impaginare
  // il documento" davanti a "2.1 Raccogliere costi materiali": il verdetto indicava come prossima
  // cosa uno step tre posizioni più in basso nell'albero.
  const parent = task();
  const s2 = step({ taskId: parent.id, title: "Preparare la base di calcolo", status: "in_progress", order: 2 });
  const s3 = step({ taskId: parent.id, title: "Redigere l'offerta", status: "todo", order: 3 });
  const reading = readTask({
    task: parent,
    steps: [
      step({ taskId: parent.id, title: "Aprire la commessa", status: "done", order: 1 }),
      s2,
      step({ taskId: parent.id, parentStepId: s2.id, title: "Raccogliere costi materiali", status: "in_progress", order: 1 }),
      step({ taskId: parent.id, parentStepId: s2.id, title: "Calcolare i tempi macchina", status: "done", order: 2 }),
      s3,
      step({ taskId: parent.id, parentStepId: s3.id, title: "Impaginare il documento", status: "todo", order: 1 }),
    ],
    worked: NOTHING,
    now: NOW,
  });
  // Non "Preparare la base di calcolo": quello è un contenitore, il lavoro vero è la foglia sotto.
  assert.equal(reading.nextStep?.title, "Raccogliere costi materiali");
});

check("un ciclo fra parentStepId non manda in loop la ricerca del prossimo step", () => {
  const parent = task();
  const a = step({ taskId: parent.id, id: "ciclo-a", title: "A", status: "todo", order: 1 });
  const b = step({ taskId: parent.id, id: "ciclo-b", title: "B", status: "todo", order: 1 });
  a.parentStepId = "ciclo-b";
  b.parentStepId = "ciclo-a";
  const reading = readTask({ task: parent, steps: [a, b], worked: NOTHING, now: NOW });
  // Nessuno dei due è raggiungibile dalla radice: il punto è che la funzione ritorni.
  assert.equal(reading.nextStep, undefined);
});

check("un task scaduto lo dice in giorni lavorativi", () => {
  const reading = readTask({
    task: task({ dueDate: "2026-08-20" }),
    steps: [],
    worked: NOTHING,
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "In ritardo di 5 giorni lavorativi.");
  assert.equal(reading.verdict.sentiment, "bad");
});

check("un task chiuso non viene commentato oltre", () => {
  const reading = readTask({
    task: task({ status: "done" }),
    steps: [],
    worked: NOTHING,
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "Chiuso.");
  assert.equal(reading.verdict.sentiment, "good");
});

check("di un task chiuso non si dice dove sta la scadenza oggi", () => {
  // Past, today and ahead: each had a sentence of its own.
  for (const dueDate of ["2026-08-20", "2026-08-27", "2026-08-30", "2026-09-03"]) {
    const reading = readTask({
      task: task({ status: "done", dueDate, startedOn: "2026-08-17", closedOn: "2026-08-19" }),
      steps: [],
      worked: NOTHING,
      now: NOW,
    });
    assert.equal(reading.due, undefined);
    assert.equal(proseOf(reading.verdict.detail), "Nessuno step. Iniziato il 17 agosto, chiuso il 19 agosto: 3 giorni lavorativi. ");
    assert.ok(!reading.verdict.detail.some((run) => "sentiment" in run && (run.sentiment === "bad" || run.sentiment === "warn")));
  }
  // Nor do the pages say that it «scade»: beside what is closed the date has no verb.
  const page = readFileSync(new URL("../src/app/tasks/[id]/page.tsx", import.meta.url), "utf8");
  assert.equal(page.match(/\bscade\b/g)?.length, 2);
  for (const what of ["task", "step"]) assert.ok(page.includes(`{${what}.status === "done" ? "scadenza" : "scade"}{" "}`), what);
  // The day picked in Insights lists closed tasks too.
  const insights = readFileSync(new URL("../src/app/insights/page.tsx", import.meta.url), "utf8");
  assert.ok(insights.includes(". È la scadenza di ${") && !/\bscad(?:e|ono)\b/.test(insights));
});

// ── I giorni e la stima di un task ───────────────────────────────────────────

const detailOf = (fields: Partial<Task>, logs: WorkLog[], steps: Step[] = []) =>
  readTask({ task: task({ id: "task-1", ...fields }), steps, worked: workedFrom(logs), now: NOW }).verdict.detail;

check("di un task si dicono i giorni di lavoro e le ore, e niente quando non ce ne sono", () => {
  assert.equal(proseOf(detailOf({}, [])), "Nessuno step. ");
  const two = [on("2026-08-24"), on("2026-08-25", "task-1", { durationMinutes: 120 })];
  assert.equal(proseOf(detailOf({}, two)), "Nessuno step, 2 giorni di lavoro, circa 10h. ");
  // One Saturday: a day without hours, and no comma where they would have been.
  assert.equal(proseOf(detailOf({}, [on("2026-08-22")])), "Nessuno step, 1 giorno di lavoro. ");
  assert.equal(proseOf(detailOf({}, two.slice(1))), "Nessuno step, 1 giorno di lavoro, 2h. ");
});

check("la stima dice a che punto si è, e in ambra di quanto è superata", () => {
  const worked = [on("2026-08-24")]; // circa 8h
  const said = (fields: Partial<Task>, logs: WorkLog[], steps?: Step[]) =>
    proseOf(detailOf(fields, logs, steps)).replace(/^.*?(Stim)/, "$1");
  assert.equal(said({ estimateMinutes: 960 }, worked), "Stimate 16h, finora circa 8h. ");
  assert.equal(said({ estimateMinutes: 960, estimateBy: "ai" }, worked), "Stimate 16h dall'AI, finora circa 8h. ");
  assert.equal(said({ estimateMinutes: 960 }, []), "Stimate 16h. ");
  assert.equal(said({ estimateMinutes: 480 }, worked), "Stimate 8h, finora circa 8h. ");
  assert.equal(said({ estimateMinutes: 300 }, worked), "Stima di 5h superata di circa 3h. ");
  assert.equal(said({ estimateMinutes: 300, estimateBy: "ai" }, worked), "Stima dell'AI di 5h superata di circa 3h. ");
  assert.equal(said({ estimateMinutes: 60 }, [on("2026-08-24", "task-1", { durationMinutes: 150 })]), "Stima di 1h superata di 1h 30m. ");
  // Two figures that read the same are not one over the other.
  const stated = (minutes: number) => said({ estimateMinutes: 120 }, [on("2026-08-24", "task-1", { durationMinutes: minutes })]);
  assert.equal(stated(125), "Stimate 2h, finora 2h. ");
  assert.equal(stated(128), "Stima di 2h superata di 15m. ");
  // From the steps the figure has no single author, even when the field of the task says «ai».
  const steps = [step({ estimateMinutes: 240 }), step({ estimateMinutes: 480 })];
  assert.match(said({ estimateBy: "ai" }, worked, steps), /^Stimate 12h, finora circa 8h\. /);
  const warned = detailOf({ estimateMinutes: 300 }, worked).filter((run) => "sentiment" in run && run.sentiment === "warn");
  assert.deepEqual(warned.map((run) => run.text), ["3h"]);
});

// ── Ciò che aspetta qualcuno ─────────────────────────────────────────────────

// Mercoledì 14 gennaio 2026. Giovedì 8 è quattro giorni lavorativi prima.
const WEDNESDAY = new Date(2026, 0, 14, 11, 0, 0);
const judgedRuns = (runs: Run[], sentiments: string[]) =>
  runs.filter((run) => "sentiment" in run && sentiments.includes(run.sentiment ?? ""));
const readWaiting = (fields: Partial<Task>, extra: Partial<Parameters<typeof readTask>[0]> = {}) =>
  readTask({ task: task({ status: "blocked", ...fields }), steps: [], worked: NOTHING, now: WEDNESDAY, ...extra }).verdict;

check("un task in attesa non è un ritardo: dice chi si aspetta, e quando sollecitare", () => {
  assert.deepEqual([readWaiting({}).headline, readWaiting({}).sentiment], ["In attesa.", "neutral"]);
  assert.equal(readWaiting({ waitingFor: "Rossi" }).headline, "In attesa di Rossi.");

  const toChase = readWaiting({ waitingFor: "Rossi", waitingSince: "2026-01-08" });
  assert.deepEqual([toChase.headline, toChase.sentiment], ["Da sollecitare: aspetti da 4 giorni lavorativi.", "warn"]);
  assert.match(proseOf(toChase.detail), /In attesa di Rossi\./);
  // A name that ends with a full stop brings the sentence's own.
  assert.equal(readWaiting({ waitingFor: "Rossi S.r.l." }).headline, "In attesa di Rossi S.r.l.");
  // The setting decides after how many.
  assert.equal(readWaiting({ waitingSince: "2026-01-08" }, { remindAfterDays: 5 }).headline, "In attesa.");
  assert.equal(
    readWaiting({ waitingSince: "2026-01-13", remindOn: "2026-01-14" }).headline,
    "Da sollecitare: aspetti da 1 giorno lavorativo.",
  );

  // Since when is not known: no count is made up.
  const unknown = readWaiting({ remindOn: "2026-01-14", createdAt: "2026-01-05T09:00:00.000Z" });
  assert.equal(unknown.headline, "Da sollecitare.");
  assert.doesNotMatch(proseOf(unknown.detail), /giorn/);

  const putOff = readWaiting({ dueDate: "2026-01-07", remindOn: "2026-01-20" });
  assert.deepEqual([putOff.headline, putOff.sentiment], ["In attesa.", "neutral"]);
  assert.match(proseOf(putOff.detail), /La scadenza è passata da 5 giorni lavorativi\./);
  assert.deepEqual(judgedRuns(putOff.detail, ["bad", "warn"]), []);
  assert.deepEqual(judgedRuns(readWaiting({ dueDate: "2026-01-07" }).detail, ["bad"]), []);
  assert.deepEqual(judgedRuns(readWaiting({ dueDate: "2026-01-14", remindOn: "2026-01-20" }).detail, ["bad", "warn"]), []);
});

check("Oggi: chi aspetta non è fra le cose scadute, e torna il giorno di sollecitare", () => {
  const late = task({ status: "blocked", dueDate: "2026-01-07", waitingSince: "2026-01-05" });
  const putOff = task({ status: "blocked", dueDate: "2026-01-14", remindOn: "2026-01-15" });
  const waited = step({ status: "blocked", waitingSince: "2026-01-09" });
  const closed = task({ status: "done" });
  const orphan = step({ status: "blocked", taskId: closed.id, dueDate: "2026-01-07" });
  const ids = (items: Array<{ id: string }>) => items.map((item) => item.id);
  const read = (now: Date, remindAfterDays?: number) =>
    readToday({ tasks: [late, putOff, closed], steps: [waited, orphan], worked: NOTHING, now, remindAfterDays });
  const reading = read(WEDNESDAY);
  for (const list of [reading.overdueTasks, reading.overdueSteps, reading.dueTodayTasks, reading.dueTodaySteps]) {
    assert.deepEqual(ids(list), []);
  }
  assert.deepEqual(ids(reading.toChaseTasks), [late.id]);
  assert.deepEqual(ids(reading.toChaseSteps), [waited.id]);
  assert.match(proseOf(reading.verdict.detail), /Aspetti una risposta su 2 cose da sollecitare\./);
  assert.equal(reading.verdict.headline, "Ci sono 2 risposte da sollecitare.");
  assert.deepEqual(ids(read(new Date(2026, 0, 15, 11)).toChaseTasks), [late.id, putOff.id]);
  assert.deepEqual(ids(read(WEDNESDAY, 4).toChaseSteps), []);
});

check("Oggi: prima i ritardi, poi ciò che scade, poi chi sollecitare", () => {
  const waiting = task({ status: "blocked", dueDate: "2026-01-14" });
  const headline = (...more: Task[]) =>
    readToday({ tasks: [waiting, ...more], steps: [], worked: NOTHING, now: WEDNESDAY }).verdict;
  const late = task({ dueDate: "2026-01-07" });
  const dueToday = task({ dueDate: "2026-01-14" });
  assert.equal(headline(late, dueToday).headline, "Sei in ritardo su una cosa.");
  assert.equal(headline(dueToday).headline, "Oggi scade una cosa.");
  assert.deepEqual([headline().headline, headline().sentiment], ["C'è una risposta da sollecitare.", "warn"]);
  assert.match(proseOf(headline().detail), /^Aspetti una risposta su 1 cosa da sollecitare\./);
});

check("Oggi: una scadenza arrivata mentre si aspetta fino a un giorno è detta, non elencata", () => {
  const putOff = task({ status: "blocked", dueDate: "2026-01-14", remindOn: "2026-01-20" });
  const later = step({ status: "blocked", dueDate: "2026-01-07", remindOn: "2026-02-08" });
  const read = (tasks: Task[], steps: Step[], now = WEDNESDAY) => readToday({ tasks, steps, worked: NOTHING, now });
  const one = read([putOff], []);
  assert.equal(one.verdict.headline, "Oggi non scade niente.");
  assert.deepEqual([one.toChaseTasks, one.dueTodayTasks], [[], []]);
  assert.match(
    proseOf(one.verdict.detail),
    /1 cosa in attesa ha la scadenza arrivata o passata: la risenti il 20 gennaio\./,
  );
  assert.deepEqual(judgedRuns(one.verdict.detail, ["warn", "bad"]), []);
  assert.match(
    proseOf(read([putOff], [later]).verdict.detail),
    /2 cose in attesa hanno la scadenza arrivata o passata: la prima la risenti il 20 gennaio\./,
  );
  assert.match(proseOf(read([task()], [later]).verdict.detail), /: la risenti l'8 febbraio\./);
  const onTheDay = read([putOff], [later], new Date(2026, 0, 20, 11));
  assert.deepEqual(onTheDay.toChaseTasks.map((item) => item.id), [putOff.id]);
  assert.match(proseOf(onTheDay.verdict.detail), /1 cosa in attesa ha .*: la risenti l'8 febbraio\./);
});

check("chi sollecitare ha le sue cinque righe, dopo quelle che scadono", () => {
  const lates = Array.from({ length: 6 }, (_, index) => task({ id: `tardi-${index}`, dueDate: `2026-01-0${index + 1}` }));
  const chased = (count: number) =>
    Array.from({ length: count }, (_, index) =>
      task({ id: `attesa-${index}`, status: "blocked", waitingFor: "Rossi", waitingSince: "2026-01-08", dueDate: "2025-12-01" }),
    );
  const decide = (waiting: Task[], limit?: number) => {
    const tasks = [...lates, ...waiting];
    return nextDecisions(
      readToday({ tasks, steps: [], worked: NOTHING, now: WEDNESDAY }),
      {
        stepsById: new Map(),
        tasksById: new Map(tasks.map((item) => [item.id, item])),
        worked: NOTHING,
      },
      WEDNESDAY,
      limit,
    );
  };
  const cut = decide(chased(1));
  assert.deepEqual(cut.map((row) => row.id), [0, 1, 2, 3, 4].map((index) => `task-tardi-${index}`).concat("task-attesa-0"));
  assert.deepEqual(cut[5].waiting, { for: "Rossi", workdays: 4 });
  assert.equal(cut[5].sentiment, "warn");
  assert.ok(cut.slice(0, 5).every((row) => row.waiting === undefined));
  // A step to chase comes before a task.
  const waitingStep = step({ id: "passo", taskId: "tardi-0", status: "blocked", remindOn: "2026-01-14" });
  const withStep = nextDecisions(
    readToday({ tasks: [...lates, ...chased(1)], steps: [waitingStep], worked: NOTHING, now: WEDNESDAY }),
    { stepsById: new Map(), tasksById: new Map(), worked: NOTHING },
    WEDNESDAY,
  );
  assert.deepEqual(withStep.slice(5).map((row) => row.id), ["step-passo", "task-attesa-0"]);
  const all = decide(chased(6), Number.POSITIVE_INFINITY);
  assert.deepEqual([all.length, all.filter((row) => row.waiting).length], [11, 5]);
});

check("le righe da sollecitare dicono chi e da quanto, senza uno zero", () => {
  const said = (waiting: Waiting) => proseOf(waitingRuns(waiting, "warn"));
  assert.equal(said({ for: "Rossi", workdays: 4 }), "in attesa di Rossi da 4 giorni lavorativi");
  assert.equal(said({ for: "il fornitore", workdays: 1 }), "in attesa del fornitore da 1 giorno lavorativo");
  assert.equal(said({ workdays: 0 }), "in attesa");
  assert.equal(said({}), "in attesa");
});

check("uno step in attesa non è il prossimo, e nemmeno chi ha solo quello", () => {
  const parent = task({ id: "con-attese" });
  const waiting = step({ taskId: parent.id, title: "Aspettare la bozza", status: "blocked", order: 1 });
  const free = step({ taskId: parent.id, title: "Scrivere la lettera", order: 2 });
  const read = (steps: Step[]) => readTask({ task: parent, steps, worked: NOTHING, now: WEDNESDAY });
  assert.equal(read([waiting, free]).nextStep?.title, "Scrivere la lettera");
  const container = step({ taskId: parent.id, title: "Contratto", status: "in_progress", order: 1 });
  const alone = read([container, { ...waiting, parentStepId: container.id }]);
  assert.equal(alone.nextStep, undefined);
  assert.doesNotMatch(proseOf(alone.verdict.detail), /Il prossimo/);
});

// ── La storia di un task ─────────────────────────────────────────────────────

check("un task con un inizio è partito, anche senza step chiusi", () => {
  const read = (startedOn?: string) =>
    readTask({ task: task({ status: "todo", startedOn }), steps: [step()], worked: NOTHING, now: WEDNESDAY }).verdict.headline;
  assert.equal(read("2026-01-12"), "In corso.");
  assert.equal(read(), "Non è ancora partito.");
  // Nor is it said of what is under way with no date: the app kept none before 2027.
  const undated = (status: Task["status"], ...steps: Step[]) =>
    readTask({ task: task({ status }), steps: [step(), ...steps], worked: NOTHING, now: WEDNESDAY }).verdict.headline;
  assert.equal(undated("in_progress"), "In corso.");
  assert.equal(undated("todo", step({ status: "in_progress" })), "In corso.");
  assert.equal(undated("todo", step({ status: "blocked" })), "In corso.");
});

const change = (fields: Partial<Change> & Pick<Change, "field" | "from" | "to">): Change => ({
  id: id("change"), userId: "alice", taskId: "con-storia", at: `2026-01-0${1 + (counter % 9)}T12:00:00.000Z`,
  day: "2026-01-05", via: "hand", ...fields,
});
const detailWith = (fields: Partial<Task>, changes: Change[] = []) =>
  proseOf(
    readTask({ task: task({ id: "con-storia", ...fields }), steps: [], worked: NOTHING, changes, now: WEDNESDAY }).verdict.detail,
  );
/** Moves of the deadline through these days, one after the other. */
const movesThrough = (...days: string[]) =>
  days.slice(1).map((to, index) =>
    change({ field: "dueDate", from: days[index], to, at: `2026-01-0${index + 1}T12:00:00.000Z` }),
  );

check("quante volte e di quanto si è spostata la scadenza, riga per riga", () => {
  const said = (...days: string[]) => detailWith({ dueDate: days.at(-1) }, movesThrough(...days));
  assert.match(said("2026-01-15", "2026-01-20"), /La scadenza si è spostata 1 volta, di 3 giorni lavorativi\. /);
  assert.match(said("2026-01-15", "2026-01-16"), /1 volta, di 1 giorno lavorativo\. /);
  assert.match(said("2026-01-15", "2026-01-20", "2026-01-22"), /2 volte, di 5 giorni lavorativi in tutto\. /);
  assert.match(said("2026-01-20", "2026-01-15"), /1 volta, anticipata di 3 giorni lavorativi\. /);
  assert.match(said("2026-01-22", "2026-01-20", "2026-01-15"), /2 volte, anticipata di 5 giorni lavorativi in tutto\. /);
  assert.match(said("2026-01-15", "2026-01-20", "2026-01-15"), /2 volte ed è tornata dov'era\. /);
  assert.match(said("2026-01-16", "2026-01-18"), /La scadenza si è spostata 1 volta\. /);
  assert.match(said("2026-01-16", "2026-01-18", "2026-01-17"), /La scadenza si è spostata 2 volte\. /);
  assert.doesNotMatch(detailWith({ dueDate: "2026-01-20" }), /spostata/);
  // A step's moves are the step's.
  const ofStep = movesThrough("2026-01-15", "2026-01-20").map((entry) => ({ ...entry, stepId: "s1" }));
  assert.doesNotMatch(detailWith({ dueDate: "2026-01-20" }, ofStep), /spostata/);
});

check("quanto è durato: con l'articolo giusto, e niente quando non si sa", () => {
  const closed = (startedOn?: string, closedOn?: string) => detailWith({ status: "done", startedOn, closedOn });
  assert.match(closed("2026-01-08", "2026-01-09"), /Iniziato l'8 gennaio, chiuso il 9 gennaio: 2 giorni lavorativi\. /);
  assert.match(closed("2026-01-09", "2026-01-09"), /: 1 giorno lavorativo\. /);
  assert.match(closed("2025-12-30", "2026-01-02"), /Iniziato il 30 dicembre 2025, chiuso il 2 gennaio 2026: 4 giorni/);
  assert.match(closed(undefined, "2026-01-09"), /Chiuso il 9 gennaio\. /);
  // Closed before the history began: nothing is made up.
  const old = readTask({ task: task({ status: "done" }), steps: [], worked: NOTHING, now: WEDNESDAY }).verdict;
  assert.equal(old.headline, "Chiuso.");
  assert.equal(proseOf(old.detail), "Nessuno step. ");
  assert.doesNotMatch(closed("2026-01-08"), /Iniziato|Chiuso|lavorativ/);
});

check("i giorni in attesa si dicono, ma non due volte", () => {
  const waited = [change({ field: "status", from: "in_progress", to: "blocked", day: "2026-01-08" })];
  const toChase = detailWith({ status: "blocked", waitingSince: "2026-01-08" }, waited);
  assert.doesNotMatch(toChase, /in attesa/);
  const putOff = detailWith({ status: "blocked", waitingSince: "2026-01-08", remindOn: "2026-01-20" }, waited);
  assert.match(putOff, /4 giorni lavorativi in attesa\. /);
  const over = [...waited, change({ field: "status", from: "blocked", to: "in_progress", day: "2026-01-09", at: "2026-01-13T12:00:00.000Z" })];
  assert.match(detailWith({ status: "in_progress" }, over), /1 giorno lavorativo in attesa\. /);
});

check("una voce della storia è una frase", () => {
  const labels = { todo: "Da fare", in_progress: "In corso", done: "Fatto", blocked: "In attesa" };
  const said = (field: Change["field"], from: Change["from"], to: Change["to"], cause?: Change["cause"]) =>
    proseOf(readChange(change({ field, from, to, cause }), "2026-01-14", labels));
  assert.equal(said("dueDate", "2026-01-15", "2026-01-20"), "scadenza dal 15 al 20 gennaio");
  assert.equal(said("dueDate", "2026-01-11", "2026-02-08"), "scadenza dall'11 gennaio all'8 febbraio");
  assert.equal(said("dueDate", "2025-12-28", "2026-01-07"), "scadenza dal 28 dicembre 2025 al 7 gennaio 2026");
  assert.equal(said("dueDate", null, "2026-01-08"), "scadenza fissata all'8 gennaio");
  assert.equal(said("dueDate", "2026-01-08", null), "scadenza tolta");
  assert.equal(said("status", "in_progress", "blocked"), "da «In corso» a «In attesa»");
  assert.equal(said("status", "todo", "in_progress", "created"), "creato «In corso»");
  assert.equal(said("estimateMinutes", 480, 720), "stima da 8h a 12h");
  assert.equal(said("estimateMinutes", null, 480), "stima fissata a 8h");
  assert.equal(said("estimateMinutes", 480, null), "stima tolta");
});

check("nella lista chi aspetta non è scaduto, e non è in rosso", () => {
  const waiting = task({ status: "blocked", dueDate: "2026-01-07" });
  const one = readTaskList([waiting], [waiting], WEDNESDAY);
  assert.equal(one.headline, "Resta una cosa aperta.");
  assert.match(proseOf(one.detail), /1 è in attesa\./);
  assert.deepEqual(judgedRuns(one.detail, ["bad"]), []);
  const two = readTaskList([waiting, waiting], [waiting], WEDNESDAY);
  assert.match(proseOf(two.detail), /2 sono in attesa\./);
});

// ── Ogni verdetto è una frase ───────────────────────────────────────────────

check("ogni titolo è una frase che finisce con un punto", () => {
  const samples = [
    readToday({ tasks: [], steps: [], worked: NOTHING, now: NOW }).verdict,
    readToday({ tasks: [task({ dueDate: "2026-08-20" })], steps: [], worked: NOTHING, now: NOW }).verdict,
    readTask({ task: task(), steps: [], worked: NOTHING, now: NOW }).verdict,
    readMonth([]).verdict,
  ];
  for (const verdict of samples) {
    assert.ok(verdict.headline.endsWith("."), `"${verdict.headline}" non finisce con un punto`);
    assert.ok(verdict.headline.length < 70, `"${verdict.headline}" è troppo lungo per un titolo`);
  }
});

// ── Le distanze si dicono in giorni lavorativi ──────────────────────────────

// Gennaio 2026: venerdì 9, sabato 10, domenica 11, lunedì 12.
const FRIDAY = new Date(2026, 0, 9, 11, 0, 0);
const SATURDAY = new Date(2026, 0, 10, 11, 0, 0);
const SUNDAY = new Date(2026, 0, 11, 11, 0, 0);
const MONDAY = new Date(2026, 0, 12, 11, 0, 0);

const readDueTask = (dueDate: string, now: Date, fields: Partial<Task> = {}) =>
  readTask({ task: task({ dueDate, ...fields }), steps: [], worked: NOTHING, now }).verdict;

check("la frase di una riga: oggi, avanti, in ritardo, e il giorno quando i lavorativi sono zero", () => {
  assert.equal(describeDue("2026-01-09", "2026-01-09"), "scade oggi");
  assert.equal(describeDue("2026-01-11", "2026-01-09"), "scade domenica");
  assert.equal(describeDue("2026-01-14", "2026-01-09"), "fra 3 giorni lavorativi");
  assert.equal(describeDue("2026-01-12", "2026-01-09"), "fra 1 giorno lavorativo");
  assert.equal(describeDue("2026-01-09", "2026-01-10"), "scaduto venerdì");
  assert.equal(describeDue("2026-01-09", "2026-01-12"), "in ritardo di 1 giorno lavorativo");
  assert.equal(describeDue("2026-01-09", "2026-01-13"), "in ritardo di 2 giorni lavorativi");
});

check("scaduto venerdì: lunedì è un giorno lavorativo di ritardo, sabato è «Scaduto venerdì.»", () => {
  const onMonday = readDueTask("2026-01-09", MONDAY);
  assert.equal(onMonday.headline, "In ritardo di un giorno lavorativo.");
  assert.equal(onMonday.sentiment, "bad");
  assert.match(proseOf(onMonday.detail), /La scadenza è passata da 1 giorno lavorativo\./);
  const onSaturday = readDueTask("2026-01-09", SATURDAY);
  assert.equal(onSaturday.headline, "Scaduto venerdì.");
  assert.equal(onSaturday.sentiment, "bad");
  assert.match(proseOf(onSaturday.detail), /La scadenza era venerdì\./);
});

check("da venerdì: domenica si nomina senza colore, lunedì è uno, martedì sono due", () => {
  const sunday = readDueTask("2026-01-11", FRIDAY);
  assert.match(proseOf(sunday.detail), /Scade domenica\./);
  const judged = sunday.detail.filter(
    (run) => "sentiment" in run && (run.sentiment === "warn" || run.sentiment === "bad"),
  );
  assert.deepEqual(judged, []);
  assert.equal(sunday.sentiment, "neutral");
  assert.match(proseOf(readDueTask("2026-01-12", FRIDAY).detail), /Manca 1 giorno lavorativo alla scadenza\./);
  assert.match(proseOf(readDueTask("2026-01-13", FRIDAY).detail), /Mancano 2 giorni lavorativi alla scadenza\./);
});

check("che cosa è in ritardo e che cosa scade oggi lo decide il calendario", () => {
  const late = task({ dueDate: "2026-01-10" });
  const lateStep = step({ dueDate: "2026-01-10" });
  const dueToday = task({ dueDate: "2026-01-11" });
  const ahead = task({ dueDate: "2026-01-12" });
  const reading = readToday({
    tasks: [late, dueToday, ahead],
    steps: [lateStep],
    worked: NOTHING,
    now: SUNDAY,
  });
  const ids = (items: Array<{ id: string }>) => items.map((item) => item.id);
  assert.deepEqual(ids(reading.overdueTasks), [late.id]);
  assert.deepEqual(ids(reading.overdueSteps), [lateStep.id]);
  assert.deepEqual(ids(reading.dueTodayTasks), [dueToday.id]);
  assert.deepEqual(ids(reading.dueTodaySteps), []);
  assert.match(proseOf(reading.verdict.detail), /la più vecchia da sabato\./);
});

check("nella lista un task scaduto ieri è scaduto anche di domenica", () => {
  const late = task({ dueDate: "2026-01-10" });
  assert.equal(readTaskList([late], [late], SUNDAY).headline, "Uno è già scaduto.");
});

check("una data che non si legge non è né in ritardo né in arrivo", () => {
  // Un anno di cinque cifre è un refuso che il campo data accetta: come stringa viene prima di oggi.
  for (const dueDate of ["non una data", "20266-01-08", "20270-01-15"]) {
    const broken = task({ dueDate });
    const reading = readToday({ tasks: [broken], steps: [], worked: NOTHING, now: MONDAY });
    assert.deepEqual([...reading.overdueTasks, ...reading.dueTodayTasks], [], dueDate);
    assert.equal(readTaskList([broken], [broken], MONDAY).headline, "Resta una cosa aperta.");
    const verdict = readDueTask(dueDate, MONDAY);
    assert.equal(verdict.headline, "È una voce singola.");
    assert.equal(proseOf(verdict.detail), "Nessuno step. ");
  }
});

check("una decisione porta il giorno della scadenza, anche dalla forma vecchia", () => {
  const plain = task({ title: "Nuova", dueDate: "2026-01-09" });
  const legacy = task({ title: "Vecchia", dueDate: "2026-01-09T00:00:00.000Z" });
  const reading = readToday({ tasks: [plain, legacy], steps: [], worked: NOTHING, now: MONDAY });
  const decisions = nextDecisions(
    reading,
    { stepsById: new Map(), tasksById: new Map(), worked: NOTHING },
    MONDAY,
  );
  assert.deepEqual(decisions.map((decision) => decision.due), ["2026-01-09", "2026-01-09"]);
});

const NO_CONTEXT = { stepsById: new Map(), tasksById: new Map(), worked: NOTHING };

check("le decisioni vanno dalla scadenza più vecchia, e la più vecchia non resta mai fuori", () => {
  const reading = readToday({
    tasks: [
      task({ title: "oggi", dueDate: "2026-01-12" }),
      task({ title: "venerdì", dueDate: "2026-01-09" }),
      task({ title: "giovedì", dueDate: "2026-01-08" }),
      task({ title: "martedì", dueDate: "2026-01-06" }),
      task({ title: "lunedì", dueDate: "2026-01-05" }),
      // Sesto dei ritardi, e ultimo nell'archivio: un taglio fatto prima di ordinare lo perde.
      task({ title: "la più vecchia", dueDate: "2025-12-29T00:00:00.000Z" }),
    ],
    steps: [
      step({ title: "step di oggi", dueDate: "2026-01-12" }),
      step({ title: "step di venerdì", dueDate: "2026-01-09" }),
    ],
    worked: NOTHING,
    now: MONDAY,
  });
  const labels = (limit?: number) => nextDecisions(reading, NO_CONTEXT, MONDAY, limit).map((item) => item.label);
  assert.deepEqual(labels(), ["la più vecchia", "lunedì", "martedì", "giovedì", "step di venerdì"]);
  assert.deepEqual(labels(8).slice(5), ["venerdì", "step di oggi", "oggi"]);
});

check("il resto: prima chi scade entro cinque giorni lavorativi, poi l'ultimo toccato, mai un ritardo", () => {
  const open = [
    task({ title: "toccato prima", updatedAt: "2026-01-02T09:00:00.000Z" }),
    task({ title: "lontano", dueDate: "2026-01-20", updatedAt: "2026-01-08T09:00:00.000Z" }),
    task({ title: "toccato per ultimo", updatedAt: "2026-01-09T09:00:00.000Z" }),
    task({ title: "fra cinque", dueDate: "2026-01-19", updatedAt: "2026-01-01T09:00:00.000Z" }),
    task({ title: "domani", dueDate: "2026-01-13" }),
  ];
  const hidden = [
    task({ title: "in ritardo", dueDate: "2026-01-09" }),
    task({ title: "oggi", dueDate: "2026-01-12" }),
    task({ title: "chiuso", dueDate: "2026-01-13", status: "done" }),
  ];
  const titles = restOfTheDesk([...hidden, ...open], [], [], MONDAY).map((item) => item.task.title);
  assert.deepEqual(titles, ["domani", "fra cinque", "toccato per ultimo", "lontano", "toccato prima"]);
  assert.equal(restOfTheDesk([...open, ...open], [], [], MONDAY).length, 6);
  // Il limite taglia chi può aspettare, mai una scadenza di questa settimana.
  const week = Array.from({ length: 8 }, () => task({ dueDate: "2026-01-14" }));
  assert.equal(restOfTheDesk([...open, ...week], [], [], MONDAY).length, 10);
  // Ciò che sta già fra le decisioni non si ripete, qualunque sia la sua scadenza.
  const shown = [{ id: `task-${open[4].id}`, label: "domani", sentiment: "warn" as const, href: "" }];
  assert.equal(restOfTheDesk(open, [], shown, MONDAY)[0].task.title, "fra cinque");
});

check("il resto: lo step che scade a giorni porta su il suo task, e la data è la sua", () => {
  const quiet = task({ title: "senza scadenza", updatedAt: "2026-01-01T09:00:00.000Z" });
  const far = task({ title: "lontano", dueDate: "2026-03-20", updatedAt: "2026-01-01T09:00:00.000Z" });
  const sooner = task({ title: "prima dello step", dueDate: "2026-01-13", updatedAt: "2026-01-01T09:00:00.000Z" });
  const recent = task({ title: "recente", updatedAt: "2026-01-11T09:00:00.000Z" });
  const on = (owner: Task, title: string, dueDate: string, status: Step["status"] = "todo") =>
    step({ taskId: owner.id, title, dueDate, status });
  const rows = restOfTheDesk(
    [recent, far, quiet, sooner],
    [
      on(quiet, "dopo", "2026-01-16"),
      on(quiet, "mercoledì", "2026-01-14"),
      on(quiet, "già fatto", "2026-01-13", "done"),
      on(quiet, "in ritardo", "2026-01-09"),
      on(far, "giovedì", "2026-01-15"),
      on(sooner, "venerdì", "2026-01-16"),
      on(recent, "fra un mese", "2026-02-12"),
    ],
    [],
    MONDAY,
  );
  assert.deepEqual(
    rows.map((row) => [row.task.title, row.due, row.dueStep?.title]),
    [
      ["prima dello step", "2026-01-13", undefined],
      ["senza scadenza", "2026-01-14", "mercoledì"],
      ["lontano", "2026-01-15", "giovedì"],
      ["recente", undefined, undefined],
    ],
  );
});

// No suite mounts a page: what only the page does is read from its source.
check("Oggi conta e apre ciò che non entra nelle prime righe, e Insights dice che le ore sono di sempre", () => {
  const source = (name: string) => readFileSync(new URL(`../src/app/${name}`, import.meta.url), "utf8");
  const today = source("page.tsx");
  // Senza un limite esplicito la funzione taglierebbe da sé, e la pagina non avrebbe niente da contare.
  assert.match(today, /nextDecisions\([^;]*Number\.POSITIVE_INFINITY,?\s*\)/);
  assert.match(today, /showsAll \? dated : dated\.slice\(0, FIRST_DECISIONS\)/);
  assert.match(today, /leftOut = dated\.length - FIRST_DECISIONS/);
  // What is to be chased is neither late nor due: always shown, and out of that count.
  assert.match(today, /dated = allDecisions\.filter\(\(decision\) => !decision\.waiting\)/);
  assert.match(today, /\.\.\.toChase\]/);
  // Five rows at most: what they leave out is counted under them.
  assert.match(today, /chaseLeftOut = reading\.toChaseTasks\.length \+ reading\.toChaseSteps\.length - toChase\.length/);
  assert.match(today, /cose sono da sollecitare/);
  assert.match(today, /restOfTheDesk\(tasks\.filter\(\(task\) => !reading\.toChaseTasks\.includes\(task\)\)/);
  assert.match(today, /cose sono scadute o scadono oggi/);
  assert.match(today, /onClick=\{\(\) => setShowsAll\(!showsAll\)\}/);
  const insights = source("insights/page.tsx");
  for (const words of ["ore di sempre, task aperti", "ore di sempre, per tag"]) {
    assert.ok(insights.includes(`>${words}<`), `manca «${words}»`);
  }
});

check("«senza fretta» non si dice se qualcosa scade entro il prossimo giorno lavorativo", () => {
  const detail = (dueDate: string, steps: Step[] = []) =>
    proseOf(readToday({ tasks: [task({ dueDate })], steps, worked: NOTHING, now: FRIDAY }).verdict.detail);
  assert.match(detail("2026-01-11"), /^Resta 1 task aperto\. /);
  assert.match(detail("2026-01-12"), /^Resta 1 task aperto\. /);
  assert.match(detail("2026-01-13"), /^Resta 1 task aperto senza fretta\. /);
  assert.match(detail("2026-01-13", [step({ dueDate: "2026-01-12" })]), /^Resta 1 task aperto\. /);
});

/*
 * No sentence of a screen counts days without saying which. The forms let through are not distances
 * in calendar days: a screen that needs another one adds it here, where it can be seen.
 */
const BARE_DAYS =
  /\bgiorn[oi]\b(?!-|\s+(?:lavorativ[oi]|di\s+lavoro|di\s+calendario|della\s+scadenza|più\s+affollato|lavorato|già\s+passato)(?![a-zà-ù]))/g;

check("nessuna schermata scrive «giorni» senza dire quali", () => {
  const allowed = [
    "1 giorno lavorativo",
    "3 giorni lavorativi",
    "un giorno di lavoro",
    "4 giorni di lavoro",
    "21 giorni di calendario",
    "il giorno della scadenza",
    "il giorno più affollato",
    "al giorno lavorato",
    "Un giorno già passato, o oggi.",
    "`giorno-${group.dayKey}`",
    "Buongiorno",
  ];
  for (const phrase of allowed) assert.equal(phrase.match(BARE_DAYS), null, `rifiuta «${phrase}»`);
  assert.equal("3 giorni".match(BARE_DAYS)?.length, 1);

  const root = new URL("../", import.meta.url);
  const under = (folder: string) =>
    (readdirSync(new URL(folder, root), { recursive: true }) as string[])
      .filter((name) => /\.tsx?$/.test(name))
      .map((name) => folder + name);
  const files = ["src/lib/verdicts.ts", "src/lib/workdays.ts", ...under("src/app/"), ...under("src/components/")];
  assert.ok(files.length > 20, `letti solo ${files.length} file`);
  const found = files.flatMap((name) => {
    const code = readFileSync(new URL(name, root), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1");
    return (code.match(BARE_DAYS) ?? []).map((word) => `${name}: ${word}`);
  });
  assert.deepEqual(found, []);

  // Una schermata che conta da una scadenza salvata la prende da `dueDayOf`, mai com'è scritta.
  const raw = files.filter((name) =>
    /(describeDue|readDue|workdaysBetween)\(\s*(dueDateKey\(|\w+\.dueDate\b)|dueDateKey\([^)]*\)\s*[<>]/.test(
      readFileSync(new URL(name, root), "utf8"),
    ),
  );
  assert.deepEqual(raw, []);
});

// ── Cattura: le modifiche ────────────────────────────────────────────────────

/** A proposal with so many changes (each closing so many steps), tasks, added steps and entries. */
const proposal = (changes: number, { closing = 0, tasks = 0, steps = 0, logs = 0 } = {}) => ({
  ...emptyPlan(),
  changes: Array.from({ length: changes }, (_, index) => ({
    taskId: `t${index}`,
    title: "Fenicottero",
    taskTitle: "Fenicottero",
    before: { status: "in_progress" as const },
    status: "done" as const,
    // The first one closes them all.
    alsoClose: Array.from({ length: index === 0 ? closing : 0 }, (_, step) => ({ stepId: `s${step}`, title: "Passo", level: 0 })),
  })),
  tasks: Array.from({ length: tasks }, (_, index) => ({ ref: `n${index}`, title: "Nuovo", status: "todo" as const, tags: [], steps: [] })),
  additions: steps > 0 ? [{ taskId: "t0", steps: Array.from({ length: steps }, () => ({ title: "Passo", status: "todo" as const, level: 0 })) }] : [],
  logs: Array.from({ length: logs }, () => ({ taskId: "t0", message: "Fatto", tags: [] })),
});
const proposed = (...args: Parameters<typeof proposal>) => {
  const { headline, detail } = readCapture({ selected: proposal(...args) });
  return [headline, detail.map((run) => run.text).join("").split(". Niente è ancora scritto")[0]];
};

check("Cattura: le modifiche aprono il verdetto, al singolare e al plurale", () => {
  assert.deepEqual(proposed(1), ["Ne esce una modifica.", "1 modifica"]);
  assert.deepEqual(proposed(3), ["Ne escono 3 modifiche.", "3 modifiche"]);
  assert.deepEqual(proposed(1, { closing: 1 }), ["Ne esce una modifica.", "1 modifica, che chiude anche 1 step"]);
  assert.deepEqual(proposed(2, { closing: 3 }), ["Ne escono 2 modifiche.", "2 modifiche, che chiudono anche 3 step"]);
  assert.equal(proposed(1, { tasks: 1 })[0], "Ne escono una modifica e un task.");
  assert.equal(proposed(1, { tasks: 4 })[0], "Ne escono una modifica e 4 task.");
  assert.equal(proposed(2, { tasks: 1 })[0], "Ne escono 2 modifiche e un task.");
  assert.equal(proposed(2, { tasks: 4 })[0], "Ne escono 2 modifiche e 4 task.");
  // Entries and added steps come with the changes, and do not take their place.
  assert.deepEqual(proposed(1, { logs: 1 }), ["Ne esce una modifica.", "1 modifica, 1 voce di work log"]);
  assert.deepEqual(proposed(1, { closing: 2, steps: 1, logs: 2 }), ["Ne esce una modifica.", "1 modifica, che chiude anche 2 step; in più 1 step, 2 voci di work log"]);
  // Without changes, as before.
  assert.deepEqual(proposed(0, { tasks: 1, steps: 2 }), ["Ne esce un task.", "1 task nuovo, 2 step"]);
  assert.equal(proposed(0, { steps: 2 })[0], "Ne escono solo step.");
  assert.equal(proposed(0, { logs: 1 })[0], "Ne escono solo note.");
});

check("Cattura: «non esce niente» solo quando non c'è niente, e dice perché", () => {
  const nothing = readCapture({ selected: emptyPlan() });
  assert.equal(nothing.headline, "Da queste note non esce niente.");
  assert.match(nothing.detail[0].text, /in archivio è già così/);
  assert.match(readCapture({ selected: { ...emptyPlan(), unclear: ["Quale?"] } }).detail[0].text, /una modifica o un task\. Sotto trovi perché/);
  for (const some of [proposal(1), proposal(0, { tasks: 1 }), proposal(0, { steps: 1 }), proposal(0, { logs: 1 })]) {
    assert.notEqual(readCapture({ selected: some }).headline, nothing.headline);
  }
});

check("Cattura: dopo la scrittura si dice che cosa è cambiato, e niente zeri accanto", () => {
  const said = (counts: Partial<CaptureWriteResult>) => {
    const written = { changed: 0, createdTasks: 0, createdSteps: 0, createdLogs: 0, failures: [], ...counts };
    const { headline, sentiment, detail } = readCapture({ written });
    return [headline, sentiment, detail.map((run) => run.text).join("")];
  };
  assert.deepEqual(said({ changed: 1 }), ["Scritto.", "good", "È cambiata 1 cosa in archivio."]);
  assert.equal(said({ changed: 4 })[2], "Sono cambiate 4 cose in archivio.");
  assert.equal(said({ changed: 1, createdLogs: 1 })[2], "È cambiata 1 cosa in archivio. In archivio c'è 1 voce di work log in più.");
  assert.equal(said({ changed: 1, createdLogs: 2 })[2], "È cambiata 1 cosa in archivio. In archivio ci sono 2 voci di work log in più.");
  assert.equal(said({ changed: 2, createdTasks: 1, createdSteps: 3 })[2], "Sono cambiate 2 cose in archivio. In archivio ci sono 1 task e 3 step in più.");
  assert.equal(said({ createdTasks: 2, createdSteps: 3, createdLogs: 1 })[2], "In archivio ci sono 2 task e 3 step in più, più 1 voce di work log.");
  // Something failed.
  const failures = ["Una."];
  const rest = " no. Trovi l'elenco qui sotto: quello che manca va rifatto a mano.";
  assert.equal(said({ changed: 1, failures })[2], `È arrivata 1 modifica, ma 1 cosa${rest}`);
  assert.equal(said({ changed: 3, createdTasks: 1, createdSteps: 2, failures })[2], `Sono arrivate 3 modifiche, 1 task e 2 step, ma 1 cosa${rest}`);
  assert.equal(said({ changed: 3, createdSteps: 2, failures })[2], `Sono arrivate 3 modifiche e 2 step, ma 1 cosa${rest}`);
  assert.equal(said({ createdTasks: 1, failures })[2], `Sono arrivati 1 task e 0 step, ma 1 cosa${rest}`);
  assert.deepEqual(said({ failures }), ["Non è stato scritto niente.", "bad", "1 cosa non è stata scritta. Trovi perché qui sotto."]);
  assert.equal(said({ failures: ["Una.", "Due."] })[2], "2 cose non sono state scritte. Trovi perché qui sotto.");
});

// ── Impostazioni ─────────────────────────────────────────────────────────────

const SETTINGS = {
  worldName: "Erg",
  mode: "dark",
  followsSystem: false,
  kept: "account",
  keptBefore: "account",
  loadError: false,
  isWorldKnown: true,
} as const;

check("impostazioni: il titolo dice tema e modalità", () => {
  assert.equal(readSettings(SETTINGS).headline, "Stai usando Erg, in scuro.");
  assert.equal(
    readSettings({ ...SETTINGS, worldName: "Verdetto", mode: "light" }).headline,
    "Stai usando Verdetto, in chiaro.",
  );
});

check("impostazioni: ogni posto dove può stare il tema ha la sua frase", () => {
  const prose = (kept: Parameters<typeof readSettings>[0]["kept"]) =>
    proseOf(readSettings({ ...SETTINGS, kept }).detail);
  assert.match(prose("account"), /salvato sul tuo account/);
  assert.match(prose("device"), /solo su questo dispositivo: sceglilo di nuovo/);
  assert.match(prose("unchosen"), /Non hai ancora scelto/);
  assert.match(prose("demo"), /account di prova/);
  // Mentre salva non è né sull'account né rifiutato: non si afferma niente, e il posto resta.
  const saving = readSettings({ ...SETTINGS, kept: "saving", keptBefore: "unchosen" }).detail;
  assert.deepEqual(saving.map((run) => run.kind), ["gap", "text"]);
  assert.match(saving[0].text, /Non hai ancora scelto/);
  assert.equal(proseOf(saving.filter((run) => run.kind !== "gap")), "Chiaro o scuro lo hai scelto tu, e vale per questo dispositivo.");
});

check("impostazioni: chi segue il sistema lo legge", () => {
  const detail = proseOf(readSettings({ ...SETTINGS, followsSystem: true }).detail);
  assert.match(detail, /lo decide il sistema/);
});

check("impostazioni: una lettura fallita viene prima, finché un salvataggio non riesce", () => {
  const unread = { ...SETTINGS, loadError: true, isWorldKnown: false };
  for (const kept of ["device", "unchosen", "saving"] as const) {
    const verdict = readSettings({ ...unread, kept, keptBefore: "device" });
    assert.equal(verdict.sentiment, "bad");
    assert.match(verdict.headline, /Non riesco a leggere/);
    assert.match(proseOf(verdict.detail), /non so se sul tuo account ce n'è un altro/);
  }
  // Un salvataggio è riuscito: che cosa c'è sull'account si sa, anche se il prossimo è rifiutato.
  const saved = { ...unread, isWorldKnown: true };
  assert.match(proseOf(readSettings({ ...saved, kept: "account" }).detail), /salvato sul tuo account/);
  assert.match(proseOf(readSettings({ ...saved, kept: "device" }).detail), /solo su questo dispositivo/);
  assert.equal(readSettings({ ...saved, kept: "saving" }).headline, "Stai usando Erg, in scuro.");
});

check("impostazioni: all'account di prova una lettura fallita non toglie la sua frase", () => {
  const verdict = readSettings({ ...SETTINGS, kept: "demo", loadError: true, isWorldKnown: false });
  assert.match(proseOf(verdict.detail), /account di prova il tema resta su questo dispositivo/);
});

const failed = results.filter((result) => !result.ok);
console.log("");
for (const result of results) {
  console.log(`   ${result.ok ? "PASS" : "FAIL"}  ${result.name}`);
  if (!result.ok) console.log(`         ${result.detail}`);
}
console.log(`\n  ${results.length - failed.length}/${results.length} verifiche superate\n`);
process.exit(failed.length > 0 ? 1 : 0);
