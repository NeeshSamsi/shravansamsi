import { formatMonth, type PlainDate } from "@/domain/dates"
import { financialYearOf, formatSeries, type InvoiceNumber } from "@/domain/invoice-number"
import type { Item } from "@/domain/types"

type Listed = { date: PlainDate; number: InvoiceNumber }

export type Month<T extends Listed> = {
  key: string
  name: string
  /** SS/26-27 */
  series: string
  /** The month New invoice is in. */
  isNow: boolean
  /** The month above this one is in another financial year. */
  startsYear: boolean
  invoices: T[]
}

/** Months from the newest to the oldest. The invoices have to be sorted already. */
export function groupByMonth<T extends Listed>(invoices: T[], today: PlainDate, prefix: string): Month<T>[] {
  const now = today.slice(0, 7)
  const groups = new Map<string, T[]>([[now, []]])
  for (const invoice of invoices) {
    const key = invoice.date.slice(0, 7)
    groups.set(key, [...(groups.get(key) ?? []), invoice])
  }
  const years: number[] = []
  return [...groups]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, list]) => {
      const date = `${key}-01`
      const fyStart = financialYearOf(date)
      const startsYear = years.length > 0 && years.at(-1) !== fyStart
      years.push(fyStart)
      const prefixes = new Set([...(key === now ? [prefix] : []), ...list.map((invoice) => invoice.number.prefix)])
      return {
        key,
        name: formatMonth(date),
        series: [...prefixes].map((p) => formatSeries({ prefix: p, fyStart })).join(", "),
        isNow: key === now,
        startsYear,
        invoices: list,
      }
    })
}

/** The first item, and how many others there are. */
export function itemSummary(items: Item[]) {
  const first =
    items
      .find((item) => item.work.trim())
      ?.work.trim()
      .split("\n")[0] ?? ""
  return first && items.length > 1 ? `${first} and ${items.length - 1} more` : first
}
