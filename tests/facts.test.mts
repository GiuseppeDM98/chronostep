/**
 * Facts verification: what a change means for a task's or a step's course, and what its history says.
 *
 * Run with: npm run test:facts
 *
 * Every day here is a day key handed in, so nothing depends on the machine's clock. The calendar
 * used throughout is January 2026: Monday 5, Friday 9, Monday 12, Thursday 15, Tuesday 20.
 */
import assert from "node:assert/strict";
import { courseFormOf, emptyCourseForm, readCourseForm, shownCourseFields } from "../src/lib/courseForm.ts";
import { beforeDay, parseHours, withArticle } from "../src/lib/dates.ts";
import {
  creationRecords,
  beginningOf,
  beginningUnder,
  deriveFacts,
  dueMoves,
  isDueToChase,
  ofWhom,
  parseEstimate,
  readHistory,
  toChangeRecord,
  waitingStretches,
  type CourseState,
  type FactContext,
} from "../src/lib/facts.ts";
import type { Change } from "../src/lib/types.ts";

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, run: () => void) => {
  try {
    run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, detail: (error as Error).message.split("\n").slice(0, 4).join(" ") });
  }
};

const TODAY = "2026-01-14";
const byHand = (extra: Partial<FactContext> = {}): FactContext => ({ today: TODAY, via: "hand", ...extra });
const on = (day: number) => `2026-01-${String(day).padStart(2, "0")}`;

let sequence = 0;
/** A record written at noon of its day, or later the same day than the ones before it. */
const record = (field: Change["field"], from: Change["from"], to: Change["to"], day: string, extra: Partial<Change> = {}): Change => {
  sequence += 1;
  return {
    id: `c${sequence}`, userId: "alice", taskId: "t1", field, from, to, day, via: "hand",
    at: `${day}T12:00:${String(sequence % 60).padStart(2, "0")}.000Z`, ...extra,
  };
};

// ── Che cosa vuol dire un cambiamento ────────────────────────────────────────

check("uscire da «Da fare» è un inizio, e chiudere dopo non lo tocca", () => {
  const started = deriveFacts({ status: "todo" }, { status: "in_progress" }, byHand());
  assert.deepEqual(started.data, { status: "in_progress", startedOn: TODAY });
  assert.equal(started.changes.length, 1);
  assert.deepEqual(
    [started.changes[0].field, started.changes[0].from, started.changes[0].to, started.changes[0].day],
    ["status", "todo", "in_progress", TODAY],
  );
  const closed = deriveFacts({ status: "in_progress", startedOn: on(9) }, { status: "done" }, byHand());
  assert.deepEqual(closed.data, { status: "done", closedOn: TODAY });
  // A start already there stands, also for something put back to «Da fare» and taken up again.
  assert.deepEqual(
    deriveFacts({ status: "todo", startedOn: on(5) }, { status: "in_progress" }, byHand()).data,
    { status: "in_progress" },
  );
});

check("un task comincia con il primo dei suoi step, e da nessun giorno se uno era già avviato senza data", () => {
  const todo = { status: "todo" } as const;
  assert.equal(beginningOf([]), undefined);
  // A start kept by something put back to «Da fare» is not work under way.
  assert.equal(beginningOf([todo, { status: "todo", startedOn: on(5) }]), undefined);
  assert.equal(beginningOf([todo, { status: "in_progress", startedOn: on(12) }, { status: "done", startedOn: on(9) }]), on(9));
  for (const status of ["in_progress", "blocked", "done"] as const) {
    assert.equal(beginningOf([{ status, startedOn: null }, { status: "in_progress", startedOn: on(9) }]), null, status);
  }
  // A year of five digits is no day, and would sort before every other.
  assert.equal(beginningOf([{ status: "done", startedOn: "20266-01-05" }, { status: "done", startedOn: on(9) }]), null);

  // The same when it is the task that is moved.
  for (const status of ["in_progress", "blocked", "done"] as const) {
    const moved = (begun?: string | null) => deriveFacts({ status: "todo" }, { status }, byHand({ begun })).data;
    assert.ok(!("startedOn" in moved(null)), status);
    assert.equal(moved(on(9)).startedOn, on(9), status);
    assert.equal(moved(undefined).startedOn, TODAY, status);
  }
  // Closed on a day before its first step is said to have begun: it began by then.
  assert.equal(deriveFacts({ status: "todo" }, { status: "done", closedOn: on(8) }, byHand({ begun: on(9) })).data.startedOn, on(8));
  // Taken up on a day that comes before its steps': that day.
  assert.equal(deriveFacts({ status: "todo" }, { status: "in_progress" }, byHand({ day: on(8), begun: on(9) })).data.startedOn, on(8));
  // What the person writes wins over what is not known.
  assert.equal(
    deriveFacts({ status: "todo" }, { status: "in_progress", startedOn: on(7) }, byHand({ begun: null })).data.startedOn,
    on(7),
  );
});

check("ciò che era già in corso senza un inizio non ne riceve uno chiudendosi", () => {
  for (const status of ["in_progress", "blocked"] as const) {
    const { data } = deriveFacts({ status }, { status: "done" }, byHand());
    assert.equal(data.closedOn, TODAY);
    assert.ok(!("startedOn" in data), status);
  }
});

check("tornare a «Da fare» toglie l'inizio solo se è di oggi", () => {
  assert.equal(
    deriveFacts({ status: "in_progress", startedOn: TODAY }, { status: "todo" }, byHand()).data.startedOn,
    null,
  );
  const later = deriveFacts({ status: "in_progress", startedOn: on(13) }, { status: "todo" }, byHand());
  assert.ok(!("startedOn" in later.data));
});

check("con un giorno detto, le due date e la voce sono di quel giorno", () => {
  const { data, changes } = deriveFacts({ status: "todo" }, { status: "done" }, byHand({ day: on(9) }));
  assert.equal(data.startedOn, on(9));
  assert.equal(data.closedOn, on(9));
  assert.equal(changes[0].day, on(9));
});

check("chiuso prima dell'inizio segnato dall'app: l'inizio prende il giorno della chiusura", () => {
  const { data } = deriveFacts({ status: "in_progress", startedOn: on(12) }, { status: "done" }, byHand({ day: on(9) }));
  assert.equal(data.closedOn, on(9));
  assert.equal(data.startedOn, on(9));
});

check("chiuso dai suoi step prima del proprio inizio: comincia con loro, non il giorno in cui finiscono", () => {
  const close = (begun?: string | null) =>
    deriveFacts({ status: "in_progress", startedOn: on(12) }, { status: "done" }, byHand({ day: on(9), begun, cause: "cascade" })).data;
  assert.equal(close(on(5)).startedOn, on(5));
  assert.equal(close(on(5)).closedOn, on(9));
  assert.equal(close(null).startedOn, null, "l'inizio degli step non si sa: non si inventa");
  assert.equal(close(on(10)).startedOn, on(9), "mai dopo la chiusura");
  // A start that holds with the close is left alone, whatever the steps say.
  const held = deriveFacts({ status: "in_progress", startedOn: on(7) }, { status: "done" }, byHand({ day: on(9), begun: on(5), cause: "cascade" }));
  assert.ok(!("startedOn" in held.data));
});

check("uno step padre comincia con il primo di tutti quelli che ha sotto, a ogni livello", () => {
  const step = (id: string, parentStepId: string | null, startedOn?: string) => ({ id, parentStepId, status: "done" as const, startedOn });
  const tree = [step("nipote", "figlio", on(5)), step("figlio", "padre", on(10)), step("padre", null, on(2)), step("altro", null, on(1))];
  assert.equal(beginningUnder("padre", tree), on(5));
  assert.equal(beginningUnder("padre", [step("nipote", "figlio"), ...tree.slice(1)]), null);
  assert.equal(beginningUnder("altro", tree), undefined);
  // Two steps that name each other as parent: it ends.
  assert.equal(beginningUnder("a", [step("a", "b", on(3)), step("b", "a", on(4))]), on(4));
});

check("riaprire toglie la chiusura e lascia l'inizio", () => {
  const { data } = deriveFacts(
    { status: "done", startedOn: on(5), closedOn: on(9) },
    { status: "in_progress" },
    byHand(),
  );
  assert.deepEqual(data, { status: "in_progress", closedOn: null });
});

check("l'attesa tiene chi, da quando e il giorno; uscendone spariscono tutti e tre", () => {
  const waiting = deriveFacts(
    { status: "in_progress", startedOn: on(5) },
    { status: "blocked", waitingFor: " Rossi ", remindOn: on(20) },
    byHand(),
  );
  assert.deepEqual(waiting.data, {
    status: "blocked", waitingSince: TODAY, waitingFor: "Rossi", remindOn: on(20),
  });
  const before: CourseState = {
    status: "blocked", startedOn: on(5), waitingFor: "Rossi", waitingSince: on(12), remindOn: on(20),
  };
  const back = deriveFacts(before, { status: "in_progress" }, byHand());
  assert.deepEqual(back.data, { status: "in_progress", waitingFor: null, waitingSince: null, remindOn: null });
  // Somebody else to wait for, the status unchanged: the same wait.
  const other = deriveFacts(before, { status: "blocked", waitingFor: "Bianchi" }, byHand());
  assert.deepEqual(other.data, { waitingFor: "Bianchi" });
  assert.deepEqual(other.changes, []);
});

check("fuori dall'attesa un «chi» non si scrive", () => {
  const { data } = deriveFacts({ status: "todo" }, { waitingFor: "Rossi", remindOn: on(20) }, byHand());
  assert.deepEqual(data, {});
});

check("lo stesso stato non è un cambiamento", () => {
  const { data, changes } = deriveFacts({ status: "todo" }, { status: "todo" }, byHand());
  assert.deepEqual(data, {});
  assert.deepEqual(changes, []);
});

check("il motivo spiega lo spostamento, e se non c'è il cambio di stato", () => {
  const before: CourseState = { status: "in_progress", startedOn: on(5), dueDate: on(15) };
  const moved = deriveFacts(before, { dueDate: on(20) }, byHand({ reason: " manca il listino " }));
  assert.equal(moved.changes.length, 1);
  assert.deepEqual(
    [moved.changes[0].field, moved.changes[0].from, moved.changes[0].to, moved.changes[0].reason],
    ["dueDate", on(15), on(20), "manca il listino"],
  );
  const both = deriveFacts(before, { status: "blocked", dueDate: on(20) }, byHand({ reason: "manca il listino" }));
  assert.equal(both.changes.find((change) => change.field === "dueDate")?.reason, "manca il listino");
  assert.equal(both.changes.find((change) => change.field === "status")?.reason, undefined);
  const status = deriveFacts(before, { status: "blocked" }, byHand({ reason: "manca il listino" }));
  assert.equal(status.changes[0].reason, "manca il listino");
});

check("una scadenza uguale a quella che c'è, o che manca come prima, non lascia voci", () => {
  assert.deepEqual(deriveFacts({ status: "todo", dueDate: on(15) }, { dueDate: on(15) }, byHand()), { data: {}, changes: [] });
  assert.deepEqual(deriveFacts({ status: "todo" }, { dueDate: null }, byHand()), { data: {}, changes: [] });
  assert.deepEqual(deriveFacts({ status: "todo" }, { dueDate: undefined }, byHand()), { data: {}, changes: [] });
});

check("la stima ricorda chi l'ha data, e tolta non è più di nessuno", () => {
  const before: CourseState = { status: "todo", estimateMinutes: 480, estimateBy: "me" };
  const raised = deriveFacts(before, { estimateMinutes: 720, estimateBy: "ai" }, byHand());
  assert.deepEqual(raised.data, { estimateMinutes: 720, estimateBy: "ai" });
  assert.deepEqual([raised.changes[0].from, raised.changes[0].to], [480, 720]);
  const cleared = deriveFacts(before, { estimateMinutes: null }, byHand());
  assert.deepEqual(cleared.data, { estimateMinutes: null, estimateBy: null });
  assert.equal(deriveFacts({ status: "todo" }, { estimateMinutes: 60 }, byHand()).data.estimateBy, "me");
});

check("un inizio corretto a mano si scrive e non è un fatto", () => {
  const { data, changes } = deriveFacts({ status: "in_progress", startedOn: on(12) }, { startedOn: on(9) }, byHand());
  assert.deepEqual(data, { startedOn: on(9) });
  assert.deepEqual(changes, []);
});

check("i campi vuoti di una finestra non cancellano e non inventano", () => {
  const started = deriveFacts({ status: "todo" }, { status: "in_progress", startedOn: null }, byHand());
  assert.equal(started.data.startedOn, TODAY);
  assert.deepEqual(deriveFacts({ status: "done" }, { status: "done", closedOn: null }, byHand()).data, {});
  assert.deepEqual(
    deriveFacts({ status: "done", closedOn: on(9) }, { status: "done", closedOn: null }, byHand()).data,
    { closedOn: null },
  );
});

check("un task che nasce in attesa lascia tre prime voci", () => {
  const { data, records } = creationRecords(
    "alice", "t1", null,
    { status: "blocked", dueDate: on(20), estimateMinutes: 480 },
    byHand(),
  );
  assert.equal(data.status, "blocked");
  assert.equal(data.startedOn, TODAY);
  assert.equal(data.waitingSince, TODAY);
  assert.deepEqual(records.map((entry) => entry.field).sort(), ["dueDate", "estimateMinutes", "status"]);
  for (const entry of records) {
    assert.equal(entry.cause, "created");
    assert.equal(entry.reason, null);
    assert.equal(entry.stepId, null);
    assert.equal(entry.correction, false);
    // Firestore refuses a key that is there with undefined in it.
    assert.ok(Object.values(entry).every((value) => value !== undefined));
  }
  const plain = creationRecords("alice", "t1", null, { status: "todo" }, byHand());
  assert.deepEqual(plain, { data: { status: "todo", dueDate: null }, records: [] });
});

check("ciò che nasce «Fatto» ha una chiusura e nessun inizio", () => {
  const born = creationRecords("alice", "t1", "s1", { status: "done" }, byHand({ day: on(9) }));
  assert.equal(born.data.closedOn, on(9));
  assert.ok(!("startedOn" in born.data));
  assert.equal(born.records.length, 1);
  assert.equal(born.records[0].stepId, "s1");
  const told = creationRecords("alice", "t1", null, { status: "done", startedOn: on(5) }, byHand({ day: on(9) }));
  assert.equal(told.data.startedOn, on(5));
  const underWay = creationRecords("alice", "t1", null, { status: "in_progress" }, byHand({ day: on(9) }));
  assert.equal(underWay.data.startedOn, on(9));
  const existing = deriveFacts({ status: "todo" }, { status: "done" }, byHand());
  assert.deepEqual([existing.data.startedOn, existing.data.closedOn], [TODAY, TODAY]);
});

check("una chiusura a cascata porta causa, giorno e mano di chi l'ha mossa", () => {
  const { changes } = deriveFacts(
    { status: "in_progress" }, { status: "done" },
    { today: TODAY, day: on(9), via: "capture", cause: "cascade" },
  );
  const stored = toChangeRecord("alice", "t1", null, changes[0]);
  assert.deepEqual([stored.cause, stored.day, stored.via], ["cascade", on(9), "capture"]);
});

check("chiuso dai suoi step mentre era ancora «Da fare»: la chiusura sì, un inizio inventato no", () => {
  const { data } = deriveFacts({ status: "todo" }, { status: "done" }, byHand({ cause: "cascade" }));
  assert.equal(data.closedOn, TODAY);
  assert.ok(!("startedOn" in data));
  // A parent step nobody had moved: it began with the first of its own, when that day is known.
  const parent = (begun: string | null) =>
    deriveFacts({ status: "todo" }, { status: "done" }, byHand({ day: on(9), begun, cause: "cascade" })).data;
  assert.equal(parent(on(7)).startedOn, on(7));
  assert.ok(!("startedOn" in parent(null)));
});

check("il giorno detto accanto allo stato è di quel fatto, non della scadenza spostata insieme", () => {
  const before: CourseState = { status: "in_progress", startedOn: on(5), dueDate: on(15) };
  const closed = deriveFacts(before, { status: "done", closedOn: on(9), dueDate: on(20), estimateMinutes: 60 }, byHand());
  const dayOf = (field: Change["field"], changes = closed.changes) => changes.find((entry) => entry.field === field)?.day;
  assert.deepEqual([dayOf("status"), dayOf("dueDate"), dayOf("estimateMinutes")], [on(9), TODAY, TODAY]);
  assert.equal(closed.data.closedOn, on(9));
  const started = deriveFacts({ status: "todo" }, { status: "in_progress", startedOn: on(9), dueDate: on(20) }, byHand());
  assert.deepEqual([dayOf("status", started.changes), dayOf("dueDate", started.changes)], [on(9), TODAY]);
  // From «Da fare» to «Fatto» with the close alone: it had started by then.
  assert.equal(deriveFacts({ status: "todo" }, { status: "done", closedOn: on(9) }, byHand()).data.startedOn, on(9));
  // Taken up again today, with the old start corrected: the day of the change is today.
  const again = deriveFacts({ status: "todo", startedOn: on(5) }, { status: "in_progress", startedOn: on(6) }, byHand());
  assert.deepEqual([dayOf("status", again.changes), again.data.startedOn], [TODAY, on(6)]);
  // A day stated for the whole change is everybody's.
  const told = deriveFacts(before, { status: "done", dueDate: on(20) }, byHand({ day: on(9) }));
  assert.ok(told.changes.every((entry) => entry.day === on(9)));
});

// ── La storia ────────────────────────────────────────────────────────────────

check("uno spostamento segnato come errore si piega nel successivo", () => {
  const typo = [
    record("dueDate", on(15), on(25), on(5), { correction: true }),
    record("dueDate", on(25), on(20), on(6)),
  ];
  for (const given of [typo, [...typo].reverse()]) {
    assert.deepEqual(dueMoves(given).map(({ from, to }) => [from, to]), [[on(15), on(20)]]);
  }
  const undone = [
    record("dueDate", on(15), "2026-02-15", on(5), { correction: true }),
    record("dueDate", "2026-02-15", on(15), on(6)),
  ];
  assert.deepEqual(dueMoves(undone), []);
  assert.deepEqual(dueMoves([
    record("dueDate", null, on(15), on(5)),
    record("dueDate", on(15), null, on(6)),
    record("dueDate", null, on(30), on(7)),
  ]), []);
});

check("le attese: una chiusa, una ripresa dopo un errore, una finita prima di cominciare", () => {
  const closed = [record("status", "in_progress", "blocked", on(5)), record("status", "blocked", "in_progress", on(8))];
  assert.deepEqual(waitingStretches(closed, TODAY), [{ from: on(5), to: on(8), open: false }]);
  const interrupted = [
    record("status", "in_progress", "blocked", on(5)),
    record("status", "blocked", "done", on(7), { correction: true }),
    record("status", "done", "blocked", on(8)),
  ];
  assert.deepEqual(waitingStretches(interrupted, TODAY), [{ from: on(5), to: TODAY, open: true }]);
  const backwards = [
    record("status", "in_progress", "blocked", on(12)),
    record("status", "blocked", "done", on(9), { at: "2026-01-13T12:00:00.000Z" }),
  ];
  assert.deepEqual(waitingStretches(backwards, TODAY), []);
});

check("quante volte e di quanto: 15 → 20 → 22 → 27 gennaio", () => {
  const read = (marked: number | null) =>
    readHistory(
      { status: "in_progress", dueDate: on(27) },
      [[on(15), on(20)], [on(20), on(22)], [on(22), on(27)]].map(([from, to], index) =>
        record("dueDate", from, to, on(5 + index), { correction: index === marked }),
      ),
      TODAY,
    );
  // 15 is a Thursday: to the 27th there are 16, 19, 20, 21, 22, 23, 26, 27.
  assert.deepEqual([read(null).moves, read(null).slipWorkdays], [3, 8]);
  assert.deepEqual([read(0).moves, read(0).slipWorkdays], [2, 8]);
  assert.deepEqual([read(1).moves, read(1).slipWorkdays], [2, 8]);
  assert.deepEqual([read(2).moves, read(2).slipWorkdays], [2, 5]);
  for (const marked of [null, 0, 1, 2]) assert.equal(read(marked).firstDue, on(15));
  const undone = readHistory({ status: "todo", dueDate: on(15) }, [
    record("dueDate", on(15), "2026-02-15", on(5), { correction: true }),
    record("dueDate", "2026-02-15", on(15), on(6)),
  ], TODAY);
  assert.deepEqual([undone.moves, undone.slipWorkdays], [0, 0]);
});

check("i giorni in attesa e quelli dall'inizio alla chiusura", () => {
  // Recorded at other moments than the day they are about: only `day` counts.
  const waits = [
    record("status", "in_progress", "blocked", on(5), { at: "2026-01-06T08:00:00.000Z" }),
    record("status", "blocked", "in_progress", on(8), { at: "2026-01-09T08:00:00.000Z" }),
    record("status", "in_progress", "blocked", on(12), { at: "2026-01-13T08:00:00.000Z" }),
  ];
  // Monday to Thursday is 3, Monday 12 to Wednesday 14 is 2.
  assert.equal(readHistory({ status: "blocked" }, waits, TODAY).waitingWorkdays, 5);
  const lasted = (startedOn?: string, closedOn?: string) =>
    readHistory({ status: "done", startedOn, closedOn }, [], TODAY).durationWorkdays;
  assert.equal(lasted(on(5), on(9)), 5);
  assert.equal(lasted(on(9), on(9)), 1);
  assert.equal(lasted(on(10), on(10)), 1);
  assert.equal(lasted(on(9), on(5)), undefined);
  assert.equal(lasted(undefined, on(9)), undefined);
  assert.equal(lasted(on(5), undefined), undefined);
});

// ── Quando sollecitare ───────────────────────────────────────────────────────

check("si sollecita dal giorno dato, e senza dalla prima fra scadenza e giorni d'attesa", () => {
  const waiting = (course: Partial<CourseState>) => isDueToChase({ status: "blocked", ...course }, TODAY, 3);
  assert.equal(waiting({ remindOn: TODAY }), true);
  assert.equal(waiting({ remindOn: on(15) }), false);
  assert.equal(waiting({ waitingSince: on(9) }), true); // 12, 13, 14
  assert.equal(waiting({ waitingSince: on(12) }), false);
  assert.equal(waiting({}), false);
  // The day given decides alone, also past the deadline.
  assert.equal(waiting({ dueDate: TODAY, remindOn: on(20) }), false);
  assert.equal(waiting({ dueDate: on(7), remindOn: on(20), waitingSince: on(5) }), false);
  assert.equal(waiting({ dueDate: on(7) }), true);
  assert.equal(waiting({ dueDate: TODAY }), true);
  assert.equal(waiting({ dueDate: on(20), waitingSince: on(9) }), true);
  // A slip of the hand in the year: as strings the first would be past, the second never come.
  assert.equal(waiting({ dueDate: "20256-01-07" }), false);
  assert.equal(waiting({ remindOn: "20277-01-20", waitingSince: on(9) }), true);
  for (const status of ["todo", "in_progress", "done"] as const) {
    assert.equal(isDueToChase({ status, dueDate: on(7), remindOn: on(7), waitingSince: on(5) }, TODAY, 3), false);
  }
  assert.equal(isDueToChase({ status: "blocked", waitingSince: on(9) }, TODAY, 4), false);
});

// ── Le parole ────────────────────────────────────────────────────────────────

check("«in attesa di» si contrae con l'articolo, e un cognome resta un cognome", () => {
  const expected: Array<[string, string]> = [
    ["Rossi", "di Rossi"], ["il fornitore", "del fornitore"], ["lo studio legale", "dello studio legale"],
    ["l'ufficio", "dell'ufficio"], ["l’ufficio", "dell'ufficio"], ["Lo Presti", "di Lo Presti"],
    // The capital a phone puts by itself does not make a surname.
    ["Il fornitore", "del fornitore"], ["L'ufficio", "dell'ufficio"], ["Gli uffici", "degli uffici"],
    ["La Rosa", "di La Rosa"], ["il Comune", "del Comune"], ["Ilaria", "di Ilaria"], ["Legale", "di Legale"],
  ];
  for (const [who, said] of expected) assert.equal(ofWhom(who), said);
});

check("l'otto e l'undici vogliono l'apostrofo", () => {
  const days = [on(1), on(8), on(11), on(18)];
  assert.deepEqual(days.map((day) => beforeDay("il", day)), ["il ", "l'", "l'", "il "]);
  assert.deepEqual(days.map((day) => beforeDay("dal", day)), ["dal ", "dall'", "dall'", "dal "]);
  assert.deepEqual(days.map((day) => beforeDay("al", day)), ["al ", "all'", "all'", "al "]);
  assert.equal(withArticle("il", "7 gennaio"), "il 7 gennaio");
  assert.equal(withArticle("il", "8 gennaio"), "l'8 gennaio");
  assert.equal(withArticle("dal", "11 gennaio"), "dall'11 gennaio");
  assert.equal(withArticle("al", "18 gennaio"), "al 18 gennaio");
  assert.equal(withArticle("del", "8 gennaio"), "dell'8 gennaio");
  assert.equal(withArticle("del", "9 gennaio"), "del 9 gennaio");
});

check("le ore scritte a mano: virgola e punto, e ciò che non è un numero", () => {
  const expected: Array<[string, number | null | undefined]> = [
    ["1,25", 75], ["1.25", 75], ["1,3", 78], [",5", 30], ["0", 0], ["2001", 120060], ["", null], [" ", null],
    ["abc", undefined], ["-1", undefined], ["1,2,3", undefined],
  ];
  for (const [typed, minutes] of expected) assert.equal(parseHours(typed), minutes, `«${typed}»`);
});

check("una stima va al quarto d'ora, da 0,25 a 2000", () => {
  const expected: Array<[string, number | null | undefined]> = [
    ["1,25", 75], ["1,3", 75], ["0,25", 15], ["2000", 120000], ["", null],
    ["0", undefined], ["0,1", undefined], ["2001", undefined], ["abc", undefined],
  ];
  for (const [typed, minutes] of expected) assert.equal(parseEstimate(typed), minutes, `«${typed}»`);
});

// ── Il modulo ────────────────────────────────────────────────────────────────

const formOf = (course: Partial<CourseState> & { status: CourseState["status"] }) => ({
  ...courseFormOf(course), status: course.status, dueDate: course.dueDate ?? "",
});

check("il modulo manda solo ciò che si vede, e un campo svuotato cancella", () => {
  const creating = { ...emptyCourseForm, status: "todo" as const, dueDate: "", waitingFor: "Rossi", reason: "x", startedOn: on(5) };
  assert.deepEqual(readCourseForm(creating, null, TODAY), { ok: true, input: {} });
  const waiting = formOf({ status: "blocked", waitingFor: "Rossi", remindOn: on(20), startedOn: on(5), dueDate: on(15) });
  const emptied = readCourseForm({ ...waiting, waitingFor: " ", remindOn: "", dueDate: on(20), reason: " manca " }, waiting, TODAY);
  assert.deepEqual(emptied, { ok: true, input: { status: "blocked", waitingFor: null, remindOn: null, dueDate: on(20), reason: "manca" } });
  // The reason is asked only while a stored deadline is being changed.
  assert.equal(shownCourseFields({ ...waiting, dueDate: on(20) }, waiting).reason, true);
  assert.equal(shownCourseFields(waiting, waiting).reason, false);
  assert.equal(shownCourseFields({ ...waiting, dueDate: on(20) }, { ...waiting, dueDate: "" }).reason, false);
});

check("il modulo rifiuta le date al contrario, quelle future e le ore che non sono ore", () => {
  const open = formOf({ status: "done" });
  const errorOf = (patch: object) => {
    const read = readCourseForm({ ...open, ...patch }, open, TODAY);
    return read.ok === false ? read.error : null;
  };
  assert.equal(errorOf({ startedOn: on(9), closedOn: on(8) }), "La chiusura viene prima dell'inizio.");
  assert.equal(errorOf({ startedOn: on(9), closedOn: on(9) }), null);
  assert.equal(errorOf({ closedOn: on(15) }), "Una data d'inizio o di chiusura non può essere nel futuro.");
  assert.equal(errorOf({ closedOn: TODAY }), null);
  // A slip of the hand: as a string that year sorts before today.
  for (const slip of ["20226-01-09", "0026-01-09"]) {
    assert.equal(errorOf({ closedOn: slip }), "Non riesco a leggere la data d'inizio o di chiusura.");
    assert.equal(errorOf({ startedOn: slip }), "Non riesco a leggere la data d'inizio o di chiusura.");
    assert.equal(errorOf({ dueDate: slip }), "Non riesco a leggere la data della scadenza.");
  }
  const waiting = formOf({ status: "blocked" });
  for (const slip of ["20277-01-20", "0027-01-20"]) {
    const misread = readCourseForm({ ...waiting, remindOn: slip }, waiting, TODAY);
    assert.equal(misread.ok === false && misread.error, "Non riesco a leggere la data di «Risentire il».");
  }
  assert.equal(readCourseForm({ ...open, dueDate: "20266-01-20" }, null, TODAY).ok, false);
  assert.equal(errorOf({ estimate: "0" }), "Scrivi le ore in cifre, da 0,25 a 2000: per esempio 1,25.");
});

check("una stima non toccata non si manda, e quella mostrata ha la virgola", () => {
  const stored = formOf({ status: "todo", estimateMinutes: 100 });
  assert.equal(stored.estimate, "1,67");
  assert.deepEqual(readCourseForm(stored, stored, TODAY), { ok: true, input: {} });
  assert.deepEqual(readCourseForm({ ...stored, estimate: "" }, stored, TODAY), { ok: true, input: { estimateMinutes: null } });
  assert.equal(formOf({ status: "todo", estimateMinutes: 75 }).estimate, "1,25");
});

check("una finestra manda solo ciò che è stato toccato, stato e scadenza compresi", () => {
  // Whatever another window has written meanwhile, what was left alone here is not sent over it.
  const opened = formOf({
    status: "blocked", dueDate: on(15), startedOn: on(5), waitingFor: "Rossi", remindOn: on(20), estimateMinutes: 60,
  });
  assert.deepEqual(readCourseForm({ ...opened }, opened, TODAY), { ok: true, input: {} });
  const closing = readCourseForm({ ...opened, status: "done", closedOn: on(9) }, opened, TODAY);
  assert.deepEqual(closing, { ok: true, input: { status: "done", closedOn: on(9) } });
  // Whom it waits for speaks of the wait: another window that ended it must not swallow the name.
  assert.deepEqual(readCourseForm({ ...opened, waitingFor: "Bianchi" }, opened, TODAY), {
    ok: true, input: { status: "blocked", waitingFor: "Bianchi" },
  });
  // «Chiuso il» left empty says nothing about a close that somebody else may have written.
  assert.deepEqual(readCourseForm({ ...opened, status: "done" }, opened, TODAY), { ok: true, input: { status: "done" } });
  assert.deepEqual(readCourseForm({ ...opened, dueDate: "" }, opened, TODAY), { ok: true, input: { dueDate: null } });
  // Creating, the page sends the two itself.
  assert.deepEqual(readCourseForm(opened, null, TODAY), {
    ok: true, input: { waitingFor: "Rossi", remindOn: on(20), estimateMinutes: 60 },
  });
});

// ── Report ───────────────────────────────────────────────────────────────────
let failures = 0;
console.log("\n  Fatti datati");
for (const result of results) {
  if (!result.ok) failures += 1;
  console.log(`   ${result.ok ? "PASS" : "FAIL"}  ${result.name}`);
  if (!result.ok) console.log(`         ${result.detail}`);
}
console.log(`\n  ${results.length - failures}/${results.length} verifiche superate\n`);
process.exit(failures > 0 ? 1 : 0);
