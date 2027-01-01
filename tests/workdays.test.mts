/**
 * Working-day verification.
 *
 * Run with: npm run test:dates (run-dates.mjs starts it once per timezone).
 *
 * The distances a person reads are counted here, Monday to Friday. The sentences built on them,
 * weekday names included, are held by tests/verdicts.test.mts.
 */
import assert from "node:assert/strict";
import {
  addWorkdays,
  dueDayOf,
  readDue,
  shiftDay,
  workdayOnOrAfter,
  workdayOnOrBefore,
  workdaysBetween,
  workdaysSpan,
} from "../src/lib/workdays.ts";

const zone = process.env.TZ ?? "(sistema)";
const results: Array<{ name: string; ok: boolean; detail?: string }> = [];

const check = (name: string, run: () => void) => {
  try {
    run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, detail: (error as Error).message.split("\n")[0] });
  }
};

const MON = "2026-01-05";
const FRI = "2026-01-09";
const SAT = "2026-01-10";
const SUN = "2026-01-11";
const NEXT_MON = "2026-01-12";

check("fra due giorni si contano i lavorativi, escluso il primo", () => {
  assert.equal(workdaysBetween(FRI, NEXT_MON), 1);
  assert.equal(workdaysBetween(FRI, SAT), 0);
  assert.equal(workdaysBetween(MON, FRI), 4);
  assert.equal(workdaysBetween(MON, NEXT_MON), 5);
  assert.equal(workdaysBetween(NEXT_MON, MON), -5);
  assert.equal(workdaysBetween(MON, MON), 0);
});

check("nessun giorno all'indietro è 0, non -0", () => {
  assert.equal(workdaysBetween(SAT, FRI), 0);
});

check("la fine dell'anno non si perde", () => {
  assert.equal(workdaysBetween("2025-12-31", "2026-01-02"), 2);
});

check("la fine del mese e il 29 febbraio non si perdono", () => {
  assert.equal(workdaysBetween("2026-01-30", "2026-02-02"), 1);
  assert.equal(workdaysBetween("2028-02-28", "2028-03-01"), 2);
});

check("dal venerdì al lunedì è 1 anche attraverso il cambio d'ora", () => {
  assert.equal(workdaysBetween("2026-03-27", "2026-03-30"), 1); // Roma, primavera
  assert.equal(workdaysBetween("2026-10-23", "2026-10-26"), 1); // Roma, autunno
  assert.equal(workdaysBetween("2026-03-06", "2026-03-09"), 1); // Los Angeles, primavera
  assert.equal(workdaysBetween("2026-10-30", "2026-11-02"), 1); // Los Angeles, autunno
});

check("da qualunque giorno e per tre settimane il conto è quello fatto un giorno alla volta", () => {
  for (let start = 0; start < 7; start += 1) {
    const from = shiftDay(MON, start);
    let expected = 0;
    for (let distance = 1; distance <= 21; distance += 1) {
      const to = shiftDay(from, distance);
      const weekday = new Date(`${to}T12:00:00.000Z`).getUTCDay();
      if (weekday >= 1 && weekday <= 5) expected += 1;
      assert.equal(workdaysBetween(from, to), expected, `${from} -> ${to}`);
    }
  }
});

check("una data lontanissima si conta, e non ferma la pagina", () => {
  // Il primo giorno dell'anno 10000 viene prima di questo, come stringa: un ciclo che si ferma
  // confrontandole va avanti per mezzo minuto e conta dieci volte tanto.
  assert.equal(workdaysBetween("2027-01-11", "9999-12-31"), 2080049);
});

check("workdaysSpan conta entrambi gli estremi", () => {
  assert.equal(workdaysSpan(MON, FRI), 5);
  assert.equal(workdaysSpan(SAT, SUN), 0);
  assert.equal(workdaysSpan(SAT, NEXT_MON), 1);
  assert.equal(workdaysSpan(FRI, MON), 0);
});

check("addWorkdays salta il fine settimana e non torna indietro", () => {
  assert.equal(addWorkdays(FRI, 1), NEXT_MON);
  assert.equal(addWorkdays(FRI, 0), FRI);
  assert.equal(addWorkdays(SAT, 1), NEXT_MON);
  assert.equal(addWorkdays(MON, 5), NEXT_MON);
  assert.equal(addWorkdays(FRI, -1), FRI);
});

check("il giorno lavorativo più vicino, in avanti e all'indietro", () => {
  assert.equal(workdayOnOrAfter(SAT), NEXT_MON);
  assert.equal(workdayOnOrAfter(MON), MON);
  assert.equal(workdayOnOrBefore(SUN), FRI);
});

check("in ritardo lo decide il calendario, anche a zero giorni lavorativi", () => {
  assert.deepEqual(readDue(FRI, FRI), { kind: "today" });
  assert.deepEqual(readDue(SUN, FRI), { kind: "ahead", workdays: 0 });
  assert.deepEqual(readDue(FRI, SAT), { kind: "late", workdays: 0 });
  assert.deepEqual(readDue(FRI, NEXT_MON), { kind: "late", workdays: 1 });
});

check("di una scadenza salvata si usa il giorno solo se si può collocare", () => {
  assert.equal(dueDayOf("2026-01-09"), "2026-01-09");
  assert.equal(dueDayOf("2026-01-09T00:00:00.000Z"), "2026-01-09");
  // Il campo data accetta un anno di cinque cifre, che come stringa non sta al suo posto.
  for (const stored of [undefined, "", "non una data", "20266-01-08", "20270-01-15"]) {
    assert.equal(dueDayOf(stored), undefined, String(stored));
  }
});

check("shiftDay va nei due versi, oltre il mese e l'anno", () => {
  assert.equal(shiftDay("2026-01-01", -1), "2025-12-31");
  assert.equal(shiftDay("2026-01-09", 21), "2026-01-30");
});

const failed = results.filter((result) => !result.ok);
console.log(`\n  TZ=${zone} · giorni lavorativi`);
for (const result of results) {
  console.log(`   ${result.ok ? "PASS" : "FAIL"}  ${result.name}`);
  if (!result.ok) console.log(`         ${result.detail}`);
}
console.log(`   ${results.length - failed.length}/${results.length}`);
process.exit(failed.length > 0 ? 1 : 0);
