import { describe, expect, it } from "vitest"
import { formatDate, formatDayAndMonth, formatMonth, ordinal, parts, today } from "./dates"

describe("dates", () => {
  it("writes every day of the month", () => {
    const all = Array.from({ length: 31 }, (_, i) => ordinal(i + 1)).join(" ")
    expect(all).toBe(
      "1st 2nd 3rd 4th 5th 6th 7th 8th 9th 10th 11th 12th 13th 14th 15th 16th 17th 18th 19th 20th " +
        "21st 22nd 23rd 24th 25th 26th 27th 28th 29th 30th 31st",
    )
  })
  it("formats", () => {
    expect(formatDate("2026-12-25")).toBe("25th December, 2026")
    expect(formatDayAndMonth("2027-03-31")).toBe("31st March")
    expect(formatMonth("2027-04-06")).toBe("April 2027")
  })
  it("accepts a leap day and refuses days that don't exist", () => {
    expect(parts("2028-02-29")).toEqual({ year: 2028, month: 2, day: 29 })
    for (const bad of ["2027-02-29", "2027-13-01", "2027-04-31", "25-12-2026", ""]) expect(() => parts(bad)).toThrow()
  })
  it("reads today from the computer's own clock", () => {
    expect(today(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05")
  })
})
