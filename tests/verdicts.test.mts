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
import { nextDecisions, readInsights, readSettings, readSlice, readTask, readTaskList, readToday, restOfTheDesk } from "../src/lib/verdicts.ts";
import { describeDue } from "../src/lib/workdays.ts";
import type { Step, Task, WorkLog } from "../src/lib/types.ts";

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

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, run: () => void) => {
  try {
    run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, detail: (error as Error).message.split("\n").slice(0, 3).join(" ") });
  }
};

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
    workLogs: [workLog({ timestamp: new Date(2026, 7, 27, 9, 30).toISOString(), durationMinutes: 72 })],
    now: NOW,
  });
  assert.equal(reading.todayMinutes, 72);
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
      workLogs: [],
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
      workLogs: [],
      running: { elapsedMinutes: 72 },
      now: NOW,
    } as Parameters<typeof readTask>[0]).verdict;
  const expected: Array<[Array<Step["status"]>, string]> = [
    [["done", "done"], "Tutti gli step sono chiusi."],
    [[], "È una voce singola."],
    [["todo", "todo"], "Non è ancora partito."],
    [["done", "todo"], "In corso."],
  ];
  for (const [statuses, headline] of expected) {
    const verdict = read(statuses);
    assert.equal(verdict.headline, headline);
    assert.doesNotMatch(proseOf(verdict.detail), /sessione aperta/);
  }
});

check("dove mancano le ore si chiede di annotare, non di avviare qualcosa", () => {
  // Only Cattura records minutes, and not for every account: the first screen must not promise it.
  assert.match(
    proseOf(readToday({ tasks: [], steps: [], workLogs: [], now: NOW }).verdict.detail),
    /Gli step e le note si aggiungono dopo, quando servono\.$/,
  );
  assert.equal(
    proseOf(readInsights({ workLogs: [], now: NOW }).verdict.detail),
    "Serve qualche ora registrata prima che un confronto fra mesi voglia dire qualcosa. Annota su un task che cosa hai fatto.",
  );
  assert.equal(
    proseOf(readSlice([], [], "a giugno").detail),
    "Nessun log a giugno. Cambia il filtro, oppure annota che cosa hai fatto.",
  );
});

check("con una sola cosa scaduta la frase resta al singolare", () => {
  const reading = readToday({
    tasks: [task({ dueDate: "2026-08-26" })],
    steps: [],
    workLogs: [],
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "Sei in ritardo su una cosa.");
  assert.match(proseOf(reading.verdict.detail), /la più vecchia da 1 giorno lavorativo\./);
});

check("scadenze di oggi senza ritardi danno attenzione, non allarme", () => {
  const reading = readToday({
    tasks: [task({ dueDate: "2026-08-27" })],
    steps: [step({ dueDate: "2026-08-27" })],
    workLogs: [],
    now: NOW,
  });
  assert.equal(reading.verdict.sentiment, "warn");
  assert.match(reading.verdict.headline, /scadono 2 cose/);
});

check("davanti a un solo elemento il verbo è al singolare, come nel titolo", () => {
  const quiet = readToday({ tasks: [task({ dueDate: "2026-09-30" })], steps: [], workLogs: [], now: NOW });
  assert.match(proseOf(quiet.verdict.detail), /^Resta 1 task aperto senza fretta\./);
  const two = readToday({
    tasks: [task({ dueDate: "2026-09-30" }), task({ dueDate: "2026-10-30" })],
    steps: [],
    workLogs: [],
    now: NOW,
  });
  assert.match(proseOf(two.verdict.detail), /^Restano 2 task aperti senza fretta\./);

  const dueToday = readToday({ tasks: [task({ dueDate: "2026-08-27" })], steps: [], workLogs: [], now: NOW });
  assert.match(proseOf(dueToday.verdict.detail), /Oggi scade 1 task\./);
  // Two subjects joined by «e» keep the plural, whatever each one counts.
  const withStep = readToday({
    tasks: [task({ dueDate: "2026-08-27" })],
    steps: [step({ dueDate: "2026-08-27" })],
    workLogs: [],
    now: NOW,
  });
  assert.match(proseOf(withStep.verdict.detail), /Oggi scadono 1 task e 1 step\./);
  // What is not due is not counted: no «0 task» before the steps.
  const stepOnly = (count: number) =>
    readToday({
      tasks: [task({ dueDate: "2026-09-30" })],
      steps: Array.from({ length: count }, () => step({ dueDate: "2026-08-27" })),
      workLogs: [],
      now: NOW,
    });
  assert.match(proseOf(stepOnly(1).verdict.detail), /Oggi scade 1 step\./);
  assert.match(proseOf(stepOnly(3).verdict.detail), /Oggi scadono 3 step\./);

  const tomorrow = readTask({ task: task({ dueDate: "2026-08-28" }), steps: [], workLogs: [], now: NOW });
  assert.match(proseOf(tomorrow.verdict.detail), /Manca 1 giorno lavorativo alla scadenza\./);
  const later = readTask({ task: task({ dueDate: "2026-09-01" }), steps: [], workLogs: [], now: NOW });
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
  const reading = readToday({ tasks: [tagged, plain], steps: [parent, child], workLogs: [], now: NOW });
  const decisions = nextDecisions(
    reading,
    {
      stepsById: new Map([parent, child].map((item) => [item.id, item])),
      tasksById: new Map([tagged, plain].map((item) => [item.id, item])),
      minutesByTask: new Map(),
      minutesByStep: new Map(),
    },
    NOW,
  );
  const of = (label: string) => decisions.find((decision) => decision.label === label);
  // I tag arrivano uno per uno, com'erano scritti, e non dentro la frase di contesto.
  assert.deepEqual(of("Listino")?.tags, ["interno", "Listino 2026"]);
  assert.equal(of("Listino")?.context, undefined);
  assert.equal(of("Senza tag")?.tags, undefined);
  // Il posto di uno step resta una frase, senza tag.
  assert.equal(of("Raccogliere")?.context, "sotto Preparare la base · Listino");
  assert.equal(of("Raccogliere")?.tags, undefined);
});

check("una giornata tranquilla non viene drammatizzata", () => {
  const reading = readToday({
    tasks: [task({ dueDate: "2026-09-30" })],
    steps: [],
    workLogs: [],
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "Oggi non scade niente.");
  assert.equal(reading.verdict.sentiment, "good");
});

// ── Dati magri: il verdetto si astiene ──────────────────────────────────────

check("un account nuovo non riceve un giudizio ma un'indicazione", () => {
  const reading = readToday({ tasks: [], steps: [], workLogs: [], now: NOW });
  assert.equal(reading.verdict.isSparse, true);
  assert.match(reading.verdict.headline, /non c'è ancora niente/i);
  assert.match(proseOf(reading.verdict.detail), /Crea il primo task/);
});

check("senza log registrati Insights non inventa un confronto", () => {
  const reading = readInsights({ workLogs: [], now: NOW });
  assert.equal(reading.verdict.isSparse, true);
  assert.match(reading.verdict.headline, /abbastanza da confrontare/);
});

check("il primo mese con dati non viene confrontato con il nulla", () => {
  const reading = readInsights({
    workLogs: [workLog({ timestamp: new Date(2026, 7, 10, 9, 0).toISOString(), durationMinutes: 120 })],
    now: NOW,
  });
  assert.equal(reading.verdict.sentiment, "neutral");
  assert.match(reading.verdict.headline, /primo mese con dei dati/);
  assert.doesNotMatch(proseOf(reading.verdict.detail), /contro/);
});

// ── Il confronto fra mesi è onesto ──────────────────────────────────────────

check("un mese sotto il precedente lo dice, con la percentuale e i giorni rimasti", () => {
  const reading = readInsights({
    workLogs: [
      workLog({ timestamp: new Date(2026, 6, 10, 9, 0).toISOString(), durationMinutes: 1125 }), // luglio 18h45
      workLog({ timestamp: new Date(2026, 7, 10, 9, 0).toISOString(), durationMinutes: 680 }), // agosto 11h20
    ],
    now: NOW,
  });
  assert.equal(reading.verdict.sentiment, "warn");
  assert.match(reading.verdict.headline, /non tiene il passo di luglio/);
  const prose = proseOf(reading.verdict.detail);
  assert.match(prose, /-40%/); // 680/1125 = -39,56% -> -40%
  assert.match(prose, /con ancora 2 giorni lavorativi davanti/); // venerdì 28 e lunedì 31
});

check("un mese sopra il precedente riceve il verdetto positivo", () => {
  const reading = readInsights({
    workLogs: [
      workLog({ timestamp: new Date(2026, 6, 10, 9, 0).toISOString(), durationMinutes: 300 }),
      workLog({ timestamp: new Date(2026, 7, 10, 9, 0).toISOString(), durationMinutes: 600 }),
    ],
    now: NOW,
  });
  assert.equal(reading.verdict.sentiment, "good");
  assert.match(reading.verdict.headline, /batte luglio/);
});

// ── La forbice di granularità ───────────────────────────────────────────────

check("un promemoria da una riga non sembra un task rotto", () => {
  const reading = readTask({
    task: task({ title: "Mandare la mail a Rossi", status: "todo" }),
    steps: [],
    workLogs: [],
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
    workLogs: [],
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
    workLogs: [],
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
  const reading = readTask({ task: parent, steps: [a, b], workLogs: [], now: NOW });
  // Nessuno dei due è raggiungibile dalla radice: il punto è che la funzione ritorni.
  assert.equal(reading.nextStep, undefined);
});

check("un task scaduto lo dice in giorni lavorativi", () => {
  const reading = readTask({
    task: task({ dueDate: "2026-08-20" }),
    steps: [],
    workLogs: [],
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "In ritardo di 5 giorni lavorativi.");
  assert.equal(reading.verdict.sentiment, "bad");
});

check("un task chiuso non viene commentato oltre", () => {
  const reading = readTask({
    task: task({ status: "done" }),
    steps: [],
    workLogs: [],
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "Chiuso.");
  assert.equal(reading.verdict.sentiment, "good");
});

check("un task bloccato è cattiva notizia, non neutra", () => {
  const reading = readTask({
    task: task({ status: "blocked" }),
    steps: [],
    workLogs: [],
    now: NOW,
  });
  assert.equal(reading.verdict.headline, "Bloccato.");
  assert.equal(reading.verdict.sentiment, "bad");
});

// ── Ogni verdetto è una frase ───────────────────────────────────────────────

check("ogni titolo è una frase che finisce con un punto", () => {
  const samples = [
    readToday({ tasks: [], steps: [], workLogs: [], now: NOW }).verdict,
    readToday({ tasks: [task({ dueDate: "2026-08-20" })], steps: [], workLogs: [], now: NOW }).verdict,
    readTask({ task: task(), steps: [], workLogs: [], now: NOW }).verdict,
    readInsights({ workLogs: [], now: NOW }).verdict,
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
  readTask({ task: task({ dueDate, ...fields }), steps: [], workLogs: [], now }).verdict;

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
    workLogs: [],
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
    const reading = readToday({ tasks: [broken], steps: [], workLogs: [], now: MONDAY });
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
  const reading = readToday({ tasks: [plain, legacy], steps: [], workLogs: [], now: MONDAY });
  const decisions = nextDecisions(
    reading,
    { stepsById: new Map(), tasksById: new Map(), minutesByTask: new Map(), minutesByStep: new Map() },
    MONDAY,
  );
  assert.deepEqual(decisions.map((decision) => decision.due), ["2026-01-09", "2026-01-09"]);
});

const NO_CONTEXT = { stepsById: new Map(), tasksById: new Map(), minutesByTask: new Map(), minutesByStep: new Map() };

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
    workLogs: [],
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
  assert.match(today, /decisions = showsAll \? allDecisions : allDecisions\.slice\(0, FIRST_DECISIONS\)/);
  assert.match(today, /leftOut = allDecisions\.length - FIRST_DECISIONS/);
  assert.match(today, /cose sono scadute o scadono oggi/);
  assert.match(today, /onClick=\{\(\) => setShowsAll\(!showsAll\)\}/);
  const insights = source("insights/page.tsx");
  for (const words of ["ore di sempre, task aperti", "ore di sempre, per tag"]) {
    assert.ok(insights.includes(`>${words}<`), `manca «${words}»`);
  }
});

check("«senza fretta» non si dice se qualcosa scade entro il prossimo giorno lavorativo", () => {
  const detail = (dueDate: string, steps: Step[] = []) =>
    proseOf(readToday({ tasks: [task({ dueDate })], steps, workLogs: [], now: FRIDAY }).verdict.detail);
  assert.match(detail("2026-01-11"), /^Resta 1 task aperto\. /);
  assert.match(detail("2026-01-12"), /^Resta 1 task aperto\. /);
  assert.match(detail("2026-01-13"), /^Resta 1 task aperto senza fretta\. /);
  assert.match(detail("2026-01-13", [step({ dueDate: "2026-01-12" })]), /^Resta 1 task aperto\. /);
});

check("a fine mese, senza più giorni lavorativi, i giorni davanti non si dicono", () => {
  const log = (month: number) =>
    workLog({ timestamp: new Date(2026, month, 10, 9, 0).toISOString(), durationMinutes: 60 });
  // Sabato 30 maggio 2026: resta solo la domenica.
  const reading = readInsights({ workLogs: [log(3), log(4)], now: new Date(2026, 4, 30, 11, 0, 0) });
  assert.equal(reading.workdaysLeftInMonth, 0);
  assert.doesNotMatch(proseOf(reading.verdict.detail), /davanti/);
});

/*
 * No sentence of a screen counts days without saying which. The forms let through are not distances
 * in calendar days: a screen that needs another one adds it here, where it can be seen.
 */
const BARE_DAYS =
  /\bgiorn[oi]\b(?!-|\s+(?:lavorativ[oi]|di\s+lavoro|di\s+calendario|della\s+scadenza|più\s+affollato|lavorato)(?![a-zà-ù]))/g;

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
