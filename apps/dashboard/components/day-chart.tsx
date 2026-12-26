import type { DayUsage } from "@parda/database";

const formatDay = (day: Date) => day.toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Rounds up to 1, 2 or 5 with zeros, so the scale is easy to read. */
export function getScale(max: number): number {
  const size = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  return [1, 2, 5, 10].map((step) => step * size).find((step) => step >= max)!;
}

/** One bar for each day. Shows the numbers of a day when you point at it. */
export function DayChart({ days }: { days: DayUsage[] }) {
  const scale = getScale(Math.max(...days.map(({ requests }) => requests)));
  const labelEvery = Math.ceil(days.length / 7);

  return (
    <div className="chart">
      <span className="chart-scale" aria-hidden="true">
        {scale.toLocaleString("en-IN")}
      </span>
      <ol className="bars">
        {days.map(({ day, requests, hidden }, i) => {
          const label = `${formatDay(day)}: ${requests} requests, ${hidden} hidden`;
          // Counted from today, so today always has a label.
          const hasLabel = (days.length - 1 - i) % labelEvery === 0;
          return (
            <li key={day.getTime()} data-label={label} aria-label={label}>
              <span className="bar" style={{ height: `${(requests / scale) * 100}%` }} />
              {hasLabel && <span className="bar-day">{formatDay(day)}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
