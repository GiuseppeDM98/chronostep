# Days: how a distance between two days is said

Since 2027-01-01 every distance in days a person reads is in **working days, Monday to Friday**. The
owner chose it knowing that every «giorni alla scadenza» changes with it: a job due on Friday and
opened on Monday is one day late, not three. The arithmetic is `src/lib/workdays.ts`, held by
`tests/workdays.test.mts` in four time zones (`npm run test:dates`); the sentences are held by
`test:verdicts`.

## The contract

| Function | What it answers |
|---|---|
| `isWorkday(day)` | Monday to Friday. The one place a different working week would change |
| `workdaysBetween(from, to)` | Working days after `from`, up to and including `to`; negative backwards, never `-0` |
| `workdaysSpan(from, to)` | The same with both ends counted; 0 when `to` is before `from`, and for a span inside a weekend |
| `addWorkdays(day, n)` | The day `n` working days after. Only forward: with 0 or less, `day` itself, working or not |
| `shiftDay(day, n)` | Calendar days, in both directions |
| `workdayOnOrAfter`, `workdayOnOrBefore` | The nearest working day, `day` included |
| `dueDayOf(stored)` | The day a stored due date names, or `undefined` when there is none or it cannot be placed |
| `readDue(due, today)` | `today`, `ahead` or `late`, with the working days between |
| `describeDue(due, today)` | The short phrase of a row |

All the others take day keys (`YYYY-MM-DD`). `describeDue` and `readDue` want two real days: a caller
takes a stored due date through `dueDayOf` and tests the answer first, because with `strict` off the
compiler does not ask.

## Late is a fact of the calendar, its distance is in working days

Something due on Saturday and read on Sunday *is* late, and it is red — unless it is «In attesa»:
what waits for somebody is never late, it is to be chased ([fatti.md](./fatti.md)). Only the number is counted in
working days, so the calendar still decides which things are late and which are due today.

When the number is zero no zero is printed: the sentence names the day.

- Due on Friday the 9th, read on Saturday: «scaduto venerdì», and «Scaduto venerdì.» on its page.
- Due on Sunday the 11th, read on Friday: «scade domenica», in no judgement colour.

A due date on a Friday, on the Saturday or on the Sunday after it reads the same from outside that
weekend: «fra 1 giorno lavorativo» on the Thursday before, «in ritardo di 1 giorno lavorativo» on the
Monday after. It is meant. The exact date is in the task list and on the task's page.

## A move told in days

«Slitta di cinque giorni», told to Cattura with no date, is five working days from the stored deadline (owner,
2026-12-25): the model reports the number and `readDueShift` (`src/lib/aiCapture.ts`) counts, backwards too.
The proposal shows the day that comes out.

## What Oggi does with the days

Settled with the owner on 2027-01-01, after the collaudo of this count.

- **«Da qui si riparte» goes from the oldest deadline**, steps before tasks on the same day, and is cut
  at five after the sort (`nextDecisions`): «la più vecchia» of the paragraph is always on top. What is
  late or due today and did not fit is counted in a sentence under the list, with a button that shows it.
  After them, outside that order and that cut, come at most five rows to chase.
- **«Il resto» holds only what can wait** (`restOfTheDesk`): never something late or due today, nor
  a task to chase, even one the five rows left out. What is
  due within five working days comes first, nearest on top, then the last touched; each row shows its
  date, not a distance. A step due that soon, before its task, brings the task up with the step's date
  and title. It shows six rows, and more when more than six are due that soon.
- **«Senza fretta» is not said when a task or a step is due by the next working day.**

## Two phrases for two counts

«Giorni lavorativi» is a distance, Monday to Friday. «Giorni di lavoro» is how many days somebody
worked, Saturdays included. Neither stands for the other, and neither is ever shortened to «giorni». What makes a day
of work is in [tempo.md](./tempo.md).

`test:verdicts` reads `verdicts.ts`, `workdays.ts` and every file of `src/app` and `src/components`,
comments aside, and refuses «giorno» or «giorni» alone. It lets through «giorno lavorativo / giorni
lavorativi», «giorno / giorni di lavoro», «giorno già passato», «giorni di calendario», «il giorno della scadenza», «il
giorno più affollato», «al giorno lavorato» and the `giorno-` ids of Timeline. A screen that needs
another form adds it to `BARE_DAYS` in the same commit.

## Traps

- **Days are compared as strings, which orders them only while the year has four digits.** The date
  field takes «20266» for a slip of the hand. `dueDayOf` gives no day for
  it, so it has no colour and no distance (found by the readers before the commit: it read «In ritardo
  di NaN giorni lavorativi.»). `test:verdicts` refuses the ways of skipping it
  that were written once (the stored string as the first argument of a count, `dueDateKey` in a
  comparison), not every one.
- **`workdaysBetween` multiplies the whole weeks and walks only what is left.** Walking every day up
  to a string froze the page for 35 seconds on a due date of 31 December 9999 (measured 2027-01-01),
  because the year 10000 sorts before it.
- **The phrase is long and does not shrink.** On Oggi the rows that carry it go side by side only
  from 1024px; in Insights the title has a floor of 8rem, so at 320 and 360px the longest phrases take
  a line of their own. A new row that carries `describeDue` needs one or the other.

## Known limits

- **A holiday is a working day to the app**, and so is a day of leave: the count is one too high in a
  week with a holiday, and no screen says so. There is no calendar of holidays to keep, by choice.
- **On Oggi, a step due tomorrow is not named when its task is itself late, due today or to chase**: the task's
  own row, among the first five or behind «Mostrale», is the one to open; one to chase beyond its
  five rows is reached from «Vai ai task», and one put off has no row at all. Nor is it when the task is
  due on the same day or before; and of several near steps of one task only the first is.
- **An open step of a closed task counts**, unless it is «In attesa», for what is late and what is due
  today, as it always did; for «senza fretta» it counts even then, and the words can be missing with
  nothing on the screen to say why.
- `daysUntilDue` and `daysBetweenKeys` (`src/lib/dates.ts`) count calendar days. They place a day on
  an axis; no screen prints them.
