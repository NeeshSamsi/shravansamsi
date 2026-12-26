import { describe, expect, it } from "vitest"
import { invoice, item, sender } from "../../tests/fixtures"
import { editorBlocks, layoutInvoice, type Shape, splitItems } from "./layout"

const number = { prefix: "SS", fyStart: 2026, seq: 7 }
const many = (count: number) => ({
  ...invoice({ items: Array.from({ length: count }, (_, i) => item(i + 1)) }),
  number,
})
const texts = (shapes: Shape[]) => shapes.flatMap((shape) => (shape.kind === "text" ? [shape.text] : []))

describe("splitItems", () => {
  it.each([1, 9, 10, 13, 30, 80])("puts %i items on the same pages as the PDF", (count) => {
    const split = splitItems(many(count), sender)
    const pages = layoutInvoice(many(count), sender)
    expect(split).toHaveLength(pages.length)
    expect(split.reduce((a, b) => a + b, 0)).toBe(count)
    pages.forEach((page, i) => {
      expect(texts(page.shapes).filter((t) => t.startsWith("Rehearsal"))).toHaveLength(split[i] ?? -1)
    })
  })

  it("has one page without items", () => {
    expect(splitItems({ ...invoice({ items: [] }), number }, sender)).toEqual([0])
  })
})

describe("editorBlocks", () => {
  it("draws the same shapes as the PDF, in the same places", () => {
    const [page] = layoutInvoice(many(1), sender)
    const blocks = editorBlocks(many(1), sender)
    const drawn = page?.shapes.map((shape) => JSON.stringify(shape)) ?? []
    for (const shape of [...blocks.top.shapes, ...blocks.end.shapes]) expect(drawn).toContain(JSON.stringify(shape))
    expect(texts(blocks.top.shapes)).toContain("ASHA EXAMPLE")
    expect(texts(blocks.end.shapes)).toEqual(expect.arrayContaining(["TOTAL:", "BANK DETAILS", "E. & O.E."]))
  })

  it("leaves out what is typed in the editor", () => {
    const blocks = editorBlocks(many(1), sender)
    const all = [...blocks.top.shapes, ...blocks.table.shapes, ...blocks.end.shapes]
    expect(texts(all).join(" ")).not.toMatch(/BLUE LANTERN|Rehearsal|23rd/)
  })

  it("makes room above the total when there is a SWIFT code", () => {
    const rupees = editorBlocks(many(1), sender).end
    const dollars = editorBlocks({ ...many(1), currency: "USD" }, sender).end
    expect(dollars.y).toBeLessThan(rupees.y)
    expect(dollars.y + dollars.height).toBe(842)
  })

  it("has the parts of later pages", () => {
    const blocks = editorBlocks(many(13), sender)
    expect(texts(blocks.later(2, 2).shapes)).toEqual(expect.arrayContaining(["INVOICE", "SS/007/26-27", "2 of 2"]))
    expect(texts(blocks.continued(1, 2).shapes)).toEqual(expect.arrayContaining(["Continued on page 2", "Page 1 of 2"]))
  })
})
