/**
 * Impostazioni — how the app looks, how it counts the work, and where each choice is kept.
 *
 * How the app looks is kept in two places and the page says which: light or dark belongs to
 * the device, because it follows the light of the room; the theme belongs to the account, because
 * it is a taste. How the work is counted — after how long to chase somebody, how long a working day
 * is — is the account's too. Nothing about the account is said before the account has answered.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import AppShell from "../../components/AppShell";
import ThemeToggle from "../../components/ThemeToggle";
import Verdict from "../../components/Verdict";
import WorldPicker, { useWorldChoice } from "../../components/WorldPicker";
import { Button, ErrorNote, Field, TextInput } from "../../components/controls";
import { useAsyncAction } from "../../hooks/useAsyncAction";
import { useAuth } from "../../hooks/useAuth";
import { useSettings } from "../../hooks/useSettings";
import { useTheme } from "../../hooks/useTheme";
import { hoursText } from "../../lib/dates";
import { DEFAULT_REMIND_AFTER_DAYS } from "../../lib/facts";
import { readSettings } from "../../lib/verdicts";
import { DEFAULT_WORKDAY_MINUTES, parseWorkday } from "../../lib/worked";
import { WORLD_META, whereWorldIsKept, type WorldKept } from "../../lib/worlds";

/** How long a working day is: what every worked-out hour of the app is worked out from. */
const WorkdayField = () => {
  const { settings, isLoaded, loadError, save } = useSettings();
  const saving = useAsyncAction();
  const current = hoursText(settings.workdayMinutes ?? DEFAULT_WORKDAY_MINUTES);
  // Null until something is typed: what is shown then is what the account holds.
  const [typed, setTyped] = useState<string | null>(null);
  const [isRefused, setIsRefused] = useState(false);
  // While the account's own figure is not known, a figure saved here would be written over it unseen.
  const isUnknown = !isLoaded || loadError !== null;

  return (
    <form
      className="mt-6 flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (typed === null || typed === current || isUnknown || saving.pending) return;
        const minutes = parseWorkday(typed);
        setIsRefused(minutes === undefined);
        if (minutes === undefined) return;
        // An emptied field is saved as nothing, and nothing reads as the default day.
        const saved = await saving.run(
          () => save({ workdayMinutes: minutes }),
          "Non sono riuscito a salvare.",
        );
        if (saved) setTyped(null);
      }}
    >
      {saving.error ? <ErrorNote>{saving.error}</ErrorNote> : null}
      <Field
        label="Ore di una giornata"
        hint="Ricalcola anche i mesi passati."
        error={isRefused ? "Da 1 a 16 ore, a quarti d'ora: per esempio 7,5." : undefined}
      >
        {(props) => (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="w-20">
              <TextInput
                {...props}
                inputMode="decimal"
                value={typed ?? current}
                disabled={isUnknown || saving.pending}
                onChange={(event) => {
                  setTyped(event.target.value);
                  setIsRefused(false);
                }}
              />
            </div>
            <span className="font-prose text-base text-ink">ore</span>
            <Button
              type="submit"
              disabled={typed === null || typed === current || isUnknown}
              pending={saving.pending}
              pendingLabel="Salvo…"
            >
              Salva
            </Button>
          </div>
        )}
      </Field>
    </form>
  );
};

/** «Lavoro»: after how many working days of waiting Oggi says to chase, and how long a day is. */
const WorkSettings = () => {
  const { settings, isLoaded, loadError, save } = useSettings();
  const saving = useAsyncAction();
  const current = settings.remindAfterDays ?? DEFAULT_REMIND_AFTER_DAYS;
  // Null until something is typed: what is shown then is what the account holds.
  const [typed, setTyped] = useState<string | null>(null);
  const shown = typed ?? String(current);
  const days = /^\d+$/.test(shown) ? Number(shown) : 0;
  const canSaveDays = days >= 1 && days <= 30 && days !== current;
  // While the account's own figure is not known, a figure saved here would be written over it unseen.
  const isUnknown = !isLoaded || loadError !== null;

  return (
    <section data-cs="section" className="mt-10" aria-labelledby="lavoro">
      <div className="flex flex-wrap items-baseline gap-x-3 border-b border-line pb-2">
        <h2 id="lavoro" className="cs-label text-ink-muted">
          Lavoro
        </h2>
        <span className="cs-control text-tiny text-ink-muted">il tuo account</span>
      </div>
      <form
        className="mt-4 flex flex-col gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!canSaveDays || isUnknown || saving.pending) return;
          const saved = await saving.run(
            () => save({ remindAfterDays: days }),
            "Non sono riuscito a salvare.",
          );
          if (saved) setTyped(null);
        }}
      >
        {saving.error ? <ErrorNote>{saving.error}</ErrorNote> : null}
        <Field label="Sollecita dopo" hint="Da 1 a 30. Se la scadenza arriva prima, si sollecita da allora. Se hai scritto «Risentire il», solo da quella data.">
          {(props) => (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="w-20">
                <TextInput
                  {...props}
                  type="number"
                  min={1}
                  max={30}
                  step={1}
                  value={shown}
                  disabled={isUnknown || saving.pending}
                  onChange={(event) => setTyped(event.target.value)}
                />
              </div>
              <span className="font-prose text-base text-ink">giorni lavorativi di attesa</span>
              <Button
                type="submit"
                disabled={!canSaveDays || isUnknown}
                pending={saving.pending}
                pendingLabel="Salvo…"
              >
                Salva
              </Button>
            </div>
          )}
        </Field>
      </form>
      <WorkdayField />
    </section>
  );
};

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

            {canSave ? <WorkSettings /> : null}
          </>
        )}
      </main>
    </AppShell>
  );
};

export default SettingsPage;
