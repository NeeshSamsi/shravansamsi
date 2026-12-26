import { describe, expect, it } from "vitest"
import { invoice, item, sender } from "../../tests/fixtures"
import type { InvoiceContent, Sender } from "@/domain/types"
import { layoutInvoice, type Page, type Shape } from "./layout"
import { drawable, widthOf, wrap } from "./measure"

const number = { prefix: "SS", fyStart: 2026, seq: 6 }
const lay = (change: Partial<InvoiceContent> = {}, from: Partial<Sender> = {}) =>
  layoutInvoice({ ...invoice(change), number }, { ...sender, ...from })
type Text = Extract<Shape, { kind: "text" }>
const texts = (page: Page) => page.shapes.filter((s): s is Text => s.kind === "text")
const find = (page: Page, text: string) => {
  const found = texts(page).find((t) => t.text === text)
  if (!found) throw new Error(`"${text}" isn't on the page`)
  return found
}
const bar = (page: Page) => page.shapes.find((s) => s.kind === "rect" && s.paint === "accent")
const items = (count: number) => Array.from({ length: count }, (_, i) => item(i + 1))
const right = (t: Text) => t.x + widthOf(t.text, t.font, t.size, t.spacing)

/** Baselines and positions from the final design in Figma. */
describe("one page, against the design", () => {
  const [page] = lay() as [Page]
  it.each([
    ["ASHA EXAMPLE", 16, 38.5],
    ["Sample House,", 48, 75.9],
    ["INVOICE", 48, 154],
    ["TO", 48, 188.1],
    ["INVOICE NO.", 282.5, 188.1],
    ["DATE", 419, 188.1],
    ["BLUE LANTERN FILMS PRIVATE", 48, 224.4],
    ["SS/006/26-27", 282.5, 224.4],
    ["23rd December, 2026", 419, 224.4],
    ["601, Sample Heights, Lake Road,", 48, 262.4],
    ["PARTICULARS", 48, 366.6],
    ["Percussion recording", 48, 402.9],
    ["Rupees :- One Lakh Ten Thousand Only", 60, 559],
    ["BANK DETAILS", 48, 627.6],
    ["Bank:", 48, 651.4],
    ["EXAMPLE BANK LIMITED", 144, 651.4],
    ["IFSC code:", 48, 731.4],
    ["Asha Example", 363, 730.4],
    ["EXAMPLE.COM", 70, 789.5],
  ])("%s", (text, x, baseline) => {
    const t = find(page, text)
    expect(Math.abs(t.x - x)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(t.baseline - baseline)).toBeLessThanOrEqual(0.5)
  })
  it("lines up the right edge", () => {
    for (const text of ["asha@example.com", "AMOUNT", "₹1,10,000/-", "E. & O.E."])
      expect(right(find(page, text))).toBeCloseTo(547, 1)
    expect(right(find(page, "1,10,000/-"))).toBeCloseTo(535, 1)
  })
  it("draws the total bar where the design has it", () => {
    expect(bar(page)).toMatchObject({ x: 48, y: 525, width: 499, height: 52 })
  })
  it("ends the upright lines with the client details", () => {
    const line = page.shapes.find((s) => s.kind === "rect" && s.x === 266)
    expect(line).toMatchObject({ y: 178, height: 142.5 })
  })
})

describe("what is printed", () => {
  it("leaves out an empty GSTIN and PAN, and prints them when filled", () => {
    const client = invoice().client
    const without = texts(lay({ client: { ...client, gstin: "" } })[0]!).map((t) => t.text)
    expect(without.some((t) => t.startsWith("GSTIN") || t.startsWith("PAN No."))).toBe(false)
    const withPan = texts(lay({ client: { ...client, pan: "ABCDE1234F" } })[0]!).map((t) => t.text)
    expect(withPan).toContain("PAN No.: ")
  })
  it("shows SWIFT on dollar and pound invoices only, and moves the total up", () => {
    const [inr] = lay() as [Page]
    const [usd] = lay({ currency: "USD" }) as [Page]
    expect(texts(inr).some((t) => t.text === "SWIFT code:")).toBe(false)
    expect(find(usd, "SWIFT code:").baseline).toBeCloseTo(find(inr, "IFSC code:").baseline, 1)
    expect(bar(usd)).toMatchObject({ y: 505 })
    expect(find(usd, "$110,000")).toBeTruthy()
  })
  it("leaves out empty rows and empty footer links", () => {
    const [page] = lay({ items: [item(1), item(2, "", null)] }, { instagram: "" }) as [Page]
    expect(texts(page).filter((t) => t.text.startsWith("₹") && t.size === 11)).toHaveLength(1)
    expect(page.links.map((l) => l.url)).toEqual([
      "tel:+919000000000",
      "mailto:asha@example.com",
      "https://example.com",
      "https://www.youtube.com/@ashaexample",
    ])
  })
  it("shows zero without words", () => {
    const [page] = lay({ items: [item(1, "", null)] }) as [Page]
    expect(find(page, "0/-")).toBeTruthy()
    expect(texts(page).some((t) => t.text.startsWith("Rupees"))).toBe(false)
  })
  it("survives emoji and scripts the fonts don't have", () => {
    const [page] = lay({ client: { ...invoice().client, name: "राग Studio 🥁" } }) as [Page]
    expect(find(page, "Studio")).toBeTruthy()
  })
})

describe("large totals", () => {
  it.each([[127550500], [999999999], [777777777]])("%d keeps the words on two lines", (amount) => {
    for (const currency of ["INR", "USD", "GBP"] as const) {
      const [page] = lay({ currency, items: [item(1, "Tour", amount)] }) as [Page]
      const words = texts(page).filter((t) => t.font === "montserrat-600" && t.size === 11)
      const digits = texts(page)
        .filter((t) => t.font === "darker-900" && t.paint === "dark")
        .at(-1)!
      expect(digits.size).toBeGreaterThanOrEqual(20)
      const total = find(page, "TOTAL:")
      for (const line of words) expect(right(line)).toBeLessThan(total.x - 8)
      if (digits.size > 20) expect(words.length).toBeLessThanOrEqual(2)
    }
  })
})

/** Nothing outside the frame, and no text on top of other text. */
function expectTidy(pages: Page[]) {
  for (const page of pages) {
    const all = texts(page).map((t) => ({
      t,
      left: t.x,
      right: right(t),
      top: t.baseline - t.size * 0.7,
      bottom: t.baseline,
    }))
    for (const a of all) {
      expect(a.right, a.t.text).toBeLessThanOrEqual(547.5)
      expect(a.bottom, a.t.text).toBeLessThanOrEqual(810)
    }
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1)) {
        const overlap =
          a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
        expect(overlap, `"${a.t.text}" over "${b.t.text}"`).toBe(false)
      }
    const total = bar(page)
    if (total?.kind !== "rect") continue
    const lastItem = Math.max(
      ...texts(page)
        .filter((t) => t.size === 11 && t.baseline < total.y)
        .map((t) => t.baseline),
    )
    expect(total.y - lastItem).toBeGreaterThan(8)
  }
}

describe("page breaks", () => {
  it.each([1, 2, 5, 6, 9, 10, 11, 13, 25, 30, 80])("%d items", (count) => {
    const pages = lay({ items: items(count) })
    expectTidy(pages)
    const seen = pages.flatMap((p) =>
      texts(p)
        .filter((t) => t.text.startsWith("Rehearsal "))
        .map((t) => t.text),
    )
    expect(seen).toEqual(items(count).map((i) => i.work))
    expect(pages.filter((p) => bar(p))).toEqual([pages.at(-1)])
    expect(texts(pages.at(-1)!).some((t) => t.text.startsWith("Rehearsal "))).toBe(true)
    if (pages.length > 1) {
      expect(find(pages[0]!, "Continued on page 2")).toBeTruthy()
      expect(find(pages[1]!, `2 of ${pages.length}`)).toBeTruthy()
    }
  })
  it("takes the longest details allowed", () => {
    const client = {
      ...invoice().client,
      name: "W".repeat(100),
      address: Array.from({ length: 6 }, () => "Long address line with many words in it").join("\n"),
      pan: "ABCDE1234F",
    }
    const long = item(1, "Percussion for a very long film score ".repeat(8).slice(0, 300), 999999999)
    for (const currency of ["INR", "USD"] as const)
      for (const rows of [[long], [long, { ...long, id: "2" }, { ...long, id: "3" }]]) {
        const pages = lay({ client, currency, items: rows })
        expectTidy(pages)
        expect(pages.filter((p) => bar(p))).toHaveLength(1)
      }
  })
})

describe("measuring", () => {
  it("keeps typed line breaks and splits words that are too long", () => {
    expect(wrap("one\ntwo", "montserrat-400", 11, 200)).toEqual(["one", "two"])
    const lines = wrap("x".repeat(80), "montserrat-400", 11, 100)
    expect(lines.length).toBeGreaterThan(2)
    for (const line of lines) expect(widthOf(line, "montserrat-400", 11)).toBeLessThanOrEqual(100)
  })
  it("knows ₹ is missing from Darker Grotesque", () => {
    expect(drawable("₹5", "darker-900")).toBe("5")
    expect(drawable("$£5", "darker-900")).toBe("$£5")
  })
})
