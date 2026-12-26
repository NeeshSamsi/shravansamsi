import { parts, type PlainDate } from "./dates"

/** A financial year is named by the year it starts in: 2026 is 1st April 2026 to 31st March 2027. */
export function financialYearOf(date: PlainDate) {
  const { year, month } = parts(date)
  return month >= 4 ? year : year - 1
}

const twoDigits = (year: number) => String(year % 100).padStart(2, "0")

/** 26-27, used in invoice numbers. */
export const financialYearCode = (start: number) => `${twoDigits(start)}-${twoDigits(start + 1)}`

/** 2026–27, used in sentences. */
export const financialYearLabel = (start: number) => `${start}\u2013${twoDigits(start + 1)}`

export const financialYearRange = (start: number) => ({
  first: `${start}-04-01`,
  last: `${start + 1}-03-31`,
})

export type InvoiceNumber = { prefix: string; fyStart: number; seq: number }

/** 007 */
export const formatSeq = (seq: number) => String(seq).padStart(3, "0")

/** SS/007/26-27 */
export const formatNumber = ({ prefix, fyStart, seq }: InvoiceNumber) =>
  `${prefix}/${formatSeq(seq)}/${financialYearCode(fyStart)}`

/** SS/26-27, beside each month on the home page. */
export const formatSeries = ({ prefix, fyStart }: Omit<InvoiceNumber, "seq">) =>
  `${prefix}/${financialYearCode(fyStart)}`

type Numbered = { fyStart: number; seq: number }

export const highestSeq = (invoices: Numbered[], fyStart: number) =>
  invoices.reduce((top, i) => (i.fyStart === fyStart ? Math.max(top, i.seq) : top), 0)

export const nextSeq = (invoices: Numbered[], fyStart: number) => highestSeq(invoices, fyStart) + 1

/** The only invoice that can be deleted: the highest number in the latest financial year. */
export function newestInvoice<T extends Numbered>(invoices: T[]): T | null {
  return invoices.reduce<T | null>((newest, invoice) => {
    if (!newest) return invoice
    if (invoice.fyStart !== newest.fyStart) return invoice.fyStart > newest.fyStart ? invoice : newest
    return invoice.seq > newest.seq ? invoice : newest
  }, null)
}

/**
 * What happens to an invoice's number when its date changes.
 * Moving to another financial year would leave a gap unless the invoice is the last of its year.
 */
export function renumber(
  current: Numbered,
  newDate: PlainDate,
  others: Numbered[],
): { ok: true; changed: boolean; fyStart: number; seq: number } | { ok: false } {
  const fyStart = financialYearOf(newDate)
  if (fyStart === current.fyStart) return { ok: true, changed: false, ...current }
  if (highestSeq(others, current.fyStart) > current.seq) return { ok: false }
  return { ok: true, changed: true, fyStart, seq: nextSeq(others, fyStart) }
}
