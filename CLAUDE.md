# ChronoStep Technical Guide

> **Read [WORKFLOW.md](./WORKFLOW.md) before starting any work**: standing session rules (one branch
> and one commit per session, never commit without approval, answer in Italian) and the verification
> every change goes through. A new rule from the user goes there, in that session's commit, not here.
>
> **Audience**: Developers and AI agents working on ChronoStep
> **Setup**: [SETUP.md](./SETUP.md) · **Product truth**: [PRODUCT.md](./PRODUCT.md) · **Visual system**: [DESIGN.md](./DESIGN.md)
> **Conventions**: [AGENTS.md](./AGENTS.md) · [COMMENTS.md](./COMMENTS.md) · [DEVELOPMENT_GUIDELINES.md](./DEVELOPMENT_GUIDELINES.md)

Detailed technical information: architecture, the decisions that are load-bearing, and the traps
that have already caught someone. Keep it concise and actionable.

## Current status

**Latest — 2026-12-31. Parsec, the fourth theme, completes the themes: a charted sky behind the
page, a wide light verdict resting on a horizon, round controls, orbits beside the home verdict.**
In production since 2026-12-31 (merge `68167b3`): on the live site the session saw the sign-in
wall in Parsec, light and dark, without signing in; the pages behind the sign-in are the owner's
to look at (series index, `doc/spec/compagno/README.md`, «State»). Verified against the
emulators, light and dark, 360 to 1920px.

- **What is new for a costume**: a world that rounds, and how the focus ring follows; numbers that
  are decoration (CSS counters, unread by assistive technology); a sky on `<body>`; a line drawn
  by a mask; the hooks `compact`, for a control drawn by hand, and `day`: `doc/guide/temi.md`
  («Parsec», «Lessons a costume leaves», with its limits); the look: DESIGN.md «Worlds».
- **Decided by the owner on 2026-12-31**: shown the build beside the mock, the orbits and the
  horizon follow the mock and not the numbers first written for them; asked apart, «Continua a
  modificare» wears the primary action's ring; the stars stand in the margins and never behind
  the text. The month over the calendar of Insights has no number: asked, he left the remedy to
  the session (same guide, «Parsec»).
- **A word with no space breaks on every page**, in production since 2026-12-31 (merge
  `1d287aa`; on the live site the session saw, without signing in, that the served stylesheet
  carries the rule and its exception; the pages are behind the sign-in, the owner's to look at): a title, a tag, a description. One rule on `body`, the app's own words
  taken out of it, and a floor for a title that sits beside things of a fixed width (the
  session bar on a phone, a row of Oggi, a step's row in two columns: there the owner chose,
  on 2026-12-31, to send the controls to a line of their own); what it cost and what was not tried: `doc/guide/temi.md` («Parsec», its
  limits).
- **Erg and Fucina**, in production since 2026-12-30: the owner looked at them behind the sign-in
  on the live site, «tutto ok» (2026-12-31).
- **The form dialogs**, in production since 2026-12-30 (merge `2a3ec6a`): closing one that
  holds any edit asks first (Escape, the cross, the backdrop, «Annulla»; a reload or the
  browser's Back does not); a save that lands late speaks only to its own
  dialog, and one that fails with its dialog gone is said in a note at the top of the window
  (`useFormDialogSave`, `lostSaves`; «Known risks» for what is left). On the live site the
  session saw the sign-in wall and that the served script carries the note's words; the
  dialogs themselves are behind the sign-in, the owner's to use there.
- **Before this**: since 2026-12-25, Cattura asking before it proposes
  (`doc/guide/cattura-e-sessione.md`), whose first use in production by the owner is still to be
  heard of.
- **Next**: the series `doc/spec/compagno/` — fifteen specs left, one session each, in the order
  of its index. The next step is `/implementa doc/spec/compagno/05-timer-removal.md`.

## Tech stack (from package.json)
- Next.js 16.4.6 (App Router, Turbopack) · React 18.2 · React DOM 18.2
- TypeScript 5.3 (`strict: false`, `moduleResolution: bundler`)
- Tailwind CSS 3.4 bound to CSS custom properties
- Firebase client SDK 13 (Auth + Firestore; it declares Node 24.12 or later). **No Admin SDK** — it was a direct dependency that no
  line of `src/` imported, and it alone accounted for most of the project's CVEs.
- `@anthropic-ai/sdk` 0.121, imported by `src/app/api/ai/capture/route.ts` and by nothing else. It
  must never be imported from a client component: that would bundle it, and the key with it.
- Dev only: `@firebase/rules-unit-testing` 6, `playwright` (screenshots)
- `npm audit`: 0 vulnerabilities. Keep it that way; the record is `doc/guide/dipendenze.md`.
- Hosting: Vercel, wired to the GitHub repository. Nothing in the repo configures it.

## High-level architecture
- Every page is a client component. No server actions, and exactly **one** route handler:
  `/api/ai/capture`, which proxies the Claude API, asks Google whose token it was sent, and touches
  nothing else.
- `TaskStoreProvider` mounts **once** at the root (`src/app/providers.tsx`). Pages consume it with
  `useTaskStore()`. Previously each page called the hook directly, which gave every route its own
  copy of the data and its own three Firestore reads.
- `SettingsProvider` (`src/hooks/useSettings.tsx`) sits between the auth and the timer: it reads what
  the account chose about the app and puts its theme on screen. Its writes do not pass through the
  task store.
- `AppShell` is the chrome: auth wall, navigation, light/dark toggle, and the running-session bar.
- Firestore rules are the **only** boundary between two accounts' data.

## The design direction, in one line
Every screen opens with a **conclusion** computed from the data, then a paragraph carrying the
figures inside the sentence. A number stated in that paragraph is never also drawn as a tile. The
full contract is an HTML comment at the top of `<body>` in `src/app/layout.tsx` (seed `b28bfbe7`);
`DESIGN.md` records the system that came out of the build.

## Load-bearing decisions

**Update payloads use key presence, not value presence.** `updateTask` / `updateStep` /
`updateWorkLog` test `"field" in input`, never `input.field !== undefined`. Callers express a
cleared control as `{ dueDate: undefined }` — a key that is present but empty — and the old
value-presence guard silently discarded every "empty this field" edit, including the one that moves
a substep back to the top level. See `UpdatePayload` in `src/lib/types.ts`.

**Two kinds of date, handled differently** (`src/lib/dates.ts`). A due date is a calendar day and is
stored as `"2026-08-27"`. A work-log timestamp is an instant, and the day it is filed under is the
viewer's **local** day. `normalizeDayKey` still reads the old UTC-midnight shape.

**Sessions are paired over the complete log history, then filtered** (`src/lib/insights.ts`).
Pairing a filtered slice makes a session that straddles the filter worth zero minutes everywhere.
Sessions are keyed by `taskId + stepId`, a `stop` always closes its session even when it also
carries `durationMinutes`, and a pair longer than 12 hours is dropped as a forgotten stop.

**Stopping the timer is two steps.** `previewStop()` reads the session without ending it;
`clearTimer()` ends it. Callers write the work log first and clear afterwards, so a failed write
leaves the session there and retryable — stopped at its instant, not running on (until
2026-12-25 it ran on, and the retry logged the time spent failing). The stop names its session at
both steps:
`createWorkLog(input, { startedAt })` writes the log under `sessionLogId` and does not wait for the
re-read, and `clearTimer({ startedAt })` ends that session and no other — the stop may end after
another session has started. And a stop is one instant: `beginStop` stores `stoppedAt` with the
session, `previewStop` reuses it, and it stays until the session ends (saved, discarded, its task
deleted, its account signed out) — a failed save does not take it away.
Without it, a second stop — after a reload during «Salvo…» — overwrote the right minutes with the
hours since. And a second save asks the server first whether the first one arrived
(`hasSessionLog`), writing nothing when it did or when it cannot ask: without the question the
log is rewritten as it was at the stop, over a message added to it since. A screen that says «you are working on this» asks `isLive`, never `status`.

**Every read of the archive asks the server.** `getDocsFromServer` and `getDocFromServer`, never `getDocs`: with no
persistence configured the cache holds nothing to count on (writes still waiting, at most), and
`getDocs` offline answers from it — an empty archive, which the screens then describe as an
account with no work in it.

**`order` is scoped to siblings, not global.** Every first child carries `order: 1`. Sorting a flat
step list by `order` is always wrong — walk the tree.

**The demo account is read-only in the rules, and only there.** `NEXT_PUBLIC_DEMO_EMAIL` and the
address inside `isDemoAccount()` in `firestore.rules` must name the same account: the first lets the
interface stop offering what the second refuses. If they drift, the app offers actions the database
then rejects — the failure this arrangement exists to prevent. Every write in the store goes through
`ensureCanWrite`, so a control somebody forgets to hide fails with a sentence rather than with a
database permission error.

**The AI proposes; the client writes.** `/api/ai/capture` returns a plan — or, once, the questions
that come before one — and never touches Firestore. The client re-validates that plan against its own snapshot (`normalizeCapturePlan`) and
writes it through `useTaskStore`, so the security model is unchanged: the rules remain the only
boundary, and a plan naming a task the caller does not own is dropped before it can be attempted.
The route holds no Firebase credentials, so it could not bypass the rules even if it tried.

**A proposed step outline is a flat list with a `level`, not a tree.** Nesting is resolved by
`resolveOutline`, which turns levels into parent links and sibling-scoped orders. A recursive schema
would have been equivalent on a good day; a depth number cannot come back malformed in a way that
loses a step.

**A step's level is settled once, in `readStepDrafts`.** It is clamped against the level of the step
before it, not merely into 0..2, because three separate readers depend on it agreeing with itself:
`outlineRows` draws the indent, `droppedSteps` decides what a descendant is, and `resolveOutline`
assigns parents. When only the last of the three clamped, an outline whose levels jumped rendered as
a parent and a child while the exclusion cascade saw two siblings — so unticking the parent kept the
child and wrote it somewhere else entirely.

**The review screen and the writer ask the same function what will be written.** `droppedSteps` is
exported for exactly that: a row greys out and locks because `selectedPlan` has removed it, not
because the screen independently decided it should look removed.

**The interview is one round, and the route enforces it, not the prompt.** A request that carries
answers (`interview`) never comes back as questions: `readCaptureOutcome` does not read them in
that reply, and the page does not read questions on a second round either. A reply that asks and
proposes nothing, when the asking cannot be shown, is `unusable` and becomes a 502 with its own
sentence — as an empty plan it read «Da queste note non esce niente». The route keeps no
state — the questions and answers live in the page and travel back with the notes — so they are
the caller's text exactly as the notes are: bounded by `readInterview` and labelled as data in the
prompt. One schema serves both rounds, because a second schema would be a second thing for the API
to reject.

**A check that failed is not an answer.** The route asks Google whose token it holds, and the screen
asks the route whether the account may use it; each has three answers, and "the one I asked did not
answer" must never be folded into "no". A Google outage used to read «La sessione è scaduta», and
one failed check locked the screen as «not allowed» until a reload. `src/lib/aiAccess.ts` holds both
readers and the memory (`accessCache`): only a real answer is remembered, until a reload or until
nobody is signed in — `useAuth` empties it then, from whichever screen the sign-out happens on. A 401 is about the token, not the account, and is not remembered either.

## Main modules
| Path | Responsibility |
|---|---|
| `src/lib/verdicts.ts` | The verdict engine: `readToday`, `readTask`, `readInsights`, `readTaskList`, `readSlice`, `readCapture`, `readSettings`, `nextDecisions` |
| `src/lib/dates.ts` | Day keys, due dates, instants, formatting, `formatMinutes`, `formatElapsed` |
| `src/lib/insights.ts` | Session pairing, per-task rollups, daily/monthly buckets, tag grouping |
| `src/lib/aiCapture.ts` | The plan's shape, `normalizeCapturePlan`, `resolveOutline`, `selectedPlan` |
| `src/lib/aiPrompt.ts` | The JSON schema, the system prompt (one per round), the archive the model is shown |
| `src/lib/aiInterview.ts` | The questions before a proposal: `readQuestions`, `readCaptureOutcome` (questions, a plan, or `unusable`; never questions twice), `describeAnswer`, `readInterview` for what the browser sends back |
| `src/lib/aiAccess.ts` | Telling "no" from "could not ask": `readIdentityReply` for Google's answer about a token, `readAccessAnswer` for the route's answer to the screen, `createAccessCache` for what of it is remembered, `screenChangesHands`, `nextScreenEpoch` and `belongsTo` for what an account owns in the tab, `createPending` for the work an account has going above the pages |
| `src/lib/readLedger.ts` | `settleRead`: which of several reads of the archive may show its data and which its error; `sessionLogId`: the one document a stopped session is saved in |
| `src/lib/aiReply.ts` | What the route makes of Claude's answer: `readPlanReply`, `describeRejection` for a refused request, and `withDeadline`, the one clock around the call |
| `src/app/api/ai/capture/route.ts` | The only server route: token, allow list, frequency limit, Claude |
| `src/hooks/useTaskStore.tsx` | All reads and writes of tasks, steps and logs, cascade deletes, auto-complete, `loadError`, `applyCapturePlan` |
| `src/lib/worlds.ts` | The themes: `WORLDS`, `WORLD_META`, the script that stamps the choice before paint, `worldAfterRead`, `whereWorldIsKept` |
| `src/lib/colorMath.ts` | OKLCH to sRGB, WCAG contrast, distance between hues; used by `test:themes` |
| `src/hooks/useTheme.tsx` | The mode and the world on screen, and their copy on the device |
| `src/hooks/useRadioGroup.ts` | The keyboard of buttons that act as radios: one Tab stop, arrows, a held key counted once |
| `src/hooks/useSettings.tsx` | The account's settings: the read at sign-in, `save`, `addToList` |
| `src/components/WorldPicker.tsx` | The choice of a theme, and what its save has to say |
| `src/components/WorldOrnament.tsx` | The drawn ornaments of the themes that have one: all in the markup, each shown by its theme's stylesheet in the place the rule names; rendered by the home verdict and by the sign-in wall |
| `src/hooks/useTimer.tsx` | The running session, localStorage, cross-tab sync |
| `src/hooks/useFormDialogSave.ts` | A save belongs to the opening of the dialog it left from: when it lands it closes that dialog only, a failure whose dialog or page is gone goes to `lostSaves` with what it was about, and `savingHere` stops the discard question and disables the form's fields while it is being sent |
| `src/lib/lostSaves.ts` | Saves that failed with their dialog gone, kept above the pages: each for the account that made it, until dismissed; the shell shows them stuck to the top of the window. `describeLostSave` and `lostSaveLabel` write what the note says |
| `src/hooks/useAsyncAction.ts` | One async action at a time, with `pending` and a visible `error`; `isMounted()` for what an action does after it ends to things outside its page (a navigation) |
| `src/hooks/useNow.ts` | A clock that moves, so a tab left open overnight is not stuck on yesterday |
| `src/components/CaptureQuestions.tsx` | The question form: ready answers, «Altro, lo scrivo io», and a way to leave each one alone |
| `src/components/AccountBoundary.tsx` | Remounts every page when a different account signs in; the number it keys on is `nextScreenEpoch` in `src/lib/aiAccess.ts` |
| `src/components/Dialog.tsx` | role, aria-modal, focus trap, focus restore, scroll lock, discard confirmation (asked by Escape, the cross, the backdrop and a form's «Annulla», through `footer(requestClose)`) |
| `src/lib/formState.ts` | `sameFields`: a form compared whole with what it held when its dialog opened, so every field counts as an edit |
| `src/components/controls.tsx` | `Field` generates the id and wires the label — a control cannot ship unlabelled |

## Data model
See the README for the shapes. Every document carries `userId`. Timestamps are ISO strings; due
dates are `YYYY-MM-DD`.

## Tests
`npm test` runs six suites. Each was checked against a deliberately broken copy of the code it
covers, to prove it is not vacuous.

| Command | What it covers |
|---|---|
| `npm run test:rules` | 58 checks in the Firestore emulator: cross-account attacks, every real app flow (a session's log written twice under its own id included), field validation, the demo account's read-only pairs, and an account's settings |
| `npm run test:dates` | 15 checks × 4 timezones (a date bug is invisible from Greenwich) |
| `npm run test:insights` | Session pairing, bucket agreement, tag de-duplication |
| `npm run test:verdicts` | The verdict rules, including that bad news outranks momentum |
| `npm run test:themes` | Every theme, light and dark, read from the stylesheet: tokens, contrast, distance between hues; a theme's own tokens (their contrasts and distances, and that no other theme's rules define or read them); what a costume's rules may set (no colour on a word, the person's own words left as typed, armour never a word's colour and the red of judgement never a `background-color` of the stylesheet, no clip on a button, the gauge only on the home verdict; in Parsec nothing that glows or moves, the section number on `h2` alone and unread where the engine allows, `compact` read by that theme alone, a section headed by a date (a day of Timeline, the month of Insights) not numbered, the stars only in the margins beside the column and the class that breaks a work-log message in the five places that show one today, and for every other word with no space the rule on `body` with the app's own words taken out of it, the class in the three places where a button or a label holds the person's words, and no costume undoing it, the orbits only in their two places, the root clipping sideways only from the width at which an ornament leaves the window), and that the face it names is the one the layout loads; the script that runs before paint; whose theme is shown after a read, with another tab open too; that no label is set in the face of figures |
| `npm run test:capture` | What of the AI's output is refused (foreign ids, invented statuses, impossible days and durations), that the drawn level and the written level are one level, the exclusion cascade, which replies from Claude are read and which sentence a refused request gets, that the store's write guard does not call itself, which questions are shown and that there is never a second round, what becomes of the answers, that a reply which asks and proposes nothing is not shown as an empty plan, that the rules on dates, priority and asking are still written in the prompt, that a failed check is neither a refusal nor remembered (`createAccessCache`), that pages are remounted when a different account signs in and only then, that the store hands out an archive only to the account it was read for, that a proposal cannot be written during a re-read, which of several reads decides data and error (`settleRead`), that a failed re-read does not fail the write — a step's or Cattura's included — and every read asks the server, that a stopped session has one id and one instant, is cleared after its log and only it, what the session bar offers in each state of the archive, that a page that is gone does not navigate, that a capture write is known above the pages and removed only by the page that shows its outcome, that a read is given up after a time, that a form is «as it was» only when every field is (`sameFields`), and, read from the source of the two task pages, `Dialog` and `useFormDialogSave`: «Annulla» through `requestClose`, a snapshot at every opening, no bare `run` for a form's save, the save's turn, Enter held back while the band asks, a lost failure sent above the pages; that such a note stays until dismissed and is shown to its own account only (`createLostSaves`), and what it says: the thing by name, cut, and the reason without the database's own words (`describeLostSave`, `lostSaveLabel`) |

## Local development against the emulators
```bash
npm run emulators   # Auth + Firestore
npm run seed        # an account plus fixtures generated relative to today
NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev
node scripts/screenshots.mjs   # captures every route × light/dark × width, in one theme, into .impeccable/review/
```
`src/lib/firebaseClient.ts` switches to the emulators on `NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true`.

## Firestore rules
Verbs are split, and `update` requires ownership of **both** the stored document and the incoming
one, plus an unchanged `userId` and `taskId`. A single OR-ed rule authorised an update by the
incoming `userId` alone, which let anyone holding a document id (they travel in `/tasks/<id>` URLs)
take over or destroy another account's data. `create` also verifies the referenced task is yours,
and validates shape and size. `userSettings` is the exception: one document per account named by its
uid, its shape checked on update too, never deleted. `npm run test:rules` proves it all.

## Known risks and gaps
- `useTaskStore` reads every document for the user on each refresh. Paginate before the data grows.
- No realtime listeners: read on demand, re-read after every write.
- Cascade deletes are chunked at 400 operations but are not transactional; a failure midway leaves a
  partial state.
- `NEXT_PUBLIC_DISABLE_SIGNUPS` is a UI filter, not a control. Closing registrations for real is a
  Firebase Auth setting.
- The demo account on the sign-in screen is shared with anyone holding the link. This is why
  `AI_ALLOWED_EMAILS` fails closed in production: without it, that account could spend the API key.
- The frequency limit on `/api/ai/capture` is module state on a serverless instance, so it resets on
  a cold start and does not add up across instances. It stops a runaway retry, not a determined
  caller; the spend limit on the Anthropic account is the ceiling that actually holds.
- **After a write whose re-read failed twice, the screen shows the data from before the write**
  with the read error and «Riprova» above it, and no sentence saying the write itself went
  through. A second press of the same save is possible and makes a second document; a step added
  then takes an `order` computed from the old list and may share it with a sibling (they sort by
  title until one of them is edited). A parent or a task that the saved step should have
  completed stays open if the connection drops right after the save, and is closed by hand.
- **Signing out with a session stopped and not yet saved loses it**: signing out ends any
  session, and a write still waiting for the connection lives in the SDK's memory, gone at the
  next reload. The bar says not to close the tab after twenty seconds; nothing says it about
  signing out. The same holds for a capture write that is waiting: a reload loses what had not
  been sent, and no list of what had.
- **A dialog reopened on the same document while its save is on its way holds the old values**,
  the archive not being re-read yet: saving it again writes them back over the first save.
  While one form's save is on its way, the next dialog of that form has «Salva» and «Annulla»
  disabled until it lands. A dialog dismissed during «Salvo…» closes without a word, with no
  connection too: the write waits in memory and a reload loses it. A save that fails after its
  dialog was dismissed is said above every page (`lostSaves`), in that tab and in memory only:
  a reload, before it fails or before the note is read, and nothing says it; nor does anything
  when the dialog was still open and its task's page turned to «Questo task non c'è più». The
  delete confirmations still close on a bare `run`: one that ends late closes the confirmation
  opened after it.
- **A session forgotten running can only be recorded, not discarded, while its task exists** —
  «Scarta» appears only once a save has failed or has waited twenty seconds. The way out is to record it and delete the entry from the work log.
  Offering «Scarta» beside a stop that has not been tried is the owner's call: one wrong click
  would throw the minutes away.
- **A session can still be stopped while its task is being deleted**, if the delete dialog is
  closed meanwhile: the log lands after the task's logs were removed and stays as «Task
  eliminato» in the report. No dialog in the app blocks closing while it works; blocking it
  would leave no way out of a delete that waits for the connection.
- **A session discarded while its save was still waiting can be saved all the same**, when the
  connection comes back: the bar says so beside the button, and the entry is deleted from the
  task's work log. While that write waits, the next session's save waits behind it.
- **An entry deleted by hand comes back if its session is still «stopped» in some tab and is
  saved there**; and between asking the server and writing there is a moment in which a
  correction made elsewhere would be overwritten. A transaction cannot close it: it would read
  a document that does not exist, which the rules refuse.
- **`hasSessionLog` does not count a log this tab has a change waiting on**: edited here, not
  yet confirmed, and then its session saved again, the log is rewritten without the edit.
- **An outcome of Cattura found waiting counts as seen after two seconds on screen.** Leaving
  the page sooner shows «Scritto.» again at the next visit; and for an account that is not
  allowed to use the screen it is never shown, and stays in memory until a reload. The page
  that made the write itself takes its outcome away at once.
- **Signing out while Cattura is writing can leave the rest of the proposal unwritten.** The
  loop in `applyCapturePlan` does not look at who is signed in: a write queued while nobody is
  gets refused by the rules, and so do those after it until the account is back. The screen
  then reads «Una parte non è stata scritta» with what failed, by name; rarely it stays on
  «Sto ancora scrivendo…» until a reload. Nothing reaches another account. Already so before
  2026-12-25. Waiting for the account to come back, instead of writing on, would close it.
- **Not measured: a write whose confirmation was lost.** `addDoc` carries «must not exist»;
  sent again after a sign-out or a dropped connection, a write the server already made may be
  answered «already exists» and reported as failed while the document is there. Read off the
  SDK, never produced. `setDoc` on a `doc()` made first would not have the precondition.
- **A day work starts on has no rule of its own in the prompt** beyond «it is not the
  deadline»: in three real calls it was always kept (summary, description), twice of three
  also in «Da sapere».
- **A tab brought back by the browser's Back cache was never tried**: `useTimer` reads
  localStorage at mount and on `storage`, not on `pageshow`, so a session stopped and saved
  in another tab meanwhile might be stopped again here, over the same log with longer minutes.
- **The outcome of a capture write nobody was there to see is shown at the next visit to
  Cattura**, as «Scritto.» with its counts and without saying which proposal it was.
- **The id of a session's log can be taken first by another account** that knew this account's
  uid and the millisecond the session began (`create` in the rules does not look at the id);
  that stop would then be refused, and the bar would offer to discard it.
- `npm run lint` is broken and was already broken before this session: `next lint` was removed in
  Next 16. Nothing replaces it yet, so `npm run build` (which type-checks) is the only static gate.
- `tsconfig.json` has `strict: false`. Turning it on would catch a class of bug the tests currently
  have to — and would remove the need for `result.ok === false` where `!result.ok` should narrow.
- Playwright's `fullPage` stitching fabricates compositing artifacts on this app; captures grow the
  viewport instead. With the emulators, Firebase Auth persists to IndexedDB, not localStorage.
- **A deployed ruleset propagates gradually.** For a while after `firebase deploy` reports success,
  consecutive requests can be evaluated against different rulesets. Verify a deny rule by repeating
  until the answer is stable, and probe with an `update` rather than a `delete` — see the trap in
  AGENTS.md, which was written from a real deletion.
- The demo account's contents can only be changed while it can still write, i.e. by temporarily
  pointing `isDemoAccount()` elsewhere, deploying, running `scripts/seed-demo.mjs`, and putting the
  rules back. There is no admin path, by design.

## Manual test runs

`npm test` covers the pure logic; nothing in it drives a browser. This section is the record of the
verification of 2026-08-27 against the running app. Since 2026-12-17 a verification's outcome is one
line in «Latest» above, and its signals go in the commit message (WORKFLOW.md § 3).

> **Read with this in mind (2026-12-25):** the commit of that day shipped `ensureCanWrite` calling
> itself, so no write made through the store could succeed with it. The Cattura writes described
> below were therefore not made with the committed code. The rules checks did not go through the
> store and stand.

**2026-08-27 · Cattura and the read-only demo account. 43/43 checks, all passing.** Emulators, a
seeded account and a real `ANTHROPIC_API_KEY`, driven by throwaway Playwright scripts that signed in
for real and read every outcome back out of Firestore rather than off the page.

- **Cattura, phases A–F (32/32).** Every screen still opens with its verdict and the nav has six
  items; an account outside `AI_ALLOWED_EMAILS` gets an explanation and no controls while one inside
  gets both; notes carrying invented spy words became a task whose `order` is contiguous from 1 in
  every sibling group, whose nesting points at a step of the same task, whose due date is a day key
  (`2026-08-28` from "entro venerdì") and whose two hours landed as a 120-minute `note` on
  **yesterday's** local day; the route called directly rejects empty notes, over-long notes and a
  malformed date with 400; no token and a forged token both 401, and the allow-list pair — identical
  body, one address 200 and the other 403.
- **Read-only demo (11/11).** The half that matters is not the interface: signed in as the demo
  account through the app's own client SDK, outside every screen, `addDoc` came back
  `PERMISSION_DENIED`, while the identical call from a normal account succeeded. On the interface
  side the band shows only for that account, and no write control is rendered — while the step
  *filter* stays usable, because filtering is reading.
- **Production.** After seeding and deploying: reads work, and create, update and delete are refused
  on all three collections, three times out of three.

Three defects surfaced here rather than in the suite: the structured-output schema was rejected by
the API twice (a nullable enum, then `minimum`/`maximum` on an integer), and a note about a task
that did not exist yet was silently dropped — which is what `taskRef` now exists to fix. The
verification itself also cost a real document to the propagation trap now recorded above.

## Common workflows
```bash
npm run dev        # dev server
npm run build      # production build, and the only type check that runs
npm run lint       # BROKEN: `next lint` was removed in Next 16
npm test           # every suite
npm audit          # must stay at 0
```
