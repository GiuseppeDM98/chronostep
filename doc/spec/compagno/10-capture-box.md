# 10 · Cattura, from anywhere

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 09 merged. Unblocks: 11, 12, 13 (they add to the box and the page alike), 17 (it
> reuses the search).

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as changed by spec 09.

- **Cattura is a place you have to go to.** Its only entrance is the page `/capture`
  (`src/app/capture/page.tsx`), reached from the nav or from one quiet link on Oggi
  (`src/app/page.tsx:144-151`). The owner's first source of things to say is «le scrivo io al
  volo» (D3): one line, while doing something else, from whatever screen is open.
- **The whole flow lives inside the page component** — 832 lines holding the request, its
  deadline, the cancellation on a change of account, the questions, the plan, the exclusions, the
  write and its pending state. Nothing else can start a capture without copying it.
- **A sentence about «this» has no «this».** The request carries the archive and the notes
  (`buildCaptureUserMessage`, `src/lib/aiPrompt.ts:331-340`); it does not say which job is on
  screen.
- **There is no search.** Finding a job means opening `/tasks` and using its filter field.

## 2. Goal and criteria

A box called «Cattura» opens over any screen with a key or a click. A typed line either finds a
job and opens it, with no AI involved, or goes to the AI and comes back as the same reviewable
proposal as on the page.

| # | Criterion | Proof |
|---|---|---|
| C1 | ⌘K on macOS and Ctrl+K elsewhere open the box from every route, with the caret in its field; Escape closes it and focus returns where it was; it does not open over another dialog | Browser script on each route; with the task dialog open the key does nothing |
| C2 | Typing two or more characters lists up to six jobs or steps whose title contains every word typed, ignoring case and accents; Arrow keys move through them and Enter opens the highlighted one. No request leaves the browser | `test:search`; browser script with the network log empty of `/api/ai/capture` |
| C3 | With nothing highlighted, Enter sends the line to the AI; the reply is questions, a proposal or an error, shown inside the box with the same components as the page | Browser script with the fake key (the route's refusal is shown) and with a planted reply through a route stub; one real call (D34) |
| C4 | Opened on a task's page, «questo è finito» is proposed as a change to that task | One real call on the seed (D34); `test:capture` on the user message |
| C5 | When the proposal arrives the focus is on «Scrivi in archivio», so Enter confirms; nothing is written before | Browser script: Enter, then read back from the emulator |
| C6 | The page `/capture` behaves exactly as before, on the same code | The page's before/after pairs identical; the existing phases of spec 09 re-run on it |
| C7 | An account that cannot use the AI still gets the box, with the search and a sentence in place of the send | Script as the demo account and outside the allow list |
| C8 | A write started in the box and still running is known to the page and to a box opened again: neither offers to read or write meanwhile | Browser script with a slowed emulator write: start in the box, close it, open `/capture` |
| C9 | The box is usable at 390px and from the keyboard alone | Capture at 390; script that completes C2 and C5 without a pointer |

What the owner must see in the artifact: the box closed (the header with its button), open and
empty, with search results, with a proposal, after a write — on Oggi and on a task, in Verdetto
and Erg; the same at 390.

## 3. Decisions

**The owner's** (2026-12-25): D3 he types things on the fly · D4 always a confirmation · D30 find
and open without AI · D42 the box is called «Cattura», like the page.

**Adopted, reversible:**

- **A47 · One key: ⌘K / Ctrl+K.** It is the convention for this kind of box and the app has no
  other shortcut to collide with.
- **A48 · Enter sends, Shift+Enter breaks the line.** In the box a line is the unit; the page's
  textarea keeps Enter as a line break, because there the unit is a pasted text.
- **A49 · The box holds its own state and loses it when closed.** A proposal is not carried from
  the box to the page: the box scrolls and shows the whole review. What survives closing is only
  a write in progress and its outcome (C8).
- **A50 · The search matches titles only** — of tasks and of steps. Notes and descriptions are
  not searched: a title is what a person remembers of a job.
- **A51 · The frequency limit stays at thirty an hour.**

## 4. The solution

### 4.1 `src/lib/search.ts` (new, pure)

```ts
/**
 * Finding a job by a piece of its title, in the browser.
 *
 * No request and no model: this is what keeps the Cattura box useful when the AI is not
 * available, and what makes opening a job faster than describing it.
 */
import type { Step, Task } from "./types";

export type SearchHit =
  | { kind: "task"; task: Task }
  | { kind: "step"; step: Step; task: Task };

/** Lower case, accents folded: «perche» finds «perché». */
export const foldText = (value: string): string =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const MIN_QUERY_LENGTH = 2;

/**
 * @returns Up to `limit` hits whose title contains EVERY word of the query. Open jobs first, then
 *   a title that starts with the query, then the most recently touched.
 */
export const searchJobs = (query: string, tasks: Task[], steps: Step[], limit = 6): SearchHit[] => {
  const folded = foldText(query).trim();
  if (folded.length < MIN_QUERY_LENGTH) return [];
  const words = folded.split(/\s+/);
  const matches = (title: string) => {
    const haystack = foldText(title);
    return words.every((word) => haystack.includes(word));
  };
  const tasksById = new Map(tasks.map((task) => [task.id, task]));

  const hits: Array<SearchHit & { open: boolean; leads: boolean; touched: string }> = [];
  tasks.forEach((task) => {
    if (!matches(task.title)) return;
    hits.push({
      kind: "task",
      task,
      open: task.status !== "done",
      leads: foldText(task.title).startsWith(folded),
      touched: task.updatedAt,
    });
  });
  steps.forEach((step) => {
    const task = tasksById.get(step.taskId);
    if (!task || !matches(step.title)) return;
    hits.push({
      kind: "step",
      step,
      task,
      open: step.status !== "done",
      leads: foldText(step.title).startsWith(folded),
      touched: step.updatedAt,
    });
  });

  return hits
    .sort(
      (a, b) =>
        Number(b.open) - Number(a.open) ||
        Number(b.leads) - Number(a.leads) ||
        b.touched.localeCompare(a.touched),
    )
    .slice(0, limit)
    .map(({ open: _open, leads: _leads, touched: _touched, ...hit }) => hit as SearchHit);
};
```

### 4.2 `src/hooks/useCapture.ts` (new): the flow, lifted out of the page

Everything the page does between «the person typed» and «the write ended» moves here unchanged in
behaviour: the notes, the plan and its serial, the exclusions and the `patch…` functions, the
interview and the answers, `requestProposal` with its seventy-five-second deadline and its
cancellation on a change of account (`sameReader`, `stillOwner`), the write with its pending
registration, `slowWrite`, the outcome and when it counts as seen.

```ts
export type CaptureFlow = {
  notes: string;
  setNotes: (value: string) => void;
  access: CaptureAccess;
  verdict: Verdict;
  plan: CapturePlan | null;
  planSerial: number;
  selected: CapturePlan | undefined;
  excluded: Set<string>;
  toggle: (key: string) => void;
  patch: { task: …; taskStep: …; additionStep: …; log: …; change: … };
  interview: { note: string; questions: CaptureQuestion[] } | null;
  answers: CaptureAnswer[];
  setAnswers: (next: CaptureAnswer[]) => void;
  answeredWith: InterviewEntry[] | null;
  read: { pending: boolean; error: string | null; run: (options?: { skipQuestions?: boolean }) => void };
  write: { pending: boolean; slow: boolean; error: string | null; run: () => void };
  written: CaptureWriteResult | null;
  /** Back to the notes: drops the questions and the proposal, keeps the text. */
  reset: () => void;
};

export const useCapture = (options?: { focusTaskId?: string }): CaptureFlow;
```

The `patch` members keep the page's exact signatures. The module-level `createPending` registry
moves from the page to `src/lib/capturePending.ts`, so the page and the box share it:

```ts
/** The capture write each account has going, whichever screen started it. */
export const captureWrites = createPending<CaptureWriteResult>();
```

`src/app/capture/page.tsx` becomes the layout around `useCapture()`: same markup, same sentences,
same order of sections. This is a move, not a rewrite: the criterion is C6.

### 4.3 The focus of a request

`CaptureContextPayload` gains `focusTaskId?: string`. `serializeCaptureContext` prints, before the
archive, when the id is one of the listed tasks:

```
LAVORO APERTO SULLO SCHERMO: [<id>] <title>
```

and the system prompt's rule 4 gains: «When a job is given as open on the screen and the notes
say «questo», «questa cosa» or name nothing at all, they mean that job; a name in the notes always
wins over it.» The route reads `context.focusTaskId` as a string or drops it.
`buildCapturePayload` takes the focus as a fifth argument. On `/tasks/[id]` the box is opened with
that id; everywhere else with none.

### 4.4 `src/components/CaptureBox.tsx` (new)

A `Dialog` (the existing component, so the focus trap, the restore and the scroll lock come with
it), title «Cattura», width `max-w-2xl`.

- **Field**: a `TextArea` of one row that grows to six, `aria-label` «Che cosa è successo, o che
  cosa cerchi», placeholder «Scrivi che cosa è successo, o cerca un lavoro», `maxLength` as the
  page's. Under it, in mono tiny `ink-muted`: «Invio per leggere · Maiusc+Invio per andare a capo».
- **Results** (C2): a `role="listbox"` under the field, shown while `searchJobs` returns hits and
  no proposal or question is on screen. Each option: a `StatusChip`, the title in Literata, and for
  a step « · *task title*» in `ink-muted`. `aria-activedescendant` follows the Arrow keys; Home
  and End work; the highlight starts on nothing. Enter on a highlighted option runs
  `router.push(`/tasks/${id}`)` and closes the box. A mono heading «Apri» above the list.
- **Send**: a primary `Button` «Leggi» (pending label «Leggo…»), disabled on an empty field. Enter
  with no highlight presses it.
- **After the reply**: the verdict of `flow.verdict` as one sentence at `text-title` with its
  coloured full stop, then `CaptureQuestions` or `CaptureReview` exactly as on the page, then the
  actions: «Scrivi in archivio» (primary; receives the focus when a proposal arrives) and «Torna
  alla frase» (quiet, `flow.reset`). With questions: the page's three actions.
- **After the write**: the verdict («Scritto.» and its counts, or the failures) and one button,
  «Chiudi». The field is emptied.
- **No access** (C7): in place of «Leggi», the sentence of `readCapture` for that state, in
  `ink-muted`. The field and the results work.
- **A write already running for this account** (C8): the field is read-only, and the box shows
  «Sto ancora scrivendo quello di prima.» until it ends, then its outcome.

### 4.5 Opening it

`src/components/AppShell.tsx`:

- State `captureOpen`; `<CaptureBox open onClose focusTaskId />` rendered once in the shell.
  `AppShell` takes an optional prop `focusTaskId`, which the task page passes.
- A `keydown` listener on `window`: `(event.metaKey || event.ctrlKey) && event.key.toLowerCase()
  === "k"`, not while `document.querySelector('[role="dialog"]')` exists, `preventDefault`, open.
- In the header's right cluster, before the mode toggle: a secondary `Button` «Cattura» with the
  hint «⌘K» (or «Ctrl K», by `navigator.platform`) in mono beside the word, `aria-keyshortcuts`
  set accordingly. Below 640px the hint is hidden.

`src/app/page.tsx`: the link «Parti dalle tue note →» becomes a quiet button «Scrivi che cosa è
successo →» that opens the box (through a small context `useCaptureBox()` exported by
`AppShell`), shown under the same access condition as today.

The nav link «Cattura» still leads to the page: long texts belong there.

## 5. Constraints and traps

- **«A page outlives a sign-out»** (AGENTS.md → Tooling traps). The box lives inside `AppShell`,
  which the sign-in wall replaces: its state dies with the account. `captureWrites` lives above,
  and answers per uid, as before. A closure of an unmounted box must not navigate: ask
  `isMounted()` of its `useAsyncAction` before `router.push`.
- **«Every async action gets `useAsyncAction`.»** The flow's `read` and `write` are the page's two
  actions, moved.
- **«Never trust a model's output»**, **«The screen never decides what will be written»**: the
  box renders `CaptureReview` with `flow.selected`; it adds no logic of its own.
- **`Dialog` routes every dismissal through the unsaved-edits band** when told the form is dirty.
  The box is dirty while a proposal or answers are on screen, not while only a line is typed —
  Escape on a typed line just closes.
- **A global key handler must not fire inside a field that uses the same key.** ⌘K has no meaning
  in a text field; the handler does not test the target.
- **The Chrome-Above idea** survives the timer: what is true of the whole app lives in the shell.
  The box is the shell's.
- **Captures of the box**: it is a dialog over a page; frame it with `inquadra` on the dialog
  panel (WORKFLOW.md § 3: no `intera`).

## 6. Tests

New suite `npm run test:search` → `tests/search.test.mts`, in `npm test` after `test:worked`.

| Check | Mutation |
|---|---|
| «catalogo» finds «Revisione del catalogo»; «CATALOGO» and «catàlogo» too; one character finds nothing; an empty query finds nothing | Drop `foldText` |
| «rev cat» finds it (every word); «rev xyz» does not | `some` instead of `every` |
| A step's hit carries its task; a step whose task is not in the list is skipped | Push without the task |
| Order: an open job before a closed one; among open ones, a title that starts with the query first; then the newest `updatedAt` | Sort by title |
| The limit holds, and the hits carry no ranking fields | Return the internal shape |

`test:capture`: the user message opens with «LAVORO APERTO SULLO SCHERMO» only when
`focusTaskId` is one of the payload's tasks; an id that is not is ignored; the system prompt
carries the «questo» sentence on both rounds. Mutation: print the line for any id.

Browser script (kept in the scratchpad): C1, C2, C5, C8, C9.

## 7. Verification

**Before** (on the merge of 09): the header on `/` and on a task; `/capture` in its four states
(empty, proposal, questions, written) — Verdetto light and dark at 1440, light at 390.

**After**: the same (the `/capture` pairs identical, C6; the header gains its button), plus the
box in its five states on `/` and on a task, Verdetto and Erg, light and dark at 1440, light
at 390.

Real calls (D34), at most five: «questo è finito» from a task's page; the same line from Oggi
(it must ask which job, or propose nothing); a line that adds a job.

| Phase | Expected |
|---|---|
| A | C6; every route opens; the task dialog opens and closes as before |
| B | No object |
| C | C1 to C5, C8 |
| D | The route called directly with `context.focusTaskId` of 400 characters, a number, an id of another account: accepted as text or dropped, never an error, and never trusted — the client normalises the reply against its own ids as before |
| E | C7 |
| F | Look: the pairs; overflow probe of the box at 390. Use: the whole of C2 and C5 by keyboard; a 6-line paste grows the field and then scrolls it; Escape with a proposal on screen asks before discarding. Compare the time from Enter to the proposal with the page's on the same line. Read: the box's sentences listed; an agent that has not read this spec is shown the open box and asked what Enter will do |
| G | Emulators and `next dev` stopped by PID; the route stub removed |

Impact on who uses the app: a new button in the header and a key that opens a box; the Oggi link
changes its words.

No step is the owner's beyond D34.

## 8. Rollout

Merge on «ok, unisci». On the live site: ⌘K on Oggi, find a job, open it.

## 9. Documentation

- **`doc/guide/cattura.md`**: the flow hook and its two renderers, the shared pending registry,
  the focus line and its rule, the search and why it reads titles only.
- **DESIGN.md**: a component «Cattura box» (field, listbox, the verdict as one sentence, where
  the focus goes at each step); Navigation gains the header button and its key.
- **PRODUCT.md** → Cattura: «it is reachable from every screen»; Operating Context: short visits
  now include a line typed from wherever he is.
- **AGENTS.md** Code organization: `CaptureBox`, `useCapture`, `search`, `capturePending`.
- **CLAUDE.md**: Main modules, Tests (`test:search`), «Latest».
- **Draft Release Temp.md** → folded into the Cattura bullet: the box, its key, find and open.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Pasting a screenshot, dictating | 11 |
| Questions answered in the box | 13 |
| Single words that act at once («fatto» on the open job) with no confirmation | Not planned: D4 asks for a confirmation every time, and «questo è finito» + Enter + Enter is already three keys |
| Searching notes and descriptions | Not planned: A50 |

---

`/implementa doc/spec/compagno/10-capture-box.md` · Opus · medium · L · a move of the whole capture
flow out of its page with no change in behaviour, plus a new surface on every screen.
