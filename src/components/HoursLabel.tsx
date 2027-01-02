/**
 * Hours in a row, a cell or a heading: the words of `formatHours`, with the one place where they may
 * break. «circa» can stand on a line of its own, and always does when `stacked`, in the narrow cell of
 * a calendar; the figure never breaks. Draws nothing without hours.
 */
import { formatHours, type Hours } from "../lib/worked";

const HoursLabel = ({ hours, stacked = false }: { hours?: Hours; stacked?: boolean }) => {
  const label = formatHours(hours);
  if (!label) return null;
  const isWorkedOut = label.startsWith("circa ");
  return (
    <>
      {isWorkedOut ? <span className={stacked ? "block" : undefined}>circa </span> : null}
      <span className="whitespace-nowrap">{isWorkedOut ? label.slice(6) : label}</span>
    </>
  );
};

/**
 * The same, where having none is a value to be read and a blank would look like something missing:
 * an em dash, with words for who cannot see it.
 *
 * @param known - `hoursKnown` of `useWorked`: before the settings are read nobody can say there are none.
 */
export const HoursOrDash = ({
  hours,
  known,
  none = "nessuna ora",
}: {
  hours?: Hours;
  known: boolean;
  none?: string;
}) =>
  formatHours(hours) ? (
    <HoursLabel hours={hours} />
  ) : (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{known ? none : "ore non ancora lette"}</span>
    </>
  );

export default HoursLabel;
