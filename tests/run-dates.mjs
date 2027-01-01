/**
 * Runs every suite it is given once per timezone, started with the same hooks as the other suites:
 * application code imports its siblings without an extension.
 *
 * TZ has to be set before the process starts — assigning process.env.TZ afterwards does not
 * reliably move Date/Intl — so each zone gets its own child process. The zones are chosen to sit
 * on either side of Greenwich and to include two that observe DST, since a date bug in this app
 * is invisible from UTC. The shell each child sees is English on purpose: the app writes its dates
 * in Italian whatever the machine speaks, and a suite run on an Italian machine could not tell.
 */
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const suites = process.argv.slice(2);
if (suites.length === 0) {
  console.error("Uso: node tests/run-dates.mjs <suite…>");
  process.exit(1);
}
const hooks = new URL("./register-hooks.mjs", import.meta.url).href;

const ZONES = ["America/Los_Angeles", "Asia/Tokyo", "Europe/Rome", "UTC"];

let failed = 0;
for (const zone of ZONES) {
  for (const suite of suites) {
    const run = spawnSync(process.execPath, ["--import", hooks, resolve(suite)], {
      env: { ...process.env, TZ: zone, LC_ALL: "en_US.UTF-8" },
      stdio: "inherit",
      // A day-by-day loop that never reaches its end must fail, not hang the run.
      timeout: 20_000,
    });
    if (run.status !== 0) {
      failed += 1;
      console.log(`\n  ${suite} · ${zone}: ${run.error ? run.error.message : `uscita ${run.status}`}`);
    }
  }
}

console.log(failed === 0 ? `\n  Tutti i fusi orari OK (${ZONES.length})\n` : `\n  ${failed} corse fallite\n`);
process.exit(failed > 0 ? 1 : 0);
