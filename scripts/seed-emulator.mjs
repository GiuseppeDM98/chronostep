/**
 * Fills the Firebase emulators with a plausible account, for local development and for looking at
 * populated screens.
 *
 * Run with: npm run seed  (the emulators must already be running: npm run emulators)
 *
 * Everything is generated RELATIVE to today, so the fixture never goes stale: the verdicts always
 * have something current to say, the calendar always covers the visible month, and there is always a
 * previous month to set beside it.
 *
 * It writes through the rules-unit-testing harness with rules disabled — seeding is setup, and a
 * fixture that has to satisfy the security rules would quietly become a second, weaker test of them.
 */
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { collection, doc, setDoc } from "firebase/firestore";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_ID = process.env.SEED_PROJECT_ID ?? "chronostep-9ab39";
const EMAIL = process.env.SEED_EMAIL ?? "demo@chronostep.local";
const PASSWORD = process.env.SEED_PASSWORD ?? "chronostep";

process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099";

// ── Auth ─────────────────────────────────────────────────────────────────────

/** Creates the account in the Auth emulator, or signs in when it already exists. Returns the uid. */
const ensureUser = async () => {
  const base = `http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts`;
  const body = JSON.stringify({ email: EMAIL, password: PASSWORD, returnSecureToken: true });
  const headers = { "Content-Type": "application/json" };

  const signUp = await fetch(`${base}:signUp?key=fake-api-key`, { method: "POST", headers, body });
  if (signUp.ok) return (await signUp.json()).localId;

  const signIn = await fetch(`${base}:signInWithPassword?key=fake-api-key`, {
    method: "POST",
    headers,
    body,
  });
  if (signIn.ok) return (await signIn.json()).localId;

  throw new Error(`Auth emulator non raggiungibile su ${AUTH_HOST}: ${await signUp.text()}`);
};

// ── Date helpers ─────────────────────────────────────────────────────────────

const pad = (value) => String(value).padStart(2, "0");
const dayKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
const at = (date, hours, minutes) => {
  const stamped = new Date(date);
  stamped.setHours(hours, minutes, 0, 0);
  return stamped.toISOString();
};

const now = new Date();
const today = dayKey(now);

const isWorkday = (date) => date.getDay() !== 0 && date.getDay() !== 6;
/** The nth working day after today, or before it when `count` is negative. Found by walking. */
const workday = (count) => {
  const direction = count < 0 ? -1 : 1;
  let cursor = now;
  for (let left = Math.abs(count); left > 0; ) {
    cursor = addDays(cursor, direction);
    if (isWorkday(cursor)) left -= 1;
  }
  return cursor;
};
/** W(n): the nth working day before today, as a day key. F(n): the nth after. */
const W = (count) => dayKey(workday(-count));
const F = (count) => dayKey(workday(count));
/** The last Saturday before today: a day off on which something was written down. */
const lastSaturday = (() => {
  let cursor = addDays(now, -1);
  while (cursor.getDay() !== 6) cursor = addDays(cursor, -1);
  return cursor;
})();
const endOfMonth = dayKey(new Date(now.getFullYear(), now.getMonth() + 1, 0));

// ── Fixture ──────────────────────────────────────────────────────────────────

const build = (userId) => {
  const stamp = at(addDays(now, -21), 9, 0);
  const base = { userId, createdAt: stamp, updatedAt: stamp };

  const tasks = [
    {
      id: "preventivo-rossi",
      ...base,
      title: "Preventivo Rossi Imballaggi",
      description: "Offerta per 12.000 scatole americane, consegna a settembre.",
      status: "in_progress",
      priority: "high",
      tags: ["cliente", "preventivo"],
      dueDate: today,
    },
    {
      id: "migrazione-listino",
      ...base,
      title: "Migrazione listino 2026",
      description: "Allineare i codici articolo al nuovo listino.",
      status: "in_progress",
      priority: "medium",
      tags: ["interno", "listino"],
      dueDate: today,
    },
    {
      id: "contratto-fornitore",
      ...base,
      title: "Revisione contratto fornitore",
      description: null,
      status: "blocked",
      priority: "high",
      tags: ["legale"],
      dueDate: dayKey(addDays(now, 2)),
      waitingFor: "lo studio legale",
      waitingSince: W(2),
    },
    {
      id: "report-mensile",
      ...base,
      title: "Report mensile",
      description: null,
      status: "todo",
      priority: "low",
      tags: ["reportistica"],
      dueDate: endOfMonth,
    },
    {
      // The other end of the granularity range: a reminder with no structure at all.
      id: "mail-bianchi",
      ...base,
      title: "Mandare la mail a Bianchi",
      description: null,
      status: "todo",
      priority: null,
      tags: [],
      dueDate: null,
    },
    {
      id: "archivio-2025",
      ...base,
      title: "Sistemare l'archivio 2025",
      description: null,
      status: "done",
      priority: null,
      tags: ["interno"],
      dueDate: dayKey(addDays(now, -9)),
    },
    {
      // The one with a whole history: a start, two moves of the deadline, steps closed on days.
      id: "revisione-catalogo",
      ...base,
      title: "Revisione del catalogo",
      description: null,
      status: "in_progress",
      priority: "medium",
      tags: ["interno", "catalogo"],
      dueDate: F(10),
      startedOn: W(8),
    },
    {
      // With «Migrazione listino 2026» it makes «il listino» ambiguous, on purpose.
      id: "listino-ricambi",
      ...base,
      title: "Listino ricambi",
      description: null,
      status: "todo",
      priority: "low",
      tags: ["listino"],
      dueDate: null,
    },
    {
      id: "revisione-mensile",
      ...base,
      title: "Revisione mensile",
      description: null,
      status: "todo",
      priority: null,
      tags: [],
      dueDate: null,
    },
    {
      id: "etichette-magazzino",
      ...base,
      title: "Etichette magazzino",
      description: null,
      status: "done",
      priority: null,
      tags: ["interno"],
      dueDate: null,
      startedOn: W(30),
      closedOn: W(26),
      estimateMinutes: 16 * 60,
      estimateBy: "me",
    },
    {
      id: "scheda-scatole",
      ...base,
      title: "Scheda tecnica scatole",
      description: null,
      status: "done",
      priority: null,
      tags: ["interno"],
      dueDate: null,
      startedOn: W(22),
      closedOn: W(20),
      estimateMinutes: 8 * 60,
      estimateBy: "me",
    },
    {
      id: "ordine-pallet",
      ...base,
      title: "Ordine pallet",
      description: null,
      status: "done",
      priority: null,
      tags: ["interno"],
      dueDate: null,
      startedOn: W(15),
      closedOn: W(8),
      estimateMinutes: 24 * 60,
      estimateBy: "ai",
    },
  ];

  const step = (id, taskId, title, status, order, extra = {}) => ({
    id,
    ...base,
    taskId,
    parentStepId: null,
    title,
    description: null,
    status,
    order,
    dueDate: null,
    ...extra,
  });

  const steps = [
    step("s1", "preventivo-rossi", "Aprire la commessa", "done", 1),
    step("s2", "preventivo-rossi", "Preparare la base di calcolo", "in_progress", 2),
    step("s2a", "preventivo-rossi", "Raccogliere costi materiali", "in_progress", 1, {
      parentStepId: "s2",
      dueDate: today,
    }),
    step("s2b", "preventivo-rossi", "Calcolare i tempi macchina", "done", 2, { parentStepId: "s2" }),
    step("s2c", "preventivo-rossi", "Aggiungere margine commerciale", "todo", 3, { parentStepId: "s2" }),
    step("s3", "preventivo-rossi", "Redigere l'offerta", "todo", 3),
    step("s3a", "preventivo-rossi", "Impaginare il documento", "todo", 1, { parentStepId: "s3" }),
    step("s4", "preventivo-rossi", "Inviare al cliente", "todo", 4),

    step("m1", "migrazione-listino", "Esportare il listino vecchio", "done", 1),
    step("m2", "migrazione-listino", "Verificare i codici articolo", "todo", 2, { dueDate: today }),
    step("m3", "migrazione-listino", "Caricare il nuovo listino", "todo", 3),

    step("c1", "contratto-fornitore", "Rileggere le clausole di recesso", "in_progress", 1),

    step("r1", "revisione-catalogo", "Raccogliere le schede prodotto", "done", 1, {
      startedOn: W(8),
      closedOn: W(5),
    }),
    step("r2", "revisione-catalogo", "Controllare i codici", "in_progress", 2, { startedOn: W(5) }),
    step("r2a", "revisione-catalogo", "Codici delle scatole", "done", 1, {
      parentStepId: "r2",
      startedOn: W(5),
      closedOn: W(1),
    }),
    step("r2b", "revisione-catalogo", "Codici dei sacchetti", "todo", 2, { parentStepId: "r2" }),
    step("r3", "revisione-catalogo", "Mandare in stampa", "todo", 3),
  ];

  // The history. Every date above that comes from a change of status has its record here, at noon
  // of its day; «Sistemare l'archivio 2025» has none: it was closed before the history began.
  const changes = [];
  const change = (taskId, stepId, field, from, to, daysBack, reason = null) => {
    const day = workday(-daysBack);
    changes.push({
      id: `change-${changes.length + 1}`,
      userId,
      taskId,
      stepId,
      field,
      from,
      to,
      // One second apart: several changes of one noon keep the order they are written in.
      at: new Date(new Date(at(day, 12, 0)).getTime() + changes.length * 1000).toISOString(),
      day: dayKey(day),
      reason,
      cause: null,
      correction: false,
      via: "hand",
    });
  };
  const moved = (taskId, stepId, from, to, daysBack) =>
    change(taskId, stepId, "status", from, to, daysBack);

  moved("revisione-catalogo", null, "todo", "in_progress", 8);
  moved("revisione-catalogo", "r1", "todo", "in_progress", 8);
  moved("revisione-catalogo", "r1", "in_progress", "done", 5);
  moved("revisione-catalogo", "r2", "todo", "in_progress", 5);
  moved("revisione-catalogo", "r2a", "todo", "in_progress", 5);
  moved("revisione-catalogo", "r2a", "in_progress", "done", 1);
  change("revisione-catalogo", null, "dueDate", F(3), F(6), 4, "manca il listino");
  change("revisione-catalogo", null, "dueDate", F(6), F(10), 2);

  for (const [taskId, start, close] of [
    ["etichette-magazzino", 30, 26],
    ["scheda-scatole", 22, 20],
    ["ordine-pallet", 15, 8],
  ]) {
    moved(taskId, null, "todo", "in_progress", start);
    moved(taskId, null, "in_progress", "done", close);
  }

  moved("contratto-fornitore", null, "in_progress", "blocked", 2);

  // Sessions spread over the last seven weeks, so the calendar fills and the previous month has
  // days and hours of its own. Weekends stay light, as they would in a real diary.
  const workLogs = [];
  const sessions = [
    { offset: -46, minutes: 150, task: "migrazione-listino", tags: ["interno", "listino"], note: "Estratto e ripulito il listino vecchio." },
    { offset: -44, minutes: 95, task: "migrazione-listino", tags: ["listino"], note: null },
    { offset: -40, minutes: 210, task: "contratto-fornitore", tags: ["legale"], note: "Prima lettura integrale del contratto." },
    { offset: -37, minutes: 120, task: "migrazione-listino", tags: ["listino"] },
    { offset: -33, minutes: 180, task: "contratto-fornitore", tags: ["legale"] },
    { offset: -30, minutes: 75, task: "archivio-2025", tags: ["interno"] },
    { offset: -24, minutes: 165, task: "migrazione-listino", tags: ["interno", "listino"] },
    { offset: -21, minutes: 240, task: "preventivo-rossi", tags: ["cliente", "preventivo"], note: "Aperta la commessa e raccolti i disegni." },
    { offset: -18, minutes: 90, task: "archivio-2025", tags: ["interno"] },
    { offset: -16, minutes: 135, task: "preventivo-rossi", tags: ["cliente"], step: "s1" },
    { offset: -14, minutes: 60, task: "contratto-fornitore", tags: ["legale"] },
    { offset: -11, minutes: 195, task: "preventivo-rossi", tags: ["preventivo"], step: "s2", note: "Impostato il foglio di calcolo dei costi." },
    { offset: -9, minutes: 80, task: "archivio-2025", tags: ["interno"], note: "Chiuso l'archivio del 2025." },
    { offset: -7, minutes: 145, task: "preventivo-rossi", tags: ["cliente", "preventivo"], step: "s2b" },
    { offset: -4, minutes: 110, task: "migrazione-listino", tags: ["listino"], step: "m1" },
    { offset: -2, minutes: 200, task: "preventivo-rossi", tags: ["cliente"], step: "s2a", note: "Confrontate tre offerte di cartone." },
    { offset: -1, minutes: 190, task: "preventivo-rossi", tags: ["cliente", "preventivo"], step: "s2a", note: "Chiuse le quotazioni cartone con tre fornitori." },
    { offset: 0, minutes: 72, task: "preventivo-rossi", tags: ["cliente"], step: "s2a", note: "Ripreso il calcolo dei costi materiali." },
  ];

  // The last working day and the last Saturday hold only what is planted on them below, whatever
  // day the seed runs on: a session that falls there goes to the third working day back.
  const reserved = new Set([W(1), dayKey(lastSaturday)]);

  sessions.forEach((session, index) => {
    const meant = addDays(now, session.offset);
    const day = reserved.has(dayKey(meant)) ? workday(-3) : meant;
    workLogs.push({
      id: `log-${index}`,
      userId,
      taskId: session.task,
      stepId: session.step ?? null,
      message: session.note ?? null,
      tags: session.tags,
      type: "stop",
      timestamp: at(day, 11 + (index % 6), (index * 7) % 60),
      durationMinutes: session.minutes,
      createdAt: stamp,
      updatedAt: stamp,
    });
  });

  workLogs.push({
    id: "log-nota",
    userId,
    taskId: "preventivo-rossi",
    stepId: null,
    message: "Il cliente ha chiesto anche la variante con stampa a due colori.",
    tags: ["cliente"],
    type: "note",
    timestamp: at(workday(-1), 9, 52),
    durationMinutes: null,
    createdAt: stamp,
    updatedAt: stamp,
  });

  const note = (id, taskId, day, durationMinutes, message) =>
    workLogs.push({
      id,
      userId,
      taskId,
      stepId: null,
      message,
      tags: [],
      type: "note",
      timestamp: at(day, 12, 0),
      durationMinutes,
      createdAt: stamp,
      updatedAt: stamp,
    });
  note("log-listino", "migrazione-listino", workday(-1), 120, "Ricontrollati i codici doppi.");
  // «Ci ho lavorato oggi», pressed on a day that the note of that morning already counts.
  workLogs.push({
    id: "log-segno",
    userId,
    taskId: "preventivo-rossi",
    stepId: null,
    message: null,
    tags: [],
    type: "mark",
    timestamp: at(workday(-1), 17, 30),
    durationMinutes: null,
    createdAt: stamp,
    updatedAt: stamp,
  });
  note("log-sabato", "migrazione-listino", lastSaturday, null, "Riletto il listino a casa.");
  note("log-etichette", "etichette-magazzino", workday(-29), 120, "Provate le etichette nuove.");
  note("log-scheda", "scheda-scatole", workday(-21), 90, "Misurate le scatole campione.");
  note("log-pallet", "ordine-pallet", workday(-14), 180, "Confrontati due fornitori di pallet.");

  return { tasks, steps, workLogs, changes };
};

// ── Write ────────────────────────────────────────────────────────────────────

const userId = await ensureUser();

const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: { rules: readFileSync(join(repoRoot, "firestore.rules"), "utf8") },
});

await testEnv.clearFirestore();
const { tasks, steps, workLogs, changes } = build(userId);

await testEnv.withSecurityRulesDisabled(async (context) => {
  const db = context.firestore();
  const write = (name, records) =>
    Promise.all(
      records.map(({ id, ...data }) => setDoc(doc(collection(db, name), id), data)),
    );
  await write("tasks", tasks);
  await write("steps", steps);
  await write("workLogs", workLogs);
  await write("changes", changes);
});

await testEnv.cleanup();

console.log(`
  Emulatori popolati.
    utente     ${EMAIL} / ${PASSWORD}   (uid ${userId})
    task       ${tasks.length}
    step       ${steps.length}
    work log   ${workLogs.length}
    storia     ${changes.length}

  Avvia l'app contro gli emulatori:
    NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev
`);
