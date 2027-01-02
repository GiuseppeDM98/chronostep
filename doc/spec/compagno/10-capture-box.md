# 10 · Cattura, from anywhere

> Series index, decisions (D-n, A-n) and shared contracts: [README.md](./README.md).
> Depends on: 09 merged. Unblocks: 11, 12, 13 (they add to the box and the page alike), 17 (it
> reuses the search).

## 1. The problem today

Evidence read on 2026-12-25 at commit `0e5b4a2`, as spec 09 was going to change it: the line numbers below are of then.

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
| C1 | ⌘K on macOS and Ctrl+K elsewhere open the box from every route but `/capture`, with the caret in its field; Escape closes it and focus returns where it was; with another dialog open, or signed out, the key does nothing. On `/capture` the key and the button put the caret in the notes field and no box opens (A121) | Browser script on each route; with the task dialog open; on the sign-in wall, then after signing in: no box opens by itself |
| C2 | Typing two or more characters lists up to six tasks or steps whose title contains every word typed, ignoring case and accents; Arrow keys move through them, Enter or a click opens one. Nothing typed leaves the browser | `test:search`; browser script with no `POST` to `/api/ai/capture` in the network log (the one `GET` that asks whether the account may use the AI is allowed) |
| C3 | With nothing highlighted, Enter sends the line to the AI; the reply is questions, a proposal or an error, shown inside the box with the same components as the page. Before the archive is read, Enter sends nothing | Browser script with the fake key (the route's refusal is shown) and with a planted reply (§ 7); one real call (D34) |
| C4 | Opened on a task's page, «questo è finito» is proposed as a change to that task, and something new to do is a new task | Two real calls on the seed (D34); `test:capture` on the user message and the prompt |
| C5 | When a proposal arrives the focus is on «Scrivi in archivio», visible without scrolling, so Enter confirms; nothing is written before, and an Enter pressed while it reads or held down confirms nothing | Browser script: Enter twice while the reply is held, Enter held down, then a fresh Enter; read back from the emulator after each |
| C6 | The page `/capture` behaves exactly as before, on the same code | The page's before/after pairs identical but for the header (below 640px also the 42px it grows by) and the new clause under the field; the existing phases of spec 09 re-run on it |
| C7 | An account that cannot use the AI still gets the box, with the search and a sentence in place of the send | Script as the demo account and as an account outside the allow list |
| C8 | A write started in the box and still running is known to the page and to a box opened again: neither offers to read or write meanwhile, and the outcome is shown there | Browser script with the write held (§ 7): start in the box, close it, open `/capture`; the same, reopening the box on Oggi; and on `/capture`, with a write going, the key opens no box |
| C9 | The box is usable at 390px and from the keyboard alone | Capture at 390; script that completes C2 and C5 without a pointer |
| C10 | From 640px up the header keeps its two rows and its 87px. Below 640px its top row breaks once and the header is 129px tall. The page never scrolls sideways | Script at 320, 360, 390, 640, 768, 1024 and 1440, in every world (Erg's slab adds 3px to both heights, Fucina's seam 1px): the header's height; below 640px «ChronoStep» and «Cattura» share a line and the mode, «Impostazioni» and «Esci» the next; `document.documentElement.scrollWidth` equals `clientWidth` |

What the owner must see in the artifact: the box closed (the header with its button), open and
empty, with search results, with questions, with a proposal, after a write — on Oggi and on a
task, in Verdetto; the open box with results and with a proposal in Erg, Fucina and Parsec; the
box in Verdetto at 390; the header on a phone before and after, which grows by a line.

## 3. Decisions

**The owner's** (2026-12-25): D3 he types things on the fly · D4 always a confirmation · D30 find
and open without AI · D42 the box is called «Cattura», like the page · D44 the session makes the
real calls to the model, on a second start of the server without the fake key · D45 the header
has two rows, and the «Cattura» button with its key sits in the top one · D51 the app's word is
«task», in every Italian sentence.

**Adopted, reversible:**

- **A47 · One key: ⌘K / Ctrl+K.** It is the convention for this kind of box and the app has no
  other shortcut to collide with.
- **A48 · Enter sends, Shift+Enter breaks the line.** In the box a line is the unit; the page's
  textarea keeps Enter as a line break, because there the unit is a pasted text.
- **A49 · The box holds its own state and loses it when closed**, signed out of, or left with the
  browser's Back. A proposal is not carried from the box to the page: the box scrolls and shows
  the whole review. What survives closing is only a write in progress and its outcome (C8).
- **A50 · The search matches titles only** — of tasks and of steps. Notes and descriptions are
  not searched: a title is what a person remembers of a job.
- **A51 · The frequency limit stays at thirty an hour.** The route's own sentence is shown in the
  box as it is.
- **A121 · On `/capture` the key and the button put the caret in the notes field**; the box does
  not open over the page that already is Cattura. One flow per screen. For an account that cannot
  use the AI that page has no field, so there the box opens, with its search.
- **A122 · The open task is meant only by «questo», «questa cosa» or a verb with no object.** A
  new thing to do is a new task, from whichever page it is typed.
- **A123 · One line in the box says what is sent**, with a link to the full notice on the page.
- **A124 · The field is emptied only when everything was written.** After a partial failure the
  line stays, to see what is still missing and write only that: sent again whole, it can propose
  again what was already written (A229).
- **A124a · Closing the box while it reads cancels the request and asks nothing.** The reply is
  lost; the call was made and counts.
- **A124b · «Scrivi in archivio» ignores a held key, and any key in the first half second after
  the proposal arrives**: an Enter meant for the line must not confirm what nobody has read.
- **A124c · «Nessun task con queste parole.» is said only where the AI is not available.**
  Elsewhere a line that finds nothing is a sentence to send, not a failed search.
- **A124d · On a phone Enter sends too**, and the hint about the keys is hidden: a text of several
  lines belongs on the page.
- **A124e · Below 640px the header's top row breaks once**: the wordmark and «Cattura», then the
  mode, the «Impostazioni» icon and «Esci». On one line the five take 356px, gaps included, and a
  390px screen leaves 342. The header goes from the 87px spec 01 gave it at every width to 129px
  there; from 640px up it stays at 87.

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
registration, the wait for a write found going, `slowWrite`, the outcome and when it counts as
seen.

```ts
export type CaptureFlow = {
  notes: string;
  setNotes: (value: string) => void;
  access: CaptureAccess;
  /**
   * False until this account's archive has been read: nothing is sent before. Nor before
   * `worked.hoursKnown`: the page holds its buttons on both (`canAsk`), or the closed tasks would
   * leave without their hours, and says «Aspetto le tue impostazioni…» while only those are missing.
   */
  isHydrated: boolean;
  canAsk: boolean;
  loadError: string | null;
  /** «Riprova» beside `loadError`. */
  refresh: () => Promise<void>;
  verdict: Verdict;
  plan: CapturePlan | null;
  /** Goes up with every proposal; the review's React key. 0 before the first. */
  planSerial: number;
  /** The serial of the proposal on screen when it followed questions, otherwise null. */
  focusReviewSerial: number | null;
  /** What would be written, exclusions applied. */
  selected: CapturePlan | undefined;
  excluded: Set<string>;
  toggle: (key: string) => void;
  /** Rows of `selected` with an empty title: while there is one, nothing can be written. */
  blankTitles: number;
  /** Fields of `selected` whose value cannot be written as it stands: they hold the write too. */
  unwritableCount: number;
  /** The other three counts that hold it, each with the page's own sentence. */
  futureLogCount: number;
  unreadableDateCount: number;
  impossibleDurationCount: number;
  /** Titles of the tasks that confirming would close by itself, said before the confirmation. */
  closedByCascade: string[];
  tasksById: Map<string, Task>;
  stepsById: Map<string, Step>;
  patch: {
    change: (changeIndex: number, patch: Partial<CaptureChangeDraft>) => void;
    task: (taskIndex: number, patch: Partial<CaptureTaskDraft>) => void;
    taskStep: (taskIndex: number, stepIndex: number, patch: Partial<CaptureStepDraft>) => void;
    additionStep: (
      additionIndex: number,
      stepIndex: number,
      patch: Partial<CaptureStepDraft>,
    ) => void;
    log: (logIndex: number, patch: Partial<CaptureLogDraft>) => void;
  };
  interview: { note: string; questions: CaptureQuestion[] } | null;
  answers: CaptureAnswer[];
  setAnswer: (index: number, answer: CaptureAnswer) => void;
  /** How many questions have an answer that would be sent. */
  answered: number;
  /** The questions and answers the proposal on screen was made from. */
  answeredWith: InterviewEntry[] | null;
  /** Which way forward was pressed last: true for «Salta le domande». */
  skipping: boolean;
  /**
   * With no question open, `run` reads the notes. With questions open it goes on to the proposal:
   * with the answers given, or with none of them when `skipQuestions` is true.
   */
  read: {
    pending: boolean;
    error: string | null;
    run: (options?: { skipQuestions?: boolean }) => void;
  };
  /**
   * `pending` is true only for a write this flow started. `slow` is true after twenty seconds of
   * either that one or the one being waited for (`resuming`).
   */
  write: { pending: boolean; slow: boolean; error: string | null; run: () => void };
  /** A write of this account's, started on another screen, that has not ended yet. */
  resuming: boolean;
  written: CaptureWriteResult | null;
  /**
   * Back to the notes, text kept. With questions open it drops them and the answers, with the
   * read's error; otherwise it drops the proposal, with the write's error.
   */
  reset: () => void;
};

export type CaptureOptions = {
  /** The task open on the screen, sent with every request. */
  focusTaskId?: string;
  /** Empty the notes once the proposal made from them is written with no failure. */
  emptyNotesWhenWritten?: boolean;
};

export const useCapture = (options?: CaptureOptions): CaptureFlow;
```

`verdict` is the `Verdict` type of `src/lib/verdicts.ts`. `unwritableCount` and `closedByCascade`
are what the functions of the same names in `src/lib/aiCapture.ts` return for `selected`, the first
with today's day, the second with `buildCaptureContext(tasks, steps)`; they are 0 and `[]` without a
proposal. `write.run` does nothing while any of the five counts is above zero. The `patch` members keep the page's exact
signatures. The emptying happens in the hook, after its own write, only when `failures` is empty
and the notes are still those the proposal was made from. One thing is added to what the page did:
on unmount the request in flight is aborted, in an effect of its own.

The module-level `createPending` registry moves from the page to `src/lib/capturePending.ts`, so
the page and the box share it:

```ts
import { createPending } from "./aiAccess";
import type { CaptureWriteResult } from "./aiCapture";

/** The capture write each account has going, whichever screen started it. */
export const captureWrites = createPending<CaptureWriteResult>();
```

`src/app/capture/page.tsx` becomes the layout around `useCapture()`: same markup, same sentences,
same order of sections, and the focus on the review when `focusReviewSerial === planSerial`. This
is a move, not a rewrite: the criterion is C6. It gains two things: the shell's `onCapture`
(§ 4.5), and in the hint under its field, before «Niente viene scritto finché non lo confermi.»,
«Se scrivi dalla casella Cattura sulla pagina di un task, parte anche quale task è aperto.»

### 4.3 The focus of a request

`CaptureContextPayload` gains `focusTaskId?: string`, and the function of spec 09 a fifth argument:

```ts
export const buildCapturePayload = (
  tasks: Task[],
  steps: Step[],
  workLogs: WorkLog[],
  worked: Worked,
  focusTaskId?: string,
): CaptureContextPayload;
```

It sets `focusTaskId` only when that task is in `tasks`: an id whose task was deleted meanwhile is
left out. The focused task is always among the listed ones: when its place in the order falls
beyond `MAX_CONTEXT_TASKS`, it takes the last listed place, before the list is cut.
`serializeCaptureContext` prints, before the archive, when the id is one of the tasks it lists:

```
TASK APERTO SULLO SCHERMO: [<id>] <title>
```

An id that is not listed prints nothing. The comment of `buildCaptureUserMessage` says the new
order: the open task when there is one, the archive, the notes.

The system prompt's rule 4 gains, on both rounds: «When a task is given as open on the screen,
«questo», «questa cosa» or a verb with no object («è finito», «slitta a venerdì») mean that task.
A name in the notes always wins over it. Something new to do is a new task, also then: never
attach it to the open task because it is open.» The route reads `context.focusTaskId` as a string
or drops it. On `/tasks/[id]` the box is opened with that id; everywhere else, and in the task
page's two views without a task (reading, «Questo task non c'è più»), with none.

### 4.4 `src/components/CaptureBox.tsx` (new)

`CaptureBox({ onClose, focusTaskId }: { onClose: () => void; focusTaskId?: string })`: a `Dialog`,
always `open`, title «Cattura», around
`useCapture({ focusTaskId, emptyNotesWhenWritten: true })`. The focus trap, the restore, the
scroll lock and the width (`max-w-2xl`) are `Dialog`'s. Its actions go in `Dialog`'s `footer`,
which does not scroll: they are in view however long the proposal is.

`Dialog` gains `initialFocusRef?: RefObject<HTMLElement>`: on open the focus goes there instead of
to the first focusable, which is the «Chiudi» cross; the opener is still read first, so the restore
holds. The box passes its field and does not use `autoFocus` (since 03 the effect of `Dialog` that runs on open
leaves the focus on a field that took it with `autoFocus`, and moves it to the first focusable otherwise; the opener is read while rendering, before either). `TextArea` and `Button` in `controls.tsx` become `forwardRef` components, because React 18
does not hand a `ref` to a plain one.

- **Field**: `Field` with `labelHidden` and the label «Che cosa è successo, o che cosa cerchi»,
  around a `TextArea` of one row that grows with its content to six and then scrolls; placeholder
  «Scrivi che cosa è successo, o cerca un task»; `maxLength` as the page's; `enterKeyHint="send"`.
  It is `readOnly`, never `disabled`, while the flow reads, while its own write is going and while
  questions are open: it keeps the focus, so after an error the caret is still there.
- **Under the field**, only for an account that may use the AI and only while neither questions
  nor a proposal are on screen: the hint «Invio per leggere · Maiusc+Invio per andare a capo»
  (`cs-control`, `ink-muted`, hidden below 640px); then, in `font-prose text-tiny ink-muted`, «La
  frase e l'elenco dei tuoi task vanno alla Claude API.» with the link «Che cosa viene inviato» to
  `/capture`.
- **Results** (C2): under the label «Apri» (`cs-label`), a `role="listbox"` with `data-cs="rows"`,
  shown while `searchJobs` returns hits, nothing is being read and no proposal or question is on
  screen. Each option: a `StatusChip`, the title in Literata, and for a step « · *task title*» in
  `ink-muted`; a long title wraps, it is never cut. The field carries `aria-autocomplete="list"`,
  `aria-controls` and `aria-activedescendant`. Arrow Down and Up move the highlight only while the
  field holds no line break; it starts on nothing, Up from the first result returns to nothing, and
  typing clears it. Home and End always move the caret. Enter on a highlighted option, or a click
  on any, closes the box and runs `` router.push(`/tasks/${hit.task.id}`) ``, for a step too: the
  page opens on its task.
- **Nothing found**: for an account that cannot use the AI, with two or more characters typed and
  no hit, «Nessun task con queste parole.» (`role="status"`). For the others nothing is said.
- **Archive not read yet**: in place of the results, «Leggo i tuoi task…» while `!isHydrated`; with the archive read and
  the settings not, beside the results (the search needs only the titles), the page's «Aspetto le tue impostazioni: servono per le ore dei task chiusi.» once something is typed; with
  `loadError`, the page's `ErrorNote` with «Riprova».
- **Send**: a primary `Button` «Leggi» (pending label «Leggo…»), present until questions or a
  proposal arrive and absent under «Scritto.» until something is typed. It is disabled, and Enter
  with no highlight does nothing, on an empty field, while `!canAsk`, while a read or a write
  is going (`write.pending` or `resuming`) and while the access is not `allowed`. Otherwise Enter
  presses it. A read's error is an `ErrorNote` under the field, or beside the questions when they
  are open, with the route's sentence as it is, the one on thirty calls an hour included.
- **After the reply**: `flow.verdict` through the `Verdict` component with `headingAs="p"` and no
  dateline, its paragraph included — that is where the box says that nothing is written yet and
  asks to check the minutes; then `CaptureQuestions` or `CaptureReview` exactly as on the page,
  the answers given included, and the review with today's day, `selected` as its `written`, `patch.change` and
  `flow.closedByCascade` as its `closing`, which it says under
  «Cambia» («Con l'ultimo step si chiude anche il task «*title*».»). With questions, the focus is
  where `CaptureQuestions` puts it and the footer holds the page's three actions, with its
  sentence when nothing is answered. With a proposal, the footer holds «Scrivi in archivio»
  (primary, disabled as on the page) and «Torna alla frase» (quiet, `flow.reset`, focus back to
  the field). The field stays editable beside a proposal, as on the page, and Enter in it reads
  again.
- **The focus on a proposal** (C5): «Scrivi in archivio» receives it once per `planSerial`, as soon
  as `read.pending` is false: the proposal arrives while the read is still pending, and a disabled
  button takes no focus. When `planIsEmpty(selected)` that button stays disabled and «Torna alla
  frase» receives it. A `keydown` handler in the capture phase around the button cancels Enter and
  Space when `event.repeat` is true or less than 500 ms have passed since it received the focus.
- **What holds the write back** is said in the footer, above the buttons, with the page's own
  words: the rows without a title; the fields that cannot be written («Un campo non si può scrivere
  così: correggilo, oppure togli la spunta alla sua riga.» / «*n* campi non si possono scrivere
  così: correggili, oppure togli la spunta alle loro righe.»), whose own sentence stands beside the
  field in the review; the write's error; and after twenty seconds the sentence of `write.slow`.
  A note dated after today, a date with an impossible year and a duration no entry can have are said there
  too, with the page's sentences. Each of the five counts holds «Scrivi in archivio».
- **After a write of its own**: the verdict («Scritto.» and its counts, or the failures with the
  page's list «Non è stato scritto») and «Chiudi», which receives the focus. The field is emptied
  when nothing failed, and keeps the line otherwise (A124); while it holds text «Leggi» stands
  beside «Chiudi».
- **No access** (C7): in place of «Leggi», in `ink-muted`, the headline of `flow.verdict`: «Questo
  account non può usare l'AI.» or «L'AI non è configurata qui.» While the access is being checked,
  «Sto controllando se questo account può usare l'AI.» The field and the results work.
- **A write already running for this account** (C8, `flow.resuming`): «Sto ancora scrivendo quello
  di prima.» beside «Leggi», which is off; the field and the results work. When it ends, its
  outcome is shown as above, without moving the focus.
- **Dismissal**: `hasUnsavedChanges` is true while a proposal is on screen or an answer has been
  given, and no write is going. During a write, or while a first reading is going, closing asks
  nothing.

### 4.5 Opening it

`src/components/AppShell.tsx`:

- Props: `focusTaskId?: string`, which the task page passes with its task on screen, and
  `onCapture?: () => void`, which `/capture` passes: it focuses the notes field. The page passes it
  while the access is `allowed` or being checked, and leaves it out when the answer is no (A121).
  While the field is held, by questions, a read or a write, `onCapture` has no effect: the page
  already says beside the field what holds it.
- State `captureOpen`, and one function behind the key and every button: `onCapture` when it is
  given, otherwise `captureOpen` becomes true.
- `{captureOpen ? <CaptureBox onClose={…} focusTaskId={…} /> : null}`: the box is mounted only while
  it is open. Closing unmounts it, which is what loses its state (A49) and what keeps a closed box
  from counting an outcome as seen. It is rendered outside the `<header>`, as the last child of the
  shell's signed-in root, after the page (so outside `<main>`, where Parsec resets the count of its
  numbered sections; sibling sections outside `<main>` still count `01 /`, `02 /` from the first of
  them, seen in a browser on 2026-12-31): `Dialog` has no portal, and a world's rule on what follows
  the header must keep finding the read-only band there.
- A `keydown` listener on `window`, attached only while an account is signed in: `k`, with
  `metaKey` alone on macOS and `ctrlKey` alone elsewhere (`navigator.platform`), without Alt or
  Shift. It always calls `preventDefault`, then opens unless
  `document.querySelector('[role="dialog"]')` finds one. `captureOpen` goes back to false when
  nobody is signed in, or the box would open by itself after the next sign-in.
- In the header's top row, after the wordmark and before the group of the mode, «Impostazioni», the
  e-mail and «Esci»: a secondary `Button` «Cattura» with «⌘K» (or «Ctrl K») beside the word in
  `cs-control`, `aria-hidden`, and `aria-keyshortcuts` set to `Meta+K` or `Control+K`. Below 640px
  the hint is hidden.
- `Button` gains `compact?: boolean` (a prop, unrelated to the `data-cs="compact"` hook of a control
  drawn by hand): `min-h-[2.125rem] px-3 py-1` in place of `min-h-[2.5rem] px-4
  py-2`, never beside them. In Parsec a `Button`'s inline padding is 1.25rem whatever the prop says,
  so there this button is 16px wider than counted below. At 34px the button is as tall as the mode toggle, so from 640px up the
  row, and every page under it, stays where it was. The header's button is `compact`.
- The top row gains `flex-wrap sm:flex-nowrap`; its button `ml-auto shrink-0 sm:ml-0`; the group that
  follows `basis-full sm:basis-0` with `grow` in place of `flex-1`. Below 640px the row therefore
  always breaks after the button, at 320 as at 639: 88 + 8 + 77px on the first line and 175 on the
  second, inside the 272 a 320px screen leaves. The height there is 12 of padding, 34, a gap of 8,
  34, the nav's 40 and the 1px rule: 129.
- `useCaptureBox(): { open: () => void }`, a small context whose provider wraps the shell's signed-in
  content, and `OpenCaptureButton({ children }: { children: ReactNode })`, a quiet `Button` that
  calls it. Both are exported beside `AppShell`. The button is a component of its own because a
  page renders `AppShell` and so stands above the provider: called there, the hook opens nothing.

`src/app/page.tsx`: the link «Parti dalle tue note →» becomes
`<OpenCaptureButton>Scrivi che cosa è successo</OpenCaptureButton>`, first in the verdict's action
row after «Crea il primo task», shown under the same access condition as today. The row keeps its
`flex-wrap`: a costume narrows the home verdict to make room for its ornament.

The nav link «Cattura» still leads to the page: long texts belong there.

## 5. Constraints and traps

- **«A page outlives a sign-out»** (AGENTS.md → Tooling traps). The box lives inside `AppShell`,
  which the sign-in wall replaces: its state dies with the sign-out, also for the same account
  coming back, while the page keeps its notes. `captureWrites` lives above, and answers per uid, as
  before.
- **A page that is gone must not navigate**: the box calls `router.push` only inside the key or the
  click that asks for it, never after a wait.
- **«Every async action gets `useAsyncAction`.»** The flow's `read` and `write` are the page's two
  actions, moved.
- **`createPending` tells nobody when a write begins**: a flow looks once, when it mounts or the
  account changes. Two flows mounted together would not see each other's write, and the second
  would replace the first in the registry. That is why the box never opens over a `/capture` that
  has its field.
- **«Never trust a model's output»**, **«The screen never decides what will be written»**: the
  box renders `CaptureReview` with `flow.selected`; it adds no logic of its own.
- **`Dialog` routes every dismissal through the unsaved-edits band** when told the form is dirty,
  and the band says that what is on screen is lost. During a write that is false, so the box is not
  dirty then. Escape on a typed line just closes.
- **A global key handler must not take a key the field uses.** On macOS Ctrl+K deletes to the end
  of the line in a text field: only ⌘K is ours there.
- **The Chrome-Above idea** survives the timer: what is true of the whole app lives in the shell.
  The box is the shell's.
- **What travels to Anthropic is said in three places**: the page's hint, the box's line, SETUP.md
  § 6.4. They change together.
- **New headers, lists and fields carry the `data-cs` hook of K3**, and no word of the box is
  `font-mono` by its own class.
- **A world may re-map the colour tokens inside the header** (Fucina's armour does): anything
  rendered in there takes them. `Dialog` draws where it is rendered, so the box is never a child of
  the `<header>`; only its button is.
- **Two padding or height utilities on one control are a coin toss** (AGENTS.md, on width classes):
  the small button of the header is a variant of `Button`, not a `className` passed to it.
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

`test:capture`:

| Check | Mutation |
|---|---|
| The user message opens with «TASK APERTO SULLO SCHERMO» and the task's title when `focusTaskId` is a listed task; an id that is not in the payload prints nothing, and neither does no id | Print the line for any id |
| `buildCapturePayload` leaves out a `focusTaskId` that is not one of `tasks` | Copy the argument as it is |
| With seventy tasks and the focus on the last in order, the serialized archive lists sixty, that one included, and the line is printed | Leave the focused task in its place |
| The system prompt carries the «questo» sentence and «never attach it to the open task» on both rounds | Delete the sentence from one round |

The checks of `tests/capture.test.mts` that read `src/app/capture/page.tsx` (one looks for `const canAsk = …` and
its three uses) are pointed at `src/hooks/useCapture.ts` (and at the page for what stays in its markup), with `writes` renamed to
`captureWrites`; none is dropped, and each is seen red again against a weakened copy. The checks
that read `useTaskStore.tsx` do not move: this spec does not touch the store. In `tests/worked.test.mts` the list
of the files that call `useWorked()` goes from `capture/page.tsx` to `hooks/useCapture.ts` (R12).

Browser script (kept in the scratchpad): C1, C2, C3, C5, C7, C8, C9, C10.

## 7. Verification

**The servers.** Both run against the emulators, with `AI_ALLOWED_EMAILS` set on the command line
to the seed's address, so that C7 has someone to refuse and `.env` does not decide who is let in:

```bash
ANTHROPIC_API_KEY=sk-ant-fake AI_ALLOWED_EMAILS=demo@chronostep.local NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true npm run dev
```

Every phase runs on this one. A planted reply is made in the browser, never in the code:
Playwright's `page.route` answers the `POST` to `/api/ai/capture` and lets the `GET` through. A
held write is made the same way, by holding the browser's requests to the Firestore emulator.

**Real calls** (D34, D44). The session makes them, on a second start of the same command without
`ANTHROPIC_API_KEY=…`: Next reads the key from `.env`, which nobody opens. That server is stopped
right after. Three calls, and at most two more after a change to the rule's wording — five in all;
the artifact gives their number and the seconds of each:

1. «questo è finito» from `/tasks/mail-bianchi` → one change, that task to «Fatto»;
2. the same line from Oggi → a question on which task, or nothing proposed; never a change;
3. «chiamare il dentista domani» from `/tasks/preventivo-rossi` → one new task, nothing added to
   the open one.

**Before** (on the merge of the spec implemented before this one): the header on `/` and on a
task, and on `/` at 320, 360 and 390, 87px tall; `/capture` in its four states (empty, proposal,
questions, written) — Verdetto light and dark at 1440, light at 390; the header on `/` in Erg,
Fucina and Parsec, light and dark at 1440 and light at 768.

**After**: the same (the `/capture` pairs as C6 says; the header at 320, 360 and 390 now 129px
tall, a declared change to what spec 01 had fixed, C10), plus the box in its six states (empty,
results, questions, proposal, written, no access) on `/` and, but for the last, on a task: in full
in Verdetto light and dark at 1440 and light at 390; the open box with results and with a proposal
in Erg, Fucina and Parsec, light and dark at 1440.

| Phase | Expected |
|---|---|
| A | C6; every route opens; the task dialog opens and closes as before, its focus on its «Titolo» field |
| B | No object |
| C | C1 to C5, C8. Closing during a first reading asks nothing, and no proposal appears when the box is opened again. A write with one planted failure: the list names it and the line is still in the field; with none, the field is empty. A write held for over twenty seconds: the sentence appears in the footer, and closing asks nothing. An empty proposal: the focus is on «Torna alla frase». A planted change with an estimate edited to 0,1 hours: «Scrivi in archivio» is off and the footer says why; one that closes a task's last open step: the review names the task before the confirmation. Back with the box open: the page before, no box |
| D | The route called directly with `context.focusTaskId` of 400 characters, a number, an id of another account: accepted as text or dropped, never an error, and never trusted — the client normalises the reply against its own ids as before |
| E | C7: the search finds and opens; a search with no hit says so; no `POST` leaves the browser. Enter while the access is still being checked (the `GET` held) sends nothing |
| F | Look: the pairs; overflow probe of the box at 390 and at 1440 with a proposal holding a new task, steps and changes: no control is cut (one that is makes the new-task grid two columns in the box, through a prop `narrow` on `CaptureReview`, and on `CaptureChanges` if its columns need it); a title of 200 characters in the results wraps; C10 in every world (one whose top row overflows at 640 has the key's hint hidden below 768px, in all); Oggi in Erg, in Fucina and in Parsec at 1100, 1150, 1200 and 1440: «Scrivi che cosa è successo» stays inside the verdict block and its box meets no ornament's (in Erg from 1200px the words have 736px; in Fucina the gauge begins 740px from the content's left edge; in Parsec the orbits' leftmost stroke is about 700px from it at 1100px and follows the window's edge from there), and where the row does not fit it wraps. Use: the whole of C2 and C5 by keyboard; a proposal of twenty rows arrives with its first row and «Scrivi in archivio» both in view; after a read's error the caret is still in the field; a paste of eight lines grows the field to six and then scrolls, and there the arrows move the caret; Escape with a proposal on screen asks before discarding. Compare the time from Enter to the proposal with the page's on the same planted reply. Read: the box's sentences listed; an agent that has not read this spec is shown the open box and asked what Enter will do and what leaves the browser |
| G | Emulators and both `next dev` stopped by PID; nothing of the real key in the scratchpad |

Impact on who uses the app: a new button in the header and a key that opens a box; the Oggi link
becomes a button with other words; on a phone the header is one line taller.

No step is the owner's.

## 8. Rollout

Merge on «ok, unisci»; no rules change. On the live site: ⌘K on Oggi, find a task, open it.

## 9. Documentation

- **`doc/guide/cattura.md`**: the flow hook and its two renderers, the shared pending registry and
  why two flows are never mounted together, the open task's line and its rule, the search and why
  it reads titles only; the three real calls join the standing test set.
- **DESIGN.md**: a component «Cattura box» (field, listbox, verdict, the actions in the footer,
  where the focus goes at each step); Navigation gains the header button, its key, and the
  header's two heights (87px from 640px up, 129 below); Buttons gain the compact size; Dialog:
  on open the focus goes «to the element the caller names; otherwise it stays on a field that took it with `autoFocus`; otherwise it goes to the first focusable».
  `.impeccable/design.json` gains the same component, through the documenter.
- **PRODUCT.md** → Cattura: «it is reachable from every screen»; Operating Context: short visits
  now include a line typed from wherever he is.
- **SETUP.md** § 6.4: the list gains «which task is open on the screen, when you write from its
  page»; its last paragraph names the box's line beside the hint of the Cattura screen.
- **README.md**: `test:search` in the list of suites; the Cattura bullet gains the box and its
  search; the tree gains `CaptureBox.tsx` and `search.ts`.
- **WORKFLOW.md** § 3: `test:search` in the ordered list of suites.
- **AGENTS.md**: Code organization (`CaptureBox`, `useCapture`, `search`, `capturePending`, the
  search suite); Commands (`test:search`).
- **CLAUDE.md**: Main modules, Tests (`test:search`), «Latest» holding this spec alone; in Known
  risks, the two entries on the outcome of a capture write name the box beside the page. The file
  ends no longer than it began, Main modules and Tests aside.
- **Draft Release Temp.md** → folded into the Cattura bullet: the box, its key, find and open.

## 10. Out of scope

| Deferred | Heir |
|---|---|
| Pasting a screenshot, dictating | 11 |
| Questions answered in the box | 13 |
| Single words that act at once («fatto» on the open job) with no confirmation | Not planned: D4 asks for a confirmation every time, and «questo è finito» + Enter + Enter is already three keys |
| Searching notes and descriptions | Not planned: A50 |
| Keeping a typed line or a proposal after the box closes | Not planned: A49; a text worth keeping is written on the page |

---

`/implementa doc/spec/compagno/10-capture-box.md` · Opus · medium · L · a move of the whole capture
flow out of its page with no change in behaviour, plus a new surface on every screen.
