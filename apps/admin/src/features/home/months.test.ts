import { describe, expect, it } from "vitest"
import { groupByMonth, itemSummary } from "./months"

const made = (date: string, seq: number, prefix = "SS") => ({
  date,
  number: { prefix, fyStart: date < "2027-04-01" ? 2026 : 2027, seq },
})
const months = (list: ReturnType<typeof groupByMonth>) =>
  list.map((m) => [m.name, m.series, m.isNow, m.startsYear, m.invoices.map((i) => i.number.seq)])

describe("groupByMonth", () => {
  it("has this month even without invoices", () => {
    expect(months(groupByMonth([], "2026-12-25", "SS"))).toEqual([["December 2026", "SS/26-27", true, false, []]])
  })

  it("keeps the order inside a month and puts the newest month first", () => {
    const list = [made("2026-12-23", 6), made("2026-12-12", 5), made("2026-10-18", 2)]
    expect(months(groupByMonth(list, "2026-12-25", "SS"))).toEqual([
      ["December 2026", "SS/26-27", true, false, [6, 5]],
      ["October 2026", "SS/26-27", false, false, [2]],
    ])
  })

  it("marks where a financial year ends", () => {
    const list = [made("2027-04-06", 1), made("2026-12-23", 6)]
    expect(months(groupByMonth(list, "2027-04-06", "SS"))).toEqual([
      ["April 2027", "SS/27-28", true, false, [1]],
      ["December 2026", "SS/26-27", false, true, [6]],
    ])
  })

  it("puts this month between later and earlier ones", () => {
    const list = [made("2027-01-10", 7), made("2026-11-09", 3)]
    expect(groupByMonth(list, "2026-12-25", "SS").map((m) => m.name)).toEqual([
      "January 2027",
      "December 2026",
      "November 2026",
    ])
  })

  it("names every prefix used in a month", () => {
    const [december] = groupByMonth([made("2026-12-02", 1, "AB")], "2026-12-25", "SS")
    expect(december?.series).toBe("SS/26-27, AB/26-27")
  })
})

describe("itemSummary", () => {
  const work = (...texts: string[]) => texts.map((text, i) => ({ id: String(i), work: text, amount: 1 }))
  it.each([
    [work("Studio rental"), "Studio rental"],
    [work("Rehearsal\n8th December"), "Rehearsal"],
    [work("Rehearsal", "Recording"), "Rehearsal and 1 more"],
    [work("Rehearsal", "Recording", "Travel"), "Rehearsal and 2 more"],
    [work(""), ""],
    [work("", "Recording"), "Recording and 1 more"],
  ])("%j", (items, text) => expect(itemSummary(items)).toBe(text))
})
