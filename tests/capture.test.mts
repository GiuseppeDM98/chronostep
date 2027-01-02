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
import { readFileSync } from "node:fs";
import { emptyLedger, settleRead } from "../src/lib/readLedger.ts";
import { sameFields } from "../src/lib/formState.ts";
import { createLostSaves, describeFailure, describeLostSave, lostSaveLabel, lostSavesOf } from "../src/lib/lostSaves.ts";
import {
  blankTitleCount,
  buildCaptureContext,
  droppedSteps,
  isDayKey,
  futureLogCount,
  impossibleDurationCount,
  unreadableDateCount,
  logTimestamp,
  normalizeCapturePlan,
  outlineRows,
  planTotals,
  resolveOutline,
  selectedPlan,
  taskKey,
  taskStepKey,
  additionStepKey,
  logKey,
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
  buildCaptureSystemPrompt,
  buildCaptureUserMessage,
} from "../src/lib/aiPrompt.ts";
import { DeadlineError, describeRejection, readPlanReply, withDeadline } from "../src/lib/aiReply.ts";
import { instantDayKey } from "../src/lib/dates.ts";
import { readCapture } from "../src/lib/verdicts.ts";
import type { Step, Task } from "../src/lib/types.ts";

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
  );
  assert.equal(plan.additions.length, 0);
});

check("uno step da aggiungere a un task proprio viene tenuto", () => {
  const plan = normalizeCapturePlan(
    { additions: [{ taskId: MINE.id, steps: [step()] }] },
    context,
  );
  assert.equal(plan.additions.length, 1);
  assert.equal(plan.additions[0].taskId, MINE.id);
});

check("una nota su un task altrui viene scartata", () => {
  const plan = normalizeCapturePlan(
    { logs: [{ taskId: OTHER.id, message: "Due ore su questo" }] },
    context,
  );
  assert.equal(plan.logs.length, 0);
});

check("una nota che punta a uno step di un altro task perde lo step, non la nota", () => {
  const plan = normalizeCapturePlan(
    { logs: [{ taskId: MINE.id, stepId: OTHER_STEP.id, message: "Fatto" }] },
    context,
  );
  assert.equal(plan.logs.length, 1);
  assert.equal(plan.logs[0].stepId, undefined);
});

check("una nota che punta a uno step del proprio task lo conserva", () => {
  const plan = normalizeCapturePlan(
    { logs: [{ taskId: MINE.id, stepId: MY_STEP.id, message: "Fatto" }] },
    context,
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
  );
  assert.equal(plan.logs.length, 1);
  assert.equal(plan.logs[0].taskId, undefined);
  assert.equal(plan.logs[0].taskRef, plan.tasks[0].ref);
});

check("una nota che punta a un task proposto inesistente viene scartata", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Uno solo" }], logs: [{ newTaskIndex: 3, message: "Fatto" }] },
    context,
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
  );
  assert.equal(plan.tasks[0].status, "todo");
});

check("una priorità inventata sparisce invece di essere scritta", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Un task", priority: "altissima" }] },
    context,
  );
  assert.equal(plan.tasks[0].priority, undefined);
});

check("un task senza titolo non è un task", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "   " }, { title: "Questo sì" }] },
    context,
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
  );
  assert.equal(plan.tasks[0].dueDate, undefined);
});

check("una scadenza in formato instant viene rifiutata, non reinterpretata", () => {
  const plan = normalizeCapturePlan(
    { tasks: [{ title: "Un task", dueDate: "2026-08-27T00:00:00.000Z" }] },
    context,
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
    const plan = normalizeCapturePlan(raw, context);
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
  const page = readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8");
  assert.match(page, /disabled=\{read\.pending \|\| planIsEmpty\(selected\) \|\| blankTitles > 0 \|\| futureLogs > 0 \|\| unreadableDates > 0 \|\| impossibleDurations > 0\}/);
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
  const page = readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8");
  for (const held of ["blankTitles", "futureLogs", "unreadableDates", "impossibleDurations"])
    assert.match(page, new RegExp(`\\{${held} > 0 \\? \\(\\s*<p role="status"`), held);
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
    written: { createdTasks: 2, createdSteps: 3, createdLogs: 0, failures: ["Uno step è saltato."] },
  });
  assert.equal(verdict.sentiment, "bad");
});

check("una scrittura riuscita non finge di essere un problema", () => {
  const verdict = readCapture({
    written: { createdTasks: 2, createdSteps: 3, createdLogs: 1, failures: [] },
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
    readCapture({ written: { createdTasks: 1, createdSteps: 0, createdLogs: 0, failures: [] } }),
    readCapture({ written: { createdTasks: 0, createdSteps: 0, createdLogs: 0, failures: ["No."] } }),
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

  const context = { tasks: [], tags: [] };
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
    assert.match(prompt, /Priority is the one field you judge rather than read/);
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
  assert.match(first, /if you are not sure which task the note means, ask \(rule 13\)/);
  assert.ok(!first.includes("create a new one and say so in"));
  assert.match(second, /create a new one and say so in\s+`unclear`/);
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

check("la pagina di Cattura toglie gli errori a ogni cambio di account, uscita compresa", () => {
  const source = readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8");
  const effect = source.slice(source.indexOf("inFlight.current?.abort();"), source.indexOf("}, [uid]);"));
  // The two calls stand alone on their lines, before the only line that looks at the account:
  // wrapped in a condition on `uid` they would skip the sign-out.
  assert.match(effect, /\n    read\.clearError\(\);\n    write\.clearError\(\);\n    if \(uid\) owner\.current = uid;\n/);
  assert.equal(effect.match(/\(uid\)/g)?.length, 1);
});

check("mentre le note vengono rilette la proposta a schermo non si può scrivere", () => {
  const source = readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8");
  const write = source.slice(source.indexOf("const handleWrite"), source.indexOf("const discard"));
  assert.ok(before(write, "if (read.pending) return;", "applyCapturePlan("));
  assert.match(source, /disabled=\{read\.pending \|\| planIsEmpty\(selected\) \|\| blankTitles > 0 \|\| futureLogs > 0 \|\| unreadableDates > 0 \|\| impossibleDurations > 0\}/);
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
  assert.ok(handed.includes("...(belongsTo(stateUid, uid) ? state : defaultState),"));
  assert.ok(handed.includes("loadError: belongsTo(loadErrorUid, uid) ? loadError : null,"));
  assert.ok(handed.includes("isHydrated: uid === null ? isHydrated : isHydrated && belongsTo(hydratedUid, uid),"));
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
  assert.ok(capture.includes("await rereadAfterWrite();\n\n      return { createdTasks, createdSteps, createdLogs, failures };"));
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
  const source = readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8");
  const write = source.slice(source.indexOf("const handleWrite"), source.indexOf("const discard"));
  assert.ok(before(write, "writes.begin(startedBy, writing);", "await write.run("));
  assert.ok(before(write, "else if (write.isMounted() && sameReader(startedBy)) {", "if (!write.isMounted()) return;"));
  assert.ok(before(write, "if (!write.isMounted()) return;", "setWritten(outcome.value);"));
  const resume = source.slice(source.indexOf("const [resuming, setResuming]"), source.indexOf("const tasksById"));
  assert.ok(before(resume, "const waiting = uid ? writes.of(uid) : null;", "setResuming(true);"));
  // …and it is taken off the list by a page that stays, not by one mounted for an instant on
  // the way to the home page: leaving before the moment is up leaves the outcome for the next.
  // «On screen» is the verdict saying it: only for an account that may use the screen, once the
  // check is over. And a moment is a moment: not zero, not so long that every visit repeats it.
  assert.ok(before(resume, "if (!active) return;", "setShown(waiting);"));
  assert.ok(before(resume, "setShown(waiting);", "setWritten(outcome);"));
  assert.equal(resume.match(/writes\.settle\(/g)?.length, 1);
  assert.ok(source.includes('if (!shown || !uid || accessState !== "allowed") return;\n    const timer = window.setTimeout(() => writes.settle(uid, shown), OUTCOME_SEEN_MS);\n    return () => window.clearTimeout(timer);'));
  const seenMs = Number(source.match(/const OUTCOME_SEEN_MS = ([\d_]+);/)?.[1].replace(/_/g, ""));
  assert.ok(seenMs >= 1000 && seenMs <= 5000);
  // Whoever pressed the button is looking: its outcome goes at once, or it would be told again
  // at the next visit. Only an account being checked again waits its moment.
  assert.ok(write.includes('if (!done) writes.settle(startedBy, writing);\n    else if (write.isMounted() && sameReader(startedBy)) {\n      if (accessNow.current === "allowed") writes.settle(startedBy, writing);\n      else setShown(writing);\n    }'));
  assert.ok(source.includes("accessNow.current = accessState;"));
  // What was not written is said by name: the proposal is no longer on screen to compare with.
  const storeText = readFileSync(new URL("../src/hooks/useTaskStore.tsx", import.meta.url), "utf8");
  assert.ok(storeText.includes("Non sono riuscito a registrare la voce di work log «${log.message}»."));
  assert.ok(storeText.includes("gli step ${titles}."));
  // While it waits the notes cannot be read again: that is what would propose the work twice.
  assert.match(source, /write\.pending \|\|\n\s+resuming \|\|/);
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
  assert.ok(source.includes("{slowWrite && write.pending ? (") && source.includes("{slowWrite && !write.pending ? ("));
  assert.ok(source.includes("const left = SLOW_WRITE_MS - (Date.now() - (writes.since(uid) ?? Date.now()));"));
  // «Le note sopra restano» is said only where it is true: written from this page, notes there.
  const said = (notesKept: boolean) =>
    readCapture({ written: { createdTasks: 1, createdSteps: 0, createdLogs: 0, failures: [] }, notesKept })
      .detail.map((run) => run.text ?? "").join("");
  assert.ok(said(true).includes("Le note sopra restano"));
  assert.ok(!said(false).includes("Le note sopra restano"));
  assert.ok(source.includes('notesKept: writtenHere && notes.trim() !== "" && notes.trim() === planNotes.trim(),'));
  assert.ok(source.includes("setPlanNotes(sourceNotes);"));
  assert.ok(before(write, "setWrittenHere(true);", "setWritten(outcome.value);"));
  assert.ok(!resume.includes("setWrittenHere("));
});

check("una lettura che non torna viene lasciata dopo un tempo, con la sua frase", () => {
  const source = readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8");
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
  const source = readFileSync(new URL("../src/app/capture/page.tsx", import.meta.url), "utf8");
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
