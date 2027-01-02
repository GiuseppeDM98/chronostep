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

**Latest — 2027-01-02. Cattura from anywhere.** A box opens over any screen with ⌘K (Ctrl+K elsewhere) or the
header's button: a typed line finds a task or a step by its title and opens it, with no AI, or comes back as the same
proposal as on the page. Below 640px the header is a line taller. With it, a first read that failed no longer makes six pages speak
of an empty account (`isArchiveUnread`). Verified on the emulators, in the four worlds.

- How it works, and its limits: [doc/guide/cattura.md](./doc/guide/cattura.md), «One flow, two screens».
- **Three real calls, on invented lines**: «questo è finito» proposes «Fatto» for the open task from its page, and asks which one from Oggi;
  something new stays a new task. 2,2 to 2,7 seconds.
- **In production since 2027-01-02** (merge `96ac4c5`), no rules change. To do, the owner's, signed in on the live site: ⌘K on Oggi, find a task, open it.
- **The owner's from before, on the live site**: «State» in `doc/spec/compagno/README.md`; Oggi and
  Insights with the working days, the pages without the timer, the long words, the form dialogs, one true sentence told to Cattura.
- **Next**: `/implementa doc/spec/compagno/11-capture-inputs.md`; nine specs left in that series.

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
- `SettingsProvider` (`src/hooks/useSettings.tsx`) sits between the auth and the store: it reads what
  the account chose about the app and puts its theme on screen. Its writes do not pass through the
  task store.
- `AppShell` is the chrome: auth wall, navigation, the Cattura box and its key, light/dark toggle, the read-only band and the
  notes of saves that failed.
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

**A change and its record are one batch, and only a move out of «Da fare» is a start**
(`src/lib/facts.ts`; `writeWithFacts` and `createWithFacts` are the only writers). The waiting status is
stored as `blocked`. Of these fields a dialog sends only what was touched.

**Two kinds of date, handled differently** (`src/lib/dates.ts`), and a distance between two days. A due date is a calendar day and is
stored as `"2026-08-27"`. A work-log timestamp is an instant, and the day it is filed under is the
viewer's **local** day. `normalizeDayKey` still reads the old UTC-midnight shape.
A distance a person reads is in working days (`src/lib/workdays.ts`).

**Hours are worked out, and say so** (`src/lib/worked.ts`). What the owner states is taken first, the
rest of a working day is split among the tasks touched that day. The two kinds stay apart up to the
label, and nothing worked out is ever stored. Old sessions only feed the stated minutes: paired over the
complete history, by `taskId + stepId`, a `stop` always closing its session, a pair longer than 12
hours dropped as a forgotten stop (`src/lib/insights.ts`).

**Every read of the archive asks the server.** `getDocsFromServer` and `getDocFromServer`, never `getDocs`: with no
persistence configured the cache holds nothing to count on (writes still waiting, at most), and
`getDocs` offline answers from it — an empty archive, which the screens then describe as an
account with no work in it. A first read that failed leaves the store just as empty: `isArchiveUnread` says so, and a page
asks it before any verdict.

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
The «before» of a change is the snapshot's, and a row whose task moved meanwhile is not written.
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
because the screen independently decided it should look removed. `closingSteps` is the same for what a change closes.

**The interview is one round, and the route enforces it, not the prompt.** A request that carries
answers (`interview`) never comes back as questions: `readCaptureOutcome` does not read them in
that reply, and the page does not read questions on a second round either. A reply that asks and
proposes nothing, when the asking cannot be shown, is `unusable` and becomes a 502 with its own
sentence — as an empty plan it read «Da queste note non esce niente». The route keeps no
state — the questions and answers live in the page or in the box and travel back with the notes — so they are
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
| `src/lib/verdicts.ts` | The verdict engine: `readToday`, `readTask`, `readInsights`, `readTaskList`, `readSlice`, `readCapture`, `readSettings`, `nextDecisions`, `restOfTheDesk` |
| `src/lib/dates.ts` | Day keys, due dates, instants, `logTimestamp`, formatting, `formatMinutes`, hours typed by hand (`parseHours`, `hoursText`) |
| `src/lib/workdays.ts` | Working-day arithmetic, `dueDayOf` for a stored due date, `readDue`, and `describeDue`, the phrase a row carries beside a due date |
| `src/lib/facts.ts` | What a change means for the course of a task or a step, the record it leaves, and what a history adds up to: `deriveFacts`, `beginningOf`, `beginningUnder`, `creationRecords`, `dueMoves`, `waitingStretches`, `readHistory`, `isDueToChase`, `ofWhom`, `parseEstimate` |
| `src/lib/courseForm.ts` | The course fields of the three dialogs: which are on screen, what is refused, and only what was touched is sent |
| `src/lib/worked.ts` | Which days a task was worked on and how many hours that makes: `collectWorkFacts`, `buildWorked`, the sums over a scope and by tag, `estimateOf`, `formatHours`, `parseWorkday` |
| `src/lib/logForm.ts` | The form of a log entry: its fields, what is refused, the day and the duration sent only when touched, which old entries stay on their step |
| `src/lib/insights.ts` | The minutes each entry states, sessions paired; step counts; the newest texts of a task |
| `src/lib/aiCapture.ts` | The plan's shape, `normalizeCapturePlan`, `resolveOutline`, `selectedPlan`; of a change, `changePatch`, `closingSteps`, `closedByCascade`, `writingOrder`, `stillAsShown`; what holds the button, `unwritableCount` |
| `src/lib/stepTree.ts` | `stepsInTreeOrder`: a task's steps as the tree reads |
| `src/lib/aiPrompt.ts` | The JSON schema, the system prompt (one per round), the archive the model is shown: `buildCapturePayload` cuts it before it leaves the browser |
| `src/lib/aiInterview.ts` | The questions before a proposal: `readQuestions`, `readCaptureOutcome` (questions, a plan, or `unusable`; never questions twice), `describeAnswer`, `readInterview` for what the browser sends back |
| `src/lib/aiAccess.ts` | Telling "no" from "could not ask": `readIdentityReply` for Google's answer about a token, `readAccessAnswer` for the route's answer to the screen, `createAccessCache` for what of it is remembered, `screenChangesHands`, `nextScreenEpoch` and `belongsTo` for what an account owns in the tab, `createPending` for the work an account has going above the pages |
| `src/lib/readLedger.ts` | `settleRead`: which of several reads of the archive may show its data and which its error |
| `src/lib/aiReply.ts` | What the route makes of Claude's answer: `readPlanReply`, `describeRejection` for a refused request, and `withDeadline`, the one clock around the call |
| `src/app/api/ai/capture/route.ts` | The only server route: token, allow list, frequency limit, Claude |
| `src/hooks/useTaskStore.tsx` | All reads and writes of tasks, steps, logs and changes, `writeWithFacts` and `createWithFacts`, cascade deletes, auto-complete (`settleAboveStep`), `loadError`, `applyCapturePlan` with `writeChange` |
| `src/lib/worlds.ts` | The themes: `WORLDS`, `WORLD_META`, the script that stamps the choice before paint, `worldAfterRead`, `whereWorldIsKept` |
| `src/lib/colorMath.ts` | OKLCH to sRGB, WCAG contrast, distance between hues; used by `test:themes` |
| `src/hooks/useTheme.tsx` | The mode and the world on screen, and their copy on the device |
| `src/hooks/useRadioGroup.ts` | The keyboard of buttons that act as radios: one Tab stop, arrows, a held key counted once |
| `src/hooks/useCapture.ts` | The flow of Cattura, from the typed text to the end of its write; the page and the box draw it. `src/lib/capturePending.ts` holds the write in progress above both |
| `src/hooks/useWorked.ts` | The one place that computes days and hours; `hoursKnown`, `workdayUnread` |
| `src/hooks/useSettings.tsx` | The account's settings: the read at sign-in, `save`, `addToList` |
| `src/components/WorldPicker.tsx` | The choice of a theme, and what its save has to say |
| `src/components/WorldOrnament.tsx` | The drawn ornaments of the themes that have one: all in the markup, each shown by its theme's stylesheet in the place the rule names; rendered by the home verdict and by the sign-in wall |
| `src/hooks/useFormDialogSave.ts` | A save belongs to the opening of the dialog it left from: when it lands it closes that dialog only, a failure whose dialog or page is gone goes to `lostSaves` with what it was about, and `savingHere` stops the discard question and disables the form's fields while it is being sent |
| `src/lib/lostSaves.ts` | Saves that failed with their dialog gone, kept above the pages: each for the account that made it, until dismissed; the shell shows them stuck to the top of the window. `describeLostSave` and `lostSaveLabel` write what the note says |
| `src/hooks/useAsyncAction.ts` | One async action at a time, with `pending` and a visible `error`; `isMounted()` for what an action does after it ends to things outside its page (a navigation) |
| `src/hooks/useNow.ts` | A clock that moves, so a tab left open overnight is not stuck on yesterday |
| `src/components/ChangeHistory.tsx` | «Storia»: the records, newest first, and the mark «Era un errore» |
| `src/components/HoursLabel.tsx` | Hours in a row, a cell, a heading; `HoursOrDash` where none is a value |
| `src/components/ArchiveUnread.tsx` | What a page says in place of its verdict while `isArchiveUnread`: nothing was ever read, so nothing is called empty |
| `src/components/WorkdayUnreadNote.tsx` | The note of the pages that print hours, when the settings were not read |
| `src/components/CourseFields.tsx` | The fields of `courseForm.ts`, and the note of a refused form |
| `src/components/CaptureBox.tsx` | Cattura over any screen: the field, the results, where the focus goes, and what cannot be answered in the first half second. `CaptureParts.tsx` is what it says with the page's own words |
| `src/lib/search.ts` | `searchJobs`: tasks and steps whose title holds every word typed |
| `src/components/CaptureReview.tsx` | The proposal. `CaptureChanges.tsx` is its «Cambia», `CaptureRow.tsx` the pieces they share |
| `src/components/CaptureQuestions.tsx` | The question form: ready answers, «Altro, lo scrivo io», and a way to leave each one alone |
| `src/components/AccountBoundary.tsx` | Remounts every page when a different account signs in; the number it keys on is `nextScreenEpoch` in `src/lib/aiAccess.ts` |
| `src/components/Dialog.tsx` | role, aria-modal, focus trap, focus restore, `initialFocusRef` (where the focus goes on open), `data-sends` (what Enter and Space cannot press while it asks, and where the focus goes back), `data-returns` (a place to read that gets it back too), `onFocusReturned`, scroll lock, discard confirmation (asked by Escape, the cross, the backdrop and a form's «Annulla», through `footer(requestClose)`) |
| `src/lib/formState.ts` | `sameFields`: a form compared whole with what it held when its dialog opened, so every field counts as an edit |
| `src/components/controls.tsx` | `Field` generates the id and wires the label — a control cannot ship unlabelled — and says a refusal beside it (`error`) |

## Data model
See the README for the shapes. Every document carries `userId`. Timestamps are ISO strings; due
dates are `YYYY-MM-DD`.

## Tests
`npm test` runs nine suites. Each was checked against a deliberately broken copy of the code it
covers, to prove it is not vacuous.

| Command | What it covers |
|---|---|
| `npm run test:rules` | 77 checks in the Firestore emulator: cross-account attacks, every real app flow, field validation, the demo account's read-only pairs, an account's settings, and the history: written with its change, never edited but for its mark |
| `npm run test:dates` | Two files, dates (15 checks) and working days (13), each × 4 timezones (a date bug is invisible from Greenwich) |
| `npm run test:insights` | Session pairing, which entries must keep their step, the newest texts of a task |
| `npm run test:verdicts` | The verdict rules, including that bad news outranks momentum and that no verdict speaks of a running session; that a closed task is not measured against today; the week of Oggi, the estimate, and that no month is called better than another; that the calendar decides what is late and working days only how far; and, read from the source of the verdicts, the pages and the components, that no screen writes «giorni» without saying which |
| `npm run test:themes` | Every theme, light and dark, read from the stylesheet: tokens, contrast, distance between hues; a theme's own tokens (their contrasts and distances, and that no other theme's rules define or read them); what a costume's rules may set (no colour on a word, the person's own words left as typed, armour never a word's colour and the red of judgement never a `background-color` of the stylesheet, no clip on a button, the gauge only on the home verdict; in Parsec nothing that glows or moves, the section number on `h2` alone and unread where the engine allows, `compact` read by that theme alone, a section headed by a date (a day of Timeline, the month of Insights) not numbered, the stars only in the margins beside the column and the class that breaks a work-log message in the five places that show one today, and for every other word with no space the rule on `body` with the app's own words taken out of it, the class where a button or a label holds the person's words, and no costume undoing it, the orbits only in their two places, the root clipping sideways only from the width at which an ornament leaves the window), and that the face it names is the one the layout loads; the script that runs before paint; whose theme is shown after a read, with another tab open too; that no label is set in the face of figures |
| `npm run test:facts` | What every change of status, deadline and estimate stamps and records, which day a task takes as its start from its steps, the folding of a mistake, waits and durations, when to chase, the words «di Rossi», «dall'11», hours typed by hand, and what a dialog sends and refuses |
| `npm run test:worked` | 22 checks: which facts make a worked day, how a day is split, the quarter hour and «circa», that Report, calendar and month add up the same minutes, tags, estimates, the length of the day, what the form of an entry sends and refuses; and, from the source, that no screen prints or adds up hours on its own |
| `npm run test:search` | Finding by title: case and accents, every word, the order, the limit, a step whose task is not there |
| `npm run test:capture` | What of the AI's output is refused (foreign ids, invented statuses, impossible days and durations), of the changes what they start from, which steps they close, in what order they are written, which task closes by itself and what holds the button, what of the archive is sent and how much, that the drawn level and the written level are one level, the exclusion cascade, which replies from Claude are read and which sentence a refused request gets, that the store's write guard does not call itself, which questions are shown and that there is never a second round, what becomes of the answers, that a reply which asks and proposes nothing is not shown as an empty plan, that the rules on dates, priority and asking are still written in the prompt, that a failed check is neither a refusal nor remembered (`createAccessCache`), that pages are remounted when a different account signs in and only then, that the store hands out an archive only to the account it was read for, that a proposal cannot be written during a re-read, which of several reads decides data and error (`settleRead`), that a failed re-read does not fail the write — a step's or Cattura's included — and every read asks the server, that a note dated after today holds the button, that an entry written by hand is a note and an edit never sends its type, nor the step of one that counts only in its pair, that a page that is gone does not navigate, that a capture write is known above the pages and removed only by the screen that shows its outcome, that a read is given up after a time, that a form is «as it was» only when every field is (`sameFields`), and, read from the source of the two task pages, `Dialog` and `useFormDialogSave`: «Annulla» through `requestClose`, a snapshot at every opening, no bare `run` for a form's save, the save's turn, Enter held back while the band asks, a lost failure sent above the pages; that such a note stays until dismissed and is shown to its own account only (`createLostSaves`), and what it says: the thing by name, cut, and the reason without the database's own words (`describeLostSave`, `lostSaveLabel`); and, from the source of the store, that no task or step is written without its records, that the cascade starts only from a step just done and stops at «In attesa»; that the open task is said first, only when listed, and always is among the sixty, and what «questo» means in both rounds; and, from the source of the box, that closing it cancels its read, that no held or too early key confirms, and that an archive not read holds both screens; that every page calling `useTaskStore()` or `useWorked()`, found on disk, says an archive never read before any verdict of it |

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
uid, its shape checked on update too, never deleted. `changes` is another: only its mark may be updated. `npm run test:rules` proves it all.

## Known risks and gaps
- `useTaskStore` reads every document for the user on each refresh. Paginate before the data grows.
- No realtime listeners: read on demand, re-read after every write.
- A holiday counts as a working day: in its week a distance reads one too high (`doc/guide/giorni.md`).
- Cascade deletes, `changes` included, are chunked at 400 operations but are not transactional; a
  failure midway leaves a partial state.
- The history starts at its release, with no backfill; two windows changing one task at the same instant can leave a
  record with the older «before»; every change adds a record each refresh reads (`doc/guide/fatti.md`).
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
- **A capture write that is waiting for the connection lives in the SDK's memory**: a reload loses
  what had not been sent, and no list of what had. New tasks and entries wait; a change, or a step added to a task that exists, reads first and fails.
- **A dialog reopened on the same document while its save is on its way holds the old values**,
  the archive not being re-read yet: saving it again writes back its title, description, priority
  and tags, and a step's parent and position (status, dates and estimate go only when touched).
  While one form's save is on its way, the next dialog of that form has «Salva» and «Annulla»
  disabled until it lands. A dialog dismissed during «Salvo…» closes without a word, with no
  connection too: something new, or a change to a log entry, waits in memory and a reload loses it; a
  change to a task or a step fails, because it reads first. A save that fails after its
  dialog was dismissed is said above every page (`lostSaves`), in that tab and in memory only:
  a reload, before it fails or before the note is read, and nothing says it; nor does anything
  when the dialog was still open and its task's page turned to «Questo task non c'è più». The
  delete confirmations still close on a bare `run`: one that ends late closes the confirmation
  opened after it.
- **An old `start` or `stop` that has no duration of its own counts only in its pair**, by task and
  step. Its step cannot be changed while it has none (`isStepFixed`, owner, 2027-01-01): a pair on the
  wrong step is moved by typing the duration on its `stop`, choosing the step and deleting the `start`,
  which would stay open. Two ways to lose the minutes are left: deleting the `start` takes those of its
  `stop`, whose day then gets a worked-out share, while
  the confirmation speaks of «questa voce»; and a `stop` with a duration moved to a step where such
  a pair is open closes it. The opposite too: a `stop` deleted, or one with a duration moved, can
  leave its `start` open to pair with a later `stop`, and minutes never worked are added. Nothing
  says so.
- **An outcome of Cattura found waiting counts as seen after two seconds on screen**, the page or the box. Leaving
  sooner shows «Scritto.» again at the next visit; and for an account that is not
  allowed to use the AI it is never shown, and stays in memory until a reload. The screen
  that made the write itself takes its outcome away at once.
- **Signing out while Cattura is writing can leave the rest of the proposal unwritten.** The
  loop in `applyCapturePlan` does not look at who is signed in: a write queued while nobody is
  gets refused by the rules, and so do those after it until the account is back, changes included. The screen
  then reads «Una parte non è stata scritta», or «Non è stato scritto niente», with what failed, by name; rarely it stays on
  «Sto ancora scrivendo…» until a reload. Nothing reaches another account. Already so before
  2026-12-25. Waiting for the account to come back, instead of writing on, would close it.
- **Not measured: a log entry whose confirmation was lost.** `addDoc`, left only there, carries
  «must not exist»: sent again, a write already made may be reported as failed. Read off the SDK.
- **A day work will start on has no rule of its own in the prompt** beyond «it is not the
  deadline» (one already past goes in `day`): in four real calls it was always kept (summary, description), twice of four
  also in «Da sapere».
- **The outcome of a capture write nobody was there to see is shown by the next Cattura that account
  opens**, page or box, as «Scritto.» with its counts and without saying which proposal it was.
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
