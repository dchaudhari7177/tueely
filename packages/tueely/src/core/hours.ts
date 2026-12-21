/**
 * Opening hours. A site writes them in its config, in its own timezone:
 *
 *   hours: {
 *     mon: "closed",
 *     tue: "11:30-14:30, 17:00-22:00",   // two ranges: lunch and dinner
 *     fri: "17:00-01:00",                // past midnight: closes Saturday 1 am
 *     sun: "00:00-24:00",                // all day
 *   }
 *
 * A day that's left out is closed. Everything here is plain functions of the
 * hours, the timezone and the time, so it's the same in the Worker, the
 * browser and tests.
 */
import type { Translate } from "./vocabulary.js";

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

/** The days of the week, Monday first. */
export const WEEKDAYS: readonly Weekday[] = Object.freeze(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);

/** Opening hours as a site writes them in tueely.config.ts. See the top of this file. */
export type OpeningHours = Readonly<Partial<Record<Weekday, string>>>;

export interface TimeRange {
  /** Minutes after midnight when it opens, from 0 to 1439. */
  readonly opens: number;
  /** Minutes after the same midnight when it closes. Above 1440 when it closes after midnight. */
  readonly closes: number;
}

/** Opening hours checked and parsed: every day of the week, each with its ranges in order. */
export type WeeklyHours = Readonly<Record<Weekday, readonly TimeRange[]>>;

/** Whether the business is open at a given moment, and when that changes. */
export interface OpenState {
  readonly open: boolean;
  /** While open: the time it closes, "22:00". null when it doesn't close in the coming week. */
  readonly closesAt: string | null;
  /** While closed: when it next opens. inDays is 0 for today, 1 for tomorrow. null when it never opens. */
  readonly opensAt: { readonly inDays: number; readonly day: Weekday; readonly time: string } | null;
}

/** Opening hours in words, ready to show. */
export interface HoursView {
  /** "Opening hours" */
  readonly title: string;
  /** Right now: "Open now", "until 10:00 p.m.". */
  readonly status: HoursStatus;
  /** One row per day, Monday first. */
  readonly week: readonly DayView[];
}

/** One day of the week in words. */
export interface DayView {
  readonly day: Weekday;
  /** "Tuesday" */
  readonly name: string;
  /** The day on one line: "11:30 a.m. – 2:30 p.m., 5:00 p.m. – 10:00 p.m.", "Closed", "Open 24 hours". */
  readonly hours: string;
  /** The same, one opening per line, for narrow spaces: ["11:30 a.m. – 2:30 p.m.", "5:00 p.m. – 10:00 p.m."]. */
  readonly lines: readonly string[];
  readonly isToday: boolean;
}

export interface HoursStatus {
  readonly open: boolean;
  /** "Open now" or "Closed now" */
  readonly label: string;
  /** "until 10:00 p.m.", "opens tomorrow at 11:00 a.m.", or null when there's nothing to add. */
  readonly detail: string | null;
}

const DAY = 24 * 60;
const TIME = /^(\d{1,2}):(\d{2})$/;

/**
 * Checks opening hours and turns them into minutes. Throws a plain
 * explanation for anything it can't read, so a typo in a config fails the
 * build instead of showing wrong hours.
 */
export function parseOpeningHours(hours: OpeningHours): WeeklyHours {
  for (const key of Object.keys(hours)) {
    if (!(WEEKDAYS as readonly string[]).includes(key)) {
      throw new Error(`Opening hours use the days ${WEEKDAYS.join(", ")}, not "${key}".`);
    }
  }
  const week = {} as Record<Weekday, readonly TimeRange[]>;
  for (const day of WEEKDAYS) {
    const value = hours[day] ?? "closed";
    const text = value.trim();
    if (text === "" || text.toLowerCase() === "closed") {
      week[day] = Object.freeze([]);
      continue;
    }
    const ranges = text
      .split(",")
      .map((part) => {
        const ends = part.split("-").map((end) => end.trim());
        if (ends.length !== 2) throw invalid(day, value);
        const opens = minutesOf(ends[0] ?? "", false, day, value);
        let closes = minutesOf(ends[1] ?? "", true, day, value);
        if (closes === opens) {
          throw invalid(day, value, 'A range can\'t open and close at the same time. For all day, write "00:00-24:00".');
        }
        if (closes < opens) closes += DAY; // runs past midnight
        return Object.freeze({ opens, closes });
      })
      .sort((a, b) => a.opens - b.opens);
    ranges.forEach((range, i) => {
      const before = ranges[i - 1];
      if (before && range.opens < before.closes) throw invalid(day, value, "Two of its ranges overlap.");
    });
    week[day] = Object.freeze(ranges);
  }
  return Object.freeze(week);
}

/** Open or closed at `now`, in the business's timezone, and when that next changes. */
export function openStateAt(week: WeeklyHours, timeZone: string, now: Date): OpenState {
  const today = localTime(now, timeZone);

  // Every range from yesterday to a week from today, in minutes from the
  // start of today. Yesterday counts because its last range may run past
  // midnight into today.
  const spans: Array<[number, number]> = [];
  for (let offset = -1; offset <= 7; offset++) {
    for (const range of week[weekdayAt(today.day + offset)]) {
      spans.push([offset * DAY + range.opens, offset * DAY + range.closes]);
    }
  }
  spans.sort((a, b) => a[0] - b[0]);

  // Ranges that touch are one opening: Friday "17:00-24:00" and Saturday "00:00-02:00".
  const merged: Array<[number, number]> = [];
  for (const [start, end] of spans) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }

  const current = merged.find(([start, end]) => start <= today.minutes && today.minutes < end);
  if (current) {
    // Ranges were only collected up to a week ahead, so an opening that
    // reaches the end of them may go on longer: call it "doesn't close".
    return { open: true, closesAt: current[1] >= 8 * DAY ? null : clock(current[1]), opensAt: null };
  }
  const next = merged.find(([start]) => start > today.minutes);
  if (!next) return { open: false, closesAt: null, opensAt: null };
  const inDays = Math.floor(next[0] / DAY);
  return { open: false, closesAt: null, opensAt: { inDays, day: weekdayAt(today.day + inDays), time: clock(next[0]) } };
}

/**
 * Opening hours in the site's words and locale, as `now` sees them. The
 * Worker builds this for each request, so the page shows the status at the
 * moment it was served.
 */
export function describeHours(
  week: WeeklyHours,
  { timeZone, locale, t, now }: { timeZone: string; locale: string; t: Translate; now: Date },
): HoursView {
  const status = openStateAt(week, timeZone, now);
  const today = WEEKDAYS[localTime(now, timeZone).day];
  const time = (value: string) => formatTime(value, locale);

  let detail: string | null = null;
  if (status.open && status.closesAt) detail = t("core.until", { time: time(status.closesAt) });
  if (!status.open && status.opensAt) {
    const { inDays, day, time: opens } = status.opensAt;
    if (inDays === 0) detail = t("core.opensToday", { time: time(opens) });
    else if (inDays === 1) detail = t("core.opensTomorrow", { time: time(opens) });
    else detail = t("core.opensOn", { day: weekdayName(day, locale), time: time(opens) });
  }

  return {
    title: t("core.hours"),
    status: { open: status.open, label: t(status.open ? "core.openNow" : "core.closedNow"), detail },
    week: WEEKDAYS.map((day) => {
      const lines = describeDay(week[day], locale, t);
      return { day, name: weekdayName(day, locale), hours: lines.join(", "), lines, isToday: day === today };
    }),
  };
}

/** "22:00" in the locale's own style: "10:00 p.m." in en-CA, "22:00" in fr-CA. */
export function formatTime(time: string, locale: string): string {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return dateFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(
    new Date(Date.UTC(2024, 0, 1, hours, minutes)),
  );
}

/** The day's full name in the locale: weekdayName("tue", "en-CA") gives "Tuesday". */
export function weekdayName(day: Weekday, locale: string): string {
  // 1 January 2024 was a Monday.
  return dateFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + WEEKDAYS.indexOf(day))));
}

function describeDay(ranges: readonly TimeRange[], locale: string, t: Translate): string[] {
  if (ranges.length === 0) return [t("core.closed")];
  if (ranges.length === 1 && ranges[0]?.opens === 0 && ranges[0].closes === DAY) return [t("core.openAllDay")];
  return ranges.map((range) => `${formatTime(clock(range.opens), locale)} – ${formatTime(clock(range.closes), locale)}`);
}

/** The day of the week and minutes after midnight at `now`, in the timezone. */
function localTime(now: Date, timeZone: string): { day: number; minutes: number } {
  const parts = dateFormat("en-US", { timeZone, weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(part("weekday"));
  // Some engines write midnight as "24" even with hourCycle h23.
  return { day: Math.max(day, 0), minutes: (Number(part("hour")) % 24) * 60 + Number(part("minute")) };
}

// Formatters are slow to create and a Worker serves many requests, so each
// locale and set of options gets one, kept for the life of the Worker.
const formatters = new Map<string, Intl.DateTimeFormat>();

function dateFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale} ${JSON.stringify(options)}`;
  let format = formatters.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, format);
  }
  return format;
}

function weekdayAt(index: number): Weekday {
  return WEEKDAYS[((index % 7) + 7) % 7] as Weekday;
}

/** Minutes after a midnight as "HH:MM", wrapping past midnight: 1560 gives "02:00". */
function clock(minutes: number): string {
  const inDay = ((minutes % DAY) + DAY) % DAY;
  return `${String(Math.floor(inDay / 60)).padStart(2, "0")}:${String(inDay % 60).padStart(2, "0")}`;
}

function minutesOf(text: string, isClosing: boolean, day: Weekday, value: string): number {
  const match = TIME.exec(text);
  const hours = Number(match?.[1]);
  const minutes = Number(match?.[2]);
  const valid = match && minutes <= 59 && (hours <= 23 || (hours === 24 && minutes === 0 && isClosing));
  if (!valid) throw invalid(day, value);
  return hours * 60 + minutes;
}

function invalid(day: Weekday, value: string, why = ""): Error {
  return new Error(
    `Opening hours for "${day}" must look like "11:00-22:00", "11:30-14:30, 17:00-22:00" or "closed", not ${JSON.stringify(value)}.${why ? ` ${why}` : ""}`,
  );
}
