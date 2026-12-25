# 05 · The timer goes

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: nothing in the code; placed after the themes by D29. Unblocks: 08, which replaces
> what the timer was for.

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`.

The owner's words: «c'è una specie di timer, o sbaglio? Il pain più difficile era che dovevo
avviarlo e ricordarmi di spegnerlo poi». He does not use it, the hours matter little to him
(D24), and he asked for it to be removed (D28).

It is also the most fragile part of the app:

- `src/hooks/useTimer.tsx` is 455 lines of session state in `localStorage` with cross-tab sync,
  `beginStop` / `endStop` / `claimRetry`, a stopped-not-saved state and `isLive`.
- `RunningSessionBar` (`src/components/AppShell.tsx:45-300`) carries the save, the retry, the
  discard, the twenty-second notice and the «task no longer exists» path.
- The store has a second write path for it: `createWorkLog(input, session)` writing under
  `sessionLogId`, and `hasSessionLog` (`src/hooks/useTaskStore.tsx:743-782`,
  `src/lib/readLedger.ts:60`).
- Eight of the entries under «Known risks and gaps» in CLAUDE.md are about a session: lost on
  sign-out, undiscardable while its task exists, saved after a discard, resurrected by another
  tab, overwritten after an edit, never tried from the Back cache, its log id taken by another
  account, stopped during a delete.

Who reads it: `src/app/page.tsx:43-55` (Oggi's «Stai lavorando»), `src/app/tasks/[id]/page.tsx`
(`handleStart` at 388, «Avvia» at 493 and 654, `clearTimer` after a delete at 411),
`src/lib/verdicts.ts` (`running` in `TodayInput` and `TaskInput`, lines 144, 212-219, 265-267 and
the task reading), `src/app/providers.tsx` (`TimerProvider`), `src/lib/dates.ts:154`
(`formatElapsed`).

## 2. Goal and criteria

The timer, its bar and everything that exists only for them leave the app. What was recorded
with it stays readable and keeps counting.

| # | Criterion | Proof |
|---|---|---|
| C1 | No screen offers «Avvia», no bar appears above the pages, nothing says «Stai lavorando» | Captures of every route after; `git grep -n "useTimer\|TimerProvider\|RunningSessionBar\|sessionLogId\|hasSessionLog\|formatElapsed\|chronostep.timer"` over `src/` and `tests/` returns nothing |
| C2 | Work logs written by the timer before today still show in the task's log, in Timeline, Report and Insights, with the same minutes as before | Seed has `stop` logs with `durationMinutes` and one paired `start`/`stop`: the totals of `/report` and `/insights` before and after are equal, figure by figure |
| C3 | A session left running or stopped in `localStorage` by the old build does nothing and is cleaned up | Script: plant a `chronostep.timer.v1` entry, load the app: no bar, no write, and the key is gone after the first render |
| C4 | The manual work-log entry is a note, with no «type» to choose | Capture of the dialog; a note created in the browser is read back from the emulator with `type: "note"` |
| C5 | Deleting a task still deletes its logs and steps | Script against the emulator, read back |
| C6 | Every verdict that could say a session was running has its next rule take over | `test:verdicts`: the cases of § 6 |

What the owner must see in the artifact: Oggi and a task page before and after; the log dialog;
the list of what no longer exists, in his words.

## 3. Decisions

**The owner's** (2026-12-25): D28 remove the timer — «Avvia», «Stop» and the bar go; «Passa a
questo / riprendi» leaves the series; sessions already recorded stay in the log and count as
hours he stated · D24 the hours matter little.

**Adopted, reversible:**

- **A21 · `start` and `stop` stay valid log types for reading**, and `buildTaskActivity` keeps
  pairing them. Nothing writes them any more.
- **A22 · The manual entry loses its type choice** and is always a `note`. A day and a duration
  for it arrive with spec 08; until then it is a note stamped now, as today.
- **A23 · Old `chronostep.timer.v1` entries are removed at mount**, once, by a few lines in
  `providers.tsx` that later specs may delete after a release has gone out.
- **A24 · The Firestore rules do not change.** They never knew about sessions.

## 4. The solution

### 4.1 Delete

- `src/hooks/useTimer.tsx`.
- In `src/components/AppShell.tsx`: `RunningSessionBar`, `SLOW_SAVE_MS`, `lookedAgain`, their
  imports, and `<RunningSessionBar />` in the shell.
- In `src/lib/readLedger.ts`: `sessionLogId`. The file keeps `settleRead` and its header loses
  the sentence about the session's one document.
- In `src/lib/dates.ts`: `formatElapsed`.
- In `src/lib/verdicts.ts`: `running` from `TodayInput` and `TaskInput`, the branches that read it
  (the «Stai lavorando…» sentence and the «Sei già in pista.» headline in `readToday`; the «Adesso
  c'è una sessione aperta…» sentence and the «Ci stai lavorando adesso.» headline in `readTask`),
  and `elapsedRuns`. The order of the remaining rules is unchanged.
  Two sentences that tell the reader to use the timer are reworded: in `readInsights`' sparse
  verdict, «Avvia il timer su un task, oppure aggiungi una nota con la durata.» becomes «Annota
  su un task che cosa hai fatto, con la durata se la sai.»; in `readSlice`, «oppure registra una
  sessione» becomes «oppure annota che cosa hai fatto».

### 4.2 Change

- `src/app/providers.tsx`: `TimerProvider` leaves the stack; the header comment is rewritten for
  the three providers that remain. Add, inside `Providers`, the one-time cleanup of A23:

```tsx
// The build before 2026-12 kept a running session here. Nothing reads it any more; left behind,
// it would be a few hundred bytes of someone's task title in storage for ever.
useEffect(() => {
  try {
    localStorage.removeItem("chronostep.timer.v1");
  } catch {
    // Site data blocked: there was nothing to keep either.
  }
}, []);
```

- `src/hooks/useTaskStore.tsx`: `createWorkLog(input)` loses its `session` parameter, always
  `addDoc`s and always awaits the re-read; `hasSessionLog` leaves the store and its type; `setDoc`
  leaves the imports if nothing else uses it.
- `src/app/page.tsx`: `useTimer`, `running`, and the `running` argument of `readToday` go.
- `src/app/tasks/[id]/page.tsx`: `useTimer`, `handleStart`, `startError`, `isTimerHere`,
  `isWorkingHere`, both «Avvia» buttons and the `clearTimer` call after a delete go;
  `WORKLOG_TYPES` and the type `<Select>` of the log dialog go, and `emptyLogForm` and the two
  saves write `type: "note"` (the edit of an existing `start` or `stop` log keeps its stored type:
  `updateWorkLog` is called without `type`). The log list still labels each entry by its type.
  The empty state at line 725 becomes: «Ancora niente. Annota qui sotto che cosa hai fatto.»
- `src/app/layout.tsx`: in `DIRECTION_CONTRACT`, FIRST VIEWPORT ends after «then today's work as
  narrated rows carrying their cost.» — the sentences about the running session go.

### 4.3 Keep

- `WorkLogType` stays `"start" | "stop" | "note"`; `src/lib/insights.ts` is untouched.
- `firestore.rules` is untouched.

## 5. Constraints and traps

- **«Never clear the timer before the work log is written»** and **«Never say "you are working on
  this" from `timerState.status`»** (AGENTS.md) describe code that no longer exists: delete both
  rules, do not rewrite them.
- **«No suite writes through the store, so drive a real write after touching `useTaskStore`»**
  (AGENTS.md). Here: create a note in the browser against the emulators and read it back (C4).
- **A comment that counts ages silently** (COMMENTS.md). `providers.tsx` says «the timer and the
  store both read the signed-in user»; `AppShell.tsx` and DESIGN.md say the read-only band sits
  «above the running-session bar»; grep the comments beside every name removed.
- **The independent reading must look for who else read the session**: the seed
  (`scripts/seed-emulator.mjs`, `scripts/seed-demo.mjs`) writes `start`/`stop` logs and may write a
  running session; a seed that plants one is changed to plant none.

## 6. Tests

| Suite | Check | Mutation |
|---|---|---|
| `test:verdicts` | `readToday` with nothing overdue and something due today reads «Oggi scade una cosa.»; with nothing due, «Oggi non scade niente.» — the rule that used to sit between them is gone and no input can reach it | Re-add a `running` branch |
| `test:verdicts` | `readTask` on an open task with steps reads «In corso.» / «Non è ancora partito.» as before | — |
| `test:capture` | Every check about a stopped session (`sessionLogId`, one instant, cleared after its log, what the bar offers) is **deleted with the code it held**; the check that the store's write guard does not call itself stays | — |
| `test:insights` | Unchanged and green: paired `start`/`stop` and explicit durations still count (C2) | — |
| `test:rules` | The flow «a session's log written twice under its own id» is deleted: the suite lists the writes the store performs, and this is no longer one | — |

## 7. Verification

**Before**: `/`, `/tasks/preventivo-rossi` with a session started by the real «Avvia» button
(WORKFLOW.md § 3), in Verdetto light, 1440 and 390; the same two with no session; `/report`,
`/insights`, `/timeline`; the log dialog.

**After**: the same; the session captures have no counterpart and are shown as «gone».

| Phase | Expected |
|---|---|
| A | `/report`, `/insights`, `/timeline` identical, figure by figure (C2). A task is created, a step's status changed, a note added |
| B | No object |
| C | C1, C3, C4 |
| D | With the client SDK: a `workLogs` document of type `stop` with a duration can still be created by a normal account (rules unchanged) |
| E | `npm run test:rules` |
| F | Look: Oggi and the task page in the four worlds, light. Use: the log dialog saves a note; delete a task that has logs (C5). Read: the new empty-state sentence; an agent that has not read this spec is asked what the task page offers to do |
| G | Emulators and `next dev` stopped by PID |

Impact on who uses the app: the «Avvia» buttons and the bar disappear. A session open in a tab at
the moment of the deploy is lost unsaved — the page of the artifact says so, first line.

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci». Before the merge the owner is told, in the artifact: *if a session is
running on the live site, stop it there first*. After: the live site shows no bar.

## 9. Documentation

- **PRODUCT.md**: Operating Context loses the timer bullet; Capabilities' domain model reads «Work
  log (notes, and the sessions of the old timer)»; the Cattura paragraph's «exactly like a timed
  session» becomes «exactly like any other duration». Positioning is **not** rewritten here: it is
  rewritten by spec 08, which is where the replacement lands — this spec only strikes «the timer
  points at one specific step».
- **DESIGN.md**: the component «Running Session Bar (signature)», the Chrome-Above Rule, the
  front-matter component `running-session-bar`, and every mention of the session bar in the
  Inversion Rule, the Read-Only Band and the Primary colour are removed or reworded.
  `.impeccable/design.json` follows.
- **CLAUDE.md**: «The session bar» bullet of «Latest», «Stopping the timer is two steps» under
  Load-bearing decisions, `useTimer` in Main modules, the eight session entries of Known risks,
  the `test:capture` and `test:rules` rows.
- **AGENTS.md**: the two rules of § 5, `useTimer` in Code organization, the triage checklist.
- **WORKFLOW.md § 3**: the bullet «A running session is started with the real «Avvia» button».
- **README.md**, **SETUP.md**: any mention of the timer.
- **Draft Release Temp.md**: the bullet «Added a live work-session timer…» is deleted — the timer
  was added and removed between two releases (it is not in `v.0.1.0`). Under «⚠️ Breaking
  Changes»: a manual work-log entry is always a note; `start` and `stop` can no longer be chosen.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| What replaces timed hours: worked days and attributed hours | 08 |
| A day and a duration on the manual note | 08 |
| Rewriting PRODUCT.md's Positioning and principle 4 | 08 |
| Removing the `start`/`stop` log types from the data model | Not planned: A21 |

---

`/implementa doc/spec/compagno/05-timer-removal.md` · Opus · medium · M · a deletion across the store,
the shell, the verdicts and five documents, where the risk is what still reads the thing removed.
