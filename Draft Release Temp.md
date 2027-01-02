<!--
  Release notes accumulating since the last published release (v.0.1.0, 22 Jan 2026).

  How this file works
  - Append user-visible changes at the end of every session, under the right heading.
  - Paste the whole file into the GitHub release body when you cut a release, then delete it and
    start a fresh one. This comment does not render, so it is safe to paste as-is.
  - Only what a user can see belongs here. Refactors, renames and internal cleanups do not, unless
    they change behaviour.
  - A fix to something that has NOT been released yet is not a bug fix — fold it into the feature's
    own bullet instead. Nobody can have experienced a bug in a version they never had.
  - Keep the heading order below and delete any heading that ends up empty.

  Suggested version for this batch: 0.2.0 — new features plus one breaking change, still pre-1.0.
-->

## ✨ New Features

- Added **Cattura**, a new section that turns written notes into work. Paste anything — a mail, a list, two lines scribbled in a hurry — and it comes back as tasks with their fields filled in, steps broken out and nested under them, steps attached to a task you already have, and entries for the work log. "Yesterday, two hours on the catalogue review" creates the task *and* files the two hours against it. When the notes leave something open that would change the result — a "by Friday" written on a Friday, a job named without saying what it is — it asks first: a few questions, once, each with ready answers to tap and a free one, and every question can be skipped; the answers you gave stay readable beside the proposal, and where an answer and the notes disagree the answer is followed and the proposal says so. A day written as "the 12th" is read as the next 12th when it is about something to do and as the last one when it is about work already done, an end date given as expected is set on the task anyway and flagged as an estimate, a date that belongs to one step is put on that step, and the priority is proposed for you. Nothing is saved until you say so: every proposed line arrives ticked, editable in place — each step's own date included — and can be dropped — dropping a step drops what is nested under it. Durations get called out separately, because a note claiming two hours is taken as your word, before the app works anything out. It also **changes what is already there**: say that a quote is ready, that a job is finished, that a delivery slips by five days or has become urgent, and each change is shown as before → after, next to its reason when you gave one. Closing a task lists the steps still open under it, ticked, so you can leave any of them open, and a task that would close with its last step is named first. It never deletes or renames anything, and it does not write over a task you changed in the meantime. New work comes with an estimate in hours, marked as the AI's until you edit it and based on the tasks you have closed. A note dated after today, any date with a year of two digits, a note longer than twelve hours, or an estimate that is not in quarters of an hour, holds the button until you correct it. **Cattura also opens over any screen**, with ⌘K (Ctrl+K on Windows and Linux) or the button in the header: type a line and press Enter, read the proposal, press Enter again to save it. From a task's page "this is done" means that task. The same field finds a task or a step by a piece of its title and opens it, without the AI. Needs an Anthropic API key to be configured; without one, or on an account that is not on the allowed list, the section says so plainly and offers nothing to click, while the box keeps its search. When the Anthropic account is the problem — no credit left, a billing issue, the monthly spend cap reached — the section says so instead of showing a bare error number. The rest of the app is unaffected either way.
- Added an opening verdict to every screen: a sentence stating how things actually stand, with the figures inside it, in place of a grid of counters. It is computed from your data and will tell you when things are going badly.
- Added a "what to pick up next" list on the home screen, showing only what is live — from the oldest deadline, then what is due today — each with the hours it has taken so far. When more than five things are late or due, a line says how many are not shown and a click shows them. Below it, the other open tasks carry their due date, the ones with a deadline within a working week first, be it their own or a step's.
- Added **In attesa**, for a task or a step whose next move is somebody else's: say whom you are waiting for and when you want to hear about it again. It is never counted as your lateness. It comes back on the home screen in amber as something to chase, after what is late or due, on the day you gave or after a number of working days you choose in the settings.
- Added a history to every task: when it was started and closed, and each change of status, deadline or estimate with its day and, if you give one, its reason. The task says how long it took and how far its deadline moved. Anything recorded by mistake can be marked "Era un errore" and stops counting, along with the day of work it made. The history starts with this version: what was already closed shows no dates, and work already under way shows no start until you fill it in.
- Added an estimate in hours on tasks and steps, yours or proposed by Cattura. The task says how it stands against it.
- Added **worked days and hours that fill themselves in**. A day counts for a task when you start, close or set it waiting, write a note on it, or press the new "Ci ho lavorato oggi"; the hours of that working day are shared equally among the tasks you touched. Hours you state are taken first, and read to the quarter hour like the rest; the ones the app works out always say "circa". A Saturday or Sunday counts as a worked day, with no hours unless you state them.
- Added the length of your working day to the settings, 8 hours to start with. Changing it recalculates past months too.
- Added a day and an optional duration to work log entries, when you write one and when you correct it.
- Added a light and dark mode with a three-state switch: light, dark, or follow your system.
- Added a settings page with a choice of theme. The theme is saved on your account and follows you to every device, while light or dark stays a choice of each device. The first new theme is **Erg**, a desert by day and a blue night: the verdict, the labels and the buttons are cut in thin wide capitals, a dark slab closes the header, and on a wide window a sun sits half out of frame on the home screen and on the sign-in page, while your own titles, notes and tags stay as you typed them and the figures in rows and paragraphs stay in the same face as before. The second is **Fucina**, a workshop in red and gold: the header is a plate of dark red armour with a gold seam, the main buttons are plates with two corners cut and the primary one is red, the page is brushed metal by day and graphite by night, and on a wide window a dial sits beside the sentence of the home screen. The third is **Parsec**, a deep field: a sky behind every page, stars and faint clouds by night and a pale haze by day, the verdict in a wide light face resting on a curved horizon, buttons and fields rounded, sections numbered like a console's, and on a wide window a set of orbits half out of frame on the home screen and on the sign-in page. With Verdetto, the theme the app always had, that makes four. On the demo account a theme can be tried and stays on that device.
- Added an Insights drilldown: click a priority or tag to see the tasks, steps and work logs behind it, click it again to clear. The filtered view has its own address, so it can be bookmarked and shared. The two breakdowns say that they look at the whole history, not the month above them; the one by priority counts open tasks only.
- Added a calendar in Insights showing, for each day of the month, how many tasks you worked on and the hours.
- Added the last six months to Insights, in days of work and hours.
- Added the ability to change a step's position among its siblings after creating it, and to move it under a different parent.
- Added an optional lock on new registrations, with an email whitelist, plus demo account credentials on the sign-in screen so the app can be shown to someone. That account is **read-only**: it opens every screen and reads everything, and cannot create, edit or delete anything, so what one visitor sees is what the next one sees. A band at the top of the app says so, and the write controls are simply absent rather than present and broken.
- Filled the demo account with a real diary — eleven tasks across every status, steps nested three levels deep, and six months of work log — so that trying the app shows you what it does instead of an empty shell. The home screen opens on something overdue, which is the point: the verdicts are meant to be able to tell you bad news.

## 🔧 Improvements

- The navigation has a row of its own at the top of every page, so it no longer moves around at different window sizes, and on a phone it scrolls sideways to the last section; there the buttons above it take two lines.
- Setting the last open step to done still closes the task, unless the task is waiting for somebody. Editing a step that was already closed no longer closes anything.
- Distances in days are now counted Monday to Friday, and say so: a job due on Friday and opened on Monday is one working day late, not three. When only a weekend is in between, the day is named instead ("scaduto venerdì", "scade domenica"). What counts as late has not changed, and holidays are counted as working days.
- The home screen is now "Oggi" itself, instead of a landing page of links to the other sections.
- Failed saves now say so. Previously a write that failed changed nothing and reported nothing, and the only clue was that the value had not changed.
- Every button that saves now disables itself while it works, so a second click can no longer create a duplicate.
- Dialogs that hold a form open with the cursor in the first field. Every dialog can be dismissed with Escape or by clicking outside, and one closed from the keyboard gives the focus back to the button that opened it when that button is still on the page. A dialog whose form you changed asks once before discarding it, whichever way you close it: Escape, the X, a click outside or «Annulla». Every field counts, a status or a due date as much as a text. A save that ends after you closed its dialog no longer closes the one you opened meanwhile, and if it fails a note at the top of the window names it, wherever you are in the app by then, until you dismiss it. The previous version refused to close while a field had been edited, leaving the X button — which discarded everything without asking — as the only way out. The page behind an open dialog is dimmed.
- A brand-new account, a filter that matches nothing, and a month with no work now explain themselves instead of showing a blank area.
- The task list now says each task's priority, which is what it was already sorted by.
- When your data cannot be read, every page that shows it now says so and offers to try again, instead of looking like an account with nothing in it. If only an update failed, what was read before stays, with a note that it may be old.
- A task with no steps no longer looks incomplete beside one with eight; a single-line reminder is a legitimate task.
- Filtering steps by status now keeps their parents on screen, so a substep never appears detached from what it belongs to.
- Timeline shows every day you worked, also the ones with nothing written down.
- Date fields and menus now use the same face as the other figures, as they were meant to.
- Interface copy is now consistently Italian, including accented words and the status labels that were still English.

## 🐛 Bug Fixes

- Fixed a work-log note holding one very long word with no spaces, such as a pasted web address, running past its column on the task page, Timeline, Insights and Report: it now breaks inside it.
- Fixed a title, a tag or a description made of one very long word with no spaces widening the page on a phone, or running out of the window on a desktop: it now breaks where its line ends, in every theme.
- Fixed time disappearing when two steps of the same task were timed one after the other: the first session's minutes were silently dropped.
- Fixed a forgotten Stop billing every hour until the next unrelated Stop, which could report a single session lasting days.
- Fixed sessions that span a month boundary counting as zero minutes in every report.
- Fixed a tag repeated on the same entry counting its minutes twice.
- Fixed "Cosa faccio oggi?" showing the wrong day's work for several hours a day outside UTC, and staying on yesterday when the tab was left open overnight.
- Fixed due dates displaying one day earlier for anyone west of Greenwich.
- Fixed days and months appearing in the browser's language inside Italian sentences.
- Fixed Timeline entries appearing under a date heading that contradicted the time printed on the entry itself.
- Fixed tasks due on the 1st of a month vanishing from the Insights calendar.
- Fixed "Prossime scadenze" filling up with long-overdue items and hiding what is actually coming.
- Fixed emptying a field having no effect: clearing a due date, priority, tags or description now clears it instead of silently keeping the old value.
- Fixed a substep never being able to move back to the top level.
- Fixed a task with more than 500 work logs being impossible to delete.
- Fixed what one account had typed staying on screen for the next one. Signing out and signing in with a different account in the same browser tab used to leave the previous account's search, half-written forms and open dialogs in place; each account now starts from the home page, without what the other had typed, while signing out and back in with the same account keeps what you had typed on the page.

## ⚠️ Breaking Changes

- Due dates are now stored as a plain calendar day (`2026-08-27`) instead of a UTC timestamp. Dates written by earlier versions are still read correctly, but anything reading Firestore directly should expect the new shape.
- An entry you write in the work log is always a note: "Inizio" and "Fine" can no longer be chosen, and the dialog no longer asks for a type. Entries recorded with them before still show, and the time between them still counts; such an entry stays on its step until you give its end a duration of its own, because moving one of the two would lose that time.
- Every total of minutes is now worked days and hours, read to the quarter hour, with "circa" when the app worked them out. Totals of past months grow: a note with no duration used to count for nothing and is now worth a share of its day. Insights no longer says whether a month beat the one before.
- The status "Blocked" is now called "In attesa" and no longer shows in red.

## 🔒 Security

- Fixed a flaw that let any signed-in user take over or delete another user's tasks, steps and work logs if they knew a document id — and document ids appear in shared URLs.
- Blocked injecting steps and work logs into another user's task.
- Sign-in errors no longer reveal whether an email address has an account.
- Removed 21 dependency vulnerabilities, 3 of them critical, by dropping the unused `firebase-admin` package and upgrading Next.js from 14.1.0. This release ships Next.js 16.4.6 and Firebase 13, with no known advisories.

## 📚 Documentation

- Rewrote the README with screenshots of the app.
- Added DESIGN.md, recording the visual system, and PRODUCT.md, recording who the product is for and what constrains it.
- Translated the README and the rest of the project's documentation to English. The repository is public and the docs are read by people who do not speak Italian; the app's own interface stays Italian.

## 🏗️ Technical

- Added test suites covering the Firestore security rules, date handling across four timezones, work-log aggregation and the verdict rules.
- Added a local Firebase emulator setup with realistic sample data, so the app can be developed and reviewed without touching real data.
- Added a test suite for worked days and hours.
- Added a fifth test suite covering what is refused out of what the AI proposes, and extended the security-rules suite to prove the demo account cannot write.
