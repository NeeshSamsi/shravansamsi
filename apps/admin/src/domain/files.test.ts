import { describe, expect, it } from "vitest"
import { invoice, item, sender } from "../../tests/fixtures"
import { toCsv } from "./csv"
import { pdfFileName } from "./file-names"

const number = { prefix: "SS", fyStart: 2026, seq: 6 }

describe("PDF file name", () => {
  it.each([
    ["Blue Lantern Films Private Limited", "SS-006-26-27 Blue Lantern Films.pdf"],
    ["BLUE LANTERN PVT. LTD.", "SS-006-26-27 BLUE LANTERN.pdf"],
    ["Lake/River: Studio?", "SS-006-26-27 Lake River Studio.pdf"],
    ["", "SS-006-26-27.pdf"],
    ["Limited", "SS-006-26-27 Limited.pdf"],
  ])("%s", (client, name) => expect(pdfFileName(number, client)).toBe(name))
})

describe("CSV", () => {
  it("has a row per item and quotes what needs it", () => {
    const csv = toCsv([
      { ...invoice({ items: [item(1, 'Drums, "live"\nDay 1', 1000), item(2), item(3, "", null)] }), number, sender },
    ])
    expect(csv.startsWith("\ufeffInvoice no.,Date,")).toBe(true)
    expect(csv).toContain('1,"Drums, ""live""\nDay 1",1000,INR,6000,Rupees :- Six Thousand Only,Asha Example')
    expect(csv).toContain("2,Rehearsal 2,5000,INR,6000")
    expect(csv.match(/SS\/006\/26-27/g)).toHaveLength(2)
    expect(csv).toContain("00000000001234")
  })
  it("keeps an invoice that has no items yet", () => {
    expect(toCsv([{ ...invoice({ items: [item(1, "", null)] }), number, sender }]).match(/SS\/006/g)).toHaveLength(1)
  })
})
