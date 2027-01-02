# AGENTS.md

ChronoStep project notes for coding agents. Keep changes aligned with existing patterns and keep
output actionable. Read [CLAUDE.md](./CLAUDE.md) for architecture, [PRODUCT.md](./PRODUCT.md) for
product truth, [DESIGN.md](./DESIGN.md) before touching UI, and [COMMENTS.md](./COMMENTS.md) plus
[DEVELOPMENT_GUIDELINES.md](./DEVELOPMENT_GUIDELINES.md) while writing code. Read
[WORKFLOW.md](./WORKFLOW.md) before starting a session — commit/branch approval rules and the
verification every change goes through.

## Project snapshot
- Next.js 16 App Router, TypeScript, Tailwind 3 bound to CSS custom properties.
- Firebase Auth (email/password) + Firestore, client SDK only. Data never passes through a server.
- Every page is a client component. There is exactly one route handler, `/api/ai/capture`, and it
  proxies the Claude API — no database, no writes, no Firebase credentials.
- Deployed from GitHub to Vercel. Nothing in the repo configures that.
- UI copy is Italian. Everything else is English: code, identifiers, comments, commit messages,
  prompts, and **every document in this repository**. The repo is public, so the documentation is
  read by people who do not speak Italian; an Italian string only belongs in a document when it is
  quoting what the interface actually says, and then it stays verbatim with a gloss if one helps.

## Code organization
- `src/app/page.tsx` — **Oggi, the home route.** There is no separate landing page.
- `src/app/today/page.tsx` — a redirect to `/`, kept so old links resolve.
- `src/app/tasks/page.tsx` — task list · `src/app/tasks/[id]/page.tsx` — detail, steps, work log
- `src/app/capture/page.tsx` — Cattura: notes in, a reviewable proposal out. The flow is
  `src/hooks/useCapture.ts`, which `src/components/CaptureBox.tsx` draws too, over any screen
- `src/app/api/ai/capture/route.ts` — the only server code in the project
- `src/lib/aiInterview.ts`, `src/lib/aiAccess.ts` — the questions before a proposal, and telling a
  refusal from a check that failed; pure, so `test:capture` drives them
- `src/app/timeline|report|insights/page.tsx` — Insights carries the priority/tag drilldown, driven
  by `?tag=` / `?priorita=` so a filtered view can be linked to
- `src/app/settings/page.tsx` — Impostazioni: light or dark on this device; on the account the theme, after how many working days of waiting to chase, and how long a working day is
- `src/app/layout.tsx` — fonts, the pre-paint script of `worlds.ts`, the direction contract
- `src/app/globals.css` — OKLCH tokens of every theme, light and dark, the `cs-` classes, the
  costume of a theme that changes more than colour, plus browser-surface theming
- `src/components/` — `AppShell` (chrome, auth wall, read-only band, lost saves), `Verdict`,
  `Dialog`, `controls`, `CourseFields` (the waiting, estimate and date fields of three dialogs),
  `ChangeHistory` («Storia»), `HoursLabel` (hours in a row, a cell, a heading), `WorkdayUnreadNote`, `ArchiveUnread` (a page with nothing read), `CaptureBox` (Cattura over any screen), `CaptureParts` (what the page and the box say with the same words), `CaptureReview`, `CaptureQuestions`, `ThemeToggle`, `WorldPicker`,
  `CaptureChanges` and `CaptureRow` (what a proposal changes, and the pieces of its rows),
  `WorldOrnament` (the drawings a theme shows where its stylesheet says), `AccountBoundary` (a new
  screen for each account)
- `src/hooks/` — `useAuth`, `useTaskStore`, `useWorked`, `useTheme`, `useSettings`, `useRadioGroup`,
  `useAsyncAction`, `useFormDialogSave`, `useNow`, `useAiAccess`, `useCapture`
- `src/lib/` — `verdicts`, `facts`, `worked`, `courseForm`, `logForm`, `dates`, `workdays`, `insights`, `stepTree`, `aiCapture`, `aiPrompt`, `aiReply`, `aiInterview`,
  `aiAccess`, `capturePending`, `search`, `readLedger`, `formState`, `lostSaves`, `demoAccount`, `worlds`, `colorMath`, `types`, `firebaseClient`
- `tests/` — rules, dates, workdays, insights, verdicts, themes, facts, worked, search, capture · `scripts/` — emulator seed, screenshots

## Rules that are easy to break

**Never test `!== undefined` on an update payload.** Use `"field" in input`. Value-presence guards
silently discard every "clear this field" edit. See `UpdatePayload` in `src/lib/types.ts`. A change
proposed by Cattura is the opposite: absent and `undefined` both mean «leave it», and `changePatch` is the
one place that turns it into a payload.

**Never sort a flat step list by `order`.** `order` is scoped to siblings, so every first child is
`1`. Walk the tree: `stepsInTreeOrder` (`src/lib/stepTree.ts`) gives the flat list; `buildStepTree` in the
detail page and `firstUnfinishedInTreeOrder` in `verdicts.ts` walk it for their own ends.

**Never format a due date with `new Date(iso).toLocaleDateString()`.** Use `formatDueDate` from
`src/lib/dates.ts`. Due dates are `YYYY-MM-DD` day keys; instants are a different species and get
`formatInstantTime` / `instantDayKey`.

**Never print a distance in days from `daysUntilDue` or `daysBetweenKeys`.** Use `describeDue` or
`workdaysBetween` (`src/lib/workdays.ts`): what a person reads is in working days, and says
«lavorativi». The calendar functions are for placing a day on an axis, never for a sentence. What is
late and what is due today stay facts of the calendar: [doc/guide/giorni.md](./doc/guide/giorni.md).

**Never write a status, a due date or an estimate with a bare `updateDoc` or `addDoc`.** Use
`writeWithFacts` or `createWithFacts` (`useTaskStore.tsx`): they stamp the dates and leave the record
in the same batch (`test:capture`). What a change means is decided in `src/lib/facts.ts` alone:
[doc/guide/fatti.md](./doc/guide/fatti.md).

**Never count a deadline's moves from the raw records.** `dueMoves` on all the records of the task,
then filter by period: a mistake is folded into the record after it, and one left out breaks the chain.

**Never import `@anthropic-ai/sdk` outside `src/app/api/`.** A client component that imports it
bundles it, and takes `ANTHROPIC_API_KEY` along if it ever reads one. The route is the only place
that touches either.

**Never add a write path that skips `ensureCanWrite`.** Every write method in the store calls it,
and it is what stops the read-only demo account from writing through a control nobody remembered to
hide. `ensureUserId` alone is not enough: it proves who you are, not that you may write. The writes
outside the store are those of `useSettings`: they check `canSave` themselves and, for the demo
account, resolve without writing, because the choice is kept on the device.

**Never let the server write to Firestore.** `/api/ai/capture` returns a plan, or the questions that
come before one; the client writes it.
Giving that route database access would make it a second boundary alongside `firestore.rules`, and
two boundaries is one more than this project can keep correct.

**Never trust a model's output as domain data.** It goes through `normalizeCapturePlan` against the
caller's own snapshot, which drops foreign ids, invented statuses and impossible dates. A field read
straight off the response is a bug even when it looks right. The «before» of a change is the snapshot's,
and never spread a change draft into a patch: `changePatch`.

**Never point at a proposed task by its index.** A capture plan is filtered twice between the
model's answer and the write — once for titleless entries, once for what the user unticks — and both
shift indices under anything holding one. Proposed tasks carry a `ref`; a note points at that.

**A step's level is decided once, in `readStepDrafts`.** Three readers depend on it agreeing with
itself: `outlineRows` draws the indent, `droppedSteps` decides what a descendant is, and
`resolveOutline` assigns parents. Clamping in only one of them is what let an unticked step's child
survive and get written under a different parent.

**The screen never decides for itself what will be written.** `droppedSteps` and `selectedPlan` are
the same answer; the review greys a row because the writer has dropped it, not because the component
worked it out separately. `closingSteps` is that answer for the steps a change to «Fatto» closes.

**Never add up hours from the log.** `useWorked()` works out days and hours over the complete history;
narrow its answer by day and task with `workedInScope`, `totalInScope` or `workedByTag`. Pairing a
filtered set loses the sessions that straddle the filter, and `buildTaskActivity` knows only what each
entry states: [doc/guide/tempo.md](./doc/guide/tempo.md).

**Never print hours without `formatHours`**, which rounds to the quarter and says «circa»: in a
sentence `hoursRuns`, in a row `HoursLabel`. The one exception is the hint of a log entry's dialog,
which shows the stored minutes (`test:worked`).

**Never read the archive with `getDocs`.** `getDocsFromServer`: offline, `getDocs` answers from a
cache with nothing in it to count on, and the account looks empty.

**Never render a control without `Field`** (or an explicit `htmlFor`/`id` pair). `Field` generates
the id, so an unlabelled control is not expressible.

**Never put `font-prose` and `font-mono` on one element**: the first wins whatever the order of the
classes (2027-01-02: every date field and select had been in the face of prose). `controls.tsx` gives a
control its face once, from its `className`.

**Never introduce a text colour lighter than `--ink-muted`.** It is the lightest colour text may
use and it clears WCAG AA in every theme, light and dark (`test:themes`). Anything lighter is
`--line`, and lines are not words.

**Never set a label in `font-mono`.** It is the face of figures, in every theme; a label takes the
theme's own. In order, the first that fits: a small uppercase label is `cs-label`; anything else in
uppercase, and the verdict's dateline, is `cs-control`; a value from the data (with `data-numeric`)
or the person's own words (a tag, a title on a metadata line) stays `font-mono`; any other word — a
button, a link, a hint — is `cs-control`. `test:themes` holds the uppercase and the `data-numeric`
halves. Inside a label or a control, a figure and the person's own words keep their own case in
every theme, and the mono ones their own tracking: give a tag that stands in one an element of its
own in `font-mono`.

**Colour means judgement, nothing else.** Green = on track, amber = wants attention, red = behind.
`--accent` is a theme's identity: on a mark (the active nav item; in Parsec also the rings of the
primary action and of the dateline, and its orbits), never on a word.
The primary action is ink; in Fucina alone it is the armour plate, a surface red the suite keeps
at least 12 (OKLab×100) from the red of judgement, and that world's armour and gold dress surfaces
and ornaments, never a word. A green button would make every green thing ambiguous.

**Never put `clip-path` on something that takes focus.** It clips the focus ring. A cut corner is
drawn by a pseudo-element behind the control (`doc/guide/temi.md`, «A costume»); `test:themes`
refuses a rule that lands on `[data-cs="button"]` itself; one written on another selector of
the same element (`[data-variant]`, `button`) it does not see.

**A control drawn outside `Button` and `controls.tsx` carries `data-cs="compact"`** when it is a
box, with a border all round or a fill: it is how the theme that rounds reaches it, and only that
theme reads it (`test:themes`). Not the calendar's day cells, the theme picker's cards or a tab
marked by an underline: those stay as they are in every theme. A list's heading block takes `data-cs="section"` only when its heading is a visible
`h2.cs-label`: Parsec numbers sections. One headed by a date takes `data-cs="day"` instead (a day of Timeline, the month of the Insights calendar): a number before a date reads as data. A row's marker carries its colour as text beside its fill
(`bg-warn text-warn`): its ring reads `currentColor`. Never clip the app's root sideways below the
width at which an ornament leaves the window. In `doc/guide/temi.md`: «Lessons a costume leaves»
for the hooks, «Parsec» for the marker, «Traps of an ornament that leaves its column» for the root.

**Every async action gets `useAsyncAction`.** It disables the control while in flight and renders
the failure. There is no server to notice a swallowed write. The one control that stays enabled is the
radio of a theme: choosing twice is a change of mind, and disabling it would drop the keyboard focus.
«Era un errore» takes `aria-disabled` instead, for the same focus: a second press does nothing.

**`useSearchParams` needs a Suspense boundary.** It opts the route into client rendering; without
the boundary the build fails on the statically rendered page. Insights wraps its content for exactly
this reason — keep the wrapper if you add another query-param-driven screen.

**Discriminated unions need an explicit comparison.** `tsconfig.json` sets `strict: false`, and with
`strictNullChecks` off, `if (!result.ok)` does not narrow a `{ok: true, value} | {ok: false, error}`
union — TypeScript still rejects `result.error`. Write `if (result.ok === false)`. Worth revisiting
if `strict` is ever turned on.

## Data model
Collections: `tasks`, `steps`, `workLogs`, `changes`, `userSettings`. Every document carries `userId`.
- `Task`: status, priority, tags, `dueDate` (`YYYY-MM-DD`), timestamps
- `Step`: `order` (sibling-scoped), optional `parentStepId`, status, `dueDate`
- Both, from `Course`: `startedOn`, `closedOn`, `waitingFor`, `waitingSince`, `remindOn`,
  `estimateMinutes`, `estimateBy`; the dates are day keys
- `Change`: one dated fact about a task or a step (`stepId`): its status, deadline or estimate changed. Only
  `correction` is ever updated
- `WorkLog`: `type`, `timestamp` (ISO instant), tags, `durationMinutes`. The app writes a `note`, or
  a `mark` («Ci ho lavorato oggi»: no text, no duration, until somebody adds one; it stays a mark). A `stop` with a duration is a session of the timer removed on 2027-01-01; a
  `start`, and a `stop` without one, were entered by hand («Inizio», «Fine»), or by the demo
  account's seed. All are still read and
  counted. An edit never sends `type`: `buildTaskActivity` pairs a `start` with the next `stop` of
  the same task and step, and a `stop` with no duration saved again as a `note` takes the minutes of
  its pair out of every total (`test:capture`). For the same reason a `start` or a `stop`
  with no duration keeps its step: the dialog asks `isStepFixed` (`logForm.ts`, `test:worked`)
- `UserSettings`: one per account, its id is the uid; `world` (the theme), `remindAfterDays`, `workdayMinutes`, `updatedAt`

Statuses, of tasks and steps alike: todo | in_progress | done | blocked. `blocked` reads «In attesa»:
somebody else has the next move. It is not lateness, and no screen shows it in red.

## State and data access
- One `TaskStoreProvider` at the root; pages consume `useTaskStore()`. Do not call the store
  implementation directly, and do not add a second provider.
- Writes re-fetch the snapshot. `refreshState` carries a sequence guard so a late stale response
  cannot revert the screen.
- `loadError` is part of the store's contract: a screen that ignores it renders an empty account as
  if it were true. A page that describes the archive returns `ArchiveUnread` first when
  `isArchiveUnread` is true (nothing was ever read); below that, `loadError` is a re-read that
  failed, and its note says that what is on screen may be old. `test:capture` finds the pages that
  call `useTaskStore()` or `useWorked()` by itself.
- The archive is four collections read in one `Promise.all`: one refused read fails them all.
- Setting a step to «Fatto» completes its parent and its task when nothing else under them is open,
  unless they are «In attesa»; no other edit does. Never auto-reset. In a proposal of Cattura it does not touch what the
  proposal itself gives a status, nor what the person refused there (`staysOpen`).
- `applyCapturePlan` writes a whole reviewed proposal and refreshes **once**: the changes first, in
  `writingOrder`, the completion cascade last, when the steps it adds are there. Do not build a bulk
  write out of repeated `createTask` / `createStep` calls: each one re-reads the entire account, so
  a plan of three tasks and twelve steps would cost fifteen full snapshots. Once writing has begun
  it never rejects — a plan is many independent writes with no transaction, so it reports which ones
  landed. The one rejection is `ensureCanWrite` before the first write, which `write.run` shows.

## Firestore rules
Verbs are split. `update` requires ownership of the stored **and** incoming document, plus an
unchanged `userId` and `taskId`. `create` verifies the referenced task is yours and validates shape.
Every write verb also passes `mayWrite()`, which refuses the public demo account — that is where
read-only is real, and the only place it can be. Reads deliberately skip it.

Any new collection follows the same shape, except one document per account named by its uid
(`userSettings`), whose ownership is the path, and `changes`, where an update may touch `correction` alone and
the task is read after the batch (`taskOwnedAfter`); and any rules change runs `npm run test:rules`. Deploying
one is `firebase deploy --only firestore:rules`; read the propagation trap below before you verify
what you deployed.

## Verdicts
`src/lib/verdicts.ts` produces every screen's opening sentence. Three rules:
1. A verdict must be able to deliver bad news. Lateness outranks momentum.
2. Where the data is too thin, set `isSparse` and let the screen offer guidance instead.
3. A figure in the paragraph is never also drawn as a tile.

No sentence calls a month better than another: the hours are worked out from the days. A clause that
carries hours is dropped whole when there are none (`hoursClause`).

Rules are evaluated top to bottom and the first match wins, so the order of the `if`s **is** the
editorial priority of that screen. Changing it changes the product.

## Local development
```bash
npm run emulators                                  # Auth + Firestore
npm run seed                                       # account + fixtures relative to today
NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev
node scripts/screenshots.mjs                       # every route × light/dark × width
npm test                                           # dates, insights, verdicts, themes, facts, worked, search, capture, rules
```
Cattura works against the emulators as long as `ANTHROPIC_API_KEY` is in `.env`: the route verifies
the ID token against the Auth emulator when `NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true`, and the call
to Anthropic is real either way.

## Commands
`npm run dev` · `build` · `start` · `test` · `test:rules` · `test:dates` · `test:insights` ·
`test:verdicts` · `test:themes` · `test:facts` · `test:worked` · `test:search` · `test:capture` · `emulators` · `seed`

`scripts/seed-demo.mjs` fills the **public demo account of a real project** and is deliberately not
an npm script: it requires `--yes`, and typing its whole path is friction in proportion to what it
does. It only works while the demo account can still write — see SETUP.md section 7.

`npm run lint` is broken, and was before this feature: `next lint` was removed in Next 16. Nothing
replaces it, so `npm run build` is the only static gate — it type-checks.

How themes work, how to add one, what a costume may set and their traps:
[doc/guide/temi.md](./doc/guide/temi.md). Cattura: [doc/guide/cattura.md](./doc/guide/cattura.md).
Accounts sharing a tab, and reading the archive: [doc/guide/sessione.md](./doc/guide/sessione.md).

## Setup gotchas
- `.env` holds real credentials and is gitignored. It has never been committed.
- Firebase Auth (email/password) must be enabled; rules deployed from `firestore.rules`.
- The frontend deploys from GitHub to **Vercel**, configured in the Vercel dashboard, so the absence
  of a hosting config in the repo says nothing about whether the app is live. It is.
- `ANTHROPIC_API_KEY` and `AI_ALLOWED_EMAILS` are server-only variables and live in Vercel's project
  settings as well as in `.env`. A Vercel deployment does not pick up a new variable until it is
  rebuilt. `AI_ALLOWED_EMAILS` left empty means Cattura is open in development and **dead in
  production** — that is deliberate, and it needs the address you actually sign in with.
- `NEXT_PUBLIC_DEMO_EMAIL` and the literal in `isDemoAccount()` in `firestore.rules` must name the
  same account. The rules refuse the writes; the variable only lets the interface stop offering them.
- The demo account's contents can only be changed while it can still write: point `isDemoAccount()`
  at another address, deploy, run `node scripts/seed-demo.mjs --yes --replace`, put the rules back.
  There is no admin path, by design. SETUP.md section 7 has the whole procedure.

## Tooling traps

Each of these cost an hour to diagnose and gives no useful error.

- **A deployed ruleset does not take effect everywhere at once.** `firebase deploy` reports success
  and returns, but the rollout across Firestore's frontends takes a while, and during that window
  two requests made back to back can be evaluated against two different rulesets. This is not
  theoretical: a verification run started a minute after a deploy watched seven writes get refused
  and the eighth succeed — and that eighth one deleted a real document from the public demo account
  while reporting that the rules did not hold. **Never conclude anything from a single pass, and
  never verify a deny rule with a destructive operation.** Retry until the answer repeats, and probe
  with an `update` that changes only `updatedAt` (only `correction` on `changes`): a refused update leaves the document exactly as it
  was, a "successful" delete does not.

- **Point the browser at `localhost`, never `127.0.0.1`.** Next refuses to serve dev chunks
  cross-origin, so every `/_next/static/` request 403s and the page renders its server HTML forever
  with no JavaScript and no visible error. `allowedDevOrigins` in `next.config.js` covers both now,
  but the symptom is silent.
- **Playwright's `fullPage` fabricates artifacts.** It stitches the page in bands and composited
  body fragments into the header on this app — a design review reported a rendering defect that did
  not exist. `scripts/screenshots.mjs` grows the viewport to the document height and shoots once
  instead. Never send a stitched capture to a reviewer.
- **With the emulators, Firebase Auth persists to IndexedDB, not localStorage.** Reading a uid out of
  `localStorage` returns nothing and fails silently.
- **`npm run test:rules` uses `firebase.test.json`** on port 8181, deliberately apart from the
  development emulators on 8080/9099, so both run at once. Sharing the port fails with "port taken".

- **No suite writes through the store, so drive a real write after touching `useTaskStore`.** For
  four months `ensureCanWrite` called itself and every write in the app overflowed the stack while
  all the suites stayed green (found 2026-12-25). `test:capture` now reads that one line from the
  source; it does not mount the hook. In the browser, against the emulators: create a task, change a
  step's status, confirm a Cattura proposal that adds and one that changes, then read the documents back from Firestore.
- **Dates are written in Italian, not in the browser's language** (`LOCALE` in `src/lib/dates.ts`,
  2027-01-01): they stand inside Italian sentences, and `toLocaleDateString(undefined, …)` made them
  «il passo di July» and «scaduto Friday». Never format a date with `undefined` as the locale.
  `test:dates` holds it by running with an English `LC_ALL` (`tests/run-dates.mjs`); on an Italian
  machine nothing else would notice.
- **A request the Claude API refuses is usually the account, not the code.** An empty credit balance
  and a spend limit set in the Console are both a plain 400; the tier's monthly cap is a 429 that
  does not clear in a minute. `describeRejection` (`src/lib/aiReply.ts`) holds the sentences for a
  status the API answered with; add a case there, with its check in `test:capture`. Only what needs
  the SDK's error classes stays in the route: a refused key, a connection that failed, the deadline.
- **A status that is not a success is not automatically a "no".** When a check can fail on its own
  (Google verifying a token, the route answering the screen), read its answer through
  `src/lib/aiAccess.ts` and keep the third case — "could not ask" — apart and unremembered
  (2026-12-25; the readers and `createAccessCache` are held by `test:capture`). Two ways it came
  back in by the side door, both seen that day: a body read behind `.catch(() => null)` turns a
  reply cut off halfway into an empty one, which then reads as a "no" — read the body where the
  failure is caught; and Google answers a wrong API key with a 400, like a bad token.
- **A page outlives a sign-out.** Only what is inside `AppShell` is replaced by the sign-in wall;
  the page component keeps its state and its closures, and the next account in the same tab used
  to find them (a search and a draft on the task pages, a proposal on the capture screen).
  `AccountBoundary` remounts every page and goes to the home page when a *different* account
  signs in, so local state in a new page needs nothing. Not covered: state kept *above* it (a
  provider, a module variable) has to answer for the account itself, as the store does with
  `belongsTo`, `useSettings` too, and `accessCache` by uid; and a closure of the unmounted page can
  still call what lives above (`router.push`) — ask `isMounted()` of its `useAsyncAction` before a
  navigation. Work such a page started and its account must still see the end of goes through
  `createPending`. Do not empty
  on sign-out: that cost the same account its notes (2026-12-25).
- **What Cattura asks, and how dates, priority, changes and estimates are read, are prompt rules** and no suite can
  hold them. After touching `buildCaptureSystemPrompt`, call the real model on the set of invented notes of
  [doc/guide/cattura.md](./doc/guide/cattura.md), both rounds, and read the
  replies. `test:capture` only holds that the rules are still written. Do not put the owner's own
  words in the prompt's examples: they are sent with every request and live in a public repo. Before judging a reply that proposes nothing, check the seeded archive: a task written
  by an earlier trial makes the model refuse the duplicate, correctly (seen 2026-12-25).
- **A field with `autoFocus` takes the focus before its parent's effect runs.** `Dialog` used to
  remember its opener in an effect, and what it remembered was the dialog's own first field: at
  close the focus went to `<body>`, in every dialog with such a field, while the comment said
  otherwise (found 2026-12-30). The opener is read while rendering. No suite mounts a component:
  after touching `Dialog`, open one from the keyboard, press Escape and ask `document.activeElement`.
  On open the same race ran the other way: the effect moved the focus from the field that asked
  for it to the first focusable of the panel, the «Chiudi» cross. The effect now leaves the focus
  alone when it is already inside the panel. The element named by `initialFocusRef` comes before both; a dialog with neither still opens on the cross.
  With the focus in a form's field, the repeats of a held Enter would submit it: `Dialog` swallows
  them outside a textarea, and after it closes until the key comes up. At close the focus goes
  to `<body>` when the opener is gone with its row (a delete, a save that filters the row out)
  and when the dialog is dismissed by a click on the backdrop (measured). The repeats of
  the Enter that opened a dialog are swallowed in a textarea too, until the key comes up.
  A form's «Annulla» sits in the caller's footer: it must call the `requestClose` the footer is
  given, or it discards without asking (`test:capture` reads the two pages for it). A form's save goes
  through `useFormDialogSave`, never a bare `run`: a save that lands after its dialog was
  dismissed must not close, or blame, the one opened meanwhile. To see it, delay the requests to
  `google.firestore` with a Playwright route, save, press Escape and open the next dialog.
  While a form is sent its fields are disabled, so the focus falls to `<body>`: `Dialog` gives it
  back to the field it left when the fields come back, and the Tab trap takes it from wherever
  it is meanwhile. A failure with no dialog left goes to `lostSaves` (`src/lib/lostSaves.ts`),
  shown by `AppShell`: keyed by account, because the note carries a title that account typed.
- **An effect must not return what `scrollIntoView` returns.** In recent Chromium it is a promise, and
  `useEffect(() => element.scrollIntoView())` hands it to React as a cleanup, which warns. Braces
  (2027-01-02, `CaptureBox`).
- **In development React runs every effect twice**, also the ones of a page just mounted. An effect that
  *undoes* something on a change («close the box when the page changes») must compare with what it saw last,
  or the second run undoes what the person did in between: ⌘K pressed as a page appeared opened a box that
  closed at once (2027-01-02, `AppShell`; `test:capture` reads the comparison).
- **The Firestore emulator runs out of threads after some hours of browser runs** (2026-12-31:
  after about three hours of scripted page loads): every read answers 500, the app says it
  cannot reach the backend and a sign-in in a script times out, while the ports still answer.
  `firestore-debug.log` says `pthread_create failed (EAGAIN)`. Stop the emulators, start them and
  seed again; the uids change.
- **A width class passed to a control from `controls.tsx` does not reliably apply**: the controls
  carry `w-full`, and which of two same-specificity utilities wins is Tailwind's emission order.
  Size the box around the control instead (2026-12-25, the step rows of the capture review).

## Release notes

`Draft Release Temp.md` accumulates the user-visible changes since the last published release. At
the end of a session, append there; when a release is cut the file is pasted into the GitHub release
body and started fresh.

Only what a user can see belongs in it. A fix to something not yet released is not a bug fix — fold
it into the feature's own bullet, because nobody can have hit a bug in a version they never had.

## Quick triage checklist
- Is the user authenticated, and is `isHydrated` true?
- Is this the demo account? Every write is refused, by design — check `isReadOnly`.
- Is `loadError` set? The store is empty after a failed first read too: `isArchiveUnread` tells the two apart.
- Are due dates day keys and timestamps instants?
- Is a step being sorted by `order` outside its sibling group?
- Does the write path surface its own failure?

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
