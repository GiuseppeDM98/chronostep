# The session and the store

What was settled on 2026-12-25 about accounts that share a tab and about reading the archive. The
decisions the code leans on are in CLAUDE.md, «Load-bearing decisions»; Cattura has its own guide,
[cattura.md](./cattura.md).

## Accounts sharing a tab

- **What is on screen belongs to the account that put it there.** A page outlives a sign-out, so
  when a *different* account signs in in the same tab: every page is mounted again
  (`src/components/AccountBoundary.tsx`) — a search, a draft, an open dialog, the capture
  proposal, an action still pending; the tab goes to the home page, because the address names
  things of the account before; and the store hands out only what was read for the account
  signed in now (`belongsTo` in `useTaskStore`), also when that account's own read fails. The
  task pages used to show one account's search and drafts to the next. The same account coming
  back finds what it left, except in the Cattura box, which lives inside `AppShell` and closes with the sign-out; on the capture screen a request in flight is cancelled (`sameReader`)
  and the outcome of a write still lands (`stillOwner`). A write is known above the pages from
  its first moment (`createPending`): a capture page, or the box, opened for its account while it is going —
  the owner went elsewhere and came back, or another account had the tab — says so, holds
  «Leggi le note» («Leggi» in the box) and shows the outcome when it ends.

## The store

- **The store** (`useTaskStore`). Every read asks the server (`getDocsFromServer`,
  `getDocFromServer`): the cache answers a read it cannot make with nothing, and nothing looked
  like an empty account. The re-read after a write no longer fails the write — it is tried twice
  and then left to `loadError`, which every page shows; that holds for Cattura too, where it used
  to report a plan that was all written as written in part, and for a step's
  status, where the completion of what stands above it can no longer fail the save. Which read
  may touch the screen is one rule, `settleRead` in
  `src/lib/readLedger.ts`: the newest read to end decides the error, and no older read covers
  newer data.
- **An archive never read has no verdict** (2027-01-02). After a first read that failed the store is
  empty, and six pages drew their verdict of an empty account under the error: «Non c'è ancora niente
  qui», «Questo task non c'è più». `isArchiveUnread` is true when the reading has ended and no archive of
  this account was ever read; the page then shows `ArchiveUnread` and nothing else, the creation of a
  task included. The Cattura page and its box say it with a note of their own (`UnreadArchive`), because
  there the typed text stays. Below that line, once `isHydrated`, `loadError` can only be a re-read that failed: the old
  archive stays on screen with a note, and a task missing from it is «Non trovo questo task», not
  «non c'è più».

## Never measured, or left open

- A proposal of Cattura still on screen when the same account signs out and in again, can be written on the page
  before the first read has ended, or after it failed: until then the rows of steps and entries added to a task that exists show its id
  in place of its title, and the task that closes by itself is not named. Read off the code (2027-01-02).
- Whether the app runs on Node 20 or 22 was not tried.
- The 8 seconds of the identity check and the 50 of Claude leave 2 of Vercel's 60 and were never
  measured there.
- The browser's Back button can still lead one account to an address the account before had open: it
  shows that account's own «not found», never the other's data.
- A step's date is shown only by Oggi and the task page.
- Opened with no connection, the app shows an error and «Riprova» rather than the last data it had.
