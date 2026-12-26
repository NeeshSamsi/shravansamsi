import { gstinError, panError } from "./gstin"
import type { InvoiceContent, Item, SenderDetails } from "./types"

/** Field names, in the order they appear on the page. The first one gets the cursor. */
export type FieldKey =
  | "client.name"
  | "client.address"
  | "client.gstin"
  | "client.pan"
  | `items.${string}.${"work" | "amount"}`

export type Problem = { field: FieldKey; message: string }

const isBlank = (item: Item) => item.work.trim() === "" && !item.amount

/** Rows without anything in them are never saved or printed. */
export const filledItems = (items: Item[]) => items.filter((item) => !isBlank(item))

/** Whether anything has been typed yet. A new invoice is only saved, and given a number, once it has. */
export const hasContent = ({ client, items }: Pick<InvoiceContent, "client" | "items">) =>
  Object.values(client).some((value) => value.trim() !== "") || filledItems(items).length > 0

const REQUIRED_SENDER = [
  "name",
  "pan",
  "address",
  "mobile",
  "email",
  "bank",
  "branch",
  "accountNo",
  "ifsc",
  "accountType",
] as const satisfies readonly (keyof SenderDetails)[]

export const isSenderComplete = (sender: SenderDetails) => REQUIRED_SENDER.every((key) => sender[key].trim() !== "")

/** Everything that stops this invoice from being downloaded. */
export function findProblems({ client, items }: Pick<InvoiceContent, "client" | "items">): Problem[] {
  const problems: Problem[] = []
  const add = (field: FieldKey, message: string | null) => {
    if (message) problems.push({ field, message })
  }

  add("client.name", client.name.trim() ? null : "Add the client’s name")
  add("client.address", client.address.trim() ? null : "Add the client’s address")
  add("client.gstin", gstinError(client.gstin))
  add("client.pan", panError(client.pan))

  const filled = filledItems(items)
  // With nothing filled in, the empty row is what's missing. Saved invoices don't have one.
  const rows = filled.length > 0 ? filled : [items[0] ?? { id: "", work: "", amount: null }]
  for (const item of rows) {
    add(`items.${item.id}.work`, item.work.trim() ? null : "Describe the work")
    add(`items.${item.id}.amount`, item.amount ? null : "Add an amount")
  }
  return problems
}

/** The second line of the "Not ready to download" message. */
export function describeProblems(problems: Problem[], items: Item[]) {
  const has = (field: FieldKey) => problems.some((p) => p.field === field)
  const to = problems.filter((p) => p.field.startsWith("client."))
  const rows = new Set(problems.filter((p) => p.field.startsWith("items.")).map((p) => p.field.split(".")[1]))

  if (to.length > 2) return `${to.length} fields in TO need fixing.`
  if (to.length === 2) {
    if (has("client.name") && has("client.address")) return "Add the client’s name and address."
    if (has("client.gstin") && has("client.pan")) return "Fix or clear the GSTIN and PAN No."
    return "2 fields in TO need fixing."
  }
  if (has("client.name")) return "Add the client’s name."
  if (has("client.address")) return "Add the client’s address."
  if (has("client.gstin")) return "The GSTIN needs fixing."
  if (has("client.pan")) return "The PAN No. needs fixing."
  if (rows.size === 0) return null
  if (filledItems(items).length === 0) return "Add at least one item with an amount."
  return rows.size === 1 ? "1 item needs finishing." : `${rows.size} items need finishing.`
}
