import { afterEach, describe, expect, it, vi } from "vitest";

import {
  addDays,
  daysBetween,
  formatCivilDate,
  formatCivilDayMonth,
  formatCivilLongDate,
  formatYearMonth,
  lastClosedWeekStart,
  todayInRecife,
} from "./civil-date";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("formatCivilDate", () => {
  it("keeps the calendar day in a time zone west of UTC", () => {
    vi.stubEnv("TZ", "Pacific/Honolulu");

    expect(formatCivilDate("2026-10-24")).toBe("24/10/2026");
    expect(formatCivilDate("2027-01-01")).toBe("01/01/2027");
  });

  it("rejects values that are not civil dates", () => {
    expect(() => formatCivilDate("2026-10-24T00:00:00")).toThrow(TypeError);
    expect(() => formatCivilDate("2026-02-30")).toThrow(RangeError);
  });
});

describe("formatCivilDayMonth", () => {
  it("keeps the calendar day, without the year", () => {
    vi.stubEnv("TZ", "Pacific/Honolulu");

    expect(formatCivilDayMonth("2026-12-07")).toBe("07/12");
    expect(() => formatCivilDayMonth("2026-02-30")).toThrow(RangeError);
  });
});

describe("formatYearMonth", () => {
  it("formats each calendar month with the Brazilian Portuguese abbreviation", () => {
    vi.stubEnv("TZ", "Pacific/Honolulu");

    const months = Array.from({ length: 12 }, (_, index) =>
      formatYearMonth(`2026-${String(index + 1).padStart(2, "0")}`),
    );
    expect(months).toEqual([
      "jan/2026",
      "fev/2026",
      "mar/2026",
      "abr/2026",
      "mai/2026",
      "jun/2026",
      "jul/2026",
      "ago/2026",
      "set/2026",
      "out/2026",
      "nov/2026",
      "dez/2026",
    ]);
    expect(formatYearMonth("2027-01")).toBe("jan/2027");
  });
});

describe("addDays", () => {
  it("moves whole weeks across month and year boundaries", () => {
    expect(addDays("2026-12-07", -7)).toBe("2026-11-30");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2026-11-23", 6)).toBe("2026-11-29");
  });

  it("does not depend on the browser time zone", () => {
    vi.stubEnv("TZ", "Pacific/Honolulu");

    expect(addDays("2026-11-01", 1)).toBe("2026-11-02");
  });
});

describe("daysBetween", () => {
  it("counts whole calendar days across month and year boundaries", () => {
    expect(daysBetween("2026-11-17", "2026-11-29")).toBe(12);
    expect(daysBetween("2026-12-28", "2027-01-04")).toBe(7);
    expect(daysBetween("2026-12-08", "2026-12-08")).toBe(0);
    expect(daysBetween("2026-12-10", "2026-12-08")).toBe(-2);
  });

  it("does not depend on the browser time zone and rejects invalid dates", () => {
    vi.stubEnv("TZ", "Pacific/Honolulu");

    expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2);
    expect(() => daysBetween("2026-02-30", "2026-03-01")).toThrow(RangeError);
    expect(() => daysBetween("2026-11-01", "2026-11-01T00:00:00")).toThrow(
      TypeError,
    );
  });
});

describe("lastClosedWeekStart", () => {
  it("keeps Sunday night in Recife inside the open week", () => {
    // 2026-11-29 22:00 in Recife (UTC−03:00) is 2026-11-30 01:00 UTC.
    expect(lastClosedWeekStart(Date.UTC(2026, 10, 30, 1, 0))).toBe(
      "2026-11-16",
    );
    // 23:59:59.999 on Sunday in Recife.
    expect(lastClosedWeekStart(Date.UTC(2026, 10, 30, 2, 59, 59, 999))).toBe(
      "2026-11-16",
    );
  });

  it("closes the week at Monday midnight in Recife", () => {
    expect(lastClosedWeekStart(Date.UTC(2026, 10, 30, 3, 0))).toBe(
      "2026-11-23",
    );
  });

  it("returns the Monday of the previous week from mid-week", () => {
    // Wednesday 2026-12-02 12:00 in Recife.
    expect(lastClosedWeekStart(Date.UTC(2026, 11, 2, 15, 0))).toBe(
      "2026-11-23",
    );
  });
});

describe("todayInRecife", () => {
  it("returns the calendar day in Recife, three hours behind UTC", () => {
    expect(todayInRecife(Date.UTC(2026, 10, 30, 2, 59))).toBe("2026-11-29");
    expect(todayInRecife(Date.UTC(2026, 10, 30, 3, 0))).toBe("2026-11-30");
  });
});

describe("daysBetween", () => {
  it("counts whole calendar days across a leap year", () => {
    expect(daysBetween("2026-03-05", "2028-03-04")).toBe(730);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  });

  it("is zero for the same day and negative when the end comes first", () => {
    expect(daysBetween("2026-03-05", "2026-03-05")).toBe(0);
    expect(daysBetween("2026-03-05", "2026-01-01")).toBe(-63);
  });

  it("does not depend on the browser time zone", () => {
    vi.stubEnv("TZ", "Pacific/Honolulu");
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
  });

  it("rejects values that are not civil dates", () => {
    expect(() => daysBetween("05/03/2026", "2026-03-09")).toThrow(TypeError);
    expect(() => daysBetween("2026-02-30", "2026-03-09")).toThrow(RangeError);
  });
});

describe("formatCivilLongDate", () => {
  it("names the weekday, the day and the month in Brazilian Portuguese", () => {
    expect(formatCivilLongDate("2026-12-07")).toBe("Segunda, 7 de dezembro");
    expect(formatCivilLongDate("2026-12-08")).toBe("Terça, 8 de dezembro");
    expect(formatCivilLongDate("2026-12-09")).toBe("Quarta, 9 de dezembro");
    expect(formatCivilLongDate("2026-12-10")).toBe("Quinta, 10 de dezembro");
    expect(formatCivilLongDate("2026-12-11")).toBe("Sexta, 11 de dezembro");
    expect(formatCivilLongDate("2026-12-12")).toBe("Sábado, 12 de dezembro");
    expect(formatCivilLongDate("2026-12-13")).toBe("Domingo, 13 de dezembro");
    expect(formatCivilLongDate("2027-03-01")).toBe("Segunda, 1 de março");
  });

  it("keeps the calendar day in a time zone west of UTC", () => {
    vi.stubEnv("TZ", "Pacific/Honolulu");

    expect(formatCivilLongDate("2026-01-01")).toBe("Quinta, 1 de janeiro");
  });
});
