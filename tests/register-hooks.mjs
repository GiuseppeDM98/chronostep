/**
 * Installs the TypeScript resolution hook for the suites started with it (dates, insights, verdicts,
 * themes, capture), and pins the language their dates are read in (below).
 * Passed to node via `--import` so it runs before any test module is resolved.
 */
import { register } from "node:module";

register("./ts-resolve-hook.mjs", import.meta.url);

/*
 * Every suite started with this file reads dates in Italian, whatever the machine says.
 *
 * The application formats dates in the viewer's own locale (`toLocaleDateString(undefined, …)`),
 * and the assertions match what an Italian viewer reads: "non tiene il passo di luglio". Node takes
 * its default locale from the environment it was started in, so on a machine whose shell is not
 * Italian the same assertions met "July" and failed (seen 2026-12-25 on macOS with no LANG set).
 * A locale cannot be changed once the process is running, and setting it in the npm scripts would
 * need a different syntax per shell; defaulting the three formatting methods here does the same
 * thing on every platform. A call that names its locale is left alone.
 */
for (const method of ["toLocaleDateString", "toLocaleTimeString", "toLocaleString"]) {
  const original = Date.prototype[method];
  Date.prototype[method] = function (locales, options) {
    return original.call(this, locales ?? "it-IT", options);
  };
}
