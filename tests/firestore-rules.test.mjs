/**
 * Firestore security rules verification.
 *
 * Run with: npm run test:rules
 * (which wraps this in `firebase emulators:exec` using firebase.test.json, so FIRESTORE_EMULATOR_HOST is
 * already set — on a port distinct from the development emulators, so both can run at once).
 *
 * Why this file exists
 * --------------------
 * These rules are the only boundary between two users' data — there is no server tier. A rules
 * regression is silent: the app keeps working perfectly for its owner while leaking to everyone
 * else. Syntax-checking the file proves nothing about that, so this exercises the boundary with
 * two real identities.
 *
 * The suite has three jobs:
 *   1. ATTACCHI  — a second account must not be able to read, take over, or delete another's data.
 *      `hijack` is the regression test for the OR-branch bug: `update` used to be authorised by the
 *      INCOMING userId alone, so writing {userId: <mine>} over someone else's document was allowed.
 *   2. FLUSSI APP — every write and query useTaskStore actually performs must still pass. The
 *      cascade-delete queries matter most: they filter on parentStepId/taskId with NO userId
 *      clause, so tightening the rules can break deletion without breaking anything else.
 *   3. VALIDAZIONE — malformed documents are rejected at creation.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const NOW = "2026-08-27T08:00:00.000Z";

// RULES_FILE lets the same suite be pointed at an older revision of the rules, which is how you
// confirm the suite is not vacuous: run it against the pre-fix rules and the ATTACCHI group must go red.
const rulesPath = process.env.RULES_FILE ?? join(repoRoot, "firestore.rules");

const testEnv = await initializeTestEnvironment({
  projectId: "demo-chronostep",
  firestore: { rules: readFileSync(rulesPath, "utf8") },
});

const alice = testEnv.authenticatedContext("alice").firestore();
const bob = testEnv.authenticatedContext("bob").firestore();
const anon = testEnv.unauthenticatedContext().firestore();

const task = (userId, overrides = {}) => ({
  userId,
  title: "Preventivo Rossi Imballaggi",
  description: null,
  status: "in_progress",
  priority: "high",
  tags: ["cliente"],
  dueDate: null,
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});

const step = (userId, taskId, overrides = {}) => ({
  userId,
  taskId,
  parentStepId: null,
  title: "Raccogliere costi materiali",
  description: null,
  status: "todo",
  order: 1,
  dueDate: null,
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});

const workLog = (userId, taskId, overrides = {}) => ({
  userId,
  taskId,
  stepId: null,
  message: "Chiuse le quotazioni cartone.",
  tags: ["cliente"],
  type: "note",
  timestamp: NOW,
  durationMinutes: null,
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});

/**
 * Reset to a known two-account fixture, with rules bypassed so setup can never be mistaken for a
 * rules pass. Called before every group: when the rules are broken the ATTACCHI group MUTATES this
 * data (that is the whole point of an attack succeeding), and a later group inheriting a hijacked
 * document would report cascading failures that say nothing about the group under test.
 */
const seed = async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "tasks", "taskA"), task("alice"));
    await setDoc(doc(db, "steps", "stepA"), step("alice", "taskA"));
    await setDoc(
      doc(db, "steps", "stepA-child"),
      step("alice", "taskA", { parentStepId: "stepA", title: "Sottopasso", order: 1 }),
    );
    await setDoc(doc(db, "workLogs", "logA"), workLog("alice", "taskA"));
    await setDoc(doc(db, "workLogs", "logA-step"), workLog("alice", "taskA", { stepId: "stepA" }));
    await setDoc(doc(db, "tasks", "taskB"), task("bob", { title: "Task di Bob" }));
  });
};

const results = [];
let failures = 0;

const check = async (group, name, run) => {
  try {
    await run();
    results.push({ group, name, ok: true });
  } catch (error) {
    failures += 1;
    results.push({ group, name, ok: false, detail: error.message });
  }
};

// ── 1. ATTACCHI ────────────────────────────────────────────────────────────────
const ATTACK = "ATTACCHI";
await seed();

await check(ATTACK, "bob non legge il task di alice", () =>
  assertFails(getDoc(doc(bob, "tasks", "taskA"))));

await check(ATTACK, "bob NON dirotta il task di alice riscrivendo userId (regressione)", () =>
  assertFails(updateDoc(doc(bob, "tasks", "taskA"), { userId: "bob", updatedAt: NOW })));

await check(ATTACK, "bob non modifica il task di alice lasciando userId invariato", () =>
  assertFails(updateDoc(doc(bob, "tasks", "taskA"), { title: "compromesso" })));

await check(ATTACK, "bob non elimina il task di alice", () =>
  assertFails(deleteDoc(doc(bob, "tasks", "taskA"))));

await check(ATTACK, "bob NON dirotta lo step di alice", () =>
  assertFails(updateDoc(doc(bob, "steps", "stepA"), { userId: "bob", updatedAt: NOW })));

await check(ATTACK, "bob NON dirotta il work log di alice", () =>
  assertFails(updateDoc(doc(bob, "workLogs", "logA"), { userId: "bob", updatedAt: NOW })));

await check(ATTACK, "bob non inietta uno step nel task di alice", () =>
  assertFails(addDoc(collection(bob, "steps"), step("bob", "taskA"))));

await check(ATTACK, "bob non inietta un work log nel task di alice", () =>
  assertFails(addDoc(collection(bob, "workLogs"), workLog("bob", "taskA"))));

await check(ATTACK, "bob non legge gli step di alice", () =>
  assertFails(getDocs(query(collection(bob, "steps"), where("taskId", "==", "taskA")))));

await check(ATTACK, "alice non cede il proprio task a bob", () =>
  assertFails(updateDoc(doc(alice, "tasks", "taskA"), { userId: "bob", updatedAt: NOW })));

await check(ATTACK, "alice non sposta il proprio step su un altro task", () =>
  assertFails(updateDoc(doc(alice, "steps", "stepA"), { taskId: "taskB", updatedAt: NOW })));

await check(ATTACK, "un utente non autenticato non legge nulla", () =>
  assertFails(getDoc(doc(anon, "tasks", "taskA"))));

// ── 2. FLUSSI APP ──────────────────────────────────────────────────────────────
// Each of these mirrors a real call site in src/hooks/useTaskStore.ts.
const APP = "FLUSSI APP";
await seed();

await check(APP, "alice legge il proprio task", () =>
  assertSucceeds(getDoc(doc(alice, "tasks", "taskA"))));

await check(APP, "createTask", () =>
  assertSucceeds(addDoc(collection(alice, "tasks"), task("alice", { title: "Nuovo task" }))));

await check(APP, "updateTask", () =>
  assertSucceeds(updateDoc(doc(alice, "tasks", "taskA"), { title: "Titolo aggiornato", updatedAt: NOW })));

await check(APP, "createStep", () =>
  assertSucceeds(addDoc(collection(alice, "steps"), step("alice", "taskA", { order: 2 }))));

await check(APP, "createStep annidato", () =>
  assertSucceeds(
    addDoc(collection(alice, "steps"), step("alice", "taskA", { parentStepId: "stepA", order: 2 })),
  ));

await check(APP, "updateStep (auto-complete degli antenati)", () =>
  assertSucceeds(updateDoc(doc(alice, "steps", "stepA"), { status: "done", updatedAt: NOW })));

await check(APP, "updateStepOrders (writeBatch)", () => {
  const batch = writeBatch(alice);
  batch.update(doc(alice, "steps", "stepA"), { order: 3, updatedAt: NOW });
  batch.update(doc(alice, "steps", "stepA-child"), { order: 1, updatedAt: NOW });
  return assertSucceeds(batch.commit());
});

// The stop writes with setDoc under an id made from the session (`sessionLogId`), so the first
// save goes through `create` and a repeated one through `update`: both have to pass, and another
// account must not write over a log that exists. (`create` does not look at the id: an account
// that knew another's uid and the millisecond a session began could take the id first, with a
// task of its own, and that stop would be refused. Not held by a rule; written among the limits.)
const SESSION_LOG = "session_alice_20260827T073000000Z";
const stopLog = workLog("alice", "taskA", { type: "stop", durationMinutes: 45, stepId: "stepA" });

await check(APP, "createWorkLog dallo stop del timer (setDoc sull'id della sessione)", () =>
  assertSucceeds(setDoc(doc(alice, "workLogs", SESSION_LOG), stopLog)));

await check(APP, "lo stesso stop salvato una seconda volta (setDoc sullo stesso id)", () =>
  assertSucceeds(setDoc(doc(alice, "workLogs", SESSION_LOG), stopLog)));

await check(ATTACK, "bob non scrive sul log di sessione di alice, pur conoscendone l'id", () =>
  assertFails(
    setDoc(doc(bob, "workLogs", SESSION_LOG), workLog("bob", "taskA", { type: "stop", durationMinutes: 1 })),
  ));

await check(APP, "updateWorkLog", () =>
  assertSucceeds(updateDoc(doc(alice, "workLogs", "logA"), { message: "nota rivista", updatedAt: NOW })));

// The cascade-delete queries below carry NO userId clause. They are the reason the rules keep the
// "reachable through the owning task or parent step" branches on read/delete.
await check(APP, "query snapshot: tasks where userId", () =>
  assertSucceeds(getDocs(query(collection(alice, "tasks"), where("userId", "==", "alice")))));

await check(APP, "cascade: steps where parentStepId (senza filtro userId)", () =>
  assertSucceeds(getDocs(query(collection(alice, "steps"), where("parentStepId", "==", "stepA")))));

await check(APP, "cascade: workLogs where taskId (senza filtro userId)", () =>
  assertSucceeds(getDocs(query(collection(alice, "workLogs"), where("taskId", "==", "taskA")))));

await check(APP, "cascade: workLogs where stepId (senza filtro userId)", () =>
  assertSucceeds(getDocs(query(collection(alice, "workLogs"), where("stepId", "==", "stepA")))));

await check(APP, "deleteWorkLog / deleteStep / deleteTask", async () => {
  await assertSucceeds(deleteDoc(doc(alice, "workLogs", "logA-step")));
  await assertSucceeds(deleteDoc(doc(alice, "steps", "stepA-child")));
  await assertSucceeds(deleteDoc(doc(alice, "tasks", "taskA")));
});

// ── 3. VALIDAZIONE ─────────────────────────────────────────────────────────────
const VALID = "VALIDAZIONE";
await seed();

await check(VALID, "status fuori enum rifiutato", () =>
  assertFails(addDoc(collection(alice, "tasks"), task("alice", { status: "qualsiasi" }))));

await check(VALID, "titolo vuoto rifiutato", () =>
  assertFails(addDoc(collection(alice, "tasks"), task("alice", { title: "" }))));

await check(VALID, "titolo oltre il limite rifiutato", () =>
  assertFails(addDoc(collection(alice, "tasks"), task("alice", { title: "x".repeat(501) }))));

await check(VALID, "priority fuori enum rifiutata", () =>
  assertFails(addDoc(collection(alice, "tasks"), task("alice", { priority: "urgentissima" }))));

await check(VALID, "tipo di work log fuori enum rifiutato", () =>
  assertFails(addDoc(collection(alice, "workLogs"), workLog("alice", "taskB", { type: "boh" }))));

await check(VALID, "step con order non numerico rifiutato", () =>
  assertFails(addDoc(collection(alice, "steps"), step("alice", "taskB", { order: "primo" }))));

// ── 4. ACCOUNT DIMOSTRATIVO ────────────────────────────────────────────────────
//
// L'account demo è in sola lettura, e queste regole sono l'unico posto che possa renderlo vero: le
// sue credenziali sono stampate sulla schermata di accesso, quindi "l'account demo" vuol dire
// "chiunque abbia il link", e l'interfaccia che gli nasconde i pulsanti è JavaScript servito a quel
// chiunque.
//
// Ogni verifica qui è una COPPIA sullo stesso identico documento: `demo` deve fallire dove `dana`
// riesce. Un test negativo da solo non proverebbe niente — passerebbe anche con delle regole che
// vietano quella scrittura a tutti.
const DEMO = "ACCOUNT DIMOSTRATIVO";
const DEMO_EMAIL = "admin@example.com";

// Stesso uid non serve: contano l'email nel token e la proprietà del documento.
const demo = testEnv.authenticatedContext("demoUser", { email: DEMO_EMAIL }).firestore();
// Il controllo positivo: un account qualunque, con un'email qualunque, e i suoi stessi documenti.
const dana = testEnv.authenticatedContext("dana", { email: "dana@example.com" }).firestore();

await testEnv.clearFirestore();
await testEnv.withSecurityRulesDisabled(async (context) => {
  const db = context.firestore();
  for (const [uid, suffix] of [
    ["demoUser", "Demo"],
    ["dana", "Dana"],
  ]) {
    await setDoc(doc(db, "tasks", `task${suffix}`), task(uid));
    await setDoc(doc(db, "steps", `step${suffix}`), step(uid, `task${suffix}`));
    await setDoc(doc(db, "workLogs", `log${suffix}`), workLog(uid, `task${suffix}`));
  }
});

await check(DEMO, "il demo LEGGE i propri task (la vetrina deve restare visibile)", () =>
  assertSucceeds(getDoc(doc(demo, "tasks", "taskDemo"))));

await check(DEMO, "il demo legge i propri step e work log", async () => {
  await assertSucceeds(getDoc(doc(demo, "steps", "stepDemo")));
  await assertSucceeds(getDoc(doc(demo, "workLogs", "logDemo")));
});

await check(DEMO, "controllo positivo — dana crea un task", () =>
  assertSucceeds(addDoc(collection(dana, "tasks"), task("dana", { title: "Task di Dana" }))));

await check(DEMO, "il demo NON crea un task", () =>
  assertFails(addDoc(collection(demo, "tasks"), task("demoUser", { title: "Task del demo" }))));

await check(DEMO, "controllo positivo — dana modifica il proprio task", () =>
  assertSucceeds(updateDoc(doc(dana, "tasks", "taskDana"), { title: "Rinominato", updatedAt: NOW })));

await check(DEMO, "il demo NON modifica il proprio task", () =>
  assertFails(updateDoc(doc(demo, "tasks", "taskDemo"), { title: "Rinominato", updatedAt: NOW })));

await check(DEMO, "controllo positivo — dana crea uno step sul proprio task", () =>
  assertSucceeds(addDoc(collection(dana, "steps"), step("dana", "taskDana", { title: "Nuovo" }))));

await check(DEMO, "il demo NON crea uno step sul proprio task", () =>
  assertFails(addDoc(collection(demo, "steps"), step("demoUser", "taskDemo", { title: "Nuovo" }))));

await check(DEMO, "controllo positivo — dana registra una voce di work log", () =>
  assertSucceeds(addDoc(collection(dana, "workLogs"), workLog("dana", "taskDana"))));

await check(DEMO, "il demo NON registra una voce di work log", () =>
  assertFails(addDoc(collection(demo, "workLogs"), workLog("demoUser", "taskDemo"))));

await check(DEMO, "controllo positivo — dana cancella il proprio step", () =>
  assertSucceeds(deleteDoc(doc(dana, "steps", "stepDana"))));

await check(DEMO, "il demo NON cancella il proprio step", () =>
  assertFails(deleteDoc(doc(demo, "steps", "stepDemo"))));

await check(DEMO, "il demo NON cancella il proprio task né il proprio work log", async () => {
  await assertFails(deleteDoc(doc(demo, "workLogs", "logDemo")));
  await assertFails(deleteDoc(doc(demo, "tasks", "taskDemo")));
});

// L'email si confronta senza distinzione di maiuscole: Firebase Auth non normalizza il caso, e un
// accesso con "Admin@Example.com" è lo stesso account.
await check(DEMO, "il demo è riconosciuto anche scritto in maiuscolo", () => {
  const shouty = testEnv.authenticatedContext("demoUser", { email: "Admin@Example.COM" }).firestore();
  return assertFails(addDoc(collection(shouty, "tasks"), task("demoUser", { title: "Aggirato" })));
});

await check(DEMO, "un account senza email nel token scrive normalmente", () => {
  const tokenless = testEnv.authenticatedContext("erin").firestore();
  return assertSucceeds(addDoc(collection(tokenless, "tasks"), task("erin", { title: "Di Erin" })));
});

// ── Impostazioni dell'account ─────────────────────────────────────────────────
const SETTINGS = "IMPOSTAZIONI — un documento per account, col nome del suo uid";
await seed();

const settings = (userId, overrides = {}) => ({ userId, world: "erg", updatedAt: NOW, ...overrides });

await check(SETTINGS, "alice legge le proprie impostazioni prima che esistano", () =>
  assertSucceeds(getDoc(doc(alice, "userSettings", "alice"))));

await check(SETTINGS, "alice crea e poi aggiorna le proprie impostazioni", async () => {
  await assertSucceeds(setDoc(doc(alice, "userSettings", "alice"), settings("alice"), { merge: true }));
  await assertSucceeds(
    setDoc(doc(alice, "userSettings", "alice"), settings("alice", { world: "verdetto" }), { merge: true }),
  );
});

await check(SETTINGS, "alice aggiunge due parole, una scrittura l'una, e ci sono entrambe", async () => {
  for (const word of ["fenicottero", "ornitorinco"]) {
    await assertSucceeds(
      setDoc(
        doc(alice, "userSettings", "alice"),
        { userId: "alice", vocabulary: arrayUnion(word), updatedAt: NOW },
        { merge: true },
      ),
    );
  }
  const saved = (await getDoc(doc(alice, "userSettings", "alice"))).data();
  if (JSON.stringify(saved.vocabulary) !== '["fenicottero","ornitorinco"]') {
    throw new Error(`il vocabolario è ${JSON.stringify(saved.vocabulary)}`);
  }
});

await check(SETTINGS, "bob NON legge le impostazioni di alice", () =>
  assertFails(getDoc(doc(bob, "userSettings", "alice"))));

await check(SETTINGS, "bob NON scrive le impostazioni di alice, nemmeno firmandosi", async () => {
  await assertFails(setDoc(doc(bob, "userSettings", "alice"), settings("alice"), { merge: true }));
  await assertFails(setDoc(doc(bob, "userSettings", "alice"), settings("bob"), { merge: true }));
});

await check(SETTINGS, "senza accesso NON si legge né si scrive", async () => {
  await assertFails(getDoc(doc(anon, "userSettings", "alice")));
  await assertFails(setDoc(doc(anon, "userSettings", "alice"), settings("alice"), { merge: true }));
});

await check(SETTINGS, "alice NON salva a nome di bob, né un tema di 41 caratteri", async () => {
  await assertFails(setDoc(doc(alice, "userSettings", "alice"), settings("bob"), { merge: true }));
  await assertFails(
    setDoc(doc(alice, "userSettings", "alice"), settings("alice", { world: "x".repeat(41) }), { merge: true }),
  );
  await assertSucceeds(
    setDoc(doc(alice, "userSettings", "alice"), settings("alice", { world: "x".repeat(40) }), { merge: true }),
  );
});

await check(SETTINGS, "il demo legge le proprie impostazioni ma NON le scrive", async () => {
  await assertSucceeds(getDoc(doc(demo, "userSettings", "demoUser")));
  await assertFails(setDoc(doc(demo, "userSettings", "demoUser"), settings("demoUser"), { merge: true }));
});

await check(SETTINGS, "controllo positivo — dana scrive le proprie", () =>
  assertSucceeds(setDoc(doc(dana, "userSettings", "dana"), settings("dana"), { merge: true })));

// ── Report ─────────────────────────────────────────────────────────────────────
await testEnv.cleanup();

let currentGroup = "";
for (const result of results) {
  if (result.group !== currentGroup) {
    currentGroup = result.group;
    console.log(`\n  ${currentGroup}`);
  }
  console.log(`   ${result.ok ? "PASS" : "FAIL"}  ${result.name}`);
  if (!result.ok) console.log(`         ${result.detail}`);
}

console.log(`\n  ${results.length - failures}/${results.length} verifiche superate\n`);
process.exit(failures > 0 ? 1 : 0);
