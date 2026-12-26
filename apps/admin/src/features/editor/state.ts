import { normaliseCode } from "@/domain/gstin"
import { type FieldKey, filledItems, findProblems, type Problem } from "@/domain/readiness"
import { limitLines, LIMITS } from "@/domain/schemas"
import type { Client, Currency, InvoiceContent, Item } from "@/domain/types"

export type EditorState = {
  /** Ends in an empty row, which is never saved. */
  content: InvoiceContent
  /** Fields whose errors may show. */
  flagged: FieldKey[]
  /** He has pressed Download and something is still wrong. */
  checked: boolean
}

export type EditorAction =
  | { type: "client"; field: keyof Client; value: string }
  | { type: "past-client"; client: Client }
  | { type: "date"; date: string }
  | { type: "currency"; currency: Currency }
  | { type: "item"; id: string; change: Partial<Pick<Item, "work" | "amount">> }
  | { type: "delete"; id: string }
  | { type: "move"; id: string; over: string }
  | { type: "leave"; field: "client.gstin" | "client.pan" | "client.name" }
  | { type: "check" }

const isEmpty = (item: Item) => filledItems([item]).length === 0

/** One empty row at the end: no more, no fewer. */
function withEmptyRow(items: Item[]): Item[] {
  const last = items.findLastIndex((item) => !isEmpty(item))
  const kept = items.slice(0, last + 2)
  if (kept.length > last + 1) return kept
  const highest = Math.max(0, ...items.map((item) => Number(item.id)).filter(Number.isFinite))
  return [...kept, { id: String(highest + 1), work: "", amount: null }]
}

export const open = (content: InvoiceContent): EditorState => ({
  content: { ...content, items: withEmptyRow(content.items) },
  flagged: [],
  checked: false,
})

const TIDY: Record<keyof Client, (value: string) => string> = {
  name: (value) => value.replace(/\s*\n\s*/g, " ").slice(0, LIMITS.name),
  address: (value) => limitLines(value, LIMITS.addressLines).slice(0, LIMITS.address),
  gstin: (value) => normaliseCode(value).slice(0, LIMITS.gstin),
  pan: (value) => normaliseCode(value).slice(0, LIMITS.pan),
}

function changeContent(content: InvoiceContent, action: EditorAction): InvoiceContent {
  const { client, items } = content
  switch (action.type) {
    case "client":
      return { ...content, client: { ...client, [action.field]: TIDY[action.field](action.value) } }
    case "past-client":
      return { ...content, client: action.client }
    case "date":
      return { ...content, date: action.date }
    case "currency":
      return { ...content, currency: action.currency }
    case "item":
      return {
        ...content,
        items: withEmptyRow(items.map((item) => (item.id === action.id ? { ...item, ...action.change } : item))),
      }
    case "delete":
      return { ...content, items: withEmptyRow(items.filter((item) => item.id !== action.id)) }
    case "move": {
      const moved = items.find((item) => item.id === action.id)
      const to = items.findIndex((item) => item.id === action.over)
      if (!moved || to < 0) return content
      const rest = items.filter((item) => item !== moved)
      return { ...content, items: withEmptyRow([...rest.slice(0, to), moved, ...rest.slice(to)].sort(emptyLast)) }
    }
    default:
      return content
  }
}

const emptyLast = (a: Item, b: Item) => Number(isEmpty(a)) - Number(isEmpty(b))

/** The errors on the page now. */
export const shownProblems = ({ content, flagged }: EditorState): Problem[] =>
  findProblems(content).filter((problem) => flagged.includes(problem.field))

export function edit(state: EditorState, action: EditorAction): EditorState {
  const content = changeContent(state.content, action)
  const wrong = findProblems(content).map((problem) => problem.field)
  // An error that has been fixed stays away until the next check.
  let flagged = state.flagged.filter((field) => wrong.includes(field))
  let checked = state.checked
  if (action.type === "check") {
    flagged = wrong
    checked = true
  }
  if (action.type === "leave" && action.field !== "client.name" && wrong.includes(action.field)) {
    flagged = [...new Set([...flagged, action.field])]
  }
  return { content, flagged, checked: checked && flagged.length > 0 }
}

/** What gets saved: everything but the empty rows. */
export const toSave = (content: InvoiceContent): InvoiceContent => ({ ...content, items: filledItems(content.items) })
