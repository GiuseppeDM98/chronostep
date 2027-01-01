# Cattura and the store: what was learned

Moved here from CLAUDE.md on 2026-12-30: the behaviour settled on 2026-12-25 and what was left
open then. The decisions the code leans on are in CLAUDE.md, «Load-bearing decisions»; the
declared limits in its «Known risks and gaps».

## Cattura

- **One round of questions, only when the notes need it.** The model answers either with a plan or
  with up to four questions, each with ready answers and a free one; the answers travel back with
  the same notes and the second reply is never questions: a plan, or an error that leaves the
  answers in place. See «Load-bearing decisions» in
  CLAUDE.md and `src/lib/aiInterview.ts`.
- **Dates and priority.** A bare day («il 12») is the next such day for something to do and the
  most recent one for work already done; an end date given as expected is set on the task and
  flagged as an estimate, and the day work starts on is never taken for its deadline; a date that belongs to one piece of the work goes on that step, and the
  review now shows and edits a step's date. Priority is the one field the model judges rather than
  reads. These are prompt rules (`src/lib/aiPrompt.ts`): `test:capture` holds that they are
  written, and only a call to the real model shows what it does with them.
- **A check that failed is not an answer** (`src/lib/aiAccess.ts`): the route answers 503 with its
  own sentence when it cannot verify a token — Google down, slow, cut off halfway, or refusing the
  API key — and the screen remembers only a real answer: a 403, or a readable 2xx.
- **A proposal cannot be written while the notes are being read again** — it could, and then
  either the new proposal vanished unseen or the same work was proposed twice. A read that never
  comes back is given up after 75 seconds with its own sentence; the answers given stay readable
  beside the proposal made from them; and where an answer and the notes disagree the answer wins
  and «Da sapere» says so (a prompt rule, seen once on the real model).
- **Cattura needs 30-day data retention** on the Anthropic organization and answers 400 without it.
  A reply is read only when it finished (`readPlanReply`); the route gives up on Claude after 50
  seconds (`withDeadline`) and on the identity check after 8, both inside Vercel's 60.

## Accounts sharing a tab

- **What is on screen belongs to the account that put it there.** A page outlives a sign-out, so
  when a *different* account signs in in the same tab: every page is mounted again
  (`src/components/AccountBoundary.tsx`) — a search, a draft, an open dialog, the capture
  proposal, an action still pending; the tab goes to the home page, because the address names
  things of the account before; and the store hands out only what was read for the account
  signed in now (`belongsTo` in `useTaskStore`), also when that account's own read fails. The
  task pages used to show one account's search and drafts to the next. The same account coming
  back finds what it left; on the capture screen a request in flight is cancelled (`sameReader`)
  and the outcome of a write still lands (`stillOwner`). A write is known above the pages from
  its first moment (`createPending`): a capture page mounted for its account while it is going —
  the owner went elsewhere and came back, or another account had the tab — says so, holds
  «Leggi le note» and shows the outcome when it ends.

## The store

- **The store** (`useTaskStore`). Every read asks the server (`getDocsFromServer`,
  `getDocFromServer`): the cache answers a read it cannot make with nothing, and nothing looked
  like an empty account. The re-read after a write no longer fails the write — it is tried twice
  and then left to `loadError`, which every page shows; that holds for Cattura too, where it used
  to read «Una parte non è stata scritta» over a plan that was all written, and for a step's
  status, where the completion of what stands above it can no longer fail the save. Which read
  may touch the screen is one rule, `settleRead` in
  `src/lib/readLedger.ts`: the newest read to end decides the error, and no older read covers
  newer data.

## Never measured, or left open

- **Open**: nobody has measured how long a proposal takes for notes near the 8000-character limit;
  the sentences for billing and spend cap are covered by tests on objects, and `describeApiError`
  only by hand against a stand-in server, never by a real refusal from the API; whether the app
  runs on Node 20 or 22 was not tried; whether the model asks too often or too rarely on the
  owner's real notes is his to judge in use — the rule is number 13 of the system prompt. The
  8 seconds of the identity check and the 50 of Claude leave 2 of Vercel's 60 and were never
  measured there. A real Google outage (the 503) was only ever produced with a stand-in. The
  browser's Back button can still lead one account to an address the account before had open:
  it shows that account's own «not found», never the other's data. Known limits, not defects: a
  capture with questions takes two of the thirty hourly calls; a step's date, which Cattura now
  sets, is shown only by Oggi and the task page; with no connection the app shows an error and
  «Riprova» rather than the last data it had.
- **Not heard of yet**: the owner's first use in production of Cattura on notes of his own.
