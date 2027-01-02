# Workflow — standing instructions

> **Standing instructions for any AI agent working on this repo.** They are not suggestions and not
> per-session: they hold until this file says otherwise.
>
> **They live in the repo, not in agent memory**: memory is per machine and per install, so the
> rules drift apart; a tracked file travels with the clone. An agent with persistent memory saves
> one pointer to this file, not the rules. If the owner states a new rule, it is added *here*, in that session's commit: to section 3 if it holds
> for this repo only; if it holds for every repo, ask the owner, because it enters the standard
> first (`claude-config/prompts/WORKFLOW_STANDARD.md`) and reaches the repos from there.
>
> Sections 1-2 are the portable standard, identical across every repo that adopts it. Section 3 is
> the only project-specific part: it says what "automate it yourself" and "show the
> before and the after" concretely mean *here*.

---

## 1. Session and collaboration rules

1. **Never commit without explicit approval.** Do not run `git commit` (nor `--amend`) until the
   owner gives the OK for that session's work. Finish it, show the artifact of section 2 (or, for a
   change of documents alone, summarise the diff), then ask. Branches and edits need no approval.
   **That one OK closes the session** (2026-12-17): commit, push, pull request, merge into the
   integration branch, session branch deleted, as far as section 3 goes. «Ok, solo commit» stops
   at the commit. Production is not part of it: it starts only on a yes of the owner that names it
   (2026-12-23), also given beforehand or by naming the production branch. The session then does it,
   following section 3: it waits for the deploy, looks at the live site and records it in the
   documents with a docs-only commit of its own, as is a fix asked or found after the OK: rule 3
   holds up to the OK. Only the steps that need a secret of the owner, or that the machine's
   permissions reserve to the owner, stay the owner's.

2. **One branch per session.** Before starting implementation work, create a new branch from the
   branch that is active at the start of the session, or from the integration branch (section 3) if that
   one belongs to an earlier session. Check which one it is; never assume `master`/`main`.

3. **One commit per session.** Everything from a session is squashed into a single commit.

4. **Always answer in Italian** when working on this repo. This applies to the conversational
   channel; code, identifiers and comments stay in English. **Every tracked document is written in
   the repo's documentation language** (2026-11-01): English in the open repos, Italian where the
   repo's documentation is Italian (its WORKFLOW.md says which). In an English-language repo, Italian
   is reserved for the UI text a document quotes, page and feature names and the owner's own words, quoted as such. A guide still in the
   other language is rewritten when a session rewrites it anyway, never in a session of its own.

5. **Questions and proposals are asked interactively** (2026-09-11). A decision that is the owner's —
   which layers to build, on which surfaces, a wording — goes through the agent's interactive
   question tool, in groups of four, one topic at a time, multi-select where the options are not
   exclusive, the recommended option first; never a numbered list of questions in prose. Each option
   says what it entails: a step left to the owner, a cost, what will be seen.

6. **Figures in tests are invented and round, never the owner's** (2026-10-12). A unit-test
   fixture, an E2E decoy or a seed carries amounts like 2500, 1120, 50: the owner's real data never
   enters the repo, not even as an expected value. A copy of real data that § 3 provides for the
   captures serves them only, and phase G removes it.
   **Nothing of the owner's real data in a tracked file or a commit message** (2026-09-20, 2026-10-15; code comments
   too since 2026-11-15): a draft, comment, critique, screenshot, fixture or example sentence takes
   invented figures and generic names, never an amount, holding, account, start date or family
   detail from the real data. A public repo has no exception; a private one may waive or narrow it
   only in § 3, with the owner's decision and its date. Public data that is not the owner's (a
   listed company's published accounts) is not the owner's data.

7. **After an audit or an analysis, stop and wait for the owner's go-ahead** (2026-10-19). An audit,
   a review or an analysis ends with the findings; no file changes until the owner has chosen which
   fixes to apply and in what order (through rule 5). The independent reading of section 2 is not
   such an audit: its fixes belong to the session.

8. **Dependencies: compare at session start, upgrade in a session of their own** (2026-10-26). If
   the repo has a lockfile, a session first installs from it with every server stopped (`npm ci`,
   `pnpm install --frozen-lockfile`; 2026-11-17: the audit reads the lock),
   then runs the package manager's audit and compares it with
   `doc/guide/dipendenze.md`, which records the date of the last audit, the framework version and
   every open advisory with the owner's decision. The answer is one line: «dipendenze: invariate
   dal <data>» or «N avvisi nuovi: …». A new advisory is written into the guide with its decision,
   asked through rule 5; nothing is upgraded in that session. An upgrade is a session on its own
   branch with its own verification; never `audit fix --force` or the command an advisory suggests:
   the version is chosen and installed by hand, preferring a release at least a few days old. A
   missing guide is created by the session that notices it (`TEMPLATES.md`). A repo without a
   lockfile skips this rule.

9. **`SESSION_NOTES.md` is the session's temporary container** (2026-10-26). A working file in the
   repo root, created at the start of the session and never committed. Before the documents step it
   ends with one block per thing learned: *Cosa* (what was done), *Perché* (the decision behind
   it), *Nota* (traps and measurements, dated), *Dove va a fine sessione* (`AGENTS.md`
   if it holds for the whole repo · `doc/guide/<tema>.md` if a domain lesson · `WORKFLOW.md` if a
   session rule · `CLAUDE.md` if project state · a comment at the right line if it is the why of one
   line). The documents step, which comes before the gates, writes every entry into its
   destination and deletes the file; a note that names no destination is lost. A `SESSION_NOTES.md` still on the
   remote means a session was not closed.

10. **The commit's «Model: … · effort …» line is never asked** (2026-11-18, 2026-12-17). A session
    that implements a spec writes its own model and the effort the spec names; without a spec it writes its
    own model, and the effort only if it knows it. The owner says so if they changed either.

---

## 2. Verification (*collaudo*)

The session that writes a change verifies it whole, before its single commit (2026-12-17). **Every
phase, A to G, is the agent's.** The owner reads one artifact at the end and answers: OK, or what to
change. This section says what must be true; the `collaudo` skill (`~/.claude/skills/collaudo/`)
holds the scripts and the page. Where the skill is missing (a cloud session), say so and follow this
section by hand.

### Five obligations

1. **You prepare the test data.** A throwaway script, never tracked, plants **decoy words** that
   exist nowhere else in the data (*fenicottero*, *ornitorinco*). Where a list changes: zero, one
   and many rows.

2. **Run the phases in a row**, without waiting for a go between them. Stop only for a step of the
   closed list in obligation 4: one step per message, with the exact command or page and its
   expected outcome.

3. **State the expected outcome before running, not after**: otherwise the reading bends to fit what
   happened.

4. **Automate every check.** Drive a real browser with a test identity, and verify against the
   database or the HTTP response, never the look of the page alone. See a new check fail once before
   you trust it. A guard takes the pair: one's own resource accepted, someone else's refused, same
   shape. **Only these steps are the owner's**: the yes to production, and those of its steps that
   need a secret of the owner · a real login (OAuth, MFA, a protected preview) · a real phone or
   device · a call to a paid model or service · paper · hardware or secrets. A spec names the step
   and its reason. A text that asks more of the owner is out of date: this list wins, and the
   session corrects it in the files it edits anyway.

5. **Show the before and the after in one artifact, then ask for the OK.** Before the first
   edit, capture on the starting code every screen that will change. At the end, capture them again
   with the same script, data, clock and widths. Use the copy of real data § 3 names, or fixtures
   when that copy lacks the state to show. With nothing visible, the pair is a measure or an answer,
   before and after. Captures of real data live only in the scratchpad and in the private artifact,
   never in a tracked file.

### The phases

| | Phase | What it establishes |
| --- | --- | --- |
| **A** | Invarianza | What worked before still works |
| **B** | Cambio di contesto | The new role or state is really active |
| **C** | Comportamento nuovo | It does what it must, and not what it must not |
| **D** | Sotto la UI | The same rules hold when the route is called directly |
| **E** | Casi negativi | Someone without rights is refused, with the right error |
| **F** | Prima e dopo | It looks, answers and reads right to the person who uses it |
| **G** | Ripristino | Configuration restored, fixtures and scripts removed |

Skip a phase that has no object, and say so. What a phase finds becomes a test. Phase F is three
checks:
- **Look**: open every pair yourself, beside probes for overflow, widths and console errors.
- **Use**: real clicks and keys on every control that changed. It answers, or says beside itself why
  it is off; a field keeps a long and a decimal value; the page holds still while content arrives;
  the time from click to answer is compared with the before.
- **Read**: list every new word, label and figure with what it counts. Recalculate each new figure
  from the raw data, not with the app's code. An agent that has not read the spec says what it
  understands. A rule of the owner's that the spec does not state becomes a question in the artifact,
  with the figure beside it: two at most.

**An anomaly blocks the commit**, even seen once: a wrong figure, a lost write, a control that does
not answer. Explain it and fix it, or put it at the top of the artifact for the owner to decide.
Never file it as a blind spot.

### The independent reading

After the last change to the code, read-only agents that have not seen the conversation compare the
diff with every criterion, decision and shared contract of the spec, and look for who else reads the
data it changes. Another agent tries to refute each finding. Fix what stands, with its test, and have
the fixes read again, until a round finds no runtime defect; after three rounds, what is left goes to
the owner. The same commit moves what is still true into the guides and deletes the spec: no later
session retires it. A step left to production stays in the series index until it is done.

### The suite and every long run

**Documents first, suite last** (2026-11-22). Finish every edit, documents included, before the
gates. Change nothing in the repo while the suite runs; if a file changes after, run it again.
**One launcher, one waiter** (2026-12-17): the skill's `corsa.mjs` runs it in view in the Terminal
panel, output not redirected; its wait, in the background, ends when the run ends, dies, goes silent
or loses a service. Write no other wait. Reds that follow a dead service are not results.
**A browser suite on a shared backend gives each worker its own data** (2026-11-26): a database,
project or tenant picked by the worker's index and seeded alike. Specs name no backend or session by
literal (one helper does), read nothing another file wrote, wait on conditions and not on time; the
trace is kept only on a retry; the whole run uses a production build. The worker count is measured,
and a test green only at its retry is read like a red. § 3 carries the line `Browser tests: workers <N> ·
isolation <mechanism> · whole run <wall> on <date> (<tests> tests)`; `workers 1` gives its reason.
Nothing else runs on the machine while the suite is measured or gated.

### The artifact

One private page in plain words, checked at 1280 and 390 before it is shown, its link in the last
message. In this order: what is asked of the owner and what could go wrong · what changes, for whom
and from when · what needs the owner's eye (words, figures, look) · the pairs, most important first,
identical ones counted in one line · the defects found · the phases · **what was not covered, and who
covers it** · the steps left to the owner. If the owner asks for a change, capture again the pairs it
touches and update the same page: the capture and seeding scripts stay in the scratchpad until the commit.

### Closing

`node ~/.claude/processi-collaudo.mjs` is the first gate (2026-11-09): zero, or none starts. Close
only what this session started; another session's processes are never touched, unknown ones only on
the owner's yes. The outcome is one line in `CLAUDE.md`; the signals, with one line on the defects
found and by whom, go in the commit message. *A verification that was not recorded counts as not
done.*

---

## 3. What this means in THIS repo

The rules above are the standard. This section is their local translation, rewritten on 2026-12-17
from the old «Part 2». Documentation language: English, because the repo is public; Italian only
where a document quotes the interface (AGENTS.md). Rule 6 has no exception here.

### The commands that exist

| Purpose | Command |
| --- | --- |
| Collaudo count (first gate) | `node ~/.claude/processi-collaudo.mjs`: zero, or the gates do not start. The services to look for are the Firebase emulators and `next dev` |
| Build and types | `npm run build`, the only static gate: it type-checks |
| Unit and rules tests | `npm test`: `test:dates`, `test:insights`, `test:verdicts`, `test:themes`, `test:facts`, `test:worked`, `test:search`, `test:capture`, `test:rules`, in that order (`package.json`) |
| Lint | none. `npm run lint` is broken: `next lint` was removed in Next 16 and nothing replaces it (AGENTS.md → Commands) |
| Dependencies (rule 8) | `npm ci`, then `npm audit`, compared with `doc/guide/dipendenze.md` (0 advisories on 2026-12-25) |

The gates, in this order: the count, `npm run build`, `npm test` last. `npm test` goes through
`corsa.mjs` (§ 2): `node "$HOME/.claude/skills/collaudo/corsa.mjs" -- npm test`, then the same
command with `--aspetta`. `test:rules` starts its own Firestore emulator with `firebase
emulators:exec` (`firebase.test.json`: port 8181, hub 4460, logging 4560, project
`demo-chronostep`), so it needs the Firebase CLI and runs beside the development emulators without
a port conflict.

There is no CI: the repo has no `.github` directory. A gate that was not run here did not run.

Browser tests: none · the repo has no browser suite (checked 2026-12-17). `tests/` drives no browser
and no HTTP flow. `playwright` is a devDependency used only by `scripts/screenshots.mjs`, which takes
pictures and asserts nothing.

### The isolated environment

Firebase emulators, never the real project. Both services start with `run_in_background`, are
checked with a `curl` on `localhost` and are stopped by PID in phase G:

```bash
npm run emulators                                    # Auth :9099 · Firestore :8080 (firebase.json), UI off
npm run seed                                         # scripts/seed-emulator.mjs: the account and its data, relative to today
ANTHROPIC_API_KEY=sk-ant-fake NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev   # the app on http://localhost:3000
```

- **`npm run dev:emulator` is plain `next dev`**: it does not set the variable, and without it the
  app talks to the real project (`package.json`, `src/lib/firebaseClient.ts`; seen 2026-12-17).
- `npm run emulators` uses `--project chronostep-9ab39`, the id in `.firebaserc`;
  `seed-emulator.mjs` defaults to the same (`SEED_PROJECT_ID`).
- **Open `localhost`, never `127.0.0.1`**: Next refuses its dev chunks cross-origin and the page stays
  without JavaScript, with no error (AGENTS.md → Tooling traps).
- **Cattura calls Anthropic for real even against the emulators**, as soon as `ANTHROPIC_API_KEY` is
  in `.env` (AGENTS.md → Local development): the server above always starts with a fake key, which wins
  over `.env`, so a click on it is refused and nothing is billed (2026-12-17). For the real calls of a
  spec that touches the prompt («The owner's steps here», A paid call):
  `AI_ALLOWED_EMAILS=demo@chronostep.local NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev`.

### Obligation 5: how to photograph the before and the after

- **The server**: the three commands above, `http://localhost:3000`. Nothing seen there touches
  production.
- **There is no copy of real data**, and none can be made: the project has no admin credentials, by
  design. The captures use the seed, which is invented.
- **Getting in**: email and password on the auth wall that every route shows when signed out (no
  OAuth, no MFA). In the plan, `accesso` is the form: `{ "url": "/", "passi": [["scrivi",
  "css=input[type=email]", "demo@chronostep.local"], ["scrivi", "css=input[type=password]",
  "chronostep"], ["clic", "css=button[type=submit]"], ["aspetta", "Esci"], ["clic", "Task"]] }`. The
  last two steps are needed: signing in at `/` does not change the address, and `cattura.mjs` waits
  for it to change (2026-12-25). That is the seed's account
  (`SEED_EMAIL` / `SEED_PASSWORD` change it), and it can write.
- **Other identities**: copy `ensureUser` from `scripts/seed-emulator.mjs`: a `POST` to
  `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp` (`:signInWithPassword` if
  it exists) with `key=fake-api-key`. The read-only demo is the account `admin@example.com`, the
  literal in `isDemoAccount()` (`firestore.rules`): create it that way to capture the read-only band.
  With `AI_ALLOWED_EMAILS` empty, Cattura is open in development (`.env.example`).
- **So the screen is not empty**: `npm run seed`. It writes relative to today, so the plan's
  `orologio` is set after seeding, and the seed, the before and the after happen on the same day.
  `/tasks/preventivo-rossi` is one of its tasks.
- **The pages**: `/` (Oggi), `/tasks`, `/tasks/preventivo-rossi`, `/timeline`, `/report`,
  `/insights`, `/capture`, `/settings`. `/today` only redirects to `/`. The Insights drilldown has its own
  address: `?tag=`, `?priorita=`.
- **Light and dark**: the choice sits in `localStorage` under `chronostep.theme` (`light`, `dark`).
- **The themes**: `chronostep.world` in `localStorage` (`erg`, `fucina`, `parsec`; absent is Verdetto), as long as the
  account has chosen none: its own choice wins as soon as it is read, so seed again first. A change that touches colour
  is captured in light and dark of every theme. Locale `it-IT`, zone `Europe/Rome`, as in
  `scripts/screenshots.mjs`. Capture a theme at device scale 1 as well as on a phone: Erg thickens
  its small labels only on a screen of ordinary density, and `scripts/screenshots.mjs` shoots at
  scale 2, where that rule does not apply (`doc/guide/temi.md`, «A costume»).
- **No `intera: true`**: it uses Playwright's `fullPage`, whose stitching paints body fragments into
  the header on this app, a defect that does not exist (AGENTS.md → Tooling traps). Frame the part
  that changes with `inquadra`, or grow the viewport in a `script` step as `captureFullPage` does
  in `scripts/screenshots.mjs`.
- **Out of reach of a capture**: a fresh answer of Cattura's model, a paid call (a recorded one can be played back with a
  route stub). In its place, measure
  the answers of `/api/ai/capture` that come before the model: 401 without a token or with a forged
  one, 503 when the token cannot be verified (the identity endpoint stubbed to fail), 403 outside
  `AI_ALLOWED_EMAILS`, 400 on unreadable or invalid notes or answers (any non-empty key, never
  called), and the `GET` that says whether an account may use it.
- `scripts/screenshots.mjs` writes into `.impeccable/review/` (gitignored) for design reviews. The
  pairs come from `cattura.mjs` and stay in the scratchpad.

### Obligation 4: automate it here

- **Read the state back, not the page.** There is no admin endpoint, and the emulator UI is off
  (`"ui": {"enabled": false}` in both `firebase.json` and `firebase.test.json`). From the same
  script, query Firestore with the client SDK (`firebase/firestore`) pointed at the emulator, under
  the test user's credentials. Or set `"enabled": true` in `firebase.json` for a while and put it
  back in phase G: it is tracked.
- **Phase E here is `firestore.rules`**, the only boundary between two accounts. The pair: one's own
  document accepted, another account's refused, same collection, same shape; and the demo account's
  write refused beside a normal account's accepted. `npm run test:rules` holds both, and every rules
  change runs it.
- **Cattura's other boundary** is the route: token, `AI_ALLOWED_EMAILS`, frequency limit
  (`src/app/api/ai/capture/route.ts`).
- **A deny rule in production** (trap of 2026-08-27, which cost a real document): a deployed ruleset
  propagates gradually. Never verify a deny rule with a destructive operation; probe with an `update`
  of `updatedAt` alone and repeat until the answer is stable (AGENTS.md → Tooling traps).
- **Phase G**: emulators and `next dev` stopped by PID, extra accounts and throwaway scripts removed,
  `firebase.json` as before.

### The owner's steps here

The closed list of § 2, obligation 4, as it applies in this repo:
- **Production**: the yes to the merge into `main` (below); `firebase deploy --only firestore:rules`;
  refilling the real demo account, with the read-only rules moved aside: point `isDemoAccount()`
  elsewhere, deploy, `node scripts/seed-demo.mjs --yes --replace`, put the rules back (SETUP.md §§ 7.3-7.4); Vercel's environment variables, read only after a
  rebuild. A change to `firestore.rules` goes before the merge if the new code needs what it newly
  allows, after it if it closes something the old code still does: the page says which.
- **A paid call**: Cattura against the real model. Exception (the owner, 2026-12-25): a session that
  implements a spec of `doc/spec/compagno/` and touches the prompt makes these calls itself, at most
  thirty, on invented notes, counted in the artifact with the seconds of each. It stops the server with
  the fake key, starts it again against the emulators without `ANTHROPIC_API_KEY=` on the command line,
  so that Next reads the key from `.env` and the agent never opens it, and stops it right after.
- **Secrets**: `.env` (Firebase keys, `ANTHROPIC_API_KEY`) and its copy in Vercel's settings.
- No real login, device or hardware applies: sign-in is email and password.

### Where things are recorded

- **Branches**: `main` is the default and the only integration branch (`origin/main`, no other
  remote branch). Vercel deploys it from GitHub (AGENTS.md → Project snapshot, CLAUDE.md → Tech
  stack), so a merge into `main` publishes. **The owner's «ok» goes as far as the pull request,
  opened** (2026-12-17): commit, push, PR. The merge is production: the session makes it
  when the owner writes «ok, unisci» (2026-12-23). The next session deletes the merged branch. Branch names and Conventional Commits: DEVELOPMENT_GUIDELINES.md.
- **The outcome of a verification**: `SESSION_NOTES.md` during the session, then one line in the
  «Latest» entry of CLAUDE.md «Current status»; the signals go in the commit message. CLAUDE.md
  «Manual test runs» is the record of 2026-08-27 and takes no new entries (2026-12-17).
- **`Draft Release Temp.md`**: the user-visible changes since the last published release, in English.
  Its model is the HTML comment at its top: append under the right heading, fold a fix to something
  unreleased into its feature's bullet, keep the heading order, delete an empty heading. It
  accumulates; the owner pastes it into the GitHub release and starts it fresh. Edit it, never
  rewrite it whole.
- **Do not duplicate conventions here.** Code and comments: DEVELOPMENT_GUIDELINES.md, COMMENTS.md;
  repo-wide patterns and traps: AGENTS.md; the look: DESIGN.md; environment and emulators: SETUP.md.
