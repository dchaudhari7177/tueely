import { describe, expect, it } from "vitest";
import { describeHours, formatTime, openStateAt, parseOpeningHours, weekdayName, type WeeklyHours } from "./hours.js";
import { createTranslator } from "./vocabulary.js";

// A restaurant in Toronto: lunch and dinner on weekdays, late on Friday and
// Saturday, closed Mondays. Toronto is UTC-5 in winter and UTC-4 in summer.
const week = parseOpeningHours({
  mon: "closed",
  tue: "11:30-14:30, 17:00-22:00",
  wed: "11:30-14:30, 17:00-22:00",
  thu: "11:30-14:30, 17:00-22:00",
  fri: "11:30-14:30, 17:00-01:00",
  sat: "12:00-01:00",
  sun: "12:00-21:00",
});
const ZONE = "America/Toronto";

// 21 December 2026 is a Monday.
const at = (localTime: string) => new Date(localTime);

describe("parseOpeningHours", () => {
  it("turns each day into ranges in minutes, closed days into none", () => {
    expect(week.mon).toEqual([]);
    expect(week.tue).toEqual([
      { opens: 690, closes: 870 },
      { opens: 1020, closes: 1320 },
    ]);
  });

  it("treats a day left out as closed", () => {
    expect(parseOpeningHours({ tue: "09:00-17:00" }).wed).toEqual([]);
  });

  it("counts a range that ends after midnight past the end of the day", () => {
    expect(week.fri[1]).toEqual({ opens: 1020, closes: 1500 });
  });

  it("reads 00:00-24:00 as all day", () => {
    expect(parseOpeningHours({ sun: "00:00-24:00" }).sun).toEqual([{ opens: 0, closes: 1440 }]);
  });

  it("puts ranges in order and accepts any spacing and 'Closed'", () => {
    const hours = parseOpeningHours({ tue: " 17:00 - 22:00 ,11:30-14:30", wed: "Closed", thu: "" });
    expect(hours.tue.map((range) => range.opens)).toEqual([690, 1020]);
    expect(hours.wed).toEqual([]);
    expect(hours.thu).toEqual([]);
  });

  it.each([
    ["11-22"],
    ["11:00 to 22:00"],
    ["25:00-26:00"],
    ["11:60-12:00"],
    ["24:00-02:00"],
    ["9:00-"],
  ])("explains what it can't read: %s", (value) => {
    expect(() => parseOpeningHours({ tue: value })).toThrow(`Opening hours for "tue" must look like "11:00-22:00"`);
  });

  it("refuses a range that opens and closes at the same time", () => {
    expect(() => parseOpeningHours({ tue: "11:00-11:00" })).toThrow('For all day, write "00:00-24:00".');
  });

  it("refuses ranges that overlap", () => {
    expect(() => parseOpeningHours({ tue: "11:00-15:00, 14:00-22:00" })).toThrow("Two of its ranges overlap.");
  });

  it("refuses a day it doesn't know", () => {
    expect(() => parseOpeningHours({ monday: "09:00-17:00" } as never)).toThrow('not "monday"');
  });
});

describe("openStateAt", () => {
  it("is open during a range, until it closes", () => {
    expect(openStateAt(week, ZONE, at("2026-12-22T12:00:00-05:00"))).toEqual({ open: true, closesAt: "14:30", opensAt: null });
  });

  it("opens at the first minute and closes at the last", () => {
    expect(openStateAt(week, ZONE, at("2026-12-22T11:30:00-05:00")).open).toBe(true);
    expect(openStateAt(week, ZONE, at("2026-12-22T14:30:00-05:00")).open).toBe(false);
  });

  it("knows when it opens again later today", () => {
    expect(openStateAt(week, ZONE, at("2026-12-22T15:00:00-05:00"))).toEqual({
      open: false,
      closesAt: null,
      opensAt: { inDays: 0, day: "tue", time: "17:00" },
    });
  });

  it("knows when it opens tomorrow", () => {
    expect(openStateAt(week, ZONE, at("2026-12-22T23:00:00-05:00")).opensAt).toEqual({ inDays: 1, day: "wed", time: "11:30" });
  });

  it("skips closed days", () => {
    // Sunday evening: Monday is closed, so the next opening is Tuesday.
    expect(openStateAt(week, ZONE, at("2026-12-27T22:00:00-05:00")).opensAt).toEqual({ inDays: 2, day: "tue", time: "11:30" });
  });

  it("stays open after midnight when the night before runs late", () => {
    // Saturday 00:30 is still Friday night.
    expect(openStateAt(week, ZONE, at("2026-12-26T00:30:00-05:00"))).toEqual({ open: true, closesAt: "01:00", opensAt: null });
    expect(openStateAt(week, ZONE, at("2026-12-26T01:30:00-05:00")).opensAt).toEqual({ inDays: 0, day: "sat", time: "12:00" });
  });

  it("uses the business's timezone, daylight saving included", () => {
    // 11:45 on a Tuesday in July in Toronto (UTC-4): open for lunch.
    expect(openStateAt(week, ZONE, at("2026-07-14T11:45:00-04:00")).open).toBe(true);
    // The same moment in Vancouver is 08:45: not open yet.
    expect(openStateAt(week, "America/Vancouver", at("2026-07-14T11:45:00-04:00")).open).toBe(false);
  });

  it("joins ranges that meet at midnight into one opening", () => {
    const allWeekend = parseOpeningHours({ sat: "00:00-24:00", sun: "00:00-24:00" });
    expect(openStateAt(allWeekend, ZONE, at("2026-12-26T12:00:00-05:00"))).toEqual({ open: true, closesAt: "00:00", opensAt: null });
  });

  it("handles always open and never open", () => {
    const allDay = "00:00-24:00";
    const always = parseOpeningHours({ mon: allDay, tue: allDay, wed: allDay, thu: allDay, fri: allDay, sat: allDay, sun: allDay });
    expect(openStateAt(always, ZONE, at("2026-12-22T03:00:00-05:00"))).toEqual({ open: true, closesAt: null, opensAt: null });
    const never: WeeklyHours = parseOpeningHours({});
    expect(openStateAt(never, ZONE, at("2026-12-22T03:00:00-05:00"))).toEqual({ open: false, closesAt: null, opensAt: null });
  });
});

describe("describeHours", () => {
  const t = createTranslator({
    "core.hours": "Opening hours",
    "core.openNow": "Open now",
    "core.closedNow": "Closed now",
    "core.until": "until {time}",
    "core.opensToday": "opens today at {time}",
    "core.opensTomorrow": "opens tomorrow at {time}",
    "core.opensOn": "opens {day} at {time}",
    "core.closed": "Closed",
    "core.openAllDay": "Open 24 hours",
  });
  const describe_ = (now: string, locale = "en-CA") => describeHours(week, { timeZone: ZONE, locale, t, now: at(now) });

  it("says whether it's open now and until when", () => {
    expect(describe_("2026-12-22T12:00:00-05:00").status).toEqual({ open: true, label: "Open now", detail: "until 2:30 p.m." });
  });

  it("says when it opens next: today, tomorrow or on a named day", () => {
    expect(describe_("2026-12-22T15:00:00-05:00").status.detail).toBe("opens today at 5:00 p.m.");
    expect(describe_("2026-12-21T10:00:00-05:00").status.detail).toBe("opens tomorrow at 11:30 a.m.");
    expect(describe_("2026-12-27T22:00:00-05:00").status).toEqual({ open: false, label: "Closed now", detail: "opens Tuesday at 11:30 a.m." });
  });

  it("lists the week from Monday, marking today", () => {
    const { title, week: days } = describe_("2026-12-22T12:00:00-05:00");
    expect(title).toBe("Opening hours");
    expect(days.map((day) => day.name)).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
    expect(days[0]).toEqual({ day: "mon", name: "Monday", hours: "Closed", lines: ["Closed"], isToday: false });
    expect(days[1]).toEqual({
      day: "tue",
      name: "Tuesday",
      hours: "11:30 a.m. – 2:30 p.m., 5:00 p.m. – 10:00 p.m.",
      lines: ["11:30 a.m. – 2:30 p.m.", "5:00 p.m. – 10:00 p.m."],
      isToday: true,
    });
    expect(days[4]?.hours).toBe("11:30 a.m. – 2:30 p.m., 5:00 p.m. – 1:00 a.m.");
  });

  it("writes all-day opening in words", () => {
    const hours = parseOpeningHours({ sun: "00:00-24:00" });
    const view = describeHours(hours, { timeZone: ZONE, locale: "en-CA", t, now: at("2026-12-22T12:00:00-05:00") });
    expect(view.week[6]?.hours).toBe("Open 24 hours");
    expect(view.week[6]?.lines).toEqual(["Open 24 hours"]);
  });

  it("uses the locale's own way of writing times and days", () => {
    expect(formatTime("22:00", "fr-CA")).toBe("22 h 00");
    expect(weekdayName("tue", "fr-CA")).toBe("mardi");
    expect(describe_("2026-12-22T12:00:00-05:00", "en-GB").status.detail).toBe("until 14:30");
  });
});
