# ChronoStep

**An operational diary: tasks, nested steps, and the days you worked on them.**

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)
[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black)](https://nextjs.org/)
[![Firebase](https://img.shields.io/badge/Firebase-13-orange)](https://firebase.google.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)

![Oggi](doc/screenshots/oggi-chiaro.png)

---

## The idea

A normal dashboard hands you a wall of tiles with numbers in them and leaves the interpretation to
you. ChronoStep does not: **every screen opens with a conclusion** — a sentence that says where you
stand — and backs it with a paragraph in which the figures sit **inside** the sentence.

> Oggi scadono 4 cose**.**
> Oggi scadono `2 task` e `2 step`. Questa settimana hai messo mano a `3 task` in `2 giorni` di lavoro, per circa `11h 30m`.

The full stop takes the colour of the judgement: green if things are on track, amber if they want
attention, red if you are behind. A figure that appears in the paragraph is never also drawn as a
tile somewhere else.

Verdicts are computed by rules over the data, not written by hand, and they **must be able to
deliver bad news**: if you have worked all day but three things are overdue, the headline is
about the three overdue things. Where the data is too thin for a judgement, the page says so instead of
inventing one.

---

## What it does

- **Task → nested steps → work log.** A task can stay a single line («mandare la mail a Bianchi» —
  email Bianchi) or become a project with eight steps across three levels. Both live in the same
  list without the empty one looking broken.
- **Time that fills itself in.** Nobody starts a timer. A day counts for a task because something was
  done on it — a step closed, a note, one click on «Ci ho lavorato oggi» — and the hours of a working
  day are shared among the tasks of that day. What you state is taken as it is; what the app works out
  always says «circa».
- **Timeline, Report, Insights.** The days worked with what was written on them, a summary per task in
  days and hours, and a calendar of the month: three readings of the same days. Clicking a priority
  or a tag opens the detail of what sits underneath, and the filtered view can be linked to.
- **Cattura (capture from notes).** You paste your notes exactly as they are and a proposal comes
  out: tasks with their fields, nested steps, steps to attach to a task that already exists,
  work-log entries — and **changes to what is already there**: finished, ready, moved, urgent, each
  shown as before → after. It also estimates the hours, and says when the figure is its own. When the notes leave open something that would change the proposal — a date
  that could be two days, a job named without saying what it is — it asks first: a few questions,
  once, each with ready answers and a free one, all of them skippable. The proposal is corrected
  row by row and does not touch the archive until you confirm it. **A box opens it over any screen** (⌘K, or Ctrl+K): type a line and
  press Enter; the same field finds a task or a step by its title and opens it, without the AI. It needs a Claude API key; without one Cattura says so, its box still
  finds and opens a task, and the rest of the app is unchanged.
- **Light and dark**, with a three-state toggle (light, dark, follow the system), and a **theme** to
  choose in the settings, kept on the account.

---

## What it looks like

| | |
|---|---|
| ![Task detail](doc/screenshots/dettaglio-task.png) | ![Insights](doc/screenshots/insights.png) |
| **Task detail** — the step tree is flat with a numbering column (1, 2, 2.1): at three levels real nesting spends almost all the width on indents. | **Insights** — quantity is drawn as the length of an ink bar, not as a coloured fill: green stays reserved for judgement. |
| ![Oggi, dark theme](doc/screenshots/oggi-scuro.png) | ![Oggi on a phone](doc/screenshots/oggi-mobile.png) |
| **Dark theme** — the identity is not in the black: it is in the anatomy of the verdict and in the serif/monospace pair. Light and dark are only a swap of OKLCH tokens. | **Phone** — desktop-first, but rows stack and the navigation scrolls instead of breaking. |

---

## Try it

The sign-in screen carries a demo account. It is **read-only** — it opens every screen and changes
nothing, because its credentials are public and what one visitor sees should be what the next one
sees — and it holds a real diary: eleven tasks, steps nested three levels deep, six months of work
log. The home screen opens on something overdue, which is the point.

---

## Quick start

You need Node.js 24.12+ and a Firebase project ([free plan](https://firebase.google.com/pricing)).

```bash
git clone https://github.com/GiuseppeDM98/chronostep.git
cd chronostep
npm install
cp .env.example .env      # then fill in the four NEXT_PUBLIC_FIREBASE_* variables
npm run dev
```

The full instructions are in [SETUP.md](./SETUP.md).

### Developing against the emulators

To work without touching real data — and to see the screens full instead of empty:

```bash
npm run emulators          # Auth + Firestore, locally
npm run seed               # creates an account and some sample data
NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev
```

The seed prints the credentials. The data is generated **relative to today**, so the calendar always
covers the visible month and there is always a previous one beside it.

---

## Checks

No data ever passes through a server: the Firestore rules are the **only** boundary between two
accounts' data, and dates have historically been this project's richest source of bugs. Both have a
suite. The one server route in the project talks to the Claude API, and to Google only to ask whose
sign-in token it was sent — it holds no Firebase credentials and cannot write, which is why adding
it did not move that boundary.

```bash
npm test              # everything
npm run test:rules    # 77 checks on the rules, in the emulator
npm run test:dates    # dates (15 checks) and working days (13), each × 4 timezones
npm run test:insights # the minutes each log entry states: start/stop pairing
npm run test:verdicts # the verdict engine, including that it can deliver bad news, and how a distance in days is worded
npm run test:themes   # every theme, light and dark: tokens, contrast, what a costume may set, the choice before the first paint
npm run test:facts    # what a change of status, deadline or estimate stamps and records, and what a history adds up to
npm run test:worked   # which days count as worked, how the hours of a day are shared and read
npm run test:search   # finding a task or a step by its title, in the Cattura box
npm run test:capture  # what gets rejected out of what the AI answers, what a change starts from and closes, how the outline resolves, which API errors get which sentence, the questions before a proposal
```

`test:rules` tries the attacks (a second account attempting to read, hijack or delete the first
one's data) **and** the app's real flows, because tightening the rules can break the cascade delete
without breaking anything else. It also proves the demo account is read-only, in pairs: every check
is the same write, refused for the demo account and accepted for a normal one.

`test:themes` computes the contrast of every text on every surface from the stylesheet itself, for
every theme in light and in dark, so a colour nobody has looked at cannot ship unreadable.

`test:dates` replays the same assertions from four timezones: a date bug is invisible from
Greenwich.

---

## Data model

```typescript
// What a task and a step both know about their own course. Days, never instants.
interface Course {
  startedOn?: string;
  closedOn?: string;
  waitingFor?: string;       // only while the status is "blocked", read «In attesa»
  waitingSince?: string;
  remindOn?: string;         // the day to chase
  estimateMinutes?: number;
  estimateBy?: "me" | "ai";
}

interface Task extends Course {
  id: string;
  userId: string;
  title: string;
  description?: string;
  status: "todo" | "in_progress" | "done" | "blocked";
  priority?: "low" | "medium" | "high";
  tags?: string[];
  dueDate?: string;      // "2026-08-27" — a calendar day, not an instant
  createdAt: string;     // ISO 8601
  updatedAt: string;
}

interface Step extends Course {
  id: string;
  userId: string;
  taskId: string;
  parentStepId?: string; // nesting
  title: string;
  description?: string;
  status: "todo" | "in_progress" | "done" | "blocked";
  order: number;         // relative to SIBLINGS, not global
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
}

interface WorkLog {
  id: string;
  userId: string;
  taskId: string;
  stepId?: string;
  message?: string;
  tags: string[];
  type: "start" | "stop" | "note" | "mark"; // a mark says «ci ho lavorato» and nothing else
  timestamp: string;         // ISO 8601: an instant
  durationMinutes?: number;
}

// One dated fact about a task or a step, written in the same batch as the change it records.
interface Change {
  id: string;
  userId: string;
  taskId: string;
  stepId?: string;
  field: "status" | "dueDate" | "estimateMinutes";
  from: string | number | null;
  to: string | number | null;
  at: string;                // when it was recorded
  day: string;               // the day it happened
  reason?: string;
  correction?: boolean;      // «era un errore»: the only field that may change
  via: "hand" | "capture" | "routine";
  cause?: "created" | "cascade";
}

// What an account chose about the app itself: one document, its id is the uid.
interface UserSettings {
  userId: string;
  world?: string;            // the theme
  remindAfterDays?: number;  // working days of waiting before something is to be chased
  workdayMinutes?: number;   // the length of a working day, 480 when nobody set it
  updatedAt: string;
}
```

**Two kinds of date, handled differently.** A due date is a day on the calendar and is stored as
`"2026-08-27"`: it cannot drift. A timestamp is an instant, and the day it is filed under is the
**local** day of whoever is looking. See `src/lib/dates.ts`. A *distance* between two days is a third
thing: it is counted in working days, Monday to Friday (`src/lib/workdays.ts`).

---

## Structure

```
chronostep/
├── src/
│   ├── app/
│   │   ├── page.tsx            # Oggi — the home route
│   │   ├── tasks/              # list and detail
│   │   ├── capture/            # Cattura — notes in, a proposal out
│   │   ├── api/ai/capture/     # the only server route: a proxy for the Claude API
│   │   ├── timeline/ report/ insights/
│   │   ├── settings/           # light or dark, the theme, when to chase, how long a day is
│   │   ├── layout.tsx          # fonts, theme before paint, the direction contract
│   │   └── globals.css         # OKLCH tokens of every theme, light and dark
│   ├── components/
│   │   ├── AppShell.tsx        # navigation, sign-in wall, read-only band, the Cattura box and its key
│   │   ├── Verdict.tsx         # the verdict block
│   │   ├── AccountBoundary.tsx # a new screen for each account that signs in
│   │   ├── WorldPicker.tsx     # the choice of a theme
│   │   ├── WorldOrnament.tsx   # the drawings a theme shows where its stylesheet says
│   │   ├── Dialog.tsx          # dialog with a focus trap
│   │   ├── controls.tsx        # labelled fields, buttons with state
│   │   ├── ChangeHistory.tsx   # «Storia»: the dated records of a task
│   │   ├── HoursLabel.tsx      # hours in a row, «circa» included
│   │   ├── ArchiveUnread.tsx   # in place of a verdict when nothing could be read
│   │   ├── WorkdayUnreadNote.tsx # when the length of the day could not be read
│   │   ├── CourseFields.tsx    # waiting, estimate and dates in the dialogs
│   │   ├── CaptureBox.tsx      # Cattura over any screen, with the search
│   │   ├── CaptureParts.tsx    # what the page and the box of Cattura say alike
│   │   ├── CaptureQuestions.tsx # the questions Cattura may ask first
│   │   ├── CaptureReview.tsx   # the proposal, before it becomes data
│   │   ├── CaptureChanges.tsx  # its first section: what changes of what exists
│   │   └── CaptureRow.tsx      # the pieces its rows are made of
│   ├── hooks/                  # auth, store, theme, settings, clock, AI access, the flow of Cattura
│   └── lib/
│       ├── verdicts.ts         # the verdict engine
│       ├── facts.ts            # what a change means, and what it leaves in the history
│       ├── worked.ts           # worked days, and the hours worked out from them
│       ├── logForm.ts          # what the dialog of a log entry sends and refuses
│       ├── courseForm.ts       # what those dialog fields send and refuse
│       ├── dates.ts            # the two species of date
│       ├── workdays.ts         # distances between days, Monday to Friday
│       ├── insights.ts         # what each log entry states, old sessions paired
│       ├── stepTree.ts         # a task's steps in the order the tree reads
│       ├── aiCapture.ts        # plan shape, normalisation, outline, changes
│       ├── aiPrompt.ts         # JSON schema, system prompt, what of the archive is sent
│       ├── aiReply.ts          # reading Claude's answer, naming its refusals
│       ├── aiInterview.ts      # questions before a proposal, and their answers
│       ├── aiAccess.ts         # "no" versus "could not ask"
│       ├── capturePending.ts   # the capture write in progress, above every screen
│       ├── search.ts           # finding a task or a step by its title
│       ├── readLedger.ts       # which read of the archive wins
│       ├── formState.ts        # whether a form still holds what its dialog opened with
│       ├── lostSaves.ts        # saves that failed after their dialog was gone
│       ├── worlds.ts           # the themes and the script that applies one before paint
│       ├── colorMath.ts        # contrast and distance of OKLCH colours
│       ├── demoAccount.ts     # the read-only demo account
│       └── types.ts
├── tests/                      # rules, dates, old sessions, verdicts, themes, facts, worked days, search, capture
├── scripts/                    # emulator seed, screenshots
├── firestore.rules
├── PRODUCT.md                  # product truth
└── DESIGN.md                   # the visual system
```

---

## Stack

Next.js 16 (App Router, every page a client component) · React 18 · TypeScript · Tailwind 3 with
OKLCH tokens · Firebase Auth + Firestore, client SDK only. Data never passes through a server: the
project's only server route, `/api/ai/capture`, talks to the Claude API and, to verify a sign-in
token, to Google.

Typography: **Literata** for the human voice (prose, notes, your own words) and **JetBrains Mono**
for the instrument (the durations, counts, dates and times set as data); the verdict and the
labels take the theme's own faces, which in the default theme are those two. The alternation between the two is the
identity: strip out all the content and the product is still recognisable.

---

## Known limits

- `useTaskStore` reads every document for the user on each refresh: at large volumes it needs
  pagination.
- No realtime sync: reads happen on demand and are repeated after every write.
- The cascade delete is not transactional. It is chunked so as not to exceed Firestore's limit of
  500 operations, but a failure midway leaves a partial state.
- Closing registrations with `NEXT_PUBLIC_DISABLE_SIGNUPS` is an interface filter, not a control: to
  close them for real, configure Firebase Auth.
- The demo account shown on the sign-in screen is shared with anyone who has the link, and is
  read-only for that reason: it can open every screen and change nothing. Enforced in
  `firestore.rules`, not in the interface.

---

## Documentation

- [SETUP.md](./SETUP.md) — step-by-step Firebase configuration
- [PRODUCT.md](./PRODUCT.md) — users, purpose, constraints, principles
- [DESIGN.md](./DESIGN.md) — tokens, typography, components, anti-patterns
- [AGENTS.md](./AGENTS.md) · [CLAUDE.md](./CLAUDE.md) — technical reference
- [LICENSE.md](./LICENSE.md) — AGPL-3.0

---

## License

**GNU Affero General Public License v3.0.** You may use it, modify it and distribute it; if you
modify it and publish it as a web service you must make the source available, and every derivative
work stays under AGPL-3.0. Full text in [LICENSE.md](./LICENSE.md).
