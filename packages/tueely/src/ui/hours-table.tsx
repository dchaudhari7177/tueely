// The week's opening hours, Monday first, today in bold, each opening on its own line. From getSiteData's hours.
import type { HoursView } from "../core/index.js";

export interface HoursTableProps {
  readonly hours: HoursView;
  readonly className?: string;
}

export function HoursTable({ hours, className }: HoursTableProps) {
  return (
    <table className={`text-sm ${className ?? ""}`}>
      <caption className="sr-only">{hours.title}</caption>
      <tbody>
        {hours.week.map((day) => (
          <tr key={day.day} aria-current={day.isToday ? "date" : undefined}>
            <th scope="row" className={`py-1 pr-6 text-left align-top ${day.isToday ? "font-semibold text-foreground" : "font-normal"}`}>
              {day.name}
            </th>
            <td className={`py-1 ${day.isToday ? "font-semibold text-foreground" : ""}`}>
              {day.lines.map((line, index) => (
                <span key={index} className="block">
                  {line}
                </span>
              ))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
