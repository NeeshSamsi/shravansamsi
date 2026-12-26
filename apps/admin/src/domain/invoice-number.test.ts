import { describe, expect, it } from "vitest"
import {
  financialYearCode,
  financialYearLabel,
  financialYearOf,
  financialYearRange,
  formatNumber,
  formatSeries,
  newestInvoice,
  nextSeq,
  renumber,
} from "./invoice-number"

const n = (fyStart: number, seq: number) => ({ fyStart, seq })

describe("financial year", () => {
  it("starts on 1st April", () => {
    expect(financialYearOf("2027-03-31")).toBe(2026)
    expect(financialYearOf("2027-04-01")).toBe(2027)
    expect(financialYearOf("2028-02-29")).toBe(2027)
  })
  it("is written two ways", () => {
    expect(financialYearCode(2026)).toBe("26-27")
    expect(financialYearCode(2099)).toBe("99-00")
    expect(financialYearLabel(2026)).toBe("2026–27")
    expect(financialYearRange(2026)).toEqual({ first: "2026-04-01", last: "2027-03-31" })
  })
})

describe("numbers", () => {
  it("formats", () => {
    expect(formatNumber({ prefix: "SS", fyStart: 2026, seq: 1 })).toBe("SS/001/26-27")
    expect(formatNumber({ prefix: "SS", fyStart: 2026, seq: 1000 })).toBe("SS/1000/26-27")
    expect(formatSeries({ prefix: "SS", fyStart: 2026 })).toBe("SS/26-27")
  })
  it("starts at 1 and starts again each year", () => {
    expect(nextSeq([], 2026)).toBe(1)
    expect(nextSeq([n(2026, 1), n(2026, 6)], 2026)).toBe(7)
    expect(nextSeq([n(2026, 6)], 2027)).toBe(1)
  })
  it("reuses the number of a deleted newest invoice", () => {
    expect(nextSeq([n(2026, 1), n(2026, 2)].slice(0, 1), 2026)).toBe(2)
  })
  it("finds the newest across years", () => {
    expect(newestInvoice([])).toBeNull()
    expect(newestInvoice([n(2026, 6), n(2027, 1), n(2026, 7)])).toEqual(n(2027, 1))
  })
})

describe("changing the date", () => {
  it("keeps the number within the year", () => {
    expect(renumber(n(2026, 3), "2026-05-01", [n(2026, 4)])).toMatchObject({ ok: true, changed: false, seq: 3 })
  })
  it("moves the last invoice back across 1st April", () => {
    expect(renumber(n(2027, 1), "2027-03-31", [n(2026, 6)])).toEqual({ ok: true, changed: true, fyStart: 2026, seq: 7 })
  })
  it("moves it forward too", () => {
    expect(renumber(n(2026, 7), "2027-04-02", [n(2026, 6), n(2027, 2)])).toEqual({
      ok: true,
      changed: true,
      fyStart: 2027,
      seq: 3,
    })
  })
  it("refuses when it would leave a gap", () => {
    expect(renumber(n(2026, 3), "2027-04-02", [n(2026, 4)])).toEqual({ ok: false })
  })
})
