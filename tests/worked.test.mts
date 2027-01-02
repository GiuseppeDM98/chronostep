/**
 * Worked days and hours: which days count for a task, how the hours of a day are shared, how they
 * are read, and what the form of a log entry sends.
 *
 * Run with: npm run test:worked
 *
 * The calendar used throughout is January 2026: Monday 5, Tuesday 6, Saturday 10, Monday 12.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { hoursText, parseHours } from "../src/lib/dates.ts";
import { buildTaskActivity } from "../src/lib/insights.ts";
import { isStepFixed, logFormOf, newLogForm, readLogForm, shownLogFields } from "../src/lib/logForm.ts";
import {
  buildWorked,
  collectWorkFacts,
  estimateOf,
  formatHours,
  parseWorkday,
  shownMinutes,
  tagsOfDay,
  totalInScope,
  totalMinutes,
  workedByTag,
  workedInScope,
  type Hours,
} from "../src/lib/worked.ts";
import type { Change, Step, Task, WorkLog } from "../src/lib/types.ts";

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, run: () => void) => {
  try {
    run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, detail: (error as Error).message.split("\n").slice(0, 6).join(" ") });
  }
};

const MONDAY = "2026-01-05";
const TUESDAY = "2026-01-06";
const SATURDAY = "2026-01-10";
const NEXT_MONDAY = "2026-01-12";

/** A local instant of a day: what a person's clock said. */
const at = (day: string, hours = 10, minutes = 0) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date, hours, minutes).toISOString();
};

let sequence = 0;
const log = (taskId: string, day: string, fields: Partial<WorkLog> = {}): WorkLog => ({
  id: `log-${(sequence += 1)}`, userId: "alice", taskId, tags: [], type: "note", timestamp: at(day), ...fields,
});
const moved = (taskId: string, to: Change["to"], day: string, fields: Partial<Change> = {}): Change => ({
  id: `change-${(sequence += 1)}`, userId: "alice", taskId, field: "status", from: "todo", to, day,
  at: at(day, 12), via: "hand", correction: false, ...fields,
});
const task = (id: string, fields: Partial<Task> = {}): Task => ({
  id, userId: "alice", title: id, status: "in_progress", createdAt: at(MONDAY), updatedAt: at(MONDAY), ...fields,
});
const step = (id: string, fields: Partial<Step> = {}): Step => ({
  id, userId: "alice", taskId: "A", title: id, status: "todo", order: 1,
  createdAt: at(MONDAY), updatedAt: at(MONDAY), ...fields,
});

const build = (logs: WorkLog[], changes: Change[] = [], workday = 480) =>
  buildWorked(collectWorkFacts(logs, changes), logs, buildTaskActivity(logs).logDurations, workday);
const h = (stated: number, attributed: number): Hours => ({ stated, attributed });
const ofDay = (worked: ReturnType<typeof build>, day: string) => Object.fromEntries(worked.byDay.get(day) ?? []);

// ── Che cosa è un giorno di lavoro ───────────────────────────────────────────

check("contano una nota, un segno, uno stop, e uno stato messo a mano; non il resto", () => {
  const days = (logs: WorkLog[], changes: Change[] = []) =>
    collectWorkFacts(logs, changes).map((fact) => [fact.taskId, fact.stepId, fact.day]);
  const late = log("A", MONDAY, { timestamp: at(MONDAY, 23, 50) });
  assert.deepEqual(days([late]), [["A", undefined, MONDAY]], "il giorno è quello locale");
  assert.equal(days([log("A", MONDAY, { type: "mark" }), log("A", MONDAY, { type: "stop" })]).length, 2);
  for (const to of ["in_progress", "blocked", "done"]) {
    assert.deepEqual(days([], [moved("A", to, MONDAY), moved("A", to, TUESDAY, { stepId: "s1" })]), [
      ["A", undefined, MONDAY],
      ["A", "s1", TUESDAY],
    ], to);
  }
  const notWork = [
    moved("A", "todo", MONDAY),
    moved("A", "2026-02-01", MONDAY, { field: "dueDate" }),
    moved("A", 480, MONDAY, { field: "estimateMinutes" }),
    moved("A", "done", MONDAY, { correction: true }),
    moved("A", "in_progress", MONDAY, { cause: "created" }),
    moved("A", "done", MONDAY, { cause: "cascade" }),
  ];
  for (const change of notWork) assert.deepEqual(days([], [change]), [], JSON.stringify(change));
});

check("chiuso l'ultimo substep, il giorno è suo e non del padre che si chiude con lui", () => {
  const worked = build(
    [log("B", MONDAY)],
    [
      moved("A", "done", MONDAY, { stepId: "figlio" }),
      moved("A", "done", MONDAY, { stepId: "padre", cause: "cascade" }),
      moved("A", "done", MONDAY, { cause: "cascade" }),
    ],
  );
  assert.deepEqual(worked.byStep.get("figlio"), { ...h(0, 240), days: 1 });
  assert.equal(worked.byStep.get("padre"), undefined);
});

check("un inizio da solo non è lavoro: conta la fine, nel giorno della fine", () => {
  const start = log("A", MONDAY, { type: "start", timestamp: at(MONDAY, 23) });
  const stop = log("A", TUESDAY, { type: "stop", timestamp: at(TUESDAY, 0, 30) });
  const worked = build([start, stop]);
  assert.equal(worked.byDay.has(MONDAY), false);
  assert.deepEqual(ofDay(worked, TUESDAY), { A: h(90, 0) });
  assert.equal(build([start]).byDay.size, 0);
  // One that states its own duration is somebody's word, like a note.
  assert.deepEqual(ofDay(build([{ ...start, durationMinutes: 30 }]), MONDAY), { A: h(30, 0) });
});

// ── Come si divide una giornata ──────────────────────────────────────────────

check("tre task senza durata si dividono la giornata, arrotondata in giù al quarto d'ora", () => {
  const worked = build([log("A", MONDAY), log("B", MONDAY), log("C", MONDAY)]);
  assert.deepEqual(ofDay(worked, MONDAY), { A: h(0, 150), B: h(0, 150), C: h(0, 150) });
  // The half hour that rounding leaves over is nobody's, and is not time to account for.
  assert.equal(worked.uncovered.get(MONDAY), 0);
});

check("le ore dette si prendono per prime, e a chi le ha dette non se ne aggiungono", () => {
  const said = log("A", MONDAY, { durationMinutes: 120 });
  const alone = build([said]);
  assert.deepEqual(ofDay(alone, MONDAY), { A: h(120, 0) });
  assert.equal(alone.uncovered.get(MONDAY), 360);
  assert.equal(build([said, log("B", MONDAY)]).uncovered.get(MONDAY), 0);
  assert.deepEqual(ofDay(build([said, log("B", MONDAY), log("C", MONDAY)]), MONDAY), {
    A: h(120, 0),
    B: h(0, 180),
    C: h(0, 180),
  });
});

check("una giornata già piena lascia agli altri un giorno di lavoro senza ore", () => {
  const worked = build([log("A", MONDAY, { durationMinutes: 540 }), log("B", MONDAY)]);
  assert.deepEqual(ofDay(worked, MONDAY), { A: h(540, 0), B: h(0, 0) });
  assert.deepEqual(worked.byTask.get("B"), { ...h(0, 0), days: 1 });
  // The same with a share under a quarter of an hour.
  const many = Array.from({ length: 10 }, (_, index) => log(`t${index}`, MONDAY));
  assert.deepEqual(new Set(Array.from(build(many, [], 120).byTask.values()).map(totalMinutes)), new Set([0]));
});

check("di sabato è un giorno di lavoro senza ore, salvo quelle dette", () => {
  const worked = build([log("A", SATURDAY, { durationMinutes: 60 }), log("B", SATURDAY)]);
  assert.deepEqual(ofDay(worked, SATURDAY), { A: h(60, 0), B: h(0, 0) });
  assert.equal(worked.uncovered.has(SATURDAY), false);
});

check("dentro un task le ore calcolate vanno agli step toccati, in parti uguali", () => {
  const onSteps = [moved("A", "done", MONDAY, { stepId: "s1" }), moved("A", "in_progress", MONDAY, { stepId: "s2" })];
  const shared = build([log("B", MONDAY, { durationMinutes: 300 })], onSteps);
  assert.deepEqual(shared.byTask.get("A"), { ...h(0, 180), days: 1 });
  assert.deepEqual(shared.byStep.get("s1"), { ...h(0, 90), days: 1 });
  assert.deepEqual(shared.byStep.get("s2"), { ...h(0, 90), days: 1 });
  // Once somebody said how long, nothing is worked out for the task, its steps included.
  const said = build([log("A", MONDAY, { stepId: "s1", durationMinutes: 30 })], onSteps);
  assert.deepEqual(said.byTask.get("A"), { ...h(30, 0), days: 1 });
  assert.deepEqual(said.byStep.get("s1"), { ...h(30, 0), days: 1 });
  assert.deepEqual(said.byStep.get("s2"), { ...h(0, 0), days: 1 });
  const none = build([log("A", MONDAY)]);
  assert.equal(none.byStep.size, 0);
  assert.equal(none.byTask.get("A")?.attributed, 480);
});

check("i giorni sono giorni, non fatti: due note lo stesso lunedì ne fanno uno", () => {
  const worked = build([log("A", MONDAY), log("A", MONDAY), log("A", TUESDAY)], [moved("A", "done", MONDAY)]);
  assert.equal(worked.byTask.get("A")?.days, 2);
});

check("le sessioni del vecchio timer sono ore dette, nel giorno in cui finiscono", () => {
  assert.deepEqual(ofDay(build([log("A", MONDAY, { type: "stop", durationMinutes: 95 })]), MONDAY), { A: h(95, 0) });
  const across = build([
    log("A", "2026-07-31", { type: "start", timestamp: at("2026-07-31", 23) }),
    log("A", "2026-08-01", { type: "stop", timestamp: at("2026-08-01", 2) }),
  ]);
  const of = (month: string) => totalInScope(across, (day) => day.startsWith(month));
  assert.deepEqual([of("2026-07").days, of("2026-08").stated, of("2026-08").days], [0, 180, 1]);
});

// ── Come si leggono le ore ───────────────────────────────────────────────────

check("le ore si leggono al quarto d'ora, con «circa» se una parte è calcolata", () => {
  const cases: Array<[Hours | undefined, string]> = [
    [undefined, ""],
    [h(0, 0), ""],
    [h(120, 0), "2h"],
    [h(72, 0), "1h 15m"],
    [h(52, 0), "45m"],
    [h(5, 0), "5m"],
    [h(0, 150), "circa 2h 30m"],
    [h(60, 150), "circa 3h 30m"],
  ];
  for (const [hours, label] of cases) assert.equal(formatHours(hours), label);
  assert.deepEqual([0, 5, 72, 125].map(shownMinutes), [0, 5, 75, 120]);
});

check("la giornata: da 1 a 16 ore a quarti, vuota vale quella di sempre, e cambia anche il passato", () => {
  const cases: Array<[string, number | null | undefined]> = [
    ["8", 480], ["7,25", 435], ["7.5", 450], ["1", 60], ["16", 960], ["", null], [" ", null],
    ["0,5", undefined], ["16,25", undefined], ["17", undefined], ["7,35", undefined], ["abc", undefined], ["-3", undefined],
  ];
  for (const [typed, minutes] of cases) assert.equal(parseWorkday(typed), minutes, typed);
  const logs = [log("A", MONDAY), log("B", MONDAY), log("C", MONDAY, { durationMinutes: 120 })];
  assert.deepEqual(ofDay(build(logs, [], 360), MONDAY), { A: h(0, 120), B: h(0, 120), C: h(120, 0) });
});

// ── Chi legge gli stessi minuti ──────────────────────────────────────────────

const MIXED = [
  log("A", MONDAY, { durationMinutes: 72 }),
  log("B", MONDAY),
  log("C", MONDAY),
  log("A", TUESDAY, { type: "stop", durationMinutes: 95 }),
  log("B", NEXT_MONDAY, { durationMinutes: 110 }),
  log("C", NEXT_MONDAY),
  log("C", "2026-02-02", { durationMinutes: 45 }),
];

check("righe del Report, totale del mese e giorni del calendario sommano gli stessi minuti", () => {
  const worked = build(MIXED);
  const january = (day: string) => day.startsWith("2026-01");
  const rows = Array.from(workedInScope(worked, january).values()).reduce((sum, row) => sum + totalMinutes(row), 0);
  const total = totalInScope(worked, january);
  let calendar = 0;
  for (let date = 1; date <= 31; date += 1) {
    const key = `2026-01-${String(date).padStart(2, "0")}`;
    calendar += totalMinutes(totalInScope(worked, (day) => day === key));
  }
  // 72 + 195 + 195, poi 95, poi 110 + 360.
  assert.deepEqual([rows, totalMinutes(total), calendar], [1027, 1027, 1027]);
  // Three tasks on one Monday are one day, whatever the rows add up to.
  assert.deepEqual([total.days, total.tasks], [3, 3]);
  assert.equal(totalInScope(worked, (day) => day === MONDAY).days, 1);
});

check("un filtro sul task tiene solo quel task", () => {
  const kept = workedInScope(build(MIXED), (day, taskId) => day === MONDAY && taskId === "B");
  assert.deepEqual(Array.from(kept.keys()), ["B"]);
});

check("i tag di un giorno: quelli del task e quelli scritti quel giorno, ognuno una volta", () => {
  const tasks = [task("A", { tags: ["cliente", "offerta"] }), task("B"), task("C", { tags: [" cliente "] })];
  const logs = [
    log("A", MONDAY, { tags: ["cliente", "cliente", "urgente"] }),
    log("A", TUESDAY),
    log("B", MONDAY, { tags: ["interno"] }),
    log("B", TUESDAY),
    log("C", MONDAY),
  ];
  const tagsOf = tagsOfDay(tasks, logs);
  assert.deepEqual([...tagsOf(MONDAY, "A")], ["cliente", "offerta", "urgente"]);
  assert.deepEqual([...tagsOf(TUESDAY, "A")], ["cliente", "offerta"]);
  assert.deepEqual([[...tagsOf(MONDAY, "B")], [...tagsOf(TUESDAY, "B")]], [["interno"], []]);

  // Monday 160 → 150 each; Tuesday two tasks, 240 each.
  const byTag = workedByTag(build(logs), tagsOf);
  assert.deepEqual(byTag.get("offerta"), { ...h(0, 390), days: 2 });
  assert.deepEqual(byTag.get("cliente"), { ...h(0, 540), days: 2 }, "due task sotto un tag lo stesso giorno");
  assert.deepEqual(byTag.get("interno"), { ...h(0, 150), days: 1 });
  assert.deepEqual(byTag.get("urgente"), { ...h(0, 150), days: 1 });
  // The filter of Timeline and Report and the breakdown of Insights give one answer.
  for (const [tag, hours] of byTag) {
    const filtered = totalInScope(build(logs), (day, taskId) => tagsOf(day, taskId).has(tag));
    assert.deepEqual([filtered.days, totalMinutes(filtered)], [hours.days, totalMinutes(hours)], tag);
  }
});

check("la stima: la sua, o la somma del primo livello, e mai un padre insieme ai figli", () => {
  const steps = (parent?: number) => [
    step("s1", { estimateMinutes: 60 }),
    step("s2", { estimateMinutes: parent }),
    step("s2a", { parentStepId: "s2", estimateMinutes: 180 }),
    step("s2b", { parentStepId: "s2", estimateMinutes: 300 }),
    step("altrove", { taskId: "B", estimateMinutes: 999 }),
  ];
  assert.equal(estimateOf(task("A", { estimateMinutes: 120 }), steps(480)), 120);
  assert.equal(estimateOf(task("A"), steps(480)), 540);
  assert.equal(estimateOf(task("A"), steps()), 540);
  assert.equal(estimateOf(task("A"), [step("s1")]), undefined);
});

// ── La finestra di una voce ──────────────────────────────────────────────────

const NOW = new Date(2026, 0, 12, 16, 40);

const send = (entry: WorkLog | undefined, change: Partial<ReturnType<typeof newLogForm>>) => {
  const opened = entry ? logFormOf(entry) : newLogForm(["cliente"], NEXT_MONDAY);
  return readLogForm({ ...opened, ...change }, opened, entry, NOW);
};
const sent = (entry: WorkLog | undefined, change: Partial<ReturnType<typeof newLogForm>>) => {
  const read = send(entry, change);
  if (read.ok === false) throw new Error(read.refusal.message);
  return read.input;
};

check("una nota nuova: oggi è adesso, un altro giorno è mezzogiorno, la durata solo se scritta", () => {
  const today = sent(undefined, { message: " Fatto ", tags: "cliente, , interno" });
  assert.deepEqual([today.message, today.tags, today.timestamp], ["Fatto", ["cliente", "interno"], NOW.toISOString()]);
  assert.ok(!("durationMinutes" in today));
  const before = sent(undefined, { message: "x", day: TUESDAY, duration: "1,25" });
  assert.deepEqual([before.timestamp, before.durationMinutes], [at(TUESDAY, 12), 75]);
});

check("di una voce vecchia partono il giorno e la durata solo se toccati", () => {
  const old = log("A", TUESDAY, { message: "refuso", durationMinutes: 72, timestamp: at(TUESDAY, 9, 52) });
  assert.equal(logFormOf(old).duration, "1,2");
  const fixed = sent(old, { message: "corretto" });
  assert.ok(!("timestamp" in fixed) && !("durationMinutes" in fixed));
  assert.equal(sent(old, { day: MONDAY }).timestamp, at(MONDAY, 12));
  assert.ok(!("durationMinutes" in sent(old, { day: MONDAY })));
  // 70 minutes read «1,17»: put back as they were shown, they are not sent at all.
  assert.ok(!("durationMinutes" in sent({ ...old, durationMinutes: 70 }, { message: "x" })));
  assert.equal(sent(old, { duration: "" }).durationMinutes, null);
});

check("la durata va da 1 minuto a 12 ore, e il giorno non è nel futuro né illeggibile", () => {
  const refused = (change: Parameters<typeof send>[1]) => {
    const read = send(undefined, { message: "x", ...change });
    return read.ok === false ? read.refusal.field : "accettato";
  };
  for (const duration of ["0", "13", "abc", "-1", "0,001"]) assert.equal(refused({ duration }), "duration", duration);
  for (const duration of ["0,02", "12", ".5", ""]) assert.equal(refused({ duration }), "accettato", duration);
  for (const day of ["", "2026-01-13", "0026-01-05", "20266-01-05"]) assert.equal(refused({ day }), "day", day);
});

check("di una vecchia fine si tocca la durata, di un vecchio inizio niente, e chi conta in coppia resta sul suo step", () => {
  const stop = log("A", MONDAY, { type: "stop", stepId: "s1", durationMinutes: 95 });
  const start = log("A", MONDAY, { type: "start", stepId: "s1" });
  assert.deepEqual(shownLogFields(), { day: true, duration: true });
  assert.deepEqual(shownLogFields(log("A", MONDAY, { type: "mark" })), { day: true, duration: true });
  assert.deepEqual(shownLogFields(stop), { day: false, duration: true });
  assert.deepEqual(shownLogFields(start), { day: false, duration: false });

  const fixed = (entry: WorkLog | undefined, duration: string) =>
    isStepFixed(entry, { ...newLogForm([], MONDAY), duration });
  assert.equal(fixed(undefined, ""), false);
  assert.equal(fixed(log("A", MONDAY), ""), false);
  assert.equal(fixed(start, ""), true);
  assert.equal(fixed({ ...start, durationMinutes: 30 }, ""), false);
  assert.equal(fixed(stop, "1,5"), false);
  assert.equal(fixed(stop, " "), true);
  assert.equal(fixed({ ...stop, durationMinutes: undefined }, "2"), false);

  // Emptied, it goes back to its step: the one chosen meanwhile is not sent.
  const emptied = sent(stop, { duration: "", stepId: "s2" });
  assert.equal(emptied.durationMinutes, null);
  assert.ok(!("stepId" in emptied));
  assert.equal(sent(stop, { stepId: "s2" }).stepId, "s2");
  assert.equal(sent(stop, { stepId: "" }).stepId, null);
  // What the form does not show is never sent, whatever it holds.
  assert.ok(!("timestamp" in sent(stop, { day: TUESDAY })));
  assert.ok(!("durationMinutes" in sent(start, { duration: "3" })));
});

check("le ore scritte e quelle mostrate sono le stesse, al quarto d'ora", () => {
  for (const minutes of [60, 435, 480, 450, 960]) assert.equal(parseHours(hoursText(minutes)), minutes);
  assert.equal(hoursText(435), "7,25");
  assert.equal(hoursText(), "");
});

// No suite mounts a page: what every screen must do alike is read from the source.
check("nessuna schermata scrive ore se non con formatHours, né somma i minuti per conto suo", () => {
  const root = new URL("../src/", import.meta.url);
  const files = ["app/", "components/", "hooks/", "lib/"].flatMap((folder) =>
    (readdirSync(new URL(folder, root), { recursive: true }) as string[])
      .filter((name) => /\.tsx?$/.test(name))
      .map((name) => folder + name),
  );
  const using = (word: RegExp) => files.filter((name) => word.test(readFileSync(new URL(name, root), "utf8"))).sort();
  // The dialog of an entry shows the stored minutes, in its hint and nowhere else.
  assert.deepEqual(using(/\bformatMinutes\(/), ["app/tasks/[id]/page.tsx", "lib/worked.ts"]);
  const page = readFileSync(new URL("app/tasks/[id]/page.tsx", root), "utf8");
  assert.equal(page.match(/\bformatMinutes\(/g)?.length, 1);
  assert.deepEqual(using(/\bbuildWorked\(/), ["hooks/useWorked.ts"]);
  assert.deepEqual(using(/\btaskActivity\b/), ["lib/insights.ts"]);
  // Before the settings are read there are no hours, and nobody says that there are none.
  const hook = readFileSync(new URL("hooks/useWorked.ts", root), "utf8");
  assert.match(hook, /isKnown\n\s*\? buildWorked\(facts, workLogs,[^\n]*workdayMinutes\)\n\s*: buildWorked\(facts, \[\], new Map\(\), 0\)/);
  assert.match(hook, /hoursKnown: isKnown/);
  assert.match(readFileSync(new URL("components/HoursLabel.tsx", root), "utf8"), /known \? none : "ore non ancora lette"/);
  assert.match(readFileSync(new URL("app/page.tsx", root), "utf8"), /worked\.hoursKnown \? "ancora nessuna ora" : "ore non ancora lette"/);
  // The mark: one click, its own type, out of the read-only account, and gone once the day has it.
  const actions = page.slice(page.indexOf("{!isReadOnly ? ("), page.indexOf("<Button onClick={openTaskDialog}>"));
  assert.match(actions, /isWorkedToday \? \([\s\S]*Oggi ci hai già messo mano\.[\s\S]*\) : \([\s\S]*Ci ho lavorato oggi/);
  assert.match(page.slice(page.indexOf("const handleMark")), /^[\s\S]{0,400}type: "mark",/);
  assert.match(page, /isWorkedToday = worked\.byDay\.get\(todayKey\(now\)\)\?\.has\(id\)/);
  // Every page that prints hours says so when they stand on a length of the day it could not read.
  const pages = ["page.tsx", "tasks/page.tsx", "tasks/[id]/page.tsx", "timeline/page.tsx", "report/page.tsx", "insights/page.tsx"];
  // Cattura prints none of them: it sends those of the closed tasks with the notes, to estimate from.
  assert.deepEqual(using(/\buseWorked\(\)/), [...pages.map((name) => `app/${name}`), "hooks/useCapture.ts"].sort());
  assert.deepEqual(using(/<WorkdayUnreadNote show=\{worked\.workdayUnread\}/), pages.map((name) => `app/${name}`).sort());
});

const failed = results.filter((result) => !result.ok);
console.log("");
for (const result of results) {
  console.log(`   ${result.ok ? "PASS" : "FAIL"}  ${result.name}`);
  if (!result.ok) console.log(`         ${result.detail}`);
}
console.log(`\n  ${results.length - failed.length}/${results.length} verifiche superate\n`);
process.exit(failed.length > 0 ? 1 : 0);
