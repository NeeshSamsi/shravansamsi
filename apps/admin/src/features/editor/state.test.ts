import { describe, expect, it } from "vitest"
import { invoice, item } from "../../../tests/fixtures"
import { edit, type EditorState, open, shownProblems } from "./state"

const start = (change = {}): EditorState => open(invoice(change))
const run = (state: EditorState, ...actions: Parameters<typeof edit>[1][]) => actions.reduce(edit, state)
const rows = (state: EditorState) => state.content.items.map((i) => [i.id, i.work, i.amount])

describe("rows", () => {
  it("always has one empty row at the end", () => {
    expect(rows(start({ items: [] }))).toEqual([["1", "", null]])
    expect(rows(start({ items: [item(1), item(4)] }))).toHaveLength(3)
  })

  it("adds a new empty row when something is typed in the last one", () => {
    const state = run(start({ items: [] }), { type: "item", id: "1", change: { work: "S" } })
    expect(rows(state)).toEqual([
      ["1", "S", null],
      ["2", "", null],
    ])
  })

  it("doesn't leave two empty rows when a row is cleared again", () => {
    const state = run(
      start({ items: [] }),
      { type: "item", id: "1", change: { work: "S" } },
      { type: "item", id: "1", change: { work: "" } },
    )
    expect(rows(state)).toEqual([["1", "", null]])
  })

  it("never uses an id twice", () => {
    const state = run(start({ items: [item(1), item(2)] }), { type: "delete", id: "2" })
    const ids = state.content.items.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("deletes and moves rows", () => {
    const three = start({ items: [item(1), item(2), item(3)] })
    expect(run(three, { type: "delete", id: "2" }).content.items.map((i) => i.id)).toEqual(["1", "3", "4"])
    expect(run(three, { type: "move", id: "3", over: "1" }).content.items.map((i) => i.id)).toEqual([
      "3",
      "1",
      "2",
      "4",
    ])
  })

  it("keeps the empty row last", () => {
    const state = run(start({ items: [item(1), item(2)] }), { type: "move", id: "1", over: "3" })
    expect(state.content.items.map((i) => i.id)).toEqual(["2", "1", "3"])
  })
})

describe("client", () => {
  it("tidies codes as they are typed and keeps the address to six lines", () => {
    const state = run(
      start(),
      { type: "client", field: "gstin", value: "27 abcde" },
      { type: "client", field: "address", value: "1\n2\n3\n4\n5\n6\n7" },
    )
    expect(state.content.client.gstin).toBe("27ABCDE")
    expect(state.content.client.address).toBe("1\n2\n3\n4\n5\n6")
  })

  it("has no line breaks in the name", () => {
    expect(run(start(), { type: "client", field: "name", value: "Blue\nLantern" }).content.client.name).toBe(
      "Blue Lantern",
    )
  })

  it("fills everything from a past client", () => {
    const client = { name: "Tidal Arts", address: "1 Pier Road", gstin: "", pan: "ABCDE1234F" }
    expect(run(start(), { type: "past-client", client }).content.client).toEqual(client)
  })
})

describe("problems", () => {
  const empty = () => start({ client: { name: "", address: "", gstin: "", pan: "" }, items: [] })

  it("shows none before the first download", () => {
    expect(shownProblems(empty())).toEqual([])
    expect(empty().checked).toBe(false)
  })

  it("shows all of them after it, and clears each one as it is fixed", () => {
    let state = run(empty(), { type: "check" })
    expect(state.checked).toBe(true)
    expect(shownProblems(state).map((p) => p.field)).toEqual([
      "client.name",
      "client.address",
      "items.1.work",
      "items.1.amount",
    ])
    state = run(state, { type: "client", field: "name", value: "Tidal Arts" })
    expect(shownProblems(state).map((p) => p.field)).toEqual(["client.address", "items.1.work", "items.1.amount"])
    state = run(
      state,
      { type: "client", field: "address", value: "1 Pier Road" },
      { type: "item", id: "1", change: { work: "Recording" } },
      { type: "item", id: "1", change: { amount: 500 } },
    )
    expect(shownProblems(state)).toEqual([])
    expect(state.checked).toBe(false)
  })

  it("doesn't bring an error back before the next download", () => {
    const state = run(
      start(),
      { type: "client", field: "name", value: "" },
      { type: "check" },
      { type: "client", field: "name", value: "Tidal Arts" },
      { type: "client", field: "name", value: "" },
    )
    expect(shownProblems(state)).toEqual([])
  })

  it("shows a wrong GSTIN or PAN when he leaves the field", () => {
    const typed = run(start(), { type: "client", field: "pan", value: "ABCDE123" })
    expect(shownProblems(typed)).toEqual([])
    const left = run(typed, { type: "leave", field: "client.pan" })
    expect(shownProblems(left).map((p) => p.message)).toEqual(["A PAN has 10 characters. This has 8."])
    expect(left.checked).toBe(false)
  })

  it("doesn't nag about an empty name when he leaves it", () => {
    const state = run(start(), { type: "client", field: "name", value: "" }, { type: "leave", field: "client.name" })
    expect(shownProblems(state)).toEqual([])
  })
})
