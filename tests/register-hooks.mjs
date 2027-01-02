/**
 * Installs the TypeScript resolution hook for the suites started with it (dates, insights, verdicts,
 * themes, facts, worked, search, capture).
 * Passed to node via `--import` so it runs before any test module is resolved.
 */
import { register } from "node:module";

register("./ts-resolve-hook.mjs", import.meta.url);
