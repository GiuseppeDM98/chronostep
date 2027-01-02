/**
 * Capture verification.
 *
 * Run with: npm run test:capture
 *
 * The model's output is untrusted input, so most of what matters here is refusal: a plan naming a
 * task the caller does not own, a status that is not a status, a duration nobody could have worked,
 * a 31st of February. Each of those assertions was checked against a deliberately weakened copy of
 * the normalizer to prove it is not vacuous — the checks fail when the guard is taken out.
 *
 * The outline tests cover the resolver. `order` is scoped to siblings everywhere in this app, and a
 * resolver that got that wrong would produce steps that sort by title instead of by position.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { emptyLedger, settleRead } from "../src/lib/readLedger.ts";
import { sameFields } from "../src/lib/formState.ts";
import { createLostSaves, describeFailure, describeLostSave, lostSaveLabel, lostSavesOf } from "../src/lib/lostSaves.ts";
import {
  blankTitleCount,
  buildCaptureContext,
  changeKey,
  changePatch,
  changeStepKey,
  closedByCascade,
  closingSteps,
  emptyPlan,
  droppedSteps,
  isDayKey,
  futureLogCount,
  impossibleDurationCount,
  unreadableDateCount,
  logTimestamp,
  normalizeCapturePlan,
  outlineRows,
  planIsEmpty,
  planTotals,
  resolveOutline,
  selectedPlan,
  taskKey,
  taskStepKey,
  additionStepKey,
  logKey,
  stillAsShown,
  unwritableCount,
  writingOrder,
  type CaptureChangeDraft,
  type CapturePlan,
  type CaptureStepDraft,
} from "../src/lib/aiCapture.ts";
import {
  createAccessCache,
  readAccessAnswer,
  readIdentityReply,
  belongsTo,
  createPending,
  nextScreenEpoch,
  screenChangesHands,
} from "../src/lib/aiAccess.ts";
import {
  MAX_OTHER_LENGTH,
  clip,
  answeredCount,
  buildInterviewEntries,
  describeAnswer,
  formatInterviewForPrompt,
  readCaptureOutcome,
  readInterview,
  readQuestions,
  type CaptureQuestion,
} from "../src/lib/aiInterview.ts";
import {
  CAPTURE_JSON_SCHEMA,
  buildCapturePayload,
  buildCaptureSystemPrompt,
  buildCaptureUserMessage,
  serializeCaptureContext,
} from "../src/lib/aiPrompt.ts";
import { DeadlineError, describeRejection, readPlanReply, withDeadline } from "../src/lib/aiReply.ts";
import { instantDayKey } from "../src/lib/dates.ts";
import { ARCHIVE_UNREAD, readCapture } from "../src/lib/verdicts.ts";
import { stepsInTreeOrder } from "../src/lib/stepTree.ts";
import type { Step, Task } from "../src/lib/types.ts";
import type { Worked } from "../src/lib/worked.ts";

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, run: () => void) => {
  try {
    run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({
      name,
      ok: false,
      detail: (error as Error).message.split("\n").slice(0, 3).join(" "),
    });
  }
};

/** The same, for the few checks that have to wait for a promise. Awaited where it is called. */
const checkAsync = async (name: string, run: () => Promise<void>) => {
  try {
    await run();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({
      name,
      ok: false,
      detail: (error as Error).message.split("\n").slice(0, 3).join(" "),
    });
  }
};

// ── Fixtures ────────────────────────────────────────────────────────────────

const MINE: Task = {
  id: "task-mine",
  userId: "alice",
  title: "Preventivo Rossi",
  status: "in_progress",
  createdAt: "2026-08-01T09:00:00.000Z",
  updatedAt: "2026-08-01T09:00:00.000Z",
};

const OTHER: Task = { ...MINE, id: "task-other", userId: "bob", title: "Roba di Bob" };

const MY_STEP: Step = {
  id: "step-mine",
  userId: "alice",
  taskId: "task-mine",
  title: "Raccogliere i costi",
  status: "todo",
  order: 1,
  createdAt: "2026-08-01T09:00:00.000Z",
  updatedAt: "2026-08-01T09:00:00.000Z",
};

const OTHER_STEP: Step = { ...MY_STEP, id: "step-other", taskId: "task-other" };

/** The day the notes of this suite are read on. A Thursday. */
const TODAY = "2026-08-27";

/** Only `MINE` and its step are the caller's; `OTHER` is deliberately left out. */
const context = buildCaptureContext([MINE], [MY_STEP, OTHER_STEP]);

const step = (fields: Partial<CaptureStepDraft> = {}) => ({
  title: "Uno step",
  status: "todo",
  level: 0,
  ...fields,
});

// ── Ownership: the reason this module exists ────────────────────────────────

check("uno step da aggiungere a un task altrui viene scartato", () => {
  const plan = normalizeCapturePlan(
    { additions: [{ taskId: OTHER.id, steps: [step()] }] },
    context,
    TODAY,
  );
  assert.equal(plan.additions.length, 0);
});

check("uno step da aggiungere a un task proprio viene tenuto", () => {
  const plan = normalizeCapturePlan(
    { additions: [{ taskId: MINE.id, steps: [step()] }] },
    context,
    TODAY,
  );
  assert.equal(plan.additions.length, 1);
  assert.equal(plan.additions[0].taskId, MINE.id);
});

check("una nota su un task altrui viene scartata", () => {
  const plan = normalizeCapturePlan(
    { logs: [{ taskId: OTHER.id, message: "Due ore su questo" }] },
    context,
    TODAY,
  );
  assert.equal(plan.logs.length, 0);
});

check("una nota che punta a uno step di un altro task perde lo step, non la nota", () => {
  const plan = normalizeCapturePlan(
    { logs: [{ taskId: MINE.id, stepId: OTHER_STEP.id, message: "Fatto" }] },
    context,
    TODAY,
  );
  assert.equal(plan.logs.length, 1);
  assert.equal(plan.logs[0].stepId, undefined);
});

check("una nota che punta a uno step del proprio task lo conserva", () => {
  const plan = normalizeCapturePlan(
    { logs: [{ taskId: MINE.id, stepId: MY_STEP.id, message: "Fatto" }] },
    context,
    TODAY,
  );
  assert.equal(plan.logs[0].stepId, MY_STEP.id);
});

// ── Una nota può appartenere a un task che il piano sta creando ─────────────
//
// È il caso che ha fatto nascere `taskRef`: «ieri due ore sulla revisione del catalogo» parla di
// lavoro fatto su qualcosa che nel diario non c'è ancora. Pretendere che il task esistesse già
// buttava via quelle due ore proprio mentre l'utente stava provando a registrarle.

check("una nota può agganciarsi a un task proposto nello stesso piano", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [{ title: "Revisione del catalogo" }],
      logs: [{ newTaskIndex: 0, message: "Due ore di revisione", durationMinutes: 120 }],
    },
    context,
    TODAY,
  );
  assert.equal(plan.logs.length, 1);
  assert.equal(plan.logs[0].taskId, undefined);
  assert.equal(plan.logs[0].taskRef, plan.tasks[0].ref);
});

check("una nota che punta a un task proposto inesistente viene scartata", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Uno solo" }], logs: [{ newTaskIndex: 3, message: "Fatto" }] },
    context,
    TODAY,
  );
  assert.equal(plan.logs.length, 0);
});

check("una nota che punta a un task proposto senza titolo cade con lui", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [{ title: "   " }, { title: "Questo sì" }],
      logs: [{ newTaskIndex: 0, message: "Fatto sul primo" }],
    },
    context,
    TODAY,
  );
  assert.equal(plan.tasks.length, 1);
  assert.equal(
    plan.logs.length,
    0,
    "il riferimento non deve scivolare sul task che ha preso il suo posto",
  );
});

check("l'indice del modello non slitta quando un task viene scartato", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [{ title: "" }, { title: "Il secondo" }],
      logs: [{ newTaskIndex: 1, message: "Fatto sul secondo" }],
    },
    context,
    TODAY,
  );
  assert.equal(plan.tasks.length, 1);
  assert.equal(plan.logs.length, 1);
  assert.equal(plan.logs[0].taskRef, plan.tasks[0].ref, "deve puntare a «Il secondo»");
});

check("un taskId reale batte l'indice, se ci sono tutti e due", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [{ title: "Un task nuovo" }],
      logs: [{ taskId: MINE.id, newTaskIndex: 0, message: "Fatto" }],
    },
    context,
    TODAY,
  );
  assert.equal(plan.logs[0].taskId, MINE.id);
  assert.equal(plan.logs[0].taskRef, undefined);
});

check("escludere il task proposto porta via la nota che ci apparteneva", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [{ title: "Revisione del catalogo" }],
      logs: [{ newTaskIndex: 0, message: "Due ore", durationMinutes: 120 }],
    },
    context,
    TODAY,
  );
  const selected = selectedPlan(plan, new Set([taskKey(0)]));
  assert.equal(selected.tasks.length, 0);
  assert.equal(selected.logs.length, 0, "una nota senza il suo task non ha dove andare");
  assert.equal(planTotals(selected).minutes, 0);
});

check("escludere un ALTRO task non tocca la nota", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [{ title: "Primo" }, { title: "Secondo" }],
      logs: [{ newTaskIndex: 1, message: "Fatto sul secondo" }],
    },
    context,
    TODAY,
  );
  const selected = selectedPlan(plan, new Set([taskKey(0)]));
  assert.equal(selected.tasks.length, 1);
  assert.equal(selected.logs.length, 1);
  assert.equal(selected.logs[0].taskRef, selected.tasks[0].ref);
});

// ── Campi: tutto quello che non è del dominio viene rifiutato ───────────────

check("uno stato inventato diventa todo", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Un task", status: "urgentissimo" }] },
    context,
    TODAY,
  );
  assert.equal(plan.tasks[0].status, "todo");
});

check("una priorità inventata sparisce invece di essere scritta", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Un task", priority: "altissima" }] },
    context,
    TODAY,
  );
  assert.equal(plan.tasks[0].priority, undefined);
});

check("un task senza titolo non è un task", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "   " }, { title: "Questo sì" }] },
    context,
    TODAY,
  );
  assert.equal(plan.tasks.length, 1);
  assert.equal(plan.tasks[0].title, "Questo sì");
});

check("il 31 febbraio non è una scadenza", () => {
  assert.equal(isDayKey("2026-02-31"), false);
  assert.equal(isDayKey("2026-02-28"), true);
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Un task", dueDate: "2026-02-31" }] },
    context,
    TODAY,
  );
  assert.equal(plan.tasks[0].dueDate, undefined);
});

check("una scadenza in formato instant viene rifiutata, non reinterpretata", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Un task", dueDate: "2026-08-27T00:00:00.000Z" }] },
    context,
    TODAY,
  );
  assert.equal(plan.tasks[0].dueDate, undefined);
});

check("i tag si de-duplicano ignorando le maiuscole e si fermano a otto", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [
        {
          title: "Un task",
          tags: ["Rossi", "rossi", "a", "b", "c", "d", "e", "f", "g", "h", "i"],
        },
      ],
    },
    context,
    TODAY,
  );
  const tags = plan.tasks[0].tags;
  assert.equal(tags.filter((tag) => tag.toLowerCase() === "rossi").length, 1);
  assert.equal(tags[0], "Rossi");
  assert.ok(tags.length <= 8, `otto tag al massimo, non ${tags.length}`);
});

check("una durata impossibile non entra nel report", () => {
  const cases: Array<[unknown, number | undefined]> = [
    [0, undefined],
    [-30, undefined],
    [12 * 60 + 1, undefined],
    ["120", undefined],
    [120, 120],
    [90.4, 90],
  ];
  for (const [input, expected] of cases) {
    const plan = normalizeCapturePlan(
      { logs: [{ taskId: MINE.id, message: "Fatto", durationMinutes: input }] },
      context,
    TODAY,
  );
    assert.equal(
      plan.logs[0].durationMinutes,
      expected,
      `durationMinutes ${JSON.stringify(input)} → ${plan.logs[0].durationMinutes}`,
    );
  }
});

check("una risposta che non è un oggetto produce un piano vuoto, non un errore", () => {
  for (const raw of [null, undefined, "una frase", 42, []]) {
    const plan = normalizeCapturePlan(raw, context, TODAY);
    assert.equal(plan.tasks.length, 0);
    assert.equal(plan.additions.length, 0);
    assert.equal(plan.logs.length, 0);
  }
});

// ── Outline: order è per fratelli, mai globale ──────────────────────────────

check("un outline piatto numera i fratelli da uno", () => {
  const resolved = resolveOutline([step(), step(), step()]);
  assert.deepEqual(
    resolved.map((entry) => entry.order),
    [1, 2, 3],
  );
  assert.deepEqual(
    resolved.map((entry) => entry.parentIndex),
    [null, null, null],
  );
});

check("i figli ripartono da uno sotto il proprio genitore", () => {
  const resolved = resolveOutline([
    step({ title: "A" }),
    step({ title: "A.1", level: 1 }),
    step({ title: "A.2", level: 1 }),
    step({ title: "B" }),
    step({ title: "B.1", level: 1 }),
  ]);
  assert.deepEqual(
    resolved.map((entry) => entry.order),
    [1, 1, 2, 2, 1],
  );
  assert.deepEqual(
    resolved.map((entry) => entry.parentIndex),
    [null, 0, 0, null, 3],
  );
});

check("un livello che salta viene riportato a uno sotto il precedente", () => {
  const resolved = resolveOutline([step({ title: "A" }), step({ title: "B", level: 2 })]);
  assert.equal(resolved[1].draft.level, 1);
  assert.equal(resolved[1].parentIndex, 0);
});

check("un outline che comincia annidato viene riportato alla radice", () => {
  const resolved = resolveOutline([step({ title: "A", level: 2 })]);
  assert.equal(resolved[0].draft.level, 0);
  assert.equal(resolved[0].parentIndex, null);
});

check("gli step di primo livello partono da dove finiscono quelli esistenti", () => {
  const resolved = resolveOutline([step(), step({ level: 1 }), step()], 4);
  assert.deepEqual(
    resolved.map((entry) => entry.order),
    [4, 1, 5],
  );
});

check("la numerazione mostrata è quella della schermata task", () => {
  const rows = outlineRows([
    step({ title: "A" }),
    step({ title: "A.1", level: 1 }),
    step({ title: "A.1.1", level: 2 }),
    step({ title: "B" }),
  ]);
  assert.deepEqual(
    rows.map((row) => row.numbering),
    ["1", "1.1", "1.1.1", "2"],
  );
});

/** A plan with a three-level outline, an addition and a note carrying two hours. */
const planWithOutline = (): CapturePlan => ({
  summary: "",
  unclear: [],
  changes: [],
  additions: [
    {
      taskId: MINE.id,
      steps: [step({ title: "X" }), step({ title: "X.1", level: 1 })],
    },
  ],
  logs: [{ taskId: MINE.id, message: "Fatto", tags: [], durationMinutes: 120 }],
  tasks: [
    {
      title: "Nuovo",
      status: "todo",
      tags: [],
      steps: [
        step({ title: "A" }),
        step({ title: "A.1", level: 1 }),
        step({ title: "A.1.1", level: 2 }),
        step({ title: "B" }),
      ],
    },
  ],
});

// ── Il livello si decide una volta sola ─────────────────────────────────────
//
// Queste verifiche coprono il bug trovato dalla revisione: la schermata disegnava l'annidamento con
// il livello CORRETTO da resolveOutline, mentre l'esclusione ragionava sul livello GREZZO. Con un
// outline che saltava un livello i due non erano d'accordo, e togliere la spunta a un genitore
// lasciava passare il figlio — che veniva poi riscritto sotto un altro step.

check("un outline che parte annidato viene appiattito già in normalizzazione", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Un task", steps: [step({ title: "A", level: 1 }), step({ title: "B", level: 1 })] }] },
    context,
    TODAY,
  );
  assert.deepEqual(
    plan.tasks[0].steps.map((entry) => entry.level),
    [0, 1],
  );
});

check("un salto di livello viene chiuso in normalizzazione, non solo alla scrittura", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [
        {
          title: "Un task",
          steps: [step({ title: "A" }), step({ title: "B", level: 2 }), step({ title: "C", level: 2 })],
        },
      ],
    },
    context,
    TODAY,
  );
  assert.deepEqual(
    plan.tasks[0].steps.map((entry) => entry.level),
    [0, 1, 2],
  );
});

check("uno step senza titolo non approfondisce l'outline che lo segue", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [
        {
          title: "Un task",
          steps: [step({ title: "A" }), step({ title: "  " }), step({ title: "C", level: 2 })],
        },
      ],
    },
    context,
    TODAY,
  );
  assert.deepEqual(
    plan.tasks[0].steps.map((entry) => `${entry.title}@${entry.level}`),
    ["A@0", "C@1"],
  );
});

check("il livello disegnato e il livello scritto sono lo stesso livello", () => {
  const plan = normalizeCapturePlan(
    {
      tasks: [
        {
          title: "Un task",
          steps: [
            step({ title: "A", level: 2 }),
            step({ title: "B", level: 2 }),
            step({ title: "C", level: 0 }),
            step({ title: "D", level: 2 }),
          ],
        },
      ],
    },
    context,
    TODAY,
  );
  const steps = plan.tasks[0].steps;
  const rows = outlineRows(steps);
  const resolved = resolveOutline(steps);
  for (let index = 0; index < steps.length; index += 1) {
    assert.equal(rows[index].level, steps[index].level, `riga ${index}: disegno`);
    assert.equal(resolved[index].draft.level, steps[index].level, `riga ${index}: scrittura`);
  }
});

check("dopo la normalizzazione, escludere un genitore porta via il figlio anche con i salti", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Un task", steps: [step({ title: "A", level: 1 }), step({ title: "B", level: 1 })] }] },
    context,
    TODAY,
  );
  const selected = selectedPlan(plan, new Set([taskStepKey(0, 0)]));
  assert.deepEqual(selected.tasks[0].steps.map((entry) => entry.title), []);
});

check("droppedSteps segna come esclusi anche i discendenti, per la schermata", () => {
  const steps = [
    step({ title: "A" }),
    step({ title: "A.1", level: 1 }),
    step({ title: "A.1.1", level: 2 }),
    step({ title: "B" }),
  ];
  assert.deepEqual(
    droppedSteps(steps, (index) => index === 0),
    [true, true, true, false],
  );
  assert.deepEqual(
    droppedSteps(steps, (index) => index === 1),
    [false, true, true, false],
  );
  assert.deepEqual(
    droppedSteps(steps, () => false),
    [false, false, false, false],
  );
});

check("droppedSteps e selectedPlan danno la stessa risposta", () => {
  const plan = planWithOutline();
  const excluded = new Set([taskStepKey(0, 1)]);
  const flags = droppedSteps(plan.tasks[0].steps, (index) =>
    excluded.has(taskStepKey(0, index)),
  );
  const kept = selectedPlan(plan, excluded).tasks[0].steps.map((entry) => entry.title);
  const kepByFlags = plan.tasks[0].steps
    .filter((_, index) => !flags[index])
    .map((entry) => entry.title);
  assert.deepEqual(kept, kepByFlags);
});

// ── Un titolo svuotato a mano si ferma prima delle regole Firestore ─────────

check("un titolo svuotato nella revisione viene contato prima della scrittura", () => {
  const plan = planWithOutline();
  assert.equal(blankTitleCount(plan), 0);

  plan.tasks[0].title = "   ";
  assert.equal(blankTitleCount(plan), 1);

  plan.tasks[0].steps[0].title = "";
  plan.additions[0].steps[0].title = " ";
  assert.equal(blankTitleCount(plan), 3);
});

check("una riga svuotata ma esclusa non blocca più niente", () => {
  const plan = planWithOutline();
  plan.tasks[0].title = "";
  assert.equal(blankTitleCount(selectedPlan(plan, new Set([taskKey(0)]))), 0);
});

// ── Selezione: togliere un genitore toglie i figli ──────────────────────────

check("escludere uno step porta via anche quello che ci sta sotto", () => {
  const selected = selectedPlan(planWithOutline(), new Set([taskStepKey(0, 1)]));
  assert.deepEqual(
    selected.tasks[0].steps.map((entry) => entry.title),
    ["A", "B"],
  );
});

check("escludere un task lo toglie del tutto", () => {
  const selected = selectedPlan(planWithOutline(), new Set([taskKey(0)]));
  assert.equal(selected.tasks.length, 0);
  assert.equal(selected.additions.length, 1, "gli altri gruppi restano");
});

check("un gruppo di step svuotato non viene scritto", () => {
  const selected = selectedPlan(
    planWithOutline(),
    new Set([additionStepKey(0, 0), additionStepKey(0, 1)]),
  );
  assert.equal(selected.additions.length, 0);
});

check("i minuti del piano sono quelli delle note incluse", () => {
  assert.equal(planTotals(planWithOutline()).minutes, 120);
  assert.equal(planTotals(selectedPlan(planWithOutline(), new Set([logKey(0)]))).minutes, 0);
});

check("una nota di un giorno che non è arrivato tiene fermo il bottone", () => {
  const dated = (dayKey?: string) => {
    const plan = planWithOutline();
    plan.logs[0].dayKey = dayKey;
    return plan;
  };
  assert.equal(futureLogCount(dated("2026-08-28"), "2026-08-27"), 1);
  for (const day of ["2026-08-27", "2026-08-26", undefined]) assert.equal(futureLogCount(dated(day), "2026-08-27"), 0, day);
  // Unticked, it is not going to be written.
  assert.equal(futureLogCount(selectedPlan(dated("2026-08-28"), new Set([logKey(0)])), "2026-08-27"), 0);
  // Both screens ask `canWrite`, which names every reason; and the write asks again by itself.
  const parts = readFileSync(new URL("../src/components/CaptureParts.tsx", import.meta.url), "utf8");
  const asks = parts.slice(parts.indexOf("export const canWrite"), parts.indexOf("export const WhatHolds"));
  for (const count of ["blankTitles", "unwritableCount", "futureLogCount", "unreadableDateCount", "impossibleDurationCount"])
    assert.ok(asks.includes(`flow.${count} === 0`), count);
  assert.ok(asks.includes("!planIsEmpty(flow.selected)"));
  assert.ok(readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8").includes("disabled={read.pending || !canWrite(flow)}"));
  const box = readFileSync(new URL("../src/components/CaptureBox.tsx", import.meta.url), "utf8");
  assert.ok(box.includes("const isWritable = canWrite(flow);") && box.includes("disabled={read.pending || !isWritable}"));
  const hook = readFileSync(new URL("../src/hooks/useCapture.ts", import.meta.url), "utf8");
  const write = hook.slice(hook.indexOf("const handleWrite"));
  const holds = write.indexOf("if (blankTitles + unwritable + futureLogs + unreadableDates + impossibleDurations > 0) return;");
  assert.ok(holds > 0 && holds < write.indexOf("applyCapturePlan("));
});

check("un anno di due cifre, o di cinque, tiene fermo il bottone: note, scadenze dei task e degli step", () => {
  const places: ((plan: CapturePlan, day?: string) => void)[] = [
    (plan, day) => (plan.logs[0].dayKey = day),
    (plan, day) => (plan.tasks[0].dueDate = day),
    (plan, day) => (plan.tasks[0].steps[0].dueDate = day),
    (plan, day) => (plan.additions[0].steps[0].dueDate = day),
  ];
  places.forEach((set, place) => {
    const count = (day?: string) => {
      const plan = planWithOutline();
      set(plan, day);
      return unreadableDateCount(plan);
    };
    for (const day of ["0026-01-05", "20266-01-05"]) assert.equal(count(day), 1, `${place} ${day}`);
    for (const day of ["2026-01-05", "2031-01-05", undefined]) assert.equal(count(day), 0, `${place} ${day}`);
  });
  // Unticked, it is not going to be written.
  const left = planWithOutline();
  left.logs[0].dayKey = "0026-01-05";
  assert.equal(unreadableDateCount(selectedPlan(left, new Set([logKey(0)]))), 0);
  // One sentence for one date: of a year that cannot be meant nobody says that it has not come.
  const plan = planWithOutline();
  plan.logs[0].dayKey = "20270-01-05";
  assert.equal(futureLogCount(plan, "2026-08-27"), 0);
});

check("una durata impossibile tiene fermo il bottone, e ogni fermo dice il perché", () => {
  const count = (minutes?: number) => {
    const plan = planWithOutline();
    plan.logs[0].durationMinutes = minutes;
    return impossibleDurationCount(plan);
  };
  for (const minutes of [-30, 0, 721, 5000]) assert.equal(count(minutes), 1, String(minutes));
  for (const minutes of [1, 90, 720, undefined]) assert.equal(count(minutes), 0, String(minutes));
  const parts = readFileSync(new URL("../src/components/CaptureParts.tsx", import.meta.url), "utf8");
  const says = parts.slice(parts.indexOf("export const WhatHolds"), parts.indexOf("export const GivenAnswers"));
  for (const held of ["blankTitles", "unwritableCount", "futureLogCount", "unreadableDateCount", "impossibleDurationCount"])
    assert.match(says, new RegExp(`\\[\\s*flow\\.${held},\\s*"`), held);
  assert.match(says, /count > 0 \? \(\s*<p key=\{index\} role="status"/);
  for (const screen of ["app/capture/page.tsx", "components/CaptureBox.tsx"])
    assert.ok(readFileSync(new URL(`../src/${screen}`, import.meta.url), "utf8").includes("<WhatHolds flow={flow}"), screen);
});

// ── Istanti: una nota di ieri resta di ieri ─────────────────────────────────

check("una nota datata finisce nel giorno locale che porta scritto", () => {
  for (const dayKey of ["2026-01-01", "2026-03-29", "2026-08-27", "2026-10-25", "2026-12-31"]) {
    const iso = logTimestamp(dayKey, new Date());
    assert.equal(instantDayKey(iso), dayKey, `${dayKey} → ${iso}`);
  }
});

check("una nota senza data è di adesso", () => {
  const now = new Date(2026, 7, 27, 23, 40, 0);
  assert.equal(instantDayKey(logTimestamp(undefined, now)), "2026-08-27");
});

// ── Verdetto ────────────────────────────────────────────────────────────────

check("un account non abilitato lo sa prima di scrivere una parola", () => {
  const verdict = readCapture({ access: "not-allowed" });
  assert.equal(verdict.isSparse, true, "la schermata deve offrire spiegazione, non un campo");
  const prose = verdict.detail.map((run) => run.text).join("");
  assert.match(prose, /credenziali/, "va detto PERCHÉ, non solo che non si può");
});

check("il divieto batte tutto il resto, anche una proposta già pronta", () => {
  const verdict = readCapture({ access: "not-allowed", selected: planWithOutline() });
  assert.equal(verdict.headline, "Questo account non può usare l'AI.");
});

check("una chiave mancante è una configurazione, non un divieto", () => {
  const verdict = readCapture({ access: "not-configured" });
  assert.notEqual(verdict.headline, readCapture({ access: "not-allowed" }).headline);
  assert.equal(verdict.isSparse, true);
});

check("senza indicazione di accesso la schermata si comporta come prima", () => {
  assert.equal(readCapture({}).headline, readCapture({ access: "allowed" }).headline);
});

check("una scrittura parziale lo dice prima di dire cosa è andato bene", () => {
  const verdict = readCapture({
    written: { changed: 0, createdTasks: 2, createdSteps: 3, createdLogs: 0, failures: ["Uno step è saltato."] },
  });
  assert.equal(verdict.sentiment, "bad");
});

check("una scrittura riuscita non finge di essere un problema", () => {
  const verdict = readCapture({
    written: { changed: 0, createdTasks: 2, createdSteps: 3, createdLogs: 1, failures: [] },
  });
  assert.equal(verdict.sentiment, "good");
});

check("un piano con delle ore le nomina, perché contano nel report", () => {
  const verdict = readCapture({ selected: planWithOutline() });
  const prose = verdict.detail.map((run) => run.text).join("");
  assert.match(prose, /2h/);
  assert.ok(
    verdict.detail.some((run) => run.kind === "figure" && run.sentiment === "warn"),
    "le ore vanno segnalate, non solo scritte",
  );
  // To the quarter hour, like everywhere: the field of the review keeps the minutes as they are.
  const odd = planWithOutline();
  odd.logs[0].durationMinutes = 72;
  assert.match(readCapture({ selected: odd }).detail.map((run) => run.text).join(""), /Le note portano 1h 15m di lavoro/);
});

check("un piano svuotato dice che non c'è niente da scrivere", () => {
  const empty = selectedPlan(planWithOutline(), new Set([taskKey(0), additionStepKey(0, 0), logKey(0)]));
  const verdict = readCapture({ selected: empty });
  assert.equal(verdict.isSparse, true);
});

check("ogni titolo è una frase che finisce con un punto", () => {
  const samples = [
    readCapture({}),
    readCapture({ selected: planWithOutline() }),
    readCapture({ written: { changed: 0, createdTasks: 1, createdSteps: 0, createdLogs: 0, failures: [] } }),
    readCapture({ written: { changed: 0, createdTasks: 0, createdSteps: 0, createdLogs: 0, failures: ["No."] } }),
    readCapture({ questions: 1 }),
    readCapture({ questions: 4 }),
  ];
  for (const verdict of samples) {
    assert.ok(verdict.headline.endsWith("."), `"${verdict.headline}" non finisce con un punto`);
    assert.ok(verdict.headline.length < 70, `"${verdict.headline}" è troppo lungo per un titolo`);
  }
});

// ── What comes back from the API ────────────────────────────────────────────
//
// No call is made here: a reply is a stop reason and some blocks, and these are built by hand.

const textReply = (stop_reason: string | null, text: string) => ({
  stop_reason,
  content: [{ type: "text", text }],
});

check("una risposta finita diventa il piano che porta", () => {
  const reading = readPlanReply(textReply("end_turn", '{"summary":"ornitorinco","tasks":[]}'));
  assert.deepEqual(reading, { plan: { summary: "ornitorinco", tasks: [] } });
});

check("un blocco vuoto in coda non nasconde la risposta", () => {
  const reading = readPlanReply({
    stop_reason: "end_turn",
    content: [
      { type: "text", text: '{"summary":"fenicottero"}' },
      { type: "text", text: "  " },
    ],
  });
  assert.deepEqual(reading, { plan: { summary: "fenicottero" } });
});

check("fra più blocchi di testo vale l'ultimo", () => {
  const reading = readPlanReply({
    stop_reason: "end_turn",
    content: [
      { type: "text", text: '{"summary":"prima"}' },
      { type: "thinking" },
      { type: "text", text: '{"summary":"fenicottero"}' },
    ],
  });
  assert.deepEqual(reading, { plan: { summary: "fenicottero" } });
});

check("una risposta che non ha rispettato lo schema non viene letta, anche se è JSON valido", () => {
  const reading = readPlanReply(textReply("schema_enforcement_failed", '{"summary":"a metà"}'));
  assert.ok("error" in reading, "un piano a metà non deve arrivare alla schermata");
  assert.equal(reading.status, 502);
  assert.match(reading.error, /forma attesa/);
});

check("una risposta tagliata o rifiutata non viene letta", () => {
  const sentences: Record<string, RegExp> = {
    max_tokens: /un pezzo per volta/,
    refusal: /rifiutato/,
  };
  for (const [stop, sentence] of Object.entries(sentences)) {
    const reading = readPlanReply(textReply(stop, '{"summary":"a metà"}'));
    assert.ok("error" in reading, `${stop} non deve produrre un piano`);
    assert.match(reading.error, sentence, `${stop} deve dire la sua frase`);
  }
});

check("un motivo di stop sconosciuto non viene scambiato per una risposta finita", () => {
  const reading = readPlanReply(textReply("un_motivo_di_domani", '{"summary":"a metà"}'));
  assert.ok("error" in reading);
});

check("una risposta senza testo o con testo illeggibile dice quale delle due", () => {
  const empty = readPlanReply({ stop_reason: "end_turn", content: [{ type: "thinking" }] });
  const broken = readPlanReply(textReply("end_turn", '{"summary":'));
  assert.ok("error" in empty && "error" in broken);
  assert.notEqual(empty.error, broken.error);
});

check("il credito esaurito ha la sua frase, e un altro 400 no", () => {
  const exhausted =
    '400 {"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}';
  const malformed =
    '400 {"type":"error","error":{"type":"invalid_request_error","message":"max_tokens: Field required"}}';
  assert.match(describeRejection({ status: 400, message: exhausted }), /credito .* esaurito/);
  assert.doesNotMatch(describeRejection({ status: 400, message: malformed }), /esaurito/);
  // The same words under another status are another problem.
  assert.doesNotMatch(describeRejection({ status: 500, message: exhausted }), /esaurito/);
});

check("un 400 qualunque manda a guardare l'account, non solo un numero", () => {
  const sentence = describeRejection({ status: 400, message: "400 qualcosa" });
  assert.match(sentence, /400/);
  assert.match(sentence, /limite di spesa/);
});

check("un problema di fatturazione si riconosce dallo stato o dal tipo", () => {
  assert.match(describeRejection({ status: 402, message: "402" }), /fatturazione/);
  assert.match(
    describeRejection({ status: 403, type: "billing_error", message: "403" }),
    /fatturazione/,
  );
});

check("il tetto di spesa del mese non promette che fra un minuto passi", () => {
  const cap = describeRejection({
    status: 429,
    type: "rate_limit_error",
    code: "enforced_spend_limit_reached",
    message: "429",
  });
  const busy = describeRejection({ status: 429, type: "rate_limit_error", message: "429" });
  assert.match(cap, /tetto di spesa/);
  assert.doesNotMatch(cap, /minuto/);
  assert.match(busy, /fra un minuto/);
});

check("un guasto dal lato di Claude porta il suo numero e invita a riprovare", () => {
  for (const status of [500, 529]) {
    const sentence = describeRejection({ status, message: String(status) });
    assert.match(sentence, new RegExp(String(status)));
    assert.match(sentence, /Riprova/);
  }
});

check("uno stato senza frase sua porta almeno il suo numero", () => {
  assert.match(describeRejection({ status: 404, message: "404" }), /404/);
});

// ── The store's write guard ─────────────────────────────────────────────────
//
// Read from the source, because nothing in this suite can mount a React hook and the repository has
// no browser suite. From 2026-08-27 to 2026-12-25 `ensureCanWrite` called itself where it meant
// `ensureUserId`: every write in the app — a new task, a step ticked off, a proposal confirmed —
// ended in "Maximum call stack size exceeded", and no test noticed because no test wrote through
// the store. This holds the one line; it does not replace driving a real write in a browser.

check("la guardia delle scritture chiede l'utente, non se stessa", () => {
  const source = readFileSync(new URL("../src/hooks/useTaskStore.tsx", import.meta.url), "utf8");
  const start = source.indexOf("const ensureCanWrite = useCallback(");
  assert.ok(start >= 0, "ensureCanWrite non c'è più: questa verifica va riscritta, non tolta");
  const body = source.slice(start, source.indexOf("}, [", start));
  assert.match(body, /ensureUserId\(\)/);
  assert.doesNotMatch(body.replace("const ensureCanWrite", ""), /ensureCanWrite\(/);
});

// ── The route's one clock ───────────────────────────────────────────────────
// Awaited at top level, after the synchronous checks: `check` does not take promises.

const deadlineOutcome = await (async () => {
  let aborted = false;
  const started = Date.now();
  const slow = await withDeadline(
    (signal) =>
      new Promise<string>((resolve) => {
        signal.addEventListener("abort", () => {
          aborted = true;
        });
        setTimeout(() => resolve("tardi"), 400);
      }),
    40,
  ).catch((error: unknown) => error);
  const elapsed = Date.now() - started;
  const quick = await withDeadline(async () => "fenicottero", 1000);
  const failing = await withDeadline(async () => {
    throw new Error("ornitorinco");
  }, 1000).catch((error: unknown) => error);
  // A `work` that rejects from inside the abort listener: the hardest case for the race. The
  // deadline has to be what the caller sees.
  const cancelled = await withDeadline(
    (signal) =>
      new Promise<string>((_, reject) => {
        signal.addEventListener("abort", () => reject(new Error("annullata")));
      }),
    40,
  ).catch((error: unknown) => error);
  return { slow, aborted, elapsed, quick, failing, cancelled };
})();

check("un lavoro più lento della scadenza viene lasciato, e la richiesta annullata", () => {
  assert.ok(deadlineOutcome.slow instanceof DeadlineError);
  assert.equal(deadlineOutcome.aborted, true);
  assert.ok(deadlineOutcome.elapsed < 300, `ha aspettato ${deadlineOutcome.elapsed} ms`);
});

check("alla scadenza si vede la scadenza, non l'errore della richiesta annullata", () => {
  assert.ok(deadlineOutcome.cancelled instanceof DeadlineError);
});

check("un lavoro che finisce in tempo passa com'è, risultato o errore", () => {
  assert.equal(deadlineOutcome.quick, "fenicottero");
  assert.equal((deadlineOutcome.failing as Error).message, "ornitorinco");
});

// ── The questions before the proposal ───────────────────────────────────────
//
// Invented on purpose: an archive being moved downstairs. What is under test is what the screen and
// the route do with questions, not whether these are good ones.

const rawQuestion = (text: string, options: unknown[], extra: Record<string, unknown> = {}) => ({
  text,
  why: "Cambia la scadenza del task.",
  multiple: false,
  options,
  ...extra,
});

check("una domanda senza almeno due risposte pronte viene lasciata fuori, le altre restano", () => {
  const questions = readQuestions([
    rawQuestion("Entro quando va finito il trasloco?", ["Entro il 30", "Non c'è una data"]),
    rawQuestion("Chi rimonta gli scaffali?", ["Solo io"]),
    rawQuestion("", ["Sì", "No"]),
    "non una domanda",
  ]);
  assert.deepEqual(
    questions.map((question) => question.text),
    ["Entro quando va finito il trasloco?"],
  );
});

check("le domande sono al più quattro, e le risposte pronte al più quattro", () => {
  const many = Array.from({ length: 6 }, (_, index) =>
    rawQuestion(`Domanda ${index + 1}?`, ["a", "b", "c", "d", "e", "f"]),
  );
  const questions = readQuestions(many);
  assert.equal(questions.length, 4);
  assert.deepEqual(questions[0].options, ["a", "b", "c", "d"]);
});

check("«Altro» e «Non so» fra le risposte pronte spariscono: li offre già la schermata", () => {
  const [question] = readQuestions([
    rawQuestion("Quanto è urgente?", ["Molto", "Poco", "Altro", "non so", "Non lo so.", "Altro…", "Altro (specificare)", "Altro:", "Altro, specificare", "Non saprei", "Poco"]),
  ]);
  assert.deepEqual(question.options, ["Molto", "Poco"]);
});

check("una risposta vera che comincia come «Non so» o «Altro» resta, e la domanda con lei", () => {
  const questions = readQuestions([
    rawQuestion("I lavori sono già iniziati?", ["Sì", "Non sono ancora iniziati"]),
    rawQuestion("Chi fornisce gli scaffali?", ["Altro fornitore", "Non solo uno", "Altrove li ho già"]),
    rawQuestion("Quale sede?", ["La stessa", "Altra"]),
    rawQuestion("Chi lo fornisce?", ["Rossi", "Altro (un fornitore nuovo)"]),
  ]);
  // A parenthesis that says something is an answer, not the screen's way out.
  assert.deepEqual(questions[3]?.options, ["Rossi", "Altro (un fornitore nuovo)"]);
  assert.deepEqual(questions[2]?.options, ["La stessa", "Altra"]);
  assert.deepEqual(questions[0]?.options, ["Sì", "Non sono ancora iniziati"]);
  assert.deepEqual(questions[1]?.options, ["Altro fornitore", "Non solo uno", "Altrove li ho già"]);
});

check("la stessa domanda fatta due volte si mostra una volta", () => {
  const questions = readQuestions([
    rawQuestion("Entro quando?", ["Entro il 30", "Senza data"]),
    rawQuestion("entro quando?", ["Presto", "Tardi"]),
  ]);
  assert.equal(questions.length, 1);
  assert.deepEqual(questions[0].options, ["Entro il 30", "Senza data"]);
});

check("un taglio non lascia mezzo carattere", () => {
  assert.equal(clip("ab😀", 3), "ab");
  assert.equal(clip("ab😀", 4), "ab😀");
  assert.equal(clip("abc", 2), "ab");
  const long = `${"x".repeat(MAX_OTHER_LENGTH - 1)}😀`;
  const described = describeAnswer(
    { text: "?", why: "", multiple: false, options: ["a", "b"] },
    { choices: [], other: long },
  );
  assert.equal(described, "x".repeat(MAX_OTHER_LENGTH - 1));
});

check("una risposta con domande è un giro di domande, e porta ciò che il modello ha capito", () => {
  const outcome = readCaptureOutcome(
    {
      summary: "Un trasloco dell'archivio, con una data da fissare.",
      tasks: [],
      questions: [rawQuestion("Entro quando?", ["Entro il 30", "Senza data"])],
    },
    false,
  );
  assert.equal(outcome.kind, "questions");
  if (outcome.kind !== "questions") return;
  assert.equal(outcome.note, "Un trasloco dell'archivio, con una data da fissare.");
  assert.equal(outcome.questions.length, 1);
});

const aTask = { ref: "t1", title: "Trasloco dell'archivio" };

check("dopo le risposte non c'è un secondo giro, qualunque cosa torni", () => {
  const reply = { summary: "…", tasks: [aTask], questions: [rawQuestion("Ancora?", ["Sì", "No"])] };
  const outcome = readCaptureOutcome(reply, true);
  assert.equal(outcome.kind, "plan");
  if (outcome.kind === "plan") assert.equal(outcome.plan, reply);
});

check("senza domande la risposta è un piano, anche vuoto", () => {
  assert.equal(readCaptureOutcome({ tasks: [], questions: [] }, false).kind, "plan");
  assert.equal(readCaptureOutcome({ tasks: [] }, false).kind, "plan");
  assert.equal(readCaptureOutcome({ tasks: [], questions: [] }, true).kind, "plan");
  assert.equal(readCaptureOutcome(null, false).kind, "plan");
});

check("domande che non si possono mostrare, e nessuna proposta: non è un piano vuoto", () => {
  // One option only: the question is dropped, and the model proposed nothing because it was asking.
  const lonely = { tasks: [], additions: [], logs: [], questions: [rawQuestion("Sola?", ["Una"])] };
  assert.equal(readCaptureOutcome(lonely, false).kind, "unusable");
  // The second round asking again instead of proposing.
  const again = { tasks: [], additions: [], logs: [], questions: [rawQuestion("Ancora?", ["Sì", "No"])] };
  assert.equal(readCaptureOutcome(again, true).kind, "unusable");
});

check("domande illeggibili accanto a una proposta: vale la proposta", () => {
  const reply = { tasks: [aTask], questions: [rawQuestion("Sola?", ["Una"])] };
  assert.equal(readCaptureOutcome(reply, false).kind, "plan");
  const withLog = { tasks: [], logs: [{ note: "Due ore" }], questions: [rawQuestion("Sola?", ["Una"])] };
  assert.equal(readCaptureOutcome(withLog, false).kind, "plan");
});

const SINGLE: CaptureQuestion = {
  text: "Entro quando va finito il trasloco?",
  why: "",
  multiple: false,
  options: ["Entro il 30", "Entro gennaio", "Non c'è una data"],
};
const MULTIPLE: CaptureQuestion = { ...SINGLE, text: "Che cosa va spostato?", multiple: true };

check("una risposta è fatta delle scelte e di ciò che si è scritto, in quest'ordine", () => {
  assert.equal(describeAnswer(SINGLE, { choices: [1], other: "" }), "Entro gennaio");
  assert.equal(describeAnswer(MULTIPLE, { choices: [0, 2], other: "" }), "Entro il 30; Non c'è una data");
  assert.equal(describeAnswer(SINGLE, { choices: [], other: "  il 4 gennaio  " }), "il 4 gennaio");
  assert.equal(
    describeAnswer(MULTIPLE, { choices: [0], other: "anche il faldone blu" }),
    "Entro il 30; Altro: anche il faldone blu",
  );
});

check("una domanda a scelta singola non può portare due scelte", () => {
  assert.equal(describeAnswer(SINGLE, { choices: [0, 2], other: "" }), "Entro il 30");
});

check("una domanda lasciata stare resta senza risposta, e una scelta che non esiste non conta", () => {
  assert.equal(describeAnswer(SINGLE, { choices: [], other: "   " }), null);
  assert.equal(describeAnswer(SINGLE, { choices: [7, -1], other: "" }), null);
});

check("una risposta scritta non supera la sua lunghezza", () => {
  const answer = describeAnswer(SINGLE, { choices: [], other: "x".repeat(MAX_OTHER_LENGTH + 50) });
  assert.equal(answer?.length, MAX_OTHER_LENGTH);
});

check("tornano indietro tutte le domande fatte, risposte o no", () => {
  const entries = buildInterviewEntries(
    [SINGLE, MULTIPLE],
    [{ choices: [0], other: "" }],
  );
  assert.deepEqual(entries, [
    { question: SINGLE.text, answer: "Entro il 30" },
    { question: MULTIPLE.text, answer: null },
  ]);
  assert.equal(answeredCount(entries), 1);
});

check("la richiesta senza colloquio è il primo giro", () => {
  assert.deepEqual(readInterview(undefined), []);
  assert.deepEqual(readInterview(null), []);
});

check("un colloquio che non ha la forma giusta viene rifiutato, non riparato", () => {
  const tooMany = Array.from({ length: 5 }, () => ({ question: "Entro quando?", answer: null }));
  assert.equal(typeof readInterview(tooMany), "string");
  assert.equal(typeof readInterview([]), "string");
  assert.equal(typeof readInterview("entro il 30"), "string");
  assert.equal(typeof readInterview([{ question: 12, answer: null }]), "string");
  assert.equal(typeof readInterview([{ question: "x".repeat(301), answer: null }]), "string");
  assert.equal(typeof readInterview([{ question: "Entro quando?", answer: 30 }]), "string");
  assert.equal(typeof readInterview([{ question: "Entro quando?", answer: "x".repeat(2000) }]), "string");
});

check("una risposta vuota è una domanda non risposta", () => {
  assert.deepEqual(
    readInterview([
      { question: " Entro quando? ", answer: "  " },
      { question: "Chi rimonta?", answer: null },
      { question: "Quanto è urgente?", answer: " Molto " },
    ]),
    [
      { question: "Entro quando?", answer: null },
      { question: "Chi rimonta?", answer: null },
      { question: "Quanto è urgente?", answer: "Molto" },
    ],
  );
});

check("al modello le risposte arrivano dopo le note, e una mancante è detta mancante", () => {
  const formatted = formatInterviewForPrompt([
    { question: "Entro quando?", answer: "Entro il 30" },
    { question: "Chi rimonta?", answer: null },
  ]);
  assert.match(formatted, /- Entro quando\? → Entro il 30/);
  assert.match(formatted, /- Chi rimonta\? → \(non risposta\)/);
  assert.equal(formatInterviewForPrompt([]), "");

  const context = { tasks: [], tags: [], closed: [] };
  const first = buildCaptureUserMessage("Il 28 traslocano l'archivio.", context);
  const second = buildCaptureUserMessage("Il 28 traslocano l'archivio.", context, [
    { question: "Entro quando?", answer: "Entro il 30" },
  ]);
  assert.ok(!first.includes("DOMANDE GIÀ FATTE"));
  assert.ok(second.startsWith(first), "le note e l'archivio restano quelli del primo giro");
  assert.ok(second.indexOf("DOMANDE GIÀ FATTE") > second.indexOf("Il 28 traslocano"));
});

check("al secondo giro il modello non è più invitato a chiedere", () => {
  const first = buildCaptureSystemPrompt("2026-12-25");
  const second = buildCaptureSystemPrompt("2026-12-25", true);
  assert.match(first, /If you ask: fill `questions`/);
  assert.ok(!second.includes("If you ask: fill `questions`"));
  assert.match(second, /`questions` must be empty/);
  assert.match(second, /2026-12-25/);
});

check("le regole su date e priorità sono nel prompt, in tutti e due i giri", () => {
  // What the model does with them only a real call can show; that they are still written is this.
  for (const prompt of [
    buildCaptureSystemPrompt("2026-12-25"),
    buildCaptureSystemPrompt("2026-12-25", true),
  ]) {
    assert.match(prompt, /is the next such day from today on when it is about something to do/);
    assert.match(prompt, /the most recent such day, today included, when it is about work already done/);
    assert.match(prompt, /is still the date: set it, and say in `unclear` that it\s+is an estimate/);
    assert.match(prompt, /that date goes on the step that\s+is that piece/);
    // The owner's own case: the expected end is the task's date even when a later piece has none.
    assert.match(prompt, /a task whose expected end names one\s+day is never left without a date/);
    assert.match(prompt, /The day the work starts on is never its deadline, unless the notes say it ends that day too/);
    assert.match(prompt, /Priority is a field you judge rather than read/);
  }
});

check("al secondo giro, dove risposta e note non concordano vale la risposta, e viene detto", () => {
  const second = buildCaptureSystemPrompt("2026-12-25", true);
  assert.match(second, /Where an answer\s+and the notes disagree[^.]*the answer wins/);
  assert.match(second, /Say in `unclear` what the notes said and that the answer was\s+followed/);
  // It is a rule about answers: the first round has none.
  assert.doesNotMatch(buildCaptureSystemPrompt("2026-12-25"), /the answer wins/);
});

check("un task incerto si chiede al primo giro, e solo al secondo se ne crea uno nuovo", () => {
  const first = buildCaptureSystemPrompt("2026-12-25");
  const second = buildCaptureSystemPrompt("2026-12-25", true);
  assert.match(first, /if you are not sure which one the note means, ask \(rule 17\)/);
  assert.doesNotMatch(first, /A piece of NEW work becomes a new task/);
  assert.match(second, /A piece of NEW work becomes a new task/);
  // An expected date is set, not asked about: the owner wanted the 30th written anyway.
  assert.match(first, /an expected date that names one day is said, not open/);
  // A skipped deadline falls back on the expected end, never on whatever date comes last.
  assert.match(second, /takes the end\s+date the notes themselves give as expected/);
  // Priority is judged, never asked: the owner wanted it assigned.
  assert.match(first, /Never ask how urgent or important something is/);
  assert.ok(!second.includes("takes the latest"));
});

check("la schermata si svuota solo quando entra un account diverso", () => {
  assert.equal(screenChangesHands("uid-a", "uid-b"), true);
  // Signing out, and the same account coming back: the notes just typed stay.
  assert.equal(screenChangesHands("uid-a", null), false);
  assert.equal(screenChangesHands("uid-a", "uid-a"), false);
  // The first sign-in of the tab has nothing to empty.
  assert.equal(screenChangesHands(null, "uid-a"), false);
  assert.equal(screenChangesHands(null, null), false);
});

/** Whether both lines are in the text, the first one earlier. */
const before = (text: string, first: string, second: string): boolean =>
  text.indexOf(first) >= 0 && text.indexOf(second) > text.indexOf(first);

check("ogni pagina riparte da zero quando entra un account diverso, e solo allora", () => {
  // The number every page is keyed on: it moves when the screen changes hands and never otherwise.
  let screen = { owner: null as string | null, epoch: 0 };
  const step = (uid: string | null) => (screen = nextScreenEpoch(screen, uid)).epoch;
  assert.equal(step(null), 0);
  assert.equal(step("uid-a"), 0, "the first sign-in of the tab remounts nothing");
  assert.equal(step("uid-a"), 0, "a second render with the same account advances nothing");
  assert.equal(step(null), 0, "signing out keeps the screen");
  assert.equal(step("uid-a"), 0, "the same account coming back finds what it left");
  assert.equal(step(null), 0);
  assert.equal(step("uid-b"), 1, "a different account gets a new screen");
  assert.equal(step(null), 1);
  assert.equal(step("uid-a"), 2, "and so does the first one, coming back after it");

  // Read on the source: this suite cannot mount a page. The repo has no browser suite; the
  // clicks were made by hand-written scripts in the session that wrote this (see its commit).
  const boundary = readFileSync(new URL("../src/components/AccountBoundary.tsx", import.meta.url), "utf8");
  assert.match(boundary, /screen\.current = nextScreenEpoch\(screen\.current, user\?\.uid \?\? null\);/);
  assert.match(boundary, /const epoch = screen\.current\.epoch;/);
  assert.match(boundary, /<Fragment key=\{epoch\}>\{children\}<\/Fragment>/);
  // The address names things of the account before: a different one starts from the home page.
  assert.match(boundary, /if \(epoch > 0 && pathname !== "\/"\) router\.replace\("\/"\);/);
  // …once, at the change of hands: with the path among the dependencies every later move would
  // send the second account home again.
  assert.ok(boundary.includes("  }, [epoch]);"));
  // Every page is below it, and the providers are not: they are not to be remounted.
  const providers = readFileSync(new URL("../src/app/providers.tsx", import.meta.url), "utf8");
  assert.match(providers, /<TaskStoreProvider>\s*<AccountBoundary>\{children\}<\/AccountBoundary>\s*<\/TaskStoreProvider>/);
});

// ── Changes to what exists ──────────────────────────────────────────────────
//
// An invented warehouse. `magazzino` has five steps, two of them closed, nested three deep:
//   scaffali (open) ─ misurare (done) ─ segnare (open)
//   etichette (open)
//   verniciare (done)

const JOB: Task = { ...MINE, id: "magazzino", title: "Magazzino", dueDate: "2026-01-09", priority: "low" };
const jobStep = (id: string, status: Step["status"], order: number, parentStepId?: string, extra: Partial<Step> = {}): Step => ({
  ...MY_STEP, id, taskId: JOB.id, title: id, status, order, parentStepId, ...extra,
});
const JOB_STEPS = [
  // Out of order on purpose: `order` is scoped to siblings.
  jobStep("verniciare", "done", 3),
  jobStep("segnare", "todo", 1, "misurare"),
  jobStep("etichette", "todo", 2),
  jobStep("misurare", "done", 1, "scaffali"),
  jobStep("scaffali", "in_progress", 1),
];
const WAITING: Task = { ...MINE, id: "contratto", title: "Contratto", status: "blocked", waitingFor: "lo studio", remindOn: "2026-09-01" };
const UNDATED: Task = { ...MINE, id: "listino", title: "Listino", status: "done", estimateMinutes: 480 };
const jobs = buildCaptureContext([JOB, WAITING, UNDATED, MINE], [...JOB_STEPS, MY_STEP, OTHER_STEP]);

const readChanges = (...changes: Array<Record<string, unknown>>) => normalizeCapturePlan({ changes }, jobs, TODAY);
const onlyChange = (change: Record<string, unknown>) => readChanges(change).changes[0];

check("gli step si leggono nell'ordine dell'albero, ognuno una volta, anche con un padre che manca o in cerchio", () => {
  assert.deepEqual(stepsInTreeOrder(JOB_STEPS).map((entry) => entry.id), ["scaffali", "misurare", "segnare", "etichette", "verniciare"]);
  const odd = [jobStep("a", "todo", 1, "b"), jobStep("b", "todo", 1, "a"), jobStep("orfano", "todo", 2, "sparito"), jobStep("primo", "todo", 1)];
  assert.deepEqual(stepsInTreeOrder(odd).map((entry) => entry.id), ["primo", "orfano", "a", "b"]);
});

check("una modifica a cose altrui, o con uno step di un altro task, non arriva a schermo", () => {
  const foreign = readChanges({ taskId: OTHER.id, status: "done" });
  assert.deepEqual([foreign.changes, foreign.unclear], [[], []]);
  // Applied to the task instead, «la bozza è pronta» would close the whole job.
  assert.equal(readChanges({ taskId: JOB.id, stepId: MY_STEP.id, status: "done" }).changes.length, 0);
  assert.equal(readChanges({ taskId: JOB.id, stepId: "segnare", status: "done" }).changes.length, 1);
});

check("di una modifica resta solo ciò che è del dominio", () => {
  assert.equal(readChanges({ taskId: JOB.id, status: "finitissimo" }).changes.length, 0);
  assert.equal(readChanges({ taskId: JOB.id, dueDate: "2026-02-31" }).changes.length, 0);
  assert.equal(readChanges({ taskId: JOB.id, priority: "altissima" }).changes.length, 0);
  assert.equal(readChanges({ taskId: JOB.id, estimateMinutes: 0 }).changes.length, 0);
  assert.equal(readChanges({ taskId: JOB.id, estimateMinutes: 3000 * 60 }).changes.length, 0);
  const past = (day: string) => onlyChange({ taskId: JOB.id, status: "done", day }).day;
  assert.equal(past("2026-08-28"), undefined, "domani non è ancora successo");
  assert.equal(past(TODAY), TODAY);
  assert.equal(past("2026-08-20"), "2026-08-20");
  // A step has no priority.
  assert.equal(readChanges({ taskId: JOB.id, stepId: "segnare", priority: "high" }).changes.length, 0);
});

check("una modifica che non cambia niente non è una riga, e lo dice una frase", () => {
  const same = readChanges({ taskId: UNDATED.id, status: "done" });
  assert.equal(same.changes.length, 0);
  assert.deepEqual(same.unclear, ["«Listino» in archivio è già così: non c'è niente da cambiare."]);
  assert.equal(readChanges({ taskId: JOB.id, dueDate: "2026-01-09" }).unclear.length, 1);
  // Whom a job waits for means nothing when it waits for nobody, and is not worth a sentence.
  const idle = readChanges({ taskId: JOB.id, waitingFor: "Bianchi" });
  assert.deepEqual([idle.changes, idle.unclear], [[], []]);
  // Not said of something the same reply changes in another way, and said before the model's own doubts.
  assert.deepEqual(readChanges({ taskId: UNDATED.id, status: "done" }, { taskId: UNDATED.id, priority: "high" }).unclear, []);
  const many = normalizeCapturePlan({ changes: [{ taskId: UNDATED.id, status: "done" }], unclear: ["1", "2", "3", "4", "5", "6"] }, jobs, TODAY);
  assert.equal(many.unclear.length, 6);
  assert.match(many.unclear[0], /^«Listino»/);
});

check("il «prima» è quello dell'archivio, qualunque cosa dica il modello", () => {
  const change = onlyChange({
    taskId: WAITING.id, status: "done", title: "Altro", before: { status: "todo", remindOn: "2020-01-01" },
  });
  assert.equal(change.title, "Contratto");
  assert.deepEqual(change.before, {
    status: "blocked", dueDate: undefined, estimateMinutes: undefined, priority: undefined, waitingFor: "lo studio", remindOn: "2026-09-01",
  });
  const step = onlyChange({ taskId: JOB.id, stepId: "segnare", status: "in_progress" });
  assert.deepEqual([step.title, step.taskTitle, step.before.status, step.before.priority], ["segnare", "Magazzino", "todo", undefined]);
});

check("togliere una scadenza è null; dove non ce n'è, non è una modifica", () => {
  assert.equal(onlyChange({ taskId: JOB.id, clearDueDate: true }).dueDate, null);
  assert.equal(readChanges({ taskId: WAITING.id, clearDueDate: true }).changes.length, 0);
});

check("una scadenza spostata di un numero di giorni si conta in giorni lavorativi, dall'archivio", () => {
  // The ninth of January 2026 is a Friday.
  const moved = (dueShiftDays: unknown, more = {}) => onlyChange({ taskId: JOB.id, dueShiftDays, ...more })?.dueDate;
  assert.equal(moved(5), "2026-01-16");
  assert.equal(moved(1), "2026-01-12");
  assert.equal(moved(-1), "2026-01-08");
  assert.equal(moved(-5), "2026-01-02");
  for (const none of [0, 2.5, 400, -400, "5", null]) assert.equal(moved(none), undefined, String(none));
  assert.equal(onlyChange({ taskId: WAITING.id, dueShiftDays: 5 }), undefined, "non c'è un giorno da cui contare");
  // A day the notes name wins over a count.
  assert.equal(moved(5, { dueDate: "2026-02-02" }), "2026-02-02");
});

check("una stima porta chi l'ha data, al quarto d'ora", () => {
  const read = (estimateMinutes: number, estimateStated?: boolean) => {
    const { estimateMinutes: minutes, estimateBy } = onlyChange({ taskId: JOB.id, estimateMinutes, estimateStated });
    return [minutes, estimateBy];
  };
  assert.deepEqual(read(480, false), [480, "ai"]);
  assert.deepEqual(read(480), [480, "ai"], "nel dubbio non è la sua parola");
  assert.deepEqual(read(480, true), [480, "me"]);
  assert.equal(read(50)[0], 45);
  assert.equal(read(53)[0], 60);
  // The same readers, on what is new.
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Nuovo", estimateMinutes: 121, estimateStated: true, steps: [{ title: "Uno", estimateMinutes: 30 }, { title: "Due", estimateMinutes: 7 }] }] },
    jobs,
    TODAY,
  );
  assert.deepEqual([plan.tasks[0].estimateMinutes, plan.tasks[0].estimateBy], [120, "me"]);
  assert.deepEqual(plan.tasks[0].steps.map((entry) => [entry.estimateMinutes, entry.estimateBy]), [[30, "ai"], [undefined, undefined]]);
});

check("motivo e giorno restano solo accanto a ciò che lascia un fatto che li porta", () => {
  const read = (fields: Record<string, unknown>) => {
    const change = onlyChange({ taskId: WAITING.id, reason: "perché sì", day: "2026-08-20", ...fields });
    return [change.reason, change.day];
  };
  assert.deepEqual(read({ status: "done" }), ["perché sì", "2026-08-20"]);
  assert.deepEqual(read({ dueDate: "2026-09-30" }), ["perché sì", "2026-08-20"]);
  assert.deepEqual(read({ estimateMinutes: 60 }), [undefined, "2026-08-20"]);
  assert.deepEqual(read({ priority: "high" }), [undefined, undefined]);
  assert.deepEqual(read({ waitingFor: "Bianchi" }), [undefined, undefined]);
});

check("un task nuovo porta il suo giorno e chi aspetta solo quando il suo stato li regge", () => {
  const read = (status: string, day = "2026-08-20") => {
    const raw = { title: "Nuovo", status, day, waitingFor: "Bianchi", remindOn: "2026-09-02", steps: [{ title: "Uno", status, waitingFor: "Rossi" }] };
    const [task] = normalizeCapturePlan({ tasks: [raw] }, jobs, TODAY).tasks;
    return [task.day, task.waitingFor, task.remindOn, task.steps[0].status, task.steps[0].waitingFor];
  };
  assert.deepEqual(read("blocked"), ["2026-08-20", "Bianchi", "2026-09-02", "blocked", "Rossi"]);
  assert.deepEqual(read("done"), ["2026-08-20", undefined, undefined, "done", undefined]);
  assert.deepEqual(read("todo"), [undefined, undefined, undefined, "todo", undefined]);
  assert.equal(read("done", "2026-08-28")[0], undefined);
});

check("changePatch scrive solo ciò che ha un valore ed è diverso da prima", () => {
  const base = onlyChange({ taskId: JOB.id, priority: "high" });
  const patch = changePatch({ ...base, dueDate: undefined, status: undefined, waitingFor: undefined });
  assert.deepEqual(Object.keys(patch), [], "una chiave presente e vuota cancellerebbe il campo");
  const cleared = changePatch({ ...base, dueDate: null });
  assert.ok("dueDate" in cleared && cleared.dueDate === null);
  assert.ok(!("status" in changePatch({ ...base, status: base.before.status })));
  // Whom it waits for is written only on what is, or is becoming, «In attesa»; spaces are not a name.
  assert.deepEqual(changePatch({ ...base, waitingFor: "Bianchi" }), {});
  assert.deepEqual(changePatch({ ...base, status: "blocked", waitingFor: " Bianchi " }), { status: "blocked", waitingFor: "Bianchi" });
  assert.deepEqual(changePatch({ ...base, status: "blocked", waitingFor: "  " }), { status: "blocked" });
  assert.deepEqual(changePatch({ ...base, estimateMinutes: 60, estimateBy: "ai" }), { estimateMinutes: 60, estimateBy: "ai" });
});

check("due modifiche alla stessa cosa sono una riga, e la seconda non svuota la prima", () => {
  const plan = readChanges(
    { taskId: JOB.id, status: "done", day: "2026-08-20", reason: "finito prima" },
    { taskId: JOB.id, dueDate: "2026-09-30" },
  );
  assert.equal(plan.changes.length, 1);
  const [change] = plan.changes;
  assert.deepEqual([change.status, change.day, change.reason, change.dueDate], ["done", "2026-08-20", "finito prima", "2026-09-30"]);
  assert.equal(change.alsoClose.length, 3);
  // A task and one of its steps are two things.
  assert.equal(readChanges({ taskId: JOB.id, status: "done" }, { taskId: JOB.id, stepId: "segnare", status: "done" }).changes.length, 2);
});

check("due voci sulla stessa cosa si giudicano insieme, non una per volta", () => {
  // «In attesa» in one entry, whom in the next: read alone, the second would mean nothing.
  const split = readChanges({ taskId: JOB.id, status: "blocked" }, { taskId: JOB.id, waitingFor: "Rossi", remindOn: "2026-09-02", day: "2026-08-20" });
  assert.deepEqual(changePatch(split.changes[0]), { status: "blocked", waitingFor: "Rossi", remindOn: "2026-09-02" });
  assert.equal(split.changes[0].day, "2026-08-20");
  // Closed by the later one, it waits for nobody.
  const closed = readChanges({ taskId: JOB.id, status: "blocked", waitingFor: "Rossi" }, { taskId: JOB.id, status: "done" });
  assert.deepEqual([closed.changes[0].status, closed.changes[0].waitingFor], ["done", undefined]);
});

check("nessuna riga disfa ciò che un'altra ha mostrato: prima chi non cambia stato, poi gli step, poi i task", () => {
  const plan = readChanges(
    { taskId: JOB.id, status: "done" },
    { taskId: JOB.id, stepId: "scaffali", status: "blocked" },
    { taskId: JOB.id, stepId: "etichette", dueDate: "2026-09-30" },
    { taskId: UNDATED.id, priority: "high" },
  );
  const before = plan.changes.map((change) => change.title);
  assert.deepEqual(writingOrder(plan.changes).map((change) => change.title), ["etichette", "Listino", "scaffali", "Magazzino"]);
  assert.deepEqual(plan.changes.map((change) => change.title), before, "le righe a schermo restano dove sono: le loro chiavi sono posizioni");
});

const closes = (change: CaptureChangeDraft) => change.alsoClose.map((entry) => `${entry.stepId}@${entry.level}`);

check("sotto una modifica ci sono gli step aperti, nell'ordine dell'albero e al livello dell'elenco", () => {
  // «segnare» hangs off a closed step: it is drawn under the nearest open one, one level in.
  assert.deepEqual(closes(onlyChange({ taskId: JOB.id, status: "done" })), ["scaffali@0", "segnare@1", "etichette@0"]);
  assert.deepEqual(closes(onlyChange({ taskId: JOB.id, stepId: "scaffali", status: "done" })), ["segnare@0"]);
  assert.deepEqual(closes(onlyChange({ taskId: JOB.id, stepId: "etichette", status: "done" })), []);
  // Filled whatever the status: the control can be moved to «Fatto» afterwards.
  assert.equal(onlyChange({ taskId: JOB.id, status: "blocked" }).alsoClose.length, 3);
});

/** «index:kept» of each listed step. */
const listed = (plan: CapturePlan, excluded: string[] = [], index = 0) =>
  closingSteps(plan, new Set(excluded), index).map((entry) => `${entry.stepId}${entry.kept ? "" : " resta"}`);

check("gli step si chiudono con il loro task solo finché il controllo dice «Fatto»", () => {
  const plan = readChanges({ taskId: JOB.id, status: "done" });
  assert.deepEqual(listed(plan), ["scaffali", "segnare", "etichette"]);
  assert.deepEqual(listed({ ...plan, changes: [{ ...plan.changes[0], status: "in_progress" }] }), []);
  const parked = readChanges({ taskId: JOB.id, status: "blocked" });
  assert.deepEqual(listed(parked), []);
  assert.deepEqual(listed({ ...parked, changes: [{ ...parked.changes[0], status: "done" }] }), ["scaffali", "segnare", "etichette"]);
});

check("uno step non si chiude sopra uno che resta aperto, e i suoi fratelli sì", () => {
  const plan = readChanges({ taskId: JOB.id, status: "done" });
  assert.deepEqual(listed(plan, [changeStepKey(0, 1)]), ["scaffali resta", "segnare resta", "etichette"]);
  assert.deepEqual(listed(plan, [changeStepKey(0, 2)]), ["scaffali", "segnare", "etichette resta"]);
});

check("uno step con una riga sua non è elenco anche sotto il suo task, finché quella riga è spuntata", () => {
  const plan = readChanges({ taskId: JOB.id, status: "done" }, { taskId: JOB.id, stepId: "etichette", status: "done" });
  assert.deepEqual(listed(plan), ["scaffali", "segnare"]);
  assert.deepEqual(listed(plan, [changeKey(1)]), ["scaffali", "segnare", "etichette"]);
  // Parked by its own row, it holds open the listed step above it.
  const parked = readChanges({ taskId: JOB.id, status: "done" }, { taskId: JOB.id, stepId: "segnare", status: "blocked" });
  assert.deepEqual(listed(parked), ["scaffali resta", "etichette"]);
  // «misurare» is closed, so it is not listed: opened again by its own row, it holds «scaffali» open.
  const reopened = readChanges({ taskId: JOB.id, status: "done" }, { taskId: JOB.id, stepId: "misurare", status: "in_progress" });
  assert.deepEqual(listed(reopened), ["scaffali resta", "segnare", "etichette"]);
  assert.deepEqual(listed(reopened, [changeKey(1)]), ["scaffali", "segnare", "etichette"]);
  // Closed, a step waits for nobody: a row that says whom it waits for keeps it out of the list, and
  // open. One that moves its deadline does not: that survives the closing.
  const waits = buildCaptureContext([JOB], JOB_STEPS.map((entry) => (entry.id === "segnare" ? { ...entry, status: "blocked", waitingFor: "Rossi" } : entry)));
  const beside = (fields: Record<string, unknown>) =>
    normalizeCapturePlan({ changes: [{ taskId: JOB.id, status: "done" }, { taskId: JOB.id, stepId: "segnare", ...fields }] }, waits, TODAY);
  assert.deepEqual(listed(beside({ status: "blocked", waitingFor: "Bianchi" })), ["scaffali resta", "etichette"]);
  assert.deepEqual(listed(beside({ remindOn: "2026-09-02" })), ["scaffali resta", "etichette"]);
  assert.deepEqual(listed(beside({ remindOn: "2026-09-02" }), [changeKey(1)]), ["scaffali", "segnare", "etichette"]);
  assert.deepEqual(listed(beside({ dueDate: "2026-09-02" })), ["scaffali", "segnare", "etichette"]);
  // What a step's own row lists is spoken for too.
  const above = readChanges({ taskId: JOB.id, status: "done" }, { taskId: JOB.id, stepId: "scaffali", status: "done" });
  assert.deepEqual(listed(above), ["etichette"]);
  assert.deepEqual(listed(above, [], 1), ["segnare"]);
});

check("ciò che si scrive è ciò che è rimasto spuntato, step compresi", () => {
  const plan = readChanges({ taskId: JOB.id, status: "done" }, { taskId: UNDATED.id, priority: "high" });
  const totals = (excluded: string[] = []) => {
    const { changes, closedSteps } = planTotals(selectedPlan(plan, new Set(excluded)));
    return [changes, closedSteps];
  };
  assert.deepEqual(totals(), [2, 3]);
  assert.deepEqual(totals([changeKey(0)]), [1, 0]);
  assert.deepEqual(totals([changeStepKey(0, 2)]), [2, 2]);
  const kept = selectedPlan(plan, new Set([changeStepKey(0, 1)])).changes[0];
  assert.deepEqual(kept.alsoClose.map((entry) => entry.stepId), ["etichette"]);
  // Edited back to what is stored, a row is out of the plan without being unticked.
  const undone = { ...plan, changes: [{ ...plan.changes[0], status: JOB.status }, plan.changes[1]] };
  assert.deepEqual(selectedPlan(undone, new Set()).changes.map((change) => change.title), ["Listino"]);
  assert.equal(planIsEmpty({ ...emptyPlan(), changes: plan.changes }), false);
  assert.equal(planIsEmpty(emptyPlan()), true);
});

check("il task che si chiuderebbe da solo è nominato prima", () => {
  const closing = (plan: CapturePlan, context = jobs) => closedByCascade(selectedPlan(plan, new Set()), context);
  const last = [{ taskId: JOB.id, stepId: "scaffali", status: "done" }, { taskId: JOB.id, stepId: "etichette", status: "done" }];
  assert.deepEqual(closing(readChanges(...last)), ["Magazzino"]);
  assert.deepEqual(closing(readChanges(last[0])), [], "ne resta uno aperto");
  const withAddition = (status: string) =>
    normalizeCapturePlan({ changes: last, additions: [{ taskId: JOB.id, steps: [{ title: "Ancora", status }] }] }, jobs, TODAY);
  assert.deepEqual(closing(withAddition("todo")), []);
  assert.deepEqual(closing(withAddition("done")), ["Magazzino"]);
  // A status of its own in the same proposal: what closes there is already on the screen.
  assert.deepEqual(closing(readChanges(...last, { taskId: JOB.id, status: "blocked" })), []);
  assert.deepEqual(closing(readChanges(...last, { taskId: JOB.id, priority: "high" })), ["Magazzino"]);
  const inContext = (task: Partial<Task>, steps: Step[]) => buildCaptureContext([{ ...JOB, ...task }], steps);
  assert.deepEqual(closing(readChanges(...last), inContext({ status: "blocked" }, JOB_STEPS)), [], "chi aspetta non si chiude da solo");
  // The last open sub-step closes its parent, and the parent the job.
  const family = (parent: Step["status"]) => [jobStep("padre", parent, 1), jobStep("figlio", "todo", 1, "padre"), jobStep("fratello", "done", 2, "padre")];
  const child = (context: typeof jobs) => closing(normalizeCapturePlan({ changes: [{ taskId: JOB.id, stepId: "figlio", status: "done" }] }, context, TODAY), context);
  assert.deepEqual(child(inContext({}, family("in_progress"))), ["Magazzino"]);
  assert.deepEqual(child(inContext({}, family("blocked"))), []);
  // A parent the same proposal says is under way stays under way, and the job with it.
  const todo = inContext({}, family("todo"));
  const begun = normalizeCapturePlan({ changes: [{ taskId: JOB.id, stepId: "figlio", status: "done" }, { taskId: JOB.id, stepId: "padre", status: "in_progress" }] }, todo, TODAY);
  assert.deepEqual(closing(begun, todo), []);
});

check("uno stato rifiutato resta com'era, anche se sotto si chiude tutto", () => {
  // impianti > quadri > collaudo: the one in the middle is listed, the other two have a row of their own.
  const steps = [jobStep("impianti", "todo", 1), jobStep("quadri", "todo", 1, "impianti"), jobStep("collaudo", "todo", 1, "quadri")];
  const house = buildCaptureContext([JOB], steps);
  const read = (...changes: object[]) => normalizeCapturePlan({ changes: changes.map((change) => ({ taskId: JOB.id, ...change })) }, house, TODAY);
  const done = (stepId?: string) => ({ stepId, status: "done" });
  const after = (plan: CapturePlan, ...out: string[]) => {
    const selected = selectedPlan(plan, new Set(out));
    return { open: [...(selected.staysOpen ?? [])].sort(), closes: closedByCascade(selected, house) };
  };
  const three = read(done("impianti"), done("collaudo"));
  assert.deepEqual(after(three), { open: [], closes: ["Magazzino"] });
  assert.deepEqual(after(three, changeStepKey(0, 0)), { open: ["quadri"], closes: [] }, "la spunta tolta a uno step elencato");
  // A whole row taken out. Its list goes with it, but for what had been left open there.
  assert.deepEqual(after(three, changeKey(0)), { open: ["impianti"], closes: [] }, "la riga tolta a uno step");
  assert.deepEqual(after(three, changeKey(0), changeStepKey(0, 0)).open, ["impianti", "quadri"]);
  const all = read({ status: "done" }, done("impianti"), done("quadri"), done("collaudo"));
  assert.deepEqual(after(all, changeKey(0)), { open: [JOB.id], closes: [] }, "la riga tolta al task");
  // A row put back as it was says the same as one taken out.
  const putBack = (plan: CapturePlan, status: Task["status"]) => ({ ...plan, changes: plan.changes.map((change, index) => (index === 0 ? { ...change, status } : change)) });
  assert.deepEqual(after(putBack(three, "todo")), { open: ["impianti"], closes: [] });
  // A tick taken away under a row that then leaves «Fatto», where the list is no longer shown.
  for (const status of ["todo", "in_progress", "blocked"] as const) {
    assert.ok(after(putBack(three, status), changeStepKey(0, 0)).open.includes("quadri"), status);
  }
  assert.deepEqual(after(putBack(three, "in_progress"), changeStepKey(0, 0)), { open: ["quadri"], closes: [] });
  // Whatever status was refused, of a step and of the task.
  for (const status of ["in_progress", "blocked"]) {
    const other = read({ stepId: "quadri", status }, done("collaudo"));
    assert.deepEqual(after(other, changeKey(0)), { open: ["quadri"], closes: [] }, status);
    assert.deepEqual(after(putBack(other, "todo")), { open: ["quadri"], closes: [] }, status);
  }
  const waiting = read({ status: "blocked" }, done("collaudo"));
  assert.deepEqual(after(waiting, changeKey(0)), { open: [JOB.id], closes: [] });
  // A row that says nothing of a status refuses none.
  assert.deepEqual(after(read({ stepId: "quadri", dueDate: "2026-09-30" }, done("collaudo")), changeKey(0)), { open: [], closes: ["Magazzino"] });
  // Nor does a no about a step that is closed already: what stands above it closes as it does by hand.
  const closedMiddle = buildCaptureContext([JOB], [steps[0], { ...steps[1], status: "done" }, steps[2]]);
  const reopened = normalizeCapturePlan({ changes: [{ taskId: JOB.id, stepId: "quadri", status: "in_progress" }, { taskId: JOB.id, ...done("collaudo") }] }, closedMiddle, TODAY);
  for (const [plan, out] of [[reopened, [changeKey(0)]], [putBack(reopened, "done"), []]] as const) {
    const selected = selectedPlan(plan, new Set(out));
    assert.deepEqual([selected.staysOpen, closedByCascade(selected, closedMiddle)], [[], ["Magazzino"]]);
  }
  // Out in one row and closed by another that stays: it closes, and the screen ticks it there.
  const twice = read({ status: "done" }, done("impianti"));
  assert.deepEqual(after(twice, changeKey(1)).open, []);
  // Left open in the list while its row was out, and the row then put back in: the row says it.
  assert.equal(twice.changes[0].alsoClose[0].stepId, "impianti");
  assert.deepEqual(after(twice, changeKey(1), changeStepKey(0, 0)).open, ["impianti"]);
  assert.deepEqual(after(twice, changeStepKey(0, 0)).open, []);
  // The tick belongs to the row: with that row out the step is listed again, ticked, under the task.
  assert.deepEqual(after(twice, changeStepKey(1, 0)).open, ["quadri"]);
  assert.deepEqual(after(twice, changeStepKey(1, 0), changeKey(1)).open, []);
  // Nothing refused, nothing held: a parent nobody was shown closes as it does by hand.
  assert.deepEqual(after(read(done("collaudo"))), { open: [], closes: ["Magazzino"] });
});

check("una scadenza nuova vince su una tolta nella stessa voce", () => {
  const due = (fields: object) => onlyChange({ taskId: JOB.id, ...fields }).dueDate;
  assert.equal(due({ clearDueDate: true, dueDate: "2026-09-30" }), "2026-09-30");
  assert.equal(due({ clearDueDate: true, dueDate: JOB.dueDate }), null, "quella di prima, ripetuta, non è una scadenza nuova");
  assert.equal(due({ clearDueDate: true }), null);
  assert.equal(due({ clearDueDate: true, dueShiftDays: 1 }), "2026-01-12");
  // And between two entries about the same task, in either order.
  const day = { taskId: JOB.id, dueDate: "2026-09-30" };
  const gone = { taskId: JOB.id, clearDueDate: true };
  for (const entries of [[day, gone], [gone, day]]) assert.equal(readChanges(...entries).changes[0].dueDate, "2026-09-30");
});

check("una riga vale solo sopra lo stato che ha mostrato: conta ognuno dei sei campi", () => {
  const { before } = onlyChange({ taskId: WAITING.id, status: "done" });
  assert.equal(stillAsShown(before, { ...WAITING, title: "Un altro titolo" }), true);
  const moved: Array<Partial<Task>> = [
    { status: "todo" }, { dueDate: "2026-10-01" }, { estimateMinutes: 60 }, { waitingFor: "Bianchi" }, { remindOn: undefined }, { priority: "high" },
  ];
  for (const field of moved) assert.equal(stillAsShown(before, { ...WAITING, ...field }), false, JSON.stringify(field));
  const step = onlyChange({ taskId: JOB.id, stepId: "segnare", status: "done" });
  assert.equal(stillAsShown(step.before, JOB_STEPS[1]), true);
});

check("una stima impossibile o un giorno che deve venire tengono fermo il bottone", () => {
  const count = (fields: Partial<CaptureChangeDraft>) =>
    unwritableCount({ ...emptyPlan(), changes: [{ ...onlyChange({ taskId: JOB.id, status: "done" }), ...fields }] }, TODAY);
  for (const estimateMinutes of [0, -120, 66, 120015, NaN]) assert.equal(count({ estimateMinutes }), 1, String(estimateMinutes));
  for (const estimateMinutes of [15, 480, 120000, undefined]) assert.equal(count({ estimateMinutes }), 0, String(estimateMinutes));
  assert.equal(count({ day: "2026-08-28" }), 1);
  assert.equal(count({ day: TODAY }), 0);
  assert.equal(count({ day: "2026-08-28", estimateMinutes: 0 }), 2);
  // A day nothing would be recorded on is not written, so it holds nothing.
  assert.equal(count({ status: JOB.status, priority: "high", day: "2026-08-28" }), 0);
  // New tasks and steps, wherever they are.
  const plan = planWithOutline();
  plan.tasks[0] = { ...plan.tasks[0], status: "done", day: "2026-08-28", estimateMinutes: 1 };
  plan.tasks[0].steps[0] = { ...plan.tasks[0].steps[0], estimateMinutes: 2 };
  plan.additions[0].steps[0] = { ...plan.additions[0].steps[0], estimateMinutes: 3 };
  assert.equal(unwritableCount(plan, TODAY), 4);
  plan.tasks[0].status = "todo";
  assert.equal(unwritableCount(plan, TODAY), 3, "un task ancora da fare non ha un giorno");
});

check("un anno impossibile tiene fermo il bottone anche nelle modifiche e nei giorni di un task nuovo", () => {
  const ODD = "0026-01-05";
  const count = (fields: Partial<CaptureChangeDraft>) =>
    unreadableDateCount({ ...emptyPlan(), changes: [{ ...onlyChange({ taskId: JOB.id, status: "blocked" }), ...fields }] });
  assert.equal(count({ dueDate: ODD }), 1);
  assert.equal(count({ remindOn: ODD }), 1);
  assert.equal(count({ day: ODD }), 1);
  assert.equal(count({ dueDate: null, remindOn: "2026-09-01", day: TODAY }), 0);
  assert.equal(count({ status: "done", remindOn: ODD }), 0, "fuori da «In attesa» quel campo non c'è");
  // One sentence for one date.
  const later = { ...emptyPlan(), changes: [{ ...onlyChange({ taskId: JOB.id, status: "done" }), day: "20270-01-05" }] };
  assert.deepEqual([unwritableCount(later, TODAY), unreadableDateCount(later)], [0, 1]);
  const plan = planWithOutline();
  plan.tasks[0] = { ...plan.tasks[0], status: "blocked", remindOn: ODD, day: ODD };
  assert.equal(unreadableDateCount(plan), 2);
});

check("una risposta fatta di sole modifiche è una proposta, non una domanda mancata", () => {
  const edits = { tasks: [], additions: [], logs: [], changes: [{ taskId: JOB.id, status: "done" }] };
  const ask = [rawQuestion("Quale?", ["Questo", "Quello"])];
  assert.equal(readCaptureOutcome(edits, false).kind, "plan");
  assert.equal(readCaptureOutcome({ ...edits, questions: ask }, true).kind, "plan");
  assert.equal(readCaptureOutcome({ ...edits, questions: [rawQuestion("Sola?", ["Una"])] }, false).kind, "plan");
  assert.equal(readCaptureOutcome({ ...edits, questions: ask }, false).kind, "questions");
});

// ── What the model is shown ─────────────────────────────────────────────────

const times = <T,>(count: number, make: (index: number) => T): T[] => Array.from({ length: count }, (_, index) => make(index));
/** `worked` as `buildWorked` gives it, for the only part the payload reads. */
const workedOn = (byTask: Array<[string, { stated: number; attributed: number; days: number }]>): Worked => ({
  byDay: new Map(), byStep: new Map(), uncovered: new Map(), byTask: new Map(byTask),
});

check("l'archivio si taglia prima di partire, non quando arriva", () => {
  const closedJobs = times(35, (index) => ({ ...UNDATED, id: `chiuso-${index}`, title: `Chiuso ${index}`, estimateMinutes: undefined, closedOn: `2026-06-${String((index % 30) + 1).padStart(2, "0")}` }));
  const open = times(70, (index) => ({ ...JOB, id: `aperto-${index}`, tags: [`tag-${index}`] }));
  const steps = times(40, (index) => jobStep(`passo-${index}`, "todo", 40 - index, undefined, { taskId: "aperto-0" }));
  const worked = workedOn(closedJobs.slice(0, 34).map((task) => [task.id, { stated: 0, attributed: 600, days: 2 }]));
  const payload = buildCapturePayload([...closedJobs, ...open], steps, [], worked);
  assert.equal(payload.tasks.length, 60);
  assert.ok(payload.tasks.every((task) => task.id.startsWith("aperto")), "i task aperti vengono prima");
  assert.equal(payload.closed.length, 30);
  assert.equal(payload.tags.length, 40);
  const first = payload.tasks.find((task) => task.id === "aperto-0");
  assert.equal(first?.steps.length, 30);
  assert.equal(first?.steps[0].id, "passo-39", "nell'ordine dell'albero, non in quello di lettura");
  // Newest first, and never one nobody worked on.
  assert.equal(payload.closed[0].title, "Chiuso 29");
  assert.ok(!payload.closed.some((task) => task.title === "Chiuso 34"));
  assert.ok(!JSON.stringify(payload.closed).includes("chiuso-"), "un task chiuso qui non ha un id a cui puntare");
});

check("di un task chiuso partono giorni, ore e stima, anche quella dei suoi step", () => {
  const done = { ...UNDATED, estimateMinutes: undefined, tags: ["interno"] };
  const parts = [jobStep("x", "done", 1, undefined, { taskId: done.id, estimateMinutes: 60 }), jobStep("y", "done", 2, undefined, { taskId: done.id, estimateMinutes: 90 })];
  const payload = buildCapturePayload([done], parts, [], workedOn([[done.id, { stated: 60, attributed: 120, days: 4 }]]));
  assert.deepEqual(payload.closed, [{ title: "Listino", tags: ["interno"], days: 4, hours: "circa 3h", estimate: "2h 30m" }]);
  assert.equal(buildCapturePayload([done], parts, [], workedOn([])).closed.length, 0);
});

check("il modello legge priorità, stima, chi si aspetta, le scadenze degli step e i task chiusi", () => {
  const payload = buildCapturePayload(
    [{ ...JOB, estimateMinutes: 480 }, WAITING],
    [jobStep("segnare", "todo", 1, undefined, { dueDate: "2026-09-04" })],
    [],
    workedOn([]),
  );
  const text = serializeCaptureContext(payload);
  assert.ok(text.includes("- [magazzino] Magazzino (in_progress · scadenza 2026-01-09) · priorità bassa · stima 8h\n"), text);
  assert.ok(text.includes("    · [segnare] segnare (todo) · scadenza 2026-09-04"));
  assert.ok(text.includes("- [contratto] Contratto (blocked) · in attesa di lo studio"));
  assert.ok(!text.includes("TASK CHIUSI DI RECENTE"), "senza task chiusi il titolo non c'è");
  const closed = (fields: Partial<(typeof payload.closed)[number]>) => ({ title: "Archivio", tags: [], days: 4, hours: "", ...fields });
  const withClosed = (list: typeof payload.closed) => serializeCaptureContext({ ...payload, closed: list });
  assert.ok(withClosed([closed({ tags: ["interno"], hours: "circa 26h", estimate: "20h" })]).endsWith(
    "\n\nTASK CHIUSI DI RECENTE (per stimare):\n- Archivio · #interno · 4 giorni di lavoro · circa 26h · stimato 20h"));
  assert.ok(withClosed([closed({ days: 1 })]).endsWith("- Archivio · 1 giorno di lavoro"));
  assert.equal(withClosed(times(35, () => closed({}))).match(/- Archivio/g)?.length, 30);
});

check("le regole sulle modifiche sono nel prompt, in tutti e due i giri", () => {
  const first = buildCaptureSystemPrompt("2026-12-25");
  const second = buildCaptureSystemPrompt("2026-12-25", true);
  for (const prompt of [first, second]) {
    assert.match(prompt, /^4\. When the notes concern a task or a step listed in the archive, do not create a duplicate/m);
    assert.match(prompt, /^13\. `changes` is for what the notes say HAPPENED to something in the archive/m);
    assert.match(prompt, /A change of status is not also a log entry/);
    // Said by the model, it would deny what the screen shows right under the row.
    assert.match(prompt, /neither add changes for them nor speak\s+of them in `unclear`: the app lists them by itself/);
    assert.match(prompt, /finished but for a piece the notes say is still to do is not finished/);
    assert.match(prompt, /word\s+for a piece of work is «task»: never call one «lavoro»/);
    assert.match(prompt, /^14\. «Finito», «chiuso», «fatto», «consegnato» are `done`/m);
    assert.match(prompt, /«Pronto», «in attesa», «aspetto» are\s+`blocked`/);
    assert.match(prompt, /«Mandato» and «inviato»\s+depend on the work/);
    assert.match(prompt, /was to send that very thing, it is `done`;\s+otherwise it is `blocked`, waiting for whoever received it/);
    assert.match(prompt, /When what was sent is the work of\s+the whole task and the sending is one of its steps, propose both changes:\s+that step is `done`,\s+and the task is `blocked`, waiting for\s+whoever received the work/);
    assert.match(prompt, /When a\s+step was to send\s+something else, only that step is `done`/);
    assert.match(prompt, /Only a step the notes say something of its own about has a change of its own/);
    assert.match(prompt, /^15\. A moved deadline goes in `dueDate` as the NEW day/m);
    assert.match(prompt, /put the number in `dueShiftDays`[^.]*\. Those are working days, Monday to Friday/);
    assert.match(prompt, /^16\. Estimate the hours a NEW task or step will take/m);
    assert.doesNotMatch(prompt, /\(rule 13\)/);
  }
  assert.match(first, /ask \(rule 17\); never\s+change or extend something on a guess/);
  assert.doesNotMatch(second, /\(rule 17\)/);
  assert.match(second, /a change is left\s+out and named in `unclear`/);
});

check("la revisione non scrive una cosa e ne mostra un'altra", () => {
  // Read from the source: no suite mounts a component. The field holds what was typed until the
  // proposal is gone, so a figure that is not a quarter of an hour is refused and not rounded.
  const row = readFileSync(new URL("../src/components/CaptureRow.tsx", import.meta.url), "utf8");
  assert.match(row, /const readTyped = [^}]*parseHours\(typed\)[^}]*\?\? NaN;/);
  assert.ok(!row.includes("parseEstimate"));
  const changes = readFileSync(new URL("../src/components/CaptureChanges.tsx", import.meta.url), "utf8");
  // A row edited back to what is stored is not written, so it is not ticked.
  assert.ok(changes.includes("const isUnchanged = !changesSomething(change);"));
  assert.ok(changes.includes("checked={!isOut && !isUnchanged}"));
  assert.ok(changes.includes("disabled={disabled || (isUnchanged && !isOut)}"), "esclusa e invariata insieme non si potrebbe più rimettere");
  // A priority proposed where there was none can be refused alone.
  assert.ok(changes.includes('{before.priority ? null : <option value="">Nessuna</option>}'));
  assert.match(changes, /const closing = closingSteps\(plan, excluded, changeIndex\);/);
  // «resta com'è» is not said of a step that another row of the same proposal closes.
  assert.match(changes, /excluded\.has\(changeKey\(index\)\)\s*\? \[\]\s*: closingSteps\(plan, excluded, index\)\s*\.filter\(\(entry\) => entry\.kept\)/);
  assert.ok(changes.includes("isClosing={change.stepId !== undefined && closingIds.has(change.stepId)}"));
  assert.ok(changes.includes('isClosing ? null : "resta com\'è"'));
});

check("lo schema delle modifiche chiede ogni campo", () => {
  const { properties, required } = CAPTURE_JSON_SCHEMA.properties.changes.items;
  assert.deepEqual([...required].sort(), Object.keys(properties).sort());
  const task = CAPTURE_JSON_SCHEMA.properties.tasks.items;
  assert.deepEqual([...task.required].sort(), Object.keys(task.properties).sort());
  assert.deepEqual([...task.properties.steps.items.required].sort(), Object.keys(task.properties.steps.items.properties).sort());
  assert.ok(CAPTURE_JSON_SCHEMA.required.includes("changes"));
});

check("la riga sotto le note nomina tutto ciò che parte", () => {
  const page = readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8");
  const hint = page.slice(page.indexOf('hint="Alla Claude API'), page.indexOf('"', page.indexOf('hint="Alla Claude API') + 6));
  for (const sent of ["priorità e stima dei tuoi task", "con chi o che cosa aspettano", "scadenza dei loro step", "ore e stima degli ultimi task chiusi", "i tag che usi già"]) {
    assert.ok(hint.includes(sent), sent);
  }
  // It waits for the hours, or the closed tasks would leave without theirs.
  const hook = readFileSync(new URL("../src/hooks/useCapture.ts", import.meta.url), "utf8");
  assert.ok(hook.includes("const canAsk = isHydrated && !loadError && worked.hoursKnown;"));
  assert.equal(hook.match(/!canAsk \|\| read\.pending/g)?.length, 2);
  // Its three buttons, and the sentence that says what they wait for.
  assert.equal(page.match(/!flow\.canAsk/g)?.length, 4);
  // The box says it in one line, and names the page for the rest.
  assert.ok(hint.includes("Se scrivi dalla casella Cattura sulla pagina di un task, parte anche quale task è aperto."));
  const box = readFileSync(new URL("../src/components/CaptureBox.tsx", import.meta.url), "utf8");
  assert.match(box, /La frase e l&apos;elenco dei tuoi task vanno alla Claude API\.\{" "\}\s*<Link href="\/capture"/);
  const route = readFileSync(new URL("../src/app/api/ai/capture/route.ts", import.meta.url), "utf8");
  assert.ok(route.includes('focusTaskId: typeof rawContext.focusTaskId === "string" ? rawContext.focusTaskId : undefined,'));
  assert.match(route, /closed: Array\.isArray\(rawContext\.closed\)\s*\? [^:]*\s*: \[\],/);
});

check("una modifica si scrive solo sopra ciò che mostrava, e la cascata viene per ultima", () => {
  const store = readFileSync(new URL("../src/hooks/useTaskStore.tsx", import.meta.url), "utf8");
  const from = store.indexOf("const writeChange = async (");
  const change = store.slice(from, store.indexOf("\n};", from));
  assert.ok(before(change, "if (!stillAsShown(change.before, stored)) {", "await writeWithFacts("));
  assert.ok(before(change, "return { changed: [], hasMovedStep: false };", "await writeWithFacts("));
  // Not «rileggi le note»: read again, the same notes can propose again the hours already written,
  // and the sentence above the list says that what is missing is redone by hand.
  assert.ok(change.includes("è cambiato nel frattempo: guardalo e cambialo a mano.`"));
  assert.ok(!store.includes("rileggi le note"));
  const apply = store.slice(store.indexOf("  const applyCapturePlan = useCallback"));
  assert.ok(before(apply, "for (const change of writingOrder(plan.changes)) {", "await writeChange(db, uid, change, failures);"));
  // The start of a task is read from its steps, once every row is written: its own row comes first,
  // and the day the notes gave it must not find a start already there.
  assert.ok(before(apply, "await writeChange(db, uid, change, failures);", "await startTaskFromStep(db, uid, taskId, \"capture\")"));
  assert.ok(before(apply, "await startTaskFromStep(", "await createWithFacts("));
  assert.ok(!change.includes("startTaskFromStep("));
  const cascade = apply.indexOf("await completeAncestorSteps(");
  assert.ok(cascade > apply.lastIndexOf("await writeOutline("), "prima di aver aggiunto gli step chiuderebbe un task che ne ha appena ricevuti");
  assert.ok(cascade > apply.lastIndexOf("await addDoc("));
  assert.ok(apply.indexOf("await completeTask(") > cascade);
  assert.ok(apply.indexOf("await completeTask(") < apply.indexOf("await rereadAfterWrite()"));
  assert.ok(before(apply, "if (settledByHand.has(taskId)) continue;", "await completeAncestorSteps("));
  // What was refused on the screen stays as it was, a step and the task alike.
  assert.match(apply, /const settledSteps = new Set\(\[\s*\.\.\.Array\.from\(settledByHand\),\s*\.\.\.Array\.from\(heldSteps\),\s*\.\.\.staysOpen,\s*\]\);/);
  assert.match(apply, /if \(!staysOpen\.includes\(taskId\) && !halfWritten\.has\(taskId\)\) \{\s*await completeTask\(/);
  // Something that was to keep the task open and did not land: a step to add, one to open again.
  assert.match(apply, /if \(landed < addition\.steps\.length && addition\.steps\.some\(\(step\) => step\.status !== "done"\)\) \{\s*halfWritten\.add/);
  assert.match(apply, /else if \(status && outcome\.changed\.length === 0\) \{\s*halfWritten\.add\(change\.taskId\);\s*change\.above\?\.forEach/);
  // «Resta aperto», said of a step that could not be closed, holds against the cascade too.
  assert.match(apply, /\.filter\(\(step\) => !outcome\.changed\.includes\(step\.stepId\)\)\s*\.forEach\(\(step\) => heldSteps\.add/);
  assert.ok(apply.includes("await completeAncestorSteps(db, uid, parentStepId, above, settledSteps);"));
  assert.ok(store.includes("while (currentStepId && !visited.has(currentStepId) && !settled.has(currentStepId)) {"));
  assert.ok(!apply.includes("settleAboveStep(") && !change.includes("settleAboveStep("));
  assert.ok(!change.includes("refresh") && apply.match(/await rereadAfterWrite\(\)/g)?.length === 1);
});

// ── Il task aperto sullo schermo ─────────────────────────────────────────────

const manyTasks = (count: number): Task[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `t${index}`, userId: "u", title: `Task ${index}`, status: "todo", tags: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    // The newest first: the last of the list is the one the cut leaves out.
    updatedAt: new Date(Date.UTC(2026, 0, 200 - index)).toISOString(),
  })) as Task[];
const noWork = workedOn([]);

check("il task aperto si dice in testa al messaggio, e solo se è fra quelli elencati", () => {
  const said = (focusTaskId?: string) =>
    buildCaptureUserMessage("questo è finito", { ...buildCapturePayload(manyTasks(3), [], [], noWork), focusTaskId });
  assert.ok(said("t1").startsWith("TASK APERTO SULLO SCHERMO: [t1] Task 1\n\nARCHIVIO"));
  for (const id of ["altrui", "", undefined]) assert.ok(said(id).startsWith("ARCHIVIO"), String(id));
});

check("un task aperto che non c'è più non parte", () => {
  const payload = (id?: string) => buildCapturePayload(manyTasks(3), [], [], noWork, id);
  assert.equal(payload("t2").focusTaskId, "t2");
  assert.ok(!("focusTaskId" in payload("cancellato")));
  assert.ok(!("focusTaskId" in payload()));
});

check("il task aperto è sempre fra i sessanta, anche quando è l'ultimo di settanta", () => {
  const text = serializeCaptureContext(buildCapturePayload(manyTasks(70), [], [], noWork, "t69"));
  assert.equal(text.match(/^- \[t/gm)?.length, 60);
  assert.ok(text.includes("- [t69] Task 69") && text.startsWith("TASK APERTO SULLO SCHERMO: [t69]"));
  // It takes the last place, and the one that had it gives way.
  assert.ok(text.includes("- [t58]") && !text.includes("- [t59]"));
});

check("il prompt dice che cosa vuol dire «questo», e che il nuovo resta nuovo, in tutti e due i giri", () => {
  for (const answered of [false, true]) {
    const prompt = buildCaptureSystemPrompt("2026-08-27", answered).replace(/\s+/g, " ");
    assert.ok(prompt.includes("«questo», «questa cosa» or a verb with no object («è finito», «slitta a venerdì») mean that task."), String(answered));
    assert.ok(prompt.includes("A name in the notes always wins over it."));
    assert.ok(prompt.includes("never attach it to the open task because it is open."), String(answered));
  }
});

check("un archivio mai letto non ha un verdetto: nessuna pagina lo descrive come vuoto", () => {
  const store = readFileSync(new URL("../src/hooks/useTaskStore.tsx", import.meta.url), "utf8");
  assert.ok(store.includes("const hasArchive = belongsTo(stateUid, uid);"));
  assert.ok(store.includes("isArchiveUnread: uid !== null && hasSettled && !hasArchive,"));
  // Every page that waits for the archive, found on disk. One that reads it through another hook is not.
  const app = new URL("../src/app/", import.meta.url);
  const pages = readdirSync(app, { recursive: true })
    .map((name) => String(name).replaceAll("\\", "/"))
    .filter((name) => name.endsWith("page.tsx"))
    .map((name) => [name, readFileSync(new URL(name, app), "utf8")])
    .filter(([, source]) => /use(TaskStore|Worked)\(\);/.test(source));
  assert.ok(pages.length >= 6, String(pages.length));
  for (const [name, source] of pages) {
    const held = source.search(/ {2}if \(isArchiveUnread\) \{\s*return \(\s*<AppShell>\s*<main [^>]*>\s*<ArchiveUnread[^>]*\/>\s*<\/main>/);
    assert.ok(held > 0, name);
    // Before whatever speaks of the data: a verdict, and the task that «non c'è più».
    for (const said of ["<Verdict", "non c'è più\"", "<WorkdayUnreadNote"]) {
      const at = source.indexOf(said);
      assert.ok(at < 0 || held < at, `${name}: ${said}`);
    }
    // With the archive of an earlier read still on screen, the note says it may be old.
    assert.match(source, name === "tasks/[id]/page.tsx" ? /loadError \? \(/ : /\{isHydrated && loadError \? \(/, name);
    assert.match(source, /loadError \?[\s\S]{0,400}(potrebbe essere vecchio|potrebbe non\s+essere\s+aggiornat[oa])/, name);
  }
  const unread = readFileSync(new URL("../src/components/ArchiveUnread.tsx", import.meta.url), "utf8");
  assert.ok(unread.includes("Promise.all([refresh(), new Promise((resolve) => setTimeout(resolve, RETRY_SHOWN_MS))])"));
  assert.ok(unread.includes("aria-disabled={retry.pending || undefined}") && unread.includes('"!opacity-50"') && !/\spending=/.test(unread));
  assert.ok(!/niente qui|primo task|nessun task/i.test(JSON.stringify(ARCHIVE_UNREAD)));
  const task = readFileSync(new URL("../src/app/tasks/[id]/page.tsx", import.meta.url), "utf8");
  assert.ok(task.includes(`{loadError ? "Non trovo questo task" : "Questo task non c'è più"}`));
});

check("la casella: il task aperto parte, chi la chiude annulla la lettura, e i tasti non confermano da soli", () => {
  const hook = readFileSync(new URL("../src/hooks/useCapture.ts", import.meta.url), "utf8");
  assert.ok(hook.includes("buildCapturePayload(tasks, steps, workLogs, worked, focusTaskId)"));
  assert.ok(hook.includes("useEffect(() => () => inFlight.current?.abort(), []);"));
  // The field is emptied only when everything landed, and only of the text that was read.
  assert.match(hook, /if \(emptyNotesWhenWritten && outcome\.value\.failures\.length === 0\) \{\s*setNotes\(\(current\) => \(current\.trim\(\) === planNotes\.trim\(\) \? "" : current\)\);/);
  const box = readFileSync(new URL("../src/components/CaptureBox.tsx", import.meta.url), "utf8");
  assert.ok(box.includes("if (isHeld) event.preventDefault();"));
  // Attached, and not only written: without them a space held since before the proposal confirms it.
  assert.match(box, /data-sends\s+className="contents"\s+onKeyDownCapture=\{holdUnreadKeys\}\s+onKeyUpCapture=\{holdUnreadSpace\}\s+onClickCapture=\{holdUnreadClicks\}/);
  assert.match(box, /if \(isWritable\) confirm\.current\?\.focus\(\);\s*else if \(planIsEmpty\(selected\)\) back\.current\?\.focus\(\);/);
  assert.ok(box.includes("event.nativeEvent.isComposing || event.keyCode === 229) return;"));
  assert.ok(box.includes("onKeyDown={handleFieldKey}"));
  // Asking what is sent does not lose what was typed.
  assert.ok(box.includes('<Link href="/capture" target="_blank"'));
  assert.match(box, /const UNREAD_MS = 500;/);
  // Still typing when the reply lands: a letter starts the wait again, and a click waits too.
  assert.ok(before(box, "} else if (key.length === 1 && !event.metaKey && !event.ctrlKey) {", "shownAt.current = performance.now();\n    }\n  };"));
  assert.ok(box.includes("if (!isUnread()) return;") && box.includes("onClickCapture={holdUnreadClicks}"));
  // The outcome too: the button that closes it stands where the one that wrote stood.
  assert.match(box, /wroteHere\.current = false;\s*shownAt\.current = performance\.now\(\);\s*close\.current\?\.focus\(\);/);
  // An archive that could not be read is not an empty one.
  assert.ok(box.includes("isAllowed && flow.canAsk && hasText"));
  assert.match(box, /canChoose \? " · Freccia giù per scegliere" : null/);
  assert.match(box, /\{isAllowed && hasText && flow\.loadError && !read\.pending \? \([\s\S]{0,120}\{HELD_BY_ARCHIVE\}/);
  // And beside the questions' buttons too, where «salta le domande» would promise what is held.
  for (const screen of ["app/capture/page.tsx", "components/CaptureBox.tsx"])
    assert.match(readFileSync(new URL(`../src/${screen}`, import.meta.url), "utf8"), /\{flow\.loadError && !read\.pending \? \([\s\S]{0,140}\{HELD_BY_ARCHIVE\}[\s\S]{0,60}\) : flow\.answered === 0 \? \(/, screen);
  // Both screens say with the same words that nothing leaves.
  for (const screen of ["app/capture/page.tsx", "components/CaptureBox.tsx"])
    assert.ok(readFileSync(new URL(`../src/${screen}`, import.meta.url), "utf8").includes("<UnreadArchive flow={flow} />"), screen);
  assert.ok(before(box, "if (event.repeat) return;", "else if (canSend) read.run();"));
  // Never disabled: after an error the caret is still in the field.
  assert.ok(box.includes("readOnly={read.pending || write.pending || interview !== null}"));
  const dialog = readFileSync(new URL("../src/components/Dialog.tsx", import.meta.url), "utf8");
  assert.ok(before(dialog, '(event.target as Element).closest?.("[data-sends]")) {', "if (!event.repeat) enterFromOpeningRef.current = false;"));
  // After the band the focus goes back to what sends, or to the review, never to the field instead.
  assert.ok(dialog.includes("if (takesFocusBack(event.target)) lastFocusedRef.current = event.target;"));
  assert.match(dialog, /element\.closest\("\[data-sends\]"\) !== null\) \|\|[\s\S]{0,80}hasAttribute\("data-returns"\)/);
  assert.match(box, /role="group"\s*data-returns/);
  assert.ok(box.includes("const isHeld = event.repeat || isUnread();"));
  assert.ok(box.includes('if (!event.repeat) spaceBeganHere.current = key === " " && !isUnread();'));
  assert.ok(box.includes('heldSpace.current = key === " " && !spaceBeganHere.current;'));
  assert.ok(before(dialog, "last.focus({ preventScroll:", "onFocusReturned?.();") && box.includes("onFocusReturned={restartWait}"));
  assert.ok(dialog.includes('if (event.key === "Tab") isWalkingRef.current = false;'));
  for (const moment of ["questions", "proposal", "line"]) assert.ok(box.includes(`<Fragment key="${moment}">`), moment);
  // The way to the band's buttons does not move the place, nor does a press begun on the page behind.
  assert.ok(before(dialog, "if (askingRef.current && isWalkingRef.current) return;", "lastFocusedRef.current = event.target;"));
  assert.ok(before(dialog, "if (event.detail <= 1) pressedHereRef.current = true;", "if (pressedHereRef.current) return;"));
  assert.equal(box.match(/data-sends\b(?!`)/g)?.length, 2);
  const shell = readFileSync(new URL("../src/components/AppShell.tsx", import.meta.url), "utf8");
  assert.ok(shell.indexOf("<CaptureBox onClose") > shell.indexOf("</header>"));
  assert.ok(shell.includes("const place = `${isSignedIn} ${pathname}`;"));
  assert.ok(shell.includes("const hasModifier = isApple() ? metaKey && !ctrlKey : ctrlKey && !metaKey;"));
  assert.ok(shell.includes('if (event.key?.toLowerCase() !== "k" || !hasModifier || altKey || shiftKey) return;'));
  assert.ok(before(shell, "if (lastPlace.current === place) return;", "setCaptureOpen(false);\n  }, [place]);"));
  assert.ok(readFileSync(new URL("../src/app/tasks/[id]/page.tsx", import.meta.url), "utf8").includes("<AppShell focusTaskId={task.id}>"));
});

check("la pagina di Cattura toglie gli errori a ogni cambio di account, uscita compresa", () => {
  const source = readFileSync(new URL("../src/hooks/useCapture.ts", import.meta.url), "utf8");
  const effect = source.slice(source.indexOf("inFlight.current?.abort();"), source.indexOf("}, [uid]);"));
  // The two calls stand alone on their lines, before the only line that looks at the account:
  // wrapped in a condition on `uid` they would skip the sign-out.
  assert.match(effect, /\n    read\.clearError\(\);\n    write\.clearError\(\);\n    if \(uid\) owner\.current = uid;\n/);
  assert.equal(effect.match(/\(uid\)/g)?.length, 1);
});

check("mentre le note vengono rilette la proposta a schermo non si può scrivere", () => {
  const source = readFileSync(new URL("../src/hooks/useCapture.ts", import.meta.url), "utf8");
  const write = source.slice(source.indexOf("const handleWrite"), source.indexOf("const discard"));
  assert.ok(before(write, "if (read.pending) return;", "applyCapturePlan("));
  assert.ok(readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8").includes("disabled={read.pending || !canWrite(flow)}"));
});

check("lo store dà l'archivio solo all'account per cui è stato letto", () => {
  assert.equal(belongsTo("uid-a", "uid-a"), true);
  assert.equal(belongsTo("uid-a", "uid-b"), false);
  // Nobody signed in owns nothing, and neither does an archive read for nobody.
  assert.equal(belongsTo("uid-a", null), false);
  assert.equal(belongsTo(null, null), false);
  assert.equal(belongsTo(null, "uid-a"), false);
  const store = readFileSync(new URL("../src/hooks/useTaskStore.tsx", import.meta.url), "utf8");
  const handed = store.slice(store.lastIndexOf("  return {"));
  assert.ok(store.includes("const hasArchive = belongsTo(stateUid, uid);") && handed.includes("...(hasArchive ? state : defaultState),"));
  assert.ok(handed.includes("loadError: belongsTo(loadErrorUid, uid) ? loadError : null,"));
  assert.ok(store.includes("const hasSettled = uid === null ? isHydrated : isHydrated && belongsTo(hydratedUid, uid);") && handed.includes("isHydrated: hasSettled,"));
  assert.ok(!/\n    \.\.\.state,/.test(handed));
  // Every read that ends says whose it was, and the three marks are actually set — without
  // them nobody sees their own archive, the screen stays on «Leggo…», or an error is never shown.
  assert.equal(store.match(/settle\(sequence, user\.uid, \{/g)?.length, 4);
  const settle = store.slice(store.indexOf("const settle = useCallback"), store.indexOf("const refreshState"));
  assert.ok(before(settle, "if (verdict.apply) {", "setStateUid(uid);"));
  assert.ok(before(settle, "if (verdict.setError) {", "setLoadErrorUid(uid);"));
  assert.ok(before(settle, "if (verdict.clearError) setLoadError(null);", "if (verdict.setError) {"));
  assert.match(store, /\.finally\(\(\) => \{\n        if \(!active\) return;\n        setHydratedUid\(user\.uid\);\n        setIsHydrated\(true\);/);
  // Signing out leaves no mark behind, so the same account coming back starts on «Leggo…».
  const out = store.slice(store.indexOf("    if (!user) {\n      setState(defaultState);\n      setStateUid(null);"));
  const signedOut = out.slice(0, out.indexOf("return () =>"));
  for (const cleared of ["setStateUid(null);", "setLoadErrorUid(null);", "setHydratedUid(null);"]) {
    assert.ok(signedOut.includes(cleared), cleared);
  }
  // A re-read that ends after its account has left touches nothing on screen, and still throws.
  // The account it is compared with is the one of the render — without that line every re-read
  // would count as somebody else's.
  assert.ok(store.includes("  uidNow.current = user?.uid ?? null;\n"));
  const refresh = store.slice(store.indexOf("const refreshState"), store.indexOf("}, [db, settle, user]);"));
  assert.ok(before(refresh, "if (uidNow.current !== user.uid) return;", "settle(sequence, user.uid, { snapshot });"));
  assert.ok(before(refresh, "if (uidNow.current !== user.uid) throw error;", "settle(sequence, user.uid, {\n        error:"));
  assert.ok(before(refresh, "settle(sequence, user.uid, {\n        error:", "throw error;\n    }"));
  // Signing out is what empties the memory of who may use Cattura.
  const auth = readFileSync(new URL("../src/hooks/useAuth.tsx", import.meta.url), "utf8");
  assert.ok(auth.includes("if (!currentUser) accessCache.forget();"));
});

check("fra più letture dell'archivio, la più nuova decide l'errore e nessuna più vecchia copre i dati", () => {
  const start = emptyLedger;
  // In order: each is applied.
  let v = settleRead(start, 1, true);
  assert.deepEqual([v.apply, v.clearError, v.setError], [true, true, false]);
  // A slow first read that succeeds after a newer one failed: its data is shown — it is all
  // there is — and the newer error stays.
  v = settleRead(start, 2, false);
  assert.deepEqual([v.apply, v.clearError, v.setError], [false, false, true]);
  v = settleRead(v.ledger, 1, true);
  assert.deepEqual([v.apply, v.clearError, v.setError], [true, false, false]);
  // An old read that fails late raises nothing over a newer one that succeeded.
  v = settleRead(settleRead(start, 2, true).ledger, 1, false);
  assert.deepEqual([v.apply, v.clearError, v.setError], [false, false, false]);
  // An old success never replaces a newer archive.
  v = settleRead(settleRead(start, 2, true).ledger, 1, true);
  assert.deepEqual([v.apply, v.clearError], [false, false]);
  // A newer success after an error takes it down.
  v = settleRead(settleRead(start, 1, false).ledger, 2, true);
  assert.deepEqual([v.apply, v.clearError], [true, true]);
});

check("una rilettura fallita non fa risultare fallita la scrittura, e ogni lettura chiede al server", () => {
  const store = readFileSync(new URL("../src/hooks/useTaskStore.tsx", import.meta.url), "utf8");
  const writes = store.slice(store.indexOf("  const createTask = useCallback"), store.indexOf("  const applyCapturePlan = useCallback"));
  // Every callback that writes asks whether it may, and waits for the re-read, or the screen it
  // closes onto shows the data from before. Found by what it calls, so that a new one is held too.
  const WRITES = /\b(addDoc|updateDoc|deleteDoc|writeBatch|deleteAll|deleteStepWithChildren|writeWithFacts|createWithFacts)\(/;
  const writers = [...store.matchAll(/^  const (\w+) = useCallback\(([\s\S]*?)^  (?:\}, \[.*\])?\);$/gm)].filter(([, , body]) => WRITES.test(body));
  assert.ok(writers.some(([, name]) => name === "flagChange"), "flagChange non è fra le scritture trovate");
  for (const [, name, body] of writers) {
    assert.ok(body.includes("ensureCanWrite()"), `${name} non chiede se può scrivere`);
    assert.ok(body.includes("await rereadAfterWrite()"), `${name} non rilegge`);
  }
  // What follows a saved step cannot fail the save.
  const updateStep = writes.slice(writes.indexOf("  const updateStep = useCallback"), writes.indexOf("  const updateStepOrders = useCallback"));
  const step = updateStep.slice(updateStep.indexOf("await writeWithFacts("));
  assert.match(step, /try \{(?:(?!\} catch \{)[\s\S])*settleAboveStep\((?:(?!\} catch \{)[\s\S])*\} catch \{/);
  assert.ok(before(step, "try {", "settleAboveStep("));
  assert.ok(before(step, "} catch {", "await rereadAfterWrite();"));
  assert.ok(!writes.includes("refreshState"));
  const reread = store.slice(store.indexOf("const rereadAfterWrite"), store.indexOf("}, [refreshState]);", store.indexOf("const rereadAfterWrite")));
  assert.ok(before(reread, "await refreshState();\n    } catch {", "await refreshState().catch(() => undefined);"));
  assert.ok(!reread.includes("throw"));
  // Cattura too: a re-read that failed is not one of the things that were not written.
  const capture = store.slice(store.indexOf("  const applyCapturePlan = useCallback"));
  assert.ok(capture.includes("await rereadAfterWrite();\n\n      return { changed: changed.size, createdTasks, createdSteps, createdLogs, failures };"));
  assert.ok(!capture.includes("non sono riuscito a rileggere"));
  // «Riprova» does not throw, and the ledger is actually kept.
  assert.ok(store.includes("const refresh = useCallback(async () => {\n    await refreshState().catch(() => undefined);"));
  assert.ok(store.includes("    refresh,\n"));
  assert.ok(store.includes("ledger.current = verdict.ledger;"));
  // The cache answers with nothing for what it has never read: never asked.
  assert.ok(!store.includes("getDocs(") && !store.includes("  getDocs,\n"));
  assert.ok(!store.includes("getDoc(") && !store.includes("  getDoc,\n"));
});

check("la cascata non chiude chi aspetta, e parte solo da uno step appena fatto", () => {
  const store = readFileSync(new URL("../src/hooks/useTaskStore.tsx", import.meta.url), "utf8");
  const bodyOf = (name: string) => {
    const from = store.indexOf(`const ${name} = async (`);
    assert.ok(from >= 0, name);
    return store.slice(from, store.indexOf("\n};", from));
  };
  const ancestors = bodyOf("completeAncestorSteps");
  assert.ok(before(ancestors, 'if (stepData.status === "blocked") return;', "await writeWithFacts("));
  const task = bodyOf("completeTask");
  assert.ok(before(task, 'if (status === "done" || status === "blocked") return;', "await writeWithFacts("));
  const settle = bodyOf("settleAboveStep");
  assert.ok(before(settle, 'if (moved.to !== "done") return;', "await completeAncestorSteps("));
  assert.ok(before(settle, 'if (moved.to !== "done") return;', "await completeTask("));
  // A title retouched on a step that is done is not a step just done.
  assert.ok(before(settle, "if (moved.from === moved.to) return;", "await "));
  // What closes above a step does not close before another of its pieces did.
  for (const body of [ancestors, task]) assert.match(body, /day: lastClosing\(context\.day, \w+Snapshot\.docs\),/);
  // It begins with all that is under it: for a parent step at every level, not its children alone.
  assert.ok(task.includes("begun: beginningOfDocs(stepsSnapshot.docs),"));
  assert.ok(ancestors.includes("begun: await readBeginning(db, stepData.taskId as string, currentStepId),"));
  assert.ok(bodyOf("readBeginning").includes("return beginningOfDocs(snapshot.docs, parentStepId);"));
  // A step written down already under way gives its task a start, by hand and from Cattura.
  assert.match(store, /if \(isUnderWay\(input\.status\)\) \{[^}]*await startTaskFromStep\(db, uid, input\.taskId, "hand"\)/);
  const outline = bodyOf("writeOutline");
  assert.ok(outline.includes("if (isUnderWay(draft.status)) hasStarted = true;"));
  assert.match(outline, /if \(hasStarted\) \{[^}]*await startTaskFromStep\(db, userId, taskId, "capture"\)/);
  // The records and the log entries of what is deleted go with it, before it does.
  const removal = bodyOf("deleteStepWithChildren");
  const removeTask = store.slice(store.indexOf("  const deleteTask = useCallback"), store.indexOf("  const createStep = useCallback"));
  for (const [body, field, last] of [[removal, '"stepId", stepId', 'deleteDoc(doc(db, "steps", stepId))'], [removeTask, '"taskId", id', 'deleteDoc(doc(db, "tasks", id))']]) {
    assert.match(body, new RegExp(`await deleteChangesWhere\\(db, \\w+, ${field}\\);`));
    assert.ok(before(body, "await deleteChangesWhere(", last));
    assert.ok(before(body, `await deleteWorkLogsWhere(db, ${field});`, last));
  }
  // «Chiuso il» of a step is the day what stands above it closes; an unreadable deadline is none.
  assert.ok(store.includes('{ via: "hand", day: input.day ?? input.closedOn ?? undefined }'));
  assert.ok(store.includes('data.field === "dueDate" ? dueDayOf(value as string) ?? null : value ?? null;'));
  // The status and the deadline go out only through the reading of the form, which asks what was touched.
  const page = readFileSync(new URL("../src/app/tasks/[id]/page.tsx", import.meta.url), "utf8");
  for (const call of ["updateTask(task.id, {", "updateStep(editingId, {"]) {
    // To the call's own end, so that a key after the spread, which would win over it, is seen too.
    const from = page.indexOf(call);
    const sent = from < 0 ? "" : page.slice(from, page.indexOf("\n        })", from));
    assert.ok(sent.includes("...course.input,"), call);
    assert.ok(!/^\s*(status|dueDate|startedOn|closedOn|waitingFor|remindOn|estimateMinutes)\b/m.test(sent), call);
  }
  // A task takes its start from the steps as they are stored, never from the day of the change; and
  // it asks them too when it is the task that is moved, before deciding what the move means.
  assert.ok(before(settle, 'if (moved.to !== "todo") await startTaskFromStep(', 'if (moved.to !== "done") return;'));
  const start = bodyOf("startTaskFromStep");
  assert.ok(before(start, "const startedOn = await readBeginning(db, taskId);", "if (!startedOn) return;"));
  assert.ok(before(start, "if (!startedOn) return;", "await writeWithFacts("));
  assert.ok(!start.includes("todayKey("));
  const writer = bodyOf("writeWithFacts");
  assert.ok(before(writer, "const begun = mayStart ? await readBeginning(db, target.id) : context.begun;", "deriveFacts(before, patch, { ...context, begun,"));
  assert.match(writer, /const mayStart =\n    target\.kind === "task" &&\n    before\.status === "todo" &&\n    !before\.startedOn &&/);
  // A task or a step is never written without its records.
  assert.doesNotMatch(store, /addDoc\((?:tasks|steps)Collection/);
  assert.doesNotMatch(store, /updateDoc\(doc\(db, "(?:tasks|steps)"/);
});

check("una voce scritta a mano nasce nota, e correggerne una vecchia non tocca il suo tipo", () => {
  const page = readFileSync(new URL("../src/app/tasks/[id]/page.tsx", import.meta.url), "utf8");
  const handler = page.slice(page.indexOf("const handleLogSave"), page.indexOf("const handleMark"));
  // The object a call is given, to its own closing brace: one spread inside it must not end it early.
  const argument = (call: string) => {
    const from = handler.indexOf(call);
    assert.ok(from >= 0, call);
    let depth = 0;
    for (let index = handler.indexOf("{", from); index < handler.length; index += 1) {
      if (handler[index] === "{") depth += 1;
      else if (handler[index] === "}" && (depth -= 1) === 0) return handler.slice(from, index + 1);
    }
    throw new Error(`${call}: non trovo la fine`);
  };
  // Old entries count as pairs, a `start` with the next `stop` of its step: a `stop` with no
  // duration saved again as a `note` would take the minutes of its pair out of every total. What an
  // edit sends is the reading of the form and nothing else (`test:worked`), and it names no type.
  assert.ok(handler.includes("const read = readLogForm(logForm, logFormOpened, editedLog, new Date());"));
  assert.ok(handler.includes("() => updateWorkLog(logId, read.input),"));
  const form = readFileSync(new URL("../src/lib/logForm.ts", import.meta.url), "utf8");
  const input = form.slice(form.indexOf("export type LogInput"), form.indexOf("export type LogRefusal"));
  assert.ok(input.includes("stepId?") && !/\btype\??:/.test(input));
  // A refused form is not sent: the reading comes before either write.
  assert.ok(before(handler, "setLogRefusal(read.refusal);", "updateWorkLog("));
  assert.ok(before(handler, "setLogRefusal(read.refusal);", "createWorkLog("));
  // An entry that counts only in its pair keeps its step, asked of it as the form would save it.
  assert.ok(page.includes("const isLogStepFixed = isStepFixed(editedLog, logForm);"));
  assert.ok(page.includes("disabled={isLogStepFixed}"));
  assert.ok(page.includes('value={isLogStepFixed ? editedLog?.stepId ?? "" : logForm.stepId}'));
  assert.match(argument("createWorkLog({"), /^\s*type: "note",$/m);
  assert.ok(!page.includes("logForm.type"));
});

check("una pagina che non c'è più non manda altrove chi guarda adesso", () => {
  const action = readFileSync(new URL("../src/hooks/useAsyncAction.ts", import.meta.url), "utf8");
  assert.match(action, /useEffect\(\(\) => \{\n    mounted\.current = true;\n    return \(\) => \{\n      mounted\.current = false;\n    \};\n  \}, \[\]\);/);
  const page = readFileSync(new URL("../src/app/tasks/[id]/page.tsx", import.meta.url), "utf8");
  assert.ok(page.includes('if (deleted && removeTask.isMounted()) router.push("/tasks");'));
  assert.equal(page.match(/router\.push\(/g)?.length, 1);
});

check("una scrittura di Cattura si conosce sopra le pagine, e la toglie solo chi ne mostra l'esito", () => {
  const pending = createPending<string>();
  const first = Promise.resolve("scritto");
  pending.begin("uid-a", first);
  assert.equal(pending.of("uid-b"), null);
  assert.equal(pending.of("uid-a"), first);
  // Still there for the next page until one has shown it.
  assert.equal(pending.of("uid-a"), first);
  // Settling an older work leaves a newer one alone.
  const second = Promise.resolve("di nuovo");
  pending.begin("uid-a", second);
  pending.settle("uid-a", first);
  assert.equal(pending.of("uid-a"), second);
  pending.settle("uid-a", second);
  assert.equal(pending.of("uid-a"), null);
  const source = readFileSync(new URL("../src/hooks/useCapture.ts", import.meta.url), "utf8");
  const write = source.slice(source.indexOf("const handleWrite"), source.indexOf("const discard"));
  assert.ok(before(write, "captureWrites.begin(startedBy, writing);", "await write.run("));
  assert.ok(before(write, "else if (write.isMounted() && sameReader(startedBy)) {", "if (!write.isMounted()) return;"));
  assert.ok(before(write, "if (!write.isMounted()) return;", "setWritten(outcome.value);"));
  const resume = source.slice(source.indexOf("const [resuming, setResuming]"), source.indexOf("const tasksById"));
  assert.ok(before(resume, "const waiting = uid ? captureWrites.of(uid) : null;", "setResuming(true);"));
  // …and it is taken off the list by a page that stays, not by one mounted for an instant on
  // the way to the home page: leaving before the moment is up leaves the outcome for the next.
  // «On screen» is the verdict saying it: only for an account that may use the screen, once the
  // check is over. And a moment is a moment: not zero, not so long that every visit repeats it.
  assert.ok(before(resume, "if (!active) return;", "setShown(waiting);"));
  assert.ok(before(resume, "setShown(waiting);", "setWritten(outcome);"));
  assert.equal(resume.match(/captureWrites\.settle\(/g)?.length, 1);
  assert.ok(source.includes('if (!shown || !uid || accessState !== "allowed") return;\n    const timer = window.setTimeout(() => captureWrites.settle(uid, shown), OUTCOME_SEEN_MS);\n    return () => window.clearTimeout(timer);'));
  const seenMs = Number(source.match(/const OUTCOME_SEEN_MS = ([\d_]+);/)?.[1].replace(/_/g, ""));
  assert.ok(seenMs >= 1000 && seenMs <= 5000);
  // Whoever pressed the button is looking: its outcome goes at once, or it would be told again
  // at the next visit. Only an account being checked again waits its moment.
  assert.ok(write.includes('if (!done) captureWrites.settle(startedBy, writing);\n    else if (write.isMounted() && sameReader(startedBy)) {\n      if (accessNow.current === "allowed") captureWrites.settle(startedBy, writing);\n      else setShown(writing);\n    }'));
  assert.ok(source.includes("accessNow.current = accessState;"));
  // What was not written is said by name: the proposal is no longer on screen to compare with.
  const storeText = readFileSync(new URL("../src/hooks/useTaskStore.tsx", import.meta.url), "utf8");
  assert.ok(storeText.includes("Non sono riuscito a registrare la voce di work log «${log.message}»."));
  assert.ok(storeText.includes("gli step ${titles}."));
  // While it waits the notes cannot be read again: that is what would propose the work twice.
  assert.ok(source.includes("if (!canAsk || read.pending || write.pending || resuming) return Promise.resolve();"));
  const screen = readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8");
  assert.match(screen, /write\.pending \|\|\n\s+flow\.resuming \|\|/);
  // The wait ends, whatever the write does; and it counts its length from the write's start.
  assert.ok(resume.includes(".finally(() => {\n        if (active) setResuming(false);"));
  assert.equal(typeof pending.since("uid-a"), "object");
  pending.begin("uid-c", first);
  assert.equal(typeof pending.since("uid-c"), "number");
  // …the start, not the moment of asking: with the clock moved on, the answer is the same.
  const began = pending.since("uid-c");
  const realNow = Date.now;
  Date.now = () => realNow() + 60_000;
  try {
    assert.equal(pending.since("uid-c"), began);
  } finally {
    Date.now = realNow;
  }
  assert.ok(screen.includes("{write.slow && write.pending ? (") && screen.includes("{write.slow && !write.pending ? ("));
  assert.ok(source.includes("const left = SLOW_WRITE_MS - (Date.now() - (captureWrites.since(uid) ?? Date.now()));"));
  // «Le note sono ancora qui sotto» is said only where it is true: written from this page, notes there.
  const said = (notesKept: boolean) =>
    readCapture({ written: { changed: 0, createdTasks: 1, createdSteps: 0, createdLogs: 0, failures: [] }, notesKept })
      .detail.map((run) => run.text ?? "").join("");
  assert.ok(said(true).includes("Le note sono ancora qui sotto"));
  assert.ok(!said(false).includes("Le note sono ancora qui sotto"));
  assert.ok(source.includes('notesKept: writtenHere && notes.trim() !== "" && notes.trim() === planNotes.trim(),'));
  assert.ok(source.includes("setPlanNotes(sourceNotes);"));
  assert.ok(before(write, "setWrittenHere(true);", "setWritten(outcome.value);"));
  assert.ok(!resume.includes("setWrittenHere("));
});

check("una lettura che non torna viene lasciata dopo un tempo, con la sua frase", () => {
  const source = readFileSync(new URL("../src/hooks/useCapture.ts", import.meta.url), "utf8");
  const read = source.slice(source.indexOf("const requestProposal"), source.indexOf("const handleRead"));
  assert.ok(read.includes("timedOut = true;\n        controller.abort();\n        reject(new Error(READ_TIMED_OUT));"));
  assert.ok(source.includes('const READ_TIMED_OUT = "La risposta non è arrivata in tempo. Le note sono ancora qui: riprova.";'));
  assert.ok(read.includes("() => Promise.race([ask(), deadline]).finally(() => clearTimeout(timer)),"));
  assert.ok(read.includes("if (!sameReader(startedBy) || timedOut) return;"));
  // Longer than the route's own limits, so the route's sentence comes first when it has one.
  const ms = Number(/READ_DEADLINE_MS = ([0-9_]+);/.exec(source)?.[1].replaceAll("_", ""));
  assert.ok(ms > 60_000 && ms <= 90_000, String(ms));
});

check("la risposta di chi è uscito non viene mostrata a chi entra dopo", () => {
  // The page is not something this suite can mount; what it can hold is that the guard is asked
  // after the wait and before anything is shown — an error included — in the read and the write.
  const source = readFileSync(new URL("../src/hooks/useCapture.ts", import.meta.url), "utf8");
  const read = source.slice(source.indexOf("const requestProposal"), source.indexOf("const handleRead"));
  const guard = "if (!sameReader(startedBy) || timedOut) return;";
  assert.ok(before(read, "await response.json()", guard));
  assert.ok(before(read, guard, "if (!response.ok)"));
  assert.ok(before(read, "if (!idToken || !sameReader(startedBy) || timedOut) return;", "fetch("));
  assert.ok(before(read, guard, "setInterview("));
  assert.ok(before(read, guard, "setPlan("));
  assert.match(read, /signal: controller\.signal/);
  // The write's outcome goes to the screen's owner, signed in or not: a proposal already written
  // must leave the screen even if its account signed out meanwhile, or it could be written twice.
  assert.match(source, /if \(done && outcome\.value && stillOwner\(startedBy\)\)/);
  assert.match(source, /const stillOwner = \(startedBy: string\) => owner\.current === startedBy;/);
  assert.match(source, /inFlight\.current\?\.abort\(\);/);
});

check("lo schema chiede sempre il campo delle domande, senza parole che l'API rifiuta", () => {
  assert.ok(CAPTURE_JSON_SCHEMA.required.includes("questions"));
  const text = JSON.stringify(CAPTURE_JSON_SCHEMA);
  // `minimum` and `maximum` have each cost a 400 from the API (CLAUDE.md, «Manual test runs»);
  // the array bounds are kept out for the same reason, without having been tried.
  for (const keyword of ['"minimum"', '"maximum"', '"minItems"', '"maxItems"']) {
    assert.ok(!text.includes(keyword), `lo schema usa ${keyword}`);
  }
  // The other 400 was a nullable enum: an `enum` beside a type that admits null.
  const nullableEnums: string[] = [];
  const walk = (node: unknown, path: string) => {
    if (typeof node !== "object" || node === null) return;
    const record = node as Record<string, unknown>;
    if ("enum" in record && Array.isArray(record.type) && record.type.includes("null")) {
      nullableEnums.push(path);
    }
    for (const [key, value] of Object.entries(record)) walk(value, `${path}.${key}`);
  };
  walk(CAPTURE_JSON_SCHEMA, "schema");
  assert.deepEqual(nullableEnums, []);
});

check("delle domande in attesa sono il verdetto della schermata, col loro numero", () => {
  assert.equal(readCapture({ questions: 1 }).headline, "Prima, una domanda.");
  assert.equal(readCapture({ questions: 3 }).headline, "Prima, 3 domande.");
  assert.notEqual(readCapture({ questions: 0 }).headline, readCapture({ questions: 1 }).headline);
});

check("il divieto batte anche le domande", () => {
  assert.equal(
    readCapture({ access: "not-allowed", questions: 2 }).headline,
    readCapture({ access: "not-allowed" }).headline,
  );
});

// ── A check that failed is not an answer ────────────────────────────────────

check("un token che Google non riconosce è un token non valido", () => {
  assert.equal(readIdentityReply(400, { error: { message: "INVALID_ID_TOKEN" } }), "invalid");
  assert.equal(readIdentityReply(400, null), "invalid");
  assert.equal(readIdentityReply(200, { users: [] }), "invalid");
  assert.equal(readIdentityReply(200, {}), "invalid");
});

check("una risposta di Google arrivata a metà, o per una chiave sbagliata, non parla del token", () => {
  // A success whose body could not be read: the deadline ran out while it was arriving.
  assert.equal(readIdentityReply(200, null), "unavailable");
  assert.equal(readIdentityReply(200, undefined), "unavailable");
  assert.equal(readIdentityReply(200, "<html>"), "unavailable");
  // What the real endpoint answers to a wrong key, seen on 2026-12-25: a 400 like a bad token's.
  assert.equal(
    readIdentityReply(400, { error: { code: 400, message: "API key not valid. Please pass a valid API key." } }),
    "unavailable",
  );
});

check("un guasto di Google non è una sessione scaduta", () => {
  for (const status of [500, 502, 503, 429, 403, 404]) {
    assert.equal(readIdentityReply(status, null), "unavailable", `stato ${status}`);
  }
});

check("un token valido dice di chi è, con l'indirizzo in minuscolo", () => {
  assert.deepEqual(
    readIdentityReply(200, { users: [{ localId: "uid-1", email: "Prova@Example.COM" }] }),
    { uid: "uid-1", email: "prova@example.com" },
  );
  assert.deepEqual(readIdentityReply(200, { users: [{ localId: "uid-2" }] }), { uid: "uid-2", email: "" });
});

check("solo un rifiuto vero chiude la schermata, e solo quello si ricorda", () => {
  assert.deepEqual(readAccessAnswer(403, null), { allowed: false, reason: "not-allowed", settled: true });
  assert.deepEqual(readAccessAnswer(200, { allowed: false, reason: "not-allowed" }), {
    allowed: false,
    reason: "not-allowed",
    settled: true,
  });
});

check("un controllo fallito lascia i comandi accesi e non viene ricordato", () => {
  // 401 is here on purpose: it is about the token, and «questo account non può» would be false.
  for (const status of [503, 500, 502, 504, 429, 401]) {
    assert.deepEqual(
      readAccessAnswer(status, { error: "…" }),
      { allowed: true, reason: "unreachable", settled: false },
      `stato ${status}`,
    );
  }
  // A success nobody could read — a reply cut short, a captive portal's page — is not a no.
  for (const body of [null, undefined, "<html>", []]) {
    assert.deepEqual(readAccessAnswer(200, body), { allowed: true, reason: "unreachable", settled: false });
  }
});

check("una risposta vera passa com'è: abilitato, o non configurato", () => {
  assert.deepEqual(readAccessAnswer(200, { allowed: true, reason: null }), {
    allowed: true,
    reason: null,
    settled: true,
  });
  assert.deepEqual(readAccessAnswer(200, { allowed: false, reason: "not-configured" }), {
    allowed: false,
    reason: "not-configured",
    settled: true,
  });
  // An object that does not say yes is not a yes.
  assert.equal(readAccessAnswer(200, {}).allowed, false);
  assert.equal(readAccessAnswer(200, { allowed: "true" }).allowed, false);
});

await checkAsync("una risposta vera si chiede una volta sola, un controllo fallito ogni volta", async () => {
  const cache = createAccessCache();
  let calls = 0;
  const refused = async () => ({ status: (calls += 1, 403), body: null });
  assert.equal((await cache.ask("uid-1", refused)).allowed, false);
  assert.equal((await cache.ask("uid-1", refused)).allowed, false);
  assert.equal(calls, 1, "il rifiuto è ricordato");

  let failures = 0;
  const down = async () => ({ status: (failures += 1, 503), body: null });
  assert.equal((await cache.ask("uid-2", down)).reason, "unreachable");
  assert.equal((await cache.ask("uid-2", down)).reason, "unreachable");
  assert.equal(failures, 2, "il guasto non è ricordato");

  let thrown = 0;
  const offline = async () => {
    thrown += 1;
    throw new Error("rete assente");
  };
  assert.deepEqual(await cache.ask("uid-3", offline), { allowed: true, reason: "unreachable", settled: false });
  await cache.ask("uid-3", offline);
  assert.equal(thrown, 2, "nemmeno la rete assente");
});

await checkAsync("chi chiede mentre la risposta è in arrivo la condivide, e uscire la dimentica", async () => {
  const cache = createAccessCache();
  let calls = 0;
  const allowed = async () => ({ status: (calls += 1, 200), body: { allowed: true, reason: null } });
  const [first, second] = await Promise.all([cache.ask("uid-1", allowed), cache.ask("uid-1", allowed)]);
  assert.equal(calls, 1);
  assert.deepEqual(first, second);
  // Another account is another question.
  await cache.ask("uid-2", allowed);
  assert.equal(calls, 2);
  cache.forget();
  await cache.ask("uid-1", allowed);
  assert.equal(calls, 3);
});

check("la route distingue il guasto dal rifiuto in entrambe le sue porte", () => {
  const source = readFileSync(
    new URL("../src/app/api/ai/capture/route.ts", import.meta.url),
    "utf8",
  );
  const unavailable = source.match(/if \(caller === "unavailable"\) return fail\(503, VERIFICATION_UNAVAILABLE\);/g);
  assert.equal(unavailable?.length, 2, "GET e POST");
  assert.match(source, /signal: AbortSignal\.timeout\(VERIFY_TIMEOUT_MS\)/);
  // The body is read where the deadline's error is caught: behind a `.catch` it became «invalid».
  assert.match(source, /decides \? await response\.json\(\) : null\)/);
  assert.ok(!/accounts:lookup[\s\S]{0,600}json\(\)\.catch/.test(source), "il corpo di Google dietro un catch");
  assert.match(source, /if \(outcome\.kind === "unusable"\)/);
});

// A dialog asks before discarding when its form is not what it was opened with: every field counts.
check("un modulo è «com'era» solo se ogni campo è quello dell'apertura", () => {
  const opened = { title: "Fenicottero", status: "todo", dueDate: "", order: 1 };
  assert.equal(sameFields({ ...opened }, opened), true);
  assert.equal(sameFields({ ...opened, title: "Fenicottero " }, opened), false, "uno spazio è una modifica");
  assert.equal(sameFields({ ...opened, status: "done" }, opened), false, "uno stato cambiato conta");
  assert.equal(sameFields({ ...opened, dueDate: "2027-01-15" }, opened), false, "una scadenza conta");
  assert.equal(sameFields({ ...opened, order: 2 }, opened), false, "un numero conta");
  assert.equal(sameFields({ ...opened, projectId: "p1" } as typeof opened, opened), false, "un campo in più conta");
});

// «Annulla» in a form's footer must go through the dialog's own way out, or it discards unasked.
check("l'«Annulla» di una finestra con un modulo passa da requestClose, e ogni modulo si confronta intero", () => {
  const dialog = readFileSync(new URL("../src/components/Dialog.tsx", import.meta.url), "utf8");
  assert.match(dialog, /footer\(requestClose\)/, "Dialog non passa requestClose al piede");
  assert.match(dialog, /const requestClose = useCallback\(\(\) => \{\s+if \(hasUnsavedChanges\) \{\s+setConfirmingDiscard\(true\);\s+return;/, "requestClose non chiede più");
  // Every opening records what the form held, or an untouched form reads as edited: every
  // `setXForm(` that is not a field's own update is followed by its snapshot, same argument.
  const detail = readFileSync(new URL("../src/app/tasks/[id]/page.tsx", import.meta.url), "utf8");
  for (const form of ["Task", "Step", "Log"]) {
    const lower = form.toLowerCase();
    const openings = (detail.match(new RegExp(`set${form}Form\\((?!\\{\\s*\\.\\.\\.${lower}Form)`, "g")) ?? []).length;
    const recorded = (detail.match(new RegExp(`set${form}Form\\((\\w+)\\);\\s+set${form}FormOpened\\(\\1\\);`, "g")) ?? []).length;
    assert.ok(openings >= 1 && recorded === openings, `${form}: ${openings} aperture, ${recorded} con l'istantanea`);
    assert.match(detail, new RegExp(`hasUnsavedChanges=\\{!${lower}Save\\.savingHere && !sameFields\\(${lower}Form, ${lower}FormOpened\\)\\}`), `${form}: il confronto non è fra il modulo e la sua apertura`);
  }
  const list = readFileSync(new URL("../src/app/tasks/page.tsx", import.meta.url), "utf8");
  assert.match(list, /const formIsDirty = !sameFields\(form, emptyForm\);/);
  assert.match(list, /hasUnsavedChanges=\{!createSave\.savingHere && formIsDirty\}/);
  // A save speaks to the opening it left from, and a lost failure waits to be read.
  const hook = readFileSync(new URL("../src/hooks/useFormDialogSave.ts", import.meta.url), "utf8");
  assert.match(hook, /if \(mounted\.current && turnRef\.current === mine\) return saved;/, "un salvataggio non guarda più da quale apertura è partito");
  assert.match(hook, /if \(uid\) lostSaves\.add\(uid, `\$\{what\}: \$\{reason\}`\);/, "un salvataggio perso non arriva più sopra le pagine, con nome e motivo");
  assert.match(dialog, /if \(askingRef\.current && event\.target instanceof HTMLInputElement\)/, "con la fascia aperta Invio torna a inviare il modulo");
  for (const [file, forms] of [["../src/app/tasks/page.tsx", 1], ["../src/app/tasks/[id]/page.tsx", 3]] as const) {
    const page = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.equal((page.match(/hasUnsavedChanges=\{/g) ?? []).length, forms, `${file}: finestre con un modulo`);
    assert.equal((page.match(/hasUnsavedChanges=\{!\w+Save\.savingHere && !sameFields\(|const formIsDirty = !sameFields\(/g) ?? []).length, forms, `${file}: un modulo non è confrontato intero`);
    // A save speaks to the opening it left from: no handler closes a dialog on a bare `run`.
    assert.equal((page.match(/Save\.save\(/g) ?? []).length >= forms, true, `${file}: un salvataggio non passa da useFormDialogSave`);
    assert.doesNotMatch(page, /await (create|saveTask|saveStep|saveLog)\.run\(/, `${file}: un salvataggio di un modulo chiama run da solo`);
    assert.equal((page.match(/footer=\{\(requestClose\) =>/g) ?? []).length, forms, `${file}: un piede non riceve requestClose`);
    assert.equal((page.match(/<Button variant="quiet"\s+onClick=\{requestClose\}|variant="quiet"\n\s+onClick=\{requestClose\}/g) ?? []).length, forms, `${file}: un «Annulla» non chiama requestClose`);
  }
});

// A save that failed with its dialog gone is kept above the pages: for its account, until dismissed.
check("un salvataggio perso resta finché non viene letto, ed è solo del suo account", () => {
  const store = createLostSaves();
  let told = 0;
  const stop = store.subscribe(() => { told += 1; });
  const empty = store.all();
  store.add("ada", "Step «Fenicottero»: rifiutato");
  assert.notEqual(store.all(), empty, "dopo una nota l'elenco è lo stesso oggetto: chi guarda non la vede");
  store.add("bruno", "Task «Ornitorinco»: rifiutato");
  store.add("ada", "Voce del registro di «Fenicottero»: rifiutato");
  assert.equal(told, 3, "chi guarda non viene avvisato a ogni nota");
  assert.deepEqual(lostSavesOf(store.all(), "ada").map((note) => note.text), ["Step «Fenicottero»: rifiutato", "Voce del registro di «Fenicottero»: rifiutato"]);
  assert.deepEqual(lostSavesOf(store.all(), "bruno").length, 1, "un account vede le note di un altro");
  assert.deepEqual(lostSavesOf(store.all(), null), [], "senza nessuno dentro non si mostra niente");
  assert.equal(store.all(), store.all(), "lo stesso elenco finché niente cambia");
  // Dismissing one leaves the others, the one that slides into its place included.
  const [first, second] = lostSavesOf(store.all(), "ada");
  store.dismiss(first.id);
  store.dismiss(first.id);
  assert.deepEqual(lostSavesOf(store.all(), "ada"), [second], "togliere una nota due volte ne toglie due");
  assert.equal(lostSavesOf(store.all(), "bruno").length, 1);
  const before = store.all();
  store.dismiss(second.id);
  assert.notEqual(store.all(), before, "dopo aver tolto una nota l'elenco è lo stesso oggetto");
  stop();
  store.add("ada", "x");
  assert.equal(told, 6, "chi ha smesso di guardare viene ancora avvisato");
});

check("la nota di un salvataggio perso dice che cosa e perché, senza le parole del database", () => {
  const firebase = (code: string) => Object.assign(new Error("evaluation error at L150:22 for 'get' @ L150, Null value"), { name: "FirebaseError", code });
  const fallback = "Non sono riuscito a salvare lo step.";
  assert.equal(describeLostSave(firebase("permission-denied"), fallback), `${fallback} Il database ha rifiutato il salvataggio.`);
  assert.equal(describeLostSave(firebase("unavailable"), fallback), `${fallback} La connessione non c'era.`);
  assert.equal(describeLostSave(firebase("internal"), fallback), fallback, "le parole del database finiscono nella nota");
  assert.equal(describeLostSave(new Error("Questo account è in sola lettura."), fallback), "Questo account è in sola lettura.");
  assert.equal(describeLostSave("boh", fallback), fallback);
  // In a dialog still open too, a missing connection is not said in the SDK's English.
  assert.equal(describeFailure(firebase("unavailable"), fallback), `${fallback} La connessione non c'era.`);
  assert.equal(describeFailure(firebase("deadline-exceeded"), fallback), `${fallback} La connessione non c'era.`);
  assert.equal(describeFailure(new Error("La chiusura viene prima dell'inizio."), fallback), "La chiusura viene prima dell'inizio.");
  assert.equal(describeFailure("boh", fallback), fallback);
  assert.ok(readFileSync(new URL("../src/hooks/useAsyncAction.ts", import.meta.url), "utf8").includes("error: describeFailure(error, fallbackMessage)"));
  assert.equal(lostSaveLabel("Step", "  Aprire la\ncommessa ", "Preventivo"), "Step «Aprire la commessa» di «Preventivo»");
  assert.equal(lostSaveLabel("Voce del registro", "", "Preventivo"), "Voce del registro di «Preventivo»");
  assert.equal(lostSaveLabel("Nuovo task", "   "), "Nuovo task");
  const long = lostSaveLabel("Task", "🦩".repeat(200));
  assert.equal(Array.from(long).length, "Task «»".length + 61, "un titolo lungo non è tagliato a sessanta caratteri");
  assert.ok(long.endsWith("🦩…»"), "il taglio ha spezzato un carattere");
  // The shell is what shows them, and to the account signed in.
  const shell = readFileSync(new URL("../src/components/AppShell.tsx", import.meta.url), "utf8");
  assert.match(shell, /<LostSaveNotes uid=\{user\.uid\} \/>/);
  assert.match(shell, /lostSavesOf\(all, uid\)/);
});

const failed = results.filter((result) => !result.ok);
console.log("");
for (const result of results) {
  console.log(`   ${result.ok ? "PASS" : "FAIL"}  ${result.name}`);
  if (!result.ok) console.log(`         ${result.detail}`);
}
console.log(`\n  ${results.length - failed.length}/${results.length} verifiche superate\n`);
process.exit(failed.length > 0 ? 1 : 0);
