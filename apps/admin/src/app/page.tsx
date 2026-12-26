import { today } from "@/domain/dates"
import { newestInvoice } from "@/domain/invoice-number"
import { formatAmount, totalOf } from "@/domain/money"
import { findProblems, isSenderComplete } from "@/domain/readiness"
import { Home } from "@/features/home/home"
import { itemSummary } from "@/features/home/months"
import { listInvoices, readNumbering } from "@/server/invoices"
import { requireUser } from "@/server/page"
import { readSettings } from "@/server/settings"

export default async function HomePage() {
  const db = await requireUser()
  const [all, { highest }, { settings }] = await Promise.all([listInvoices(db), readNumbering(db), readSettings(db)])
  const newest = newestInvoice(all.map(({ id, number }) => ({ id, ...number })))
  return (
    <Home
      prefix={settings.prefix}
      highest={highest}
      serverToday={today()}
      invoices={all.map(({ id, number, content, sender }) => ({
        id,
        number,
        date: content.date,
        clientName: content.client.name.trim(),
        summary: itemSummary(content.items),
        amount: formatAmount(totalOf(content.items), content.currency),
        isReady: findProblems(content).length === 0 && isSenderComplete(sender),
        isNewest: id === newest?.id,
      }))}
    />
  )
}
