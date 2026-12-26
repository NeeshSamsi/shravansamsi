import { formatNumber, type InvoiceNumber } from "./invoice-number"
import { amountInWords, totalOf } from "./money"
import { filledItems } from "./readiness"
import type { InvoiceContent, SenderDetails } from "./types"

export type ExportedInvoice = InvoiceContent & { number: InvoiceNumber; sender: SenderDetails }

const SENDER_COLUMNS = [
  ["My name", "name"],
  ["My PAN", "pan"],
  ["My address", "address"],
  ["Mobile", "mobile"],
  ["Email", "email"],
  ["Bank", "bank"],
  ["Branch", "branch"],
  ["Type of A/C", "accountType"],
  ["Account no.", "accountNo"],
  ["IFSC code", "ifsc"],
  ["SWIFT code", "swift"],
  ["Website", "website"],
  ["Instagram", "instagram"],
  ["YouTube", "youtube"],
] as const

const HEADINGS = [
  "Invoice no.",
  "Date",
  "Client name",
  "Client address",
  "Client GSTIN",
  "Client PAN",
  "Item no.",
  "Work",
  "Amount",
  "Currency",
  "Invoice total",
  "Amount in words",
  ...SENDER_COLUMNS.map(([heading]) => heading),
]

const cell = (value: string | number | null) => {
  const text = String(value ?? "")
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** One row per item. An invoice without items still gets one row, so nothing goes missing. */
export function toCsv(invoices: ExportedInvoice[]) {
  const rows = invoices.flatMap(({ number, date, currency, client, items, sender }) => {
    const filled = filledItems(items)
    const total = totalOf(filled)
    const lines = filled.length > 0 ? filled : [{ work: "", amount: null }]
    return lines.map((item, index) => [
      formatNumber(number),
      date,
      client.name,
      client.address,
      client.gstin,
      client.pan,
      filled.length > 0 ? index + 1 : "",
      item.work,
      item.amount,
      currency,
      total,
      amountInWords(total, currency),
      ...SENDER_COLUMNS.map(([, key]) => sender[key]),
    ])
  })
  // The mark at the start tells spreadsheet apps the file is UTF-8.
  return "\ufeff" + [HEADINGS, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n"
}
