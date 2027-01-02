# Time: worked days, and hours the app works out

Since 2027-01-02 the measure of a task is the **day it was worked on**, taken from what the owner does
anyway. Nobody has to type hours. The owner: the days are what he needs, and the app must handle the time by
itself (2026-12-25). The rule is `src/lib/worked.ts`; what each log entry states, `src/lib/insights.ts`;
the form of an entry, `src/lib/logForm.ts`. Held by `test:worked`, the sentences by `test:verdicts`,
the rules by `test:rules`.

## The rule

On a working day, the hours the owner **stated** are taken first. What is left of the day is split in
equal parts among the tasks of that day with nothing stated, rounded down to the quarter hour. A task
with stated hours gets no share: he said how long it took. On a Saturday or a Sunday there is nothing
to split: it is a worked day with no hours, unless some were stated.

**A worked example.** Friday, an eight-hour day, three tasks. On the first a note says two hours; on
the second there is a note with no duration; on the third a step was set to «Fatto». The first takes its
2h. Six hours are left for two tasks: «circa 3h» each. The day reads «circa 8h», the first task «2h».

With three tasks and nothing stated, 480 / 3 = 160 minutes become 150 each: the 30 left over are
nobody's. A share under a quarter hour is 0: the day counts, with no hours. Stated hours may exceed the
day: they are taken as said, and nothing is left to split. An entry whose task is gone still takes a
share. The minutes left over are not `uncovered`, which is above 0 only when every task of the day has stated hours and
they do not fill it.

One level down the same rule splits a task's worked-out hours among the steps touched that day. With
no step touched they stay on the task, a parent step does not include its children's, and the steps can
add up to less than the task.

## What counts as work

| Counts | Does not |
|---|---|
| «In corso», «In attesa» or «Fatto», set by hand on a task or a step, or by a confirmed change of Cattura, on the day the notes gave | Back to «Da fare»; a deadline, an estimate, a title, a priority, a tag |
| A note, a mark («Ci ho lavorato oggi»), a `stop` of the old timer | A `start` alone: it says a session was opened. One that states its own duration counts |
| | What nobody did by hand: a task or a step created in any status (`cause: "created"`), what the cascade closed (`cause: "cascade"`) |
| | A record marked «Era un errore» |

«In attesa» counts because it means that the owner's part is done. «Era un errore» on a status takes its
day away when it was the only trace, and «Conta di nuovo» gives it back.

## Two kinds of hours

**Stated** (said, typed, or measured by the old timer) and **attributed** (worked out). They stay apart
up to the label: `formatHours` writes «circa» when any part is attributed, and rounds to the quarter
hour; a few stated minutes that would round to zero are shown as they are («5m»). **Every label is rounded by itself**, so rows and their total can differ by a quarter; the minutes
behind them agree. The stored minutes never change: the dialog of an entry shows them, «Adesso: 1h 12m.».

- **Against an estimate** the two figures are compared as they are read (2027-01-02): «2h» is not over «2h».
- **Under a tag** a task counts for its own tags on every day, and for those of a day's entries on that
  day. With two tags it counts in full under each: the rows of the tags do not add up.
- **Oggi's week** runs from Monday and counts today among the days, but leaves out today's worked-out
  hours: at nine in the morning there has not been a whole day. Every other figure, the rows of Oggi included, has them.
- **No month is judged against another.** With hours worked out from days it would be praise for nothing.
- **The calendar's bar is the number of tasks**, and the six months' the number of days: with a day
  of fixed length, every bar of hours would be full.

## The past is recomputed, never stored

The length of the day («Ore di una giornata», 8 when nobody set it) applies to the whole history.
Changing it, deleting an entry, a step or a task, and marking a record all change the hours of past days,
and the shares of the other tasks of those days.

Before the settings are read the days are known and the hours are not (`hoursKnown` is false): a
screen drops its totals (an entry's own stated hours stay on its row), and where it draws a dash the words for a screen reader are «ore non ancora lette». When their read
failed the hours stand on eight, and `WorkdayUnreadNote` says so.

## Adding a reader

Call `useWorked()`, then `workedInScope`, `totalInScope` or `workedByTag` with a scope by day and task.
Never `buildTaskActivity` for a total, never `formatMinutes` on a screen. In a sentence the hours go
through `hoursRuns`; in a row, a cell or a heading through `HoursLabel`, or `HoursOrDash` where a
blank would look like something missing. `test:worked` lists the files that call `useWorked()` and those that
show `WorkdayUnreadNote`, which are the pages that **print** hours: a new one is added there. Cattura is in the first
list alone: it sends the hours of the closed tasks, and prints none.

## The form of an entry

«Giorno» and «Durata (ore)» (1 minute to 12 hours). Of an entry that exists they are sent only when
changed: the day on screen has lost the hour, and the duration is the minutes rounded to two decimals of an hour. Another day is filed at local
noon. A `stop` shows the duration only, a `start` neither, since moving them would change how they pair;
a `stop` whose duration is emptied counts through its pair again, and goes back to its step.
A note of Cattura dated after today holds «Scrivi in archivio»: a day that has not come is not worked. So
does a duration outside the same 1 minute to 12 hours, and a «Quando» after today, on a change or on a new task.

## Known limits

- **Past totals grew with this rule**: an old note with no duration is worth up to a whole day. Before
  2027-01-01 statuses left no record, so those days show only where there is an entry.
- **Deleting an old `start` can raise the hours of its day.** Its `stop` is left with no minutes of its
  own and takes a share. The same for a `stop` more than twelve hours after its `start`.
- **An entry already dated in the future counts as worked on that day**, everywhere but in the sentence of
  Oggi's week. The form and Cattura write none any more; an old one is corrected from its «Giorno».
- **In the review of Cattura a date half typed, or a «-» for a duration, reads as an empty field**: the
  browser gives no value, and the note is written without it. In the deadline of a change an empty field takes the
  deadline away, and the row says «tolta».
- **Correcting «Chiuso il» or «Iniziato il» later does not move the day worked**: that is the day of the
  record, and a correction leaves none. «Era un errore» on the record and a note on the right day do.
- **An entry is filed under the local day of whoever looks, a status under the day it was recorded.** In
  another time zone one evening can count as two days.
- **A Timeline filter can show an old `start` under «Qui non risultano giorni di lavoro.»**: the entry
  is there, the work is on the day of its `stop`.
- **If the settings arrive after the archive, the hours appear a moment later** and the sentence grows by
  a line. Not seen in 80 openings on an idle machine; seen with seven browsers at once. If they never
  answer, the hours stay out and no note says why; only Cattura, which waits for them to send the notes, says so.
- **A mark whose re-read failed twice leaves the button there**: a second press writes a second mark,
  which changes no day and no hour.
- The read-only account reads its hours on the eight-hour day.
- A holiday is a working day ([giorni.md](./giorni.md)), and its hours are split like any other's.
