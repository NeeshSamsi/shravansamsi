import { describe, expect, it } from "vitest"
import { invoice, item, sender } from "../../tests/fixtures"
import { describeProblems, filledItems, findProblems, hasContent, isSenderComplete } from "./readiness"

const none = { name: "", address: "", gstin: "", pan: "" }
const check = (change: Parameters<typeof invoice>[0]) => {
  const it = invoice(change)
  const problems = findProblems(it)
  return { fields: problems.map((p) => p.field), text: describeProblems(problems, it.items) }
}
const { client } = invoice()

describe("ready to download", () => {
  it("finds nothing wrong with a finished invoice, with or without the empty row", () => {
    expect(check({})).toEqual({ fields: [], text: null })
    expect(check({ items: [item(1), item(2, "", null)] }).fields).toEqual([])
  })
  it("lists everything in page order", () => {
    expect(check({ client: { ...none, gstin: "27", pan: "AB" }, items: [item(1, "", null)] })).toEqual({
      fields: ["client.name", "client.address", "client.gstin", "client.pan", "items.1.work", "items.1.amount"],
      text: "4 fields in TO need fixing.",
    })
  })
  it.each([
    [{ client: none }, "Add the client’s name and address."],
    [{ client: { ...client, name: " " } }, "Add the client’s name."],
    [{ client: { ...client, address: "" } }, "Add the client’s address."],
    [{ client: { ...client, gstin: "27" } }, "The GSTIN needs fixing."],
    [{ client: { ...client, pan: "27" } }, "The PAN No. needs fixing."],
    [{ client: { ...client, gstin: "27", pan: "27" } }, "Fix or clear the GSTIN and PAN No."],
    [{ client: { ...client, name: "", pan: "27" } }, "2 fields in TO need fixing."],
    [{ items: [item(1, "", null)] }, "Add at least one item with an amount."],
    [{ items: [item(1, "Lesson", null), item(2)] }, "1 item needs finishing."],
    [{ items: [item(1, "Lesson", null), item(2, "", 5)] }, "2 items need finishing."],
  ])("explains it, case %#", (change, text) => expect(check(change).text).toBe(text))
  it("treats zero as no amount", () =>
    expect(check({ items: [item(1, "Lesson", 0)] }).fields).toEqual(["items.1.amount"]))
  it("drops empty rows only", () =>
    expect(filledItems([item(1), item(2, " ", null), item(3, "", 5)]).map((i) => i.id)).toEqual(["1", "3"]))
  it("needs his own details, apart from SWIFT, links and signature", () => {
    expect(isSenderComplete({ ...sender, swift: "", website: "", instagram: "", youtube: "", signature: null })).toBe(
      true,
    )
    expect(isSenderComplete({ ...sender, ifsc: "" })).toBe(false)
  })
  it("knows when nothing has been typed yet", () => {
    expect(hasContent({ client: none, items: [item(1, " ", null)] })).toBe(false)
    expect(hasContent({ client: { ...none, name: "A" }, items: [] })).toBe(true)
    expect(hasContent({ client: none, items: [item(1, "", 5)] })).toBe(true)
  })
})

it("isn't ready when it was saved without any items", () => {
  const { client } = invoice()
  expect(findProblems({ client, items: [] }).map((problem) => problem.message)).toEqual([
    "Describe the work",
    "Add an amount",
  ])
})
