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
(`handleStart` at 388, «Avvia» at 493 and 661, `clearTimer` after a delete at 411),
`src/lib/verdicts.ts` (`running` in `TodayInput` and `TaskInput`, lines 150, 218-225, 275-277 and
the task reading), `src/app/providers.tsx` (`TimerProvider`), `src/lib/dates.ts:154`
(`formatElapsed`), `scripts/screenshots.mjs:108-137` (one capture of a live session).

## 2. Goal and criteria

The timer, its bar and everything that exists only for them leave the app. What was recorded
with it stays readable and keeps counting.

| # | Criterion | Proof |
|---|---|---|
| C1 | No screen offers «Avvia», no bar appears above the pages, nothing says «Stai lavorando» | Captures of every route after; `git grep -n "useTimer\|TimerProvider\|RunningSessionBar\|sessionLogId\|hasSessionLog\|formatElapsed\|formatInstantDate\|chronostep\.timer\|isLive\|stoppedAt\|previewStop\|clearTimer\|beginStop\|startTimer\|elapsedRuns\|Avvia" -- src tests scripts/screenshots.mjs` returns one line: the `removeItem("chronostep.timer.v1")` in `src/app/providers.tsx` |
| C2 | Work logs written by the timer before today still show in the task's log, in Timeline, Report and Insights, with the same minutes as before | The seed has only `stop` logs with a duration; the throwaway script of § 7 adds a `start`/`stop` pair without duration, an orphan `start` and a pair longer than 12 hours. The totals of `/report` and `/insights` before and after are equal, figure by figure, and the 90 minutes of the pair are in both |
| C3 | A session left running or stopped in `localStorage` by the old build does nothing and is cleaned up | Script: the entry the old build wrote when «Avvia» was pressed, loaded on the starting code (the bar shows: the check seen failing), then on the new code; and the same entry with a `stoppedAt` added, on the new code only, because the old one would save it. On the new code, both times: no bar, the same number of `workLogs` documents, and the key gone once the page has mounted |
| C4 | The manual work-log entry is a note, with no «type» to choose; editing an old entry leaves its type and its minutes | Capture of the dialog; a note created in the browser is read back from the emulator with `type: "note"`; the message of the paired `stop` is edited in the browser, and read back it is still a `stop` and the task's total has not moved |
| C5 | Deleting a task still deletes its logs and steps | Script against the emulator, read back |
| C6 | Every verdict that could say a session was running has its next rule take over | `test:verdicts`: the cases of § 6 |

What the owner must see in the artifact: Oggi and a task page before and after; the log dialog;
the list of what no longer exists, in his words.

## 3. Decisions

**The owner's** (2026-12-25): D28 remove the timer — «Avvia», «Stop» and the bar go; «Passa a
questo / riprendi» leaves the series; sessions already recorded stay in the log and count as
hours he stated · D24 the hours matter little · D45 the header has two rows, from spec 01: the bar
that goes was under them, and nothing takes its place · D51 the app's word is «task»: no sentence
written here says «lavoro» for one.

**Adopted, reversible:**

- **A21 · `start` and `stop` stay valid log types for reading**, and `buildTaskActivity` keeps
  pairing them. Nothing writes them any more.
- **A22 · The manual entry loses its type choice** and is always a `note`. A day and a duration
  for it arrive with spec 08; until then it is a note stamped now, as today.
- **A23 · Old `chronostep.timer.v1` entries are removed at mount** by a few lines in
  `providers.tsx`. They stay: no later spec removes them.
- **A24 · The Firestore rules do not change.** They never knew about sessions.
- **A100 · The log list stays as it is**: it shows date, minutes, step, message and tags, never the
  type. An old `start` with no message is a row with its time alone, as today.
- **A101 · The empty log names the control that fills it**: «Ancora niente. Con «Aggiungi» annoti
  che cosa hai fatto.»; the read-only account, which has no «Aggiungi», reads «Ancora niente.»
- **A102 · Insights asks for hours, not sessions**: «Serve qualche ora registrata prima che un
  confronto fra mesi voglia dire qualcosa. Annota su un task che cosa hai fatto.» Spec 08 adds the
  duration to the second sentence, with the field that takes it.

## 4. The solution

### 4.1 Delete

- `src/hooks/useTimer.tsx`.
- In `src/components/AppShell.tsx`: `RunningSessionBar`, `SLOW_SAVE_MS`, `lookedAgain`, their
  imports, and `<RunningSessionBar />` in the shell. With the bar goes the check of `test:themes`
  on the link of the inverted bar («un link sulla barra invertita…»), which looks for it there.
- In `src/lib/readLedger.ts`: `sessionLogId` with its comment. The file keeps `settleRead`, and its
  header as it is.
- In `src/lib/dates.ts`: `formatElapsed`, and `formatInstantDate`, which only the bar used.
- In `scripts/screenshots.mjs`: the block that captures a live session
  (`oggi-sessione-in-corso.png`), with its comment.
- `doc/screenshots/sessione-in-corso.png`.
- In `src/lib/verdicts.ts`: `running` from `TodayInput` and `TaskInput`, the branches that read it
  (the «Stai lavorando…» sentence and the «Sei già in pista.» headline in `readToday`; the «Adesso
  c'è una sessione aperta…» sentence and the «Ci stai lavorando adesso.» headline in `readTask`),
  and `elapsedRuns`. The order of the remaining rules is unchanged.
  Two sentences that tell the reader to use the timer are reworded: the detail of `readInsights`'
  sparse verdict becomes the text of A102; in `readSlice`, «oppure registra una sessione» becomes
  «oppure annota che cosa hai fatto».

### 4.2 Change

- `src/app/providers.tsx`: `TimerProvider` leaves the stack; the header comment is rewritten for
  the providers that remain (`ThemeProvider`, `AuthProvider`, `SettingsProvider`,
  `TaskStoreProvider`): the settings and the store read the signed-in user, and the store is above
  the pages because they share one archive and the chrome asks it whether the account is read-only.
  `Providers` gets a function body, for the cleanup of A23:

```tsx
// An earlier build kept a running session under this key. Nothing reads it any more; left behind,
// it would be a few hundred bytes of someone's task title in storage for ever.
useEffect(() => {
  try {
    localStorage.removeItem("chronostep.timer.v1");
  } catch {
    // Site data blocked: there was nothing to keep either.
  }
}, []);
```

- `src/hooks/useTaskStore.tsx`: `createWorkLog: (input: CreateWorkLogInput) => Promise<void>` loses
  its `session` parameter, always `addDoc`s and ends with `await rereadAfterWrite();`;
  `hasSessionLog` leaves the store and its type; `setDoc` and `sessionLogId` leave the imports.
- `src/app/page.tsx`: `useTimer`, `running`, and the `running` argument of `readToday` go.
- `src/app/tasks/[id]/page.tsx`:
  - `useTimer`, `handleStart`, `startError` and its `ErrorNote`, `isTimerHere`, `isWorkingHere`,
    `runningStepId`, `runningStepTitle` and the `running` argument of `readTask` go;
  - both «Avvia» buttons go, and the `w-12` slot of the step row goes with its button: left there it
    is an empty column on every row. Erg's rule that gives the label buttons of a row less tracking
    (`globals.css`) stays for «Modifica» and «Elimina», and its comment loses «Avvia». The step's «in corso» badge (`isTimerStep`) goes; the line
    under the title is drawn when the step has a due date. The two comments beside them lose the
    running badge and «starting a session»;
  - `handleTaskDelete` loses the session and `clearTimer`; the line
    `if (deleted && removeTask.isMounted()) router.push("/tasks");` stays as it is. The delete dialog
    loses the paragraph «C'è una sessione … verrà scartata senza essere registrata.»;
  - `WORKLOG_TYPES`, the «Tipo» field and the `WorkLogType` import go; «Step» takes a row of its
    own, like «Tag». `type` leaves `emptyLogForm` and the form's state. The **create** passes
    `type: "note"`. The **edit** calls `updateWorkLog` without the `type` key, so a stored `start`
    or `stop` stays what it is;
  - the empty state at lines 733-737 becomes the text of A101, chosen by `isReadOnly`.
- `src/app/layout.tsx`: in `DIRECTION_CONTRACT`, FIRST VIEWPORT ends after «then today's work as
  narrated rows carrying their cost.» — the sentences about the running session go.

### 4.3 Keep

- `WorkLogType` stays `"start" | "stop" | "note"`; the code of `src/lib/insights.ts` is untouched,
  only its header comment changes (§ 5).
- `firestore.rules` is untouched.

## 5. Constraints and traps

- **«Never clear the timer before the work log is written»** and **«Never say "you are working on
  this" from `timerState.status`»** (AGENTS.md) describe code that no longer exists: delete both
  rules, do not rewrite them.
- **An edit that sends a type destroys minutes.** `buildTaskActivity` pairs by type alone: a `stop`
  without duration that is saved again as a `note` takes the minutes of its pair out of every total.
- **«No suite writes through the store, so drive a real write after touching `useTaskStore`»**
  (AGENTS.md). Here: create a note in the browser against the emulators and read it back (C4).
- **A comment that counts ages silently** (COMMENTS.md). A grep of the removed names does not find
  these, and each is reworded for what the code does now: `src/app/globals.css:61` («running-timer
  bar»), `src/hooks/useNow.ts:8-9`, `src/components/AccountBoundary.tsx:18` («the timer»),
  `src/components/Verdict.tsx:66`, `src/components/AppShell.tsx:2-8` and `:455` («for the same
  reason the running-session bar is»), `src/lib/verdicts.ts:10-11` and `:302`,
  `src/hooks/useTaskStore.tsx:325` («the global Stop button») and `:442` («the session stayed
  running»), `src/lib/insights.ts:7-8` (who wrote the two shapes: an old timer or a note that states
  its minutes; the `start`/`stop` pairs of old entries).
- **Neither seed plants a running session**: both write to Firestore, and a session lived in
  `localStorage`. The `stop` logs of `scripts/seed-emulator.mjs` and the `start` and `stop` logs of
  `scripts/seed-demo.mjs` stay: they are what C2 protects.

## 6. Tests

| Suite | Check | Mutation |
|---|---|---|
| `test:verdicts` | `readToday`, called with a `running: { taskTitle: "X", elapsedMinutes: 72 }` forced through a cast: something due today reads «Oggi scade una cosa.», nothing due reads «Oggi non scade niente.», and no detail says «Stai lavorando» | Put back the `else if (running)` headline and the «Stai lavorando» sentence |
| `test:verdicts` | `readTask`, called with a forced `running` on an open task with no deadline: all steps done reads «Tutti gli step sono chiusi.», no steps «È una voce singola.», none done «Non è ancora partito.», some done «In corso.»; no detail says «sessione aperta» | Put back the «Ci stai lavorando adesso.» branch |
| `test:verdicts` | «il ritardo batte lo slancio» (`:64`) stays without `running` and without its last assertion: the momentum is 72 minutes logged today, the headline is still «Sei in ritardo su 3 cose.» The two checks at `:93` and `:106` are deleted with the sentences they held | Turn the first condition into `overdueCount > 0 && todayMinutes === 0` |
| `test:verdicts` | `readInsights` with no logs reads the text of A102; `readSlice` with nothing in scope ends «oppure annota che cosa hai fatto.» | Put back either old sentence |
| `test:dates` | The `formatElapsed` check and its import are deleted: 15 checks become 14. With the import left in, the whole file fails in all four zones and `npm test` stops there | — |
| `test:capture` | The checks at `:1311` and `:1410` (one id and one instant; what the bar offers) and the `sessionLogId` import are deleted with the code they held. The check that the store's write guard does not call itself stays | — |
| `test:capture` | «una rilettura fallita non fa risultare fallita la scrittura…» (`:1282`) stays, with its counts: `await rereadAfterWrite();` in the single writes goes from 9 to 10; the assertion on `if (!session) await reread;` is deleted and the comment above it reworded; `getDocsFromServer(` goes from 10 to 9; `getDocFromServer(` stays 3 | Drop the `await` in `createWorkLog`; put `hasSessionLog` back |
| `test:capture` | In the source of `src/app/tasks/[id]/page.tsx`, the argument of `updateWorkLog(logId, {…})` has no `type` key and that of `createWorkLog({…})` has `type: "note"` | Add `type: "note"` to the edit |
| `test:insights` | Unchanged and green: paired `start`/`stop` and explicit durations still count (C2) | — |
| `test:rules` | The three checks on a session's log (`:218`, `:221`, `:224`) go with `SESSION_LOG` and `stopLog`; that bob cannot write over alice's log is still held at `:157`. Two take their place: `createWorkLog` as the store does it (`addDoc`, `type: "note"`), and a `stop` with a duration still accepted from its owner. The suite ends one check shorter than the session found it | Take `'note'`, then `'stop'`, out of `validNewWorkLog` |

## 7. Verification

**Data**: after `npm run seed`, a throwaway script plants, with decoy words and before the first
capture: on `migrazione-listino`, yesterday, a `start`/`stop` pair of 90 minutes without duration on
step `m2` and an orphan `start` with no message on step `m3`; on step `c1` of `contratto-fornitore`,
a pair 13 hours long; a task with two steps and two logs, to be deleted; the read-only account
`admin@example.com` with one task that has no logs, written with the rules set aside as the seed
does; an account with nothing in it. Expected: the pair adds 90 minutes, the orphan and the long pair
add none.

**Before**, in Verdetto, light and dark, 1440 and 390: every route (`/`, `/tasks`,
`/tasks/preventivo-rossi`, `/timeline`, `/report`, `/insights`, `/capture`, `/settings`);
`/tasks/mail-bianchi` (empty log), the same state for the read-only account, `/insights` of the empty
account, `/timeline` and `/report` with a filter that matches nothing; the log dialog in creation and
on an old `stop`; the task's delete dialog. Then, with a session started by the real «Avvia» button
(WORKFLOW.md § 3): `/`, `/tasks/preventivo-rossi` and its delete dialog; the `localStorage` entry is
kept for C3. The first viewport of `/`, of the task page, of the empty log and of the log dialog also
in Erg, Fucina and Parsec, light and dark, at 1440.

**After**: the same; the session captures have no counterpart and are shown as «gone».

| Phase | Expected |
|---|---|
| A | `/report`, `/insights`, `/timeline` identical, figure by figure, compared before anything else is written (C2). Then a task is created, a step's status changed, a note added |
| B | No object |
| C | C1, C3, C4 |
| D | With the client SDK: a `workLogs` document of type `stop` with a duration can still be created by a normal account (rules unchanged) |
| E | `npm run test:rules` |
| F | Look: the changed screens in full in Verdetto and in their first viewport in the four worlds, light and dark; no empty column in the step rows. Use: the log dialog saves a note, and edits an old `stop` without changing its minutes; delete a task that has logs (C5). Read: the three new sentences (A101, A102, the empty filter); an agent that has not read this spec is asked what the task page offers to do |
| G | Emulators and `next dev` stopped by PID; the throwaway script and its accounts removed |

Impact on who uses the app, the first lines of the artifact's page:

- The «Avvia» buttons and the bar disappear. A session still running, or stopped and not yet saved,
  is lost the first time any tab of that browser loads the new build: the bar also vanishes from a
  tab left open on the old one. Until then that tab can still save it. A session started in such a tab
  afterwards is dropped in the same way at the next load of the new build.
- **Until spec 08 no manual control records minutes**: the timer and the «Inizio»/«Fine» pair are
  gone and the note has no duration yet. Only Cattura writes them, for the accounts allowed to use
  it. Insights can therefore say that a month «non tiene il passo» of the one before for this reason
  alone.

One step is the owner's, **before the merge**: in each browser he uses the app in, open the live site
and, if the bar is there, press «Ferma e registra» or «Salva la sessione» and wait for the bar to go.
Reason: the session is in that browser's storage, behind his password. If there is no bar, there is
nothing to do.

## 8. Rollout

The artifact asks for the owner's step of § 7 beside the «ok»; the merge is made on «ok, unisci»,
once he has said that no bar is left. No rules to deploy. After the deploy: the published bundle no
longer carries «Ferma e registra».

## 9. Documentation

- **PRODUCT.md**: Operating Context loses the timer bullet; Capabilities' domain model reads «Work
  log (notes, and the sessions of the old timer)»; the Cattura paragraph's «exactly like a timed
  session» becomes «exactly like any other duration». Positioning is **not** rewritten here: it is
  rewritten by spec 08, which is where the replacement lands — this spec only strikes «the timer
  points at one specific step».
- **`doc/guide/temi.md`** and DESIGN.md «Worlds»: every sentence that names the session bar or its
  two buttons goes with them (a grep of «session bar» and «session's dot» in both finds them: among
  others «Which hook a control takes», where the bar's buttons carry `compact`, each costume's list
  of what stays square or rectangular, «A re-mapped surface», Erg's and Fucina's «Its own limits»),
  and the check of `test:themes` on the bar's link, as its own comment says.
- **DESIGN.md**: the component «Running Session Bar (signature)», the Chrome-Above Rule and the
  front-matter component `running-session-bar` are removed. Reworded without the session: Ink and
  Inverse Ground (an inverted surface means «this is the action»), On-Track Green (the pulsing dot),
  Lead («the running elapsed clock»), the Inversion Rule, the circles in Shapes (the pending
  spinner alone), the Read-Only Band (directly under the header; in the chrome because it is true of
  the whole application). `.impeccable/design.json` follows: the component «Running Session Bar»,
  «The Chrome-Above Rule», the `lead` purpose, «The Inversion Rule».
- **`doc/guide/cattura-e-sessione.md`**: «The session bar» goes, with «his first stop of a session» in
  the last entry and the session in the title; «The store» stays. The file keeps
  its name: spec 09 empties and deletes it.
- **CLAUDE.md**: «Latest» is rewritten for this session. «High-level architecture»:
  `AppShell` loses the running-session bar. «Stopping the timer is two steps» goes from Load-bearing
  decisions. Main modules: the `useTimer` row, `formatElapsed` in the row of `dates.ts`,
  `sessionLogId` in that of `readLedger.ts`. Known risks: the eight session entries; the end of the
  first one stays as an entry of its own: «A capture write that is waiting for the connection lives
  in the SDK's memory: a reload loses what had not been sent, and no list of what had.» Tests:
  `test:dates` is 14 checks, `test:rules` one fewer and without «a session's log written twice under
  its own id included», `test:capture` without the stopped session and the session bar. The file ends
  shorter than it began.
- **AGENTS.md**: the two rules of § 5; Code organization (`running session` in `AppShell`,
  `useTimer`); Tooling traps: the sentence «To exercise a running session, click the real control…»,
  and in «A page outlives a sign-out» `useTimer`, `clearTimer` and «name the session when clearing the
  timer».
- **WORKFLOW.md § 3**: the bullet «A running session is started with the real «Avvia» button» goes.
- **README.md**: the «global timer» bullet with its picture and the sentence under it; the example of
  bad news becomes «if you have logged two hours today but three things are overdue»; `AppShell`,
  `hooks/` and `readLedger.ts` in the tree; the counts of `test:rules` and `test:dates`.
  `doc/screenshots/dettaglio-task.png` is taken again from the seed, light, 1440 wide at double
  density: it shows seven «Avvia». **SETUP.md** does not change: its `start`/`stop` sessions are the
  demo account's logs, which stay.
- **Draft Release Temp.md**: the bullet «Added a live work-session timer…» is deleted — the timer
  was added and removed between two releases (it is not in `v.0.1.0`). In the Cattura bullet «exactly
  like two hours you timed» becomes «exactly like any other duration». Under «⚠️ Breaking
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
