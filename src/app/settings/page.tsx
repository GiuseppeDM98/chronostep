/**
 * Impostazioni — how the app looks, and where each choice is kept.
 *
 * The two choices are kept in different places and the page says which: light or dark belongs to
 * the device, because it follows the light of the room; the theme belongs to the account, because
 * it is a taste. Nothing about the account is said before the account has answered.
 */
"use client";

import { useEffect, useRef } from "react";
import AppShell from "../../components/AppShell";
import ThemeToggle from "../../components/ThemeToggle";
import Verdict from "../../components/Verdict";
import WorldPicker, { useWorldChoice } from "../../components/WorldPicker";
import { ErrorNote } from "../../components/controls";
import { useAuth } from "../../hooks/useAuth";
import { useSettings } from "../../hooks/useSettings";
import { useTheme } from "../../hooks/useTheme";
import { readSettings } from "../../lib/verdicts";
import { WORLD_META, whereWorldIsKept, type WorldKept } from "../../lib/worlds";

const SettingsPage = () => {
  const { user } = useAuth();
  const { preference, resolved } = useTheme();
  const { settings, isLoaded, loadError, canSave, retry } = useSettings();
  const choice = useWorldChoice(user?.uid ?? null);

  const kept = whereWorldIsKept({
    saved: settings.world,
    onScreen: choice.world,
    canSave,
    saving: choice.pending,
  });
  // While a save is going its sentence is missing: without the room it had, the themes below would
  // move under the pointer that has just chosen one.
  const keptBefore = useRef<WorldKept>("unchosen");
  useEffect(() => {
    if (kept !== "saving") keptBefore.current = kept;
  }, [kept]);

  const verdict = readSettings({
    worldName: WORLD_META[choice.world].name,
    mode: resolved,
    followsSystem: preference === "system",
    kept,
    keptBefore: keptBefore.current,
    loadError: loadError !== null,
    isWorldKnown: settings.world !== undefined,
  });

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-4xl px-6 py-10">
        {loadError ? (
          <div className="mb-8">
            <ErrorNote onRetry={retry}>{loadError}</ErrorNote>
          </div>
        ) : null}

        {!isLoaded && !loadError ? (
          <p className="cs-control text-tiny uppercase tracking-wider text-ink-muted">Leggo i dati…</p>
        ) : (
          <>
            <Verdict verdict={verdict} />

            <section data-cs="section" className="mt-10" aria-labelledby="modalita">
              <div className="flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2">
                <h2 id="modalita" className="cs-label text-ink-muted">
                  Modalità
                </h2>
                <span className="cs-control text-tiny text-ink-muted">questo dispositivo</span>
              </div>
              <div className="mt-4 flex">
                <ThemeToggle labelled />
              </div>
            </section>

            <section data-cs="section" className="mt-10" aria-labelledby="tema">
              <div className="flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2">
                <h2 id="tema" className="cs-label text-ink-muted">
                  Tema
                </h2>
                <span className="cs-control text-tiny text-ink-muted">
                  {canSave ? "il tuo account" : "questo dispositivo"}
                </span>
              </div>
              <div className="mt-4">
                <WorldPicker choice={choice} labelledBy="tema" />
              </div>
            </section>
          </>
        )}
      </main>
    </AppShell>
  );
};

export default SettingsPage;
