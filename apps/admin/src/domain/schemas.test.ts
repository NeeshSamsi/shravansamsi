import { describe, expect, it } from "vitest"
import { invoice, item, sender } from "../../tests/fixtures"
import { contentSchema, limitLines, saveSchema, settingsSchema } from "./schemas"

const accepts = (change: Parameters<typeof invoice>[0]) => contentSchema.safeParse(invoice(change)).success
const { client } = invoice()

describe("what the server accepts for an invoice", () => {
  it("takes finished and half-finished ones", () => {
    expect(accepts({})).toBe(true)
    expect(accepts({ client: { name: "", address: "", gstin: "27", pan: "" }, items: [] })).toBe(true)
    expect(accepts({ items: [item(1, "", 5), item(2, "Lesson", null)] })).toBe(true)
  })
  it("drops empty rows and tidies codes", () => {
    const data = contentSchema.parse(
      invoice({ items: [item(1), item(2, "", null)], client: { ...client, pan: "abcde 1234f" } }),
    )
    expect(data.items).toHaveLength(1)
    expect(data.client.pan).toBe("ABCDE1234F")
  })
  it.each([
    [{ date: "2026-02-30" }],
    [{ currency: "EUR" as never }],
    [{ client: { ...client, name: "x".repeat(101) } }],
    [{ client: { ...client, address: "x".repeat(301) } }],
    [{ client: { ...client, address: "a\nb\nc\nd\ne\nf\ng" } }],
    [{ items: [item(1, "x".repeat(301))] }],
    [{ items: [item(1, "Lesson", -1)] }],
    [{ items: [item(1, "Lesson", 1.5)] }],
    [{ items: [item(1, "Lesson", 1_000_000_000)] }],
  ])("refuses case %#", (change) => expect(accepts(change)).toBe(false))
  it("needs a version", () => expect(saveSchema.safeParse({ content: invoice() }).success).toBe(false))
})

describe("what the server accepts for settings", () => {
  it("takes good details and tidies them", () => {
    expect(settingsSchema.parse({ ...sender, prefix: "ss" }).prefix).toBe("SS")
  })
  it("refuses details with an error, and anything but path data in the signature", () => {
    expect(settingsSchema.safeParse({ ...sender, prefix: "SS", ifsc: "X" }).success).toBe(false)
    const signature = { viewBox: [0, 0, 1, 1], paths: ['M0 0"/><script>'] }
    expect(settingsSchema.safeParse({ ...sender, prefix: "SS", signature }).success).toBe(false)
  })
})

it("keeps at most six lines", () => expect(limitLines("a\nb\nc\nd\ne\nf\ng\nh", 6)).toBe("a\nb\nc\nd\ne\nf"))
