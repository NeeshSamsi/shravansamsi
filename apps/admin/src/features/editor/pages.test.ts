import { expect, it } from "vitest"
import { item } from "../../../tests/fixtures"
import { dealRows } from "./pages"

const empty = (id: number) => item(id, "", null)
const ids = (pages: ReturnType<typeof dealRows>) => pages.map((page) => page.map((i) => i.id).join(" "))

it("puts rows on the pages they print on", () => {
  expect(ids(dealRows([item(1), item(2), item(3), empty(4)], [2, 1]))).toEqual(["1 2", "3 4"])
})

it("keeps empty rows next to the ones before them", () => {
  expect(ids(dealRows([item(1), empty(2), item(3), empty(4)], [2]))).toEqual(["1 2 3 4"])
  expect(ids(dealRows([item(1), empty(2), item(3), empty(4)], [1, 1]))).toEqual(["1 2", "3 4"])
})

it("puts the last empty row on the last page", () => {
  expect(ids(dealRows([empty(1)], [0]))).toEqual(["1"])
  expect(ids(dealRows([item(1), empty(2)], [0, 1]))).toEqual(["", "1 2"])
})
