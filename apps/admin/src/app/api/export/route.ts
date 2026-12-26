import { toCsv } from "@/domain/csv"
import { attachment, route } from "@/server/api"
import { listInvoices } from "@/server/invoices"

/** Every invoice as a CSV. The browser sends its own date for the file name. */
export const GET = route(async ({ request, db }) => {
  const all = await listInvoices(db)
  const date = new URL(request.url).searchParams.get("date") ?? ""
  const name = `Shravan Samsi invoices${/^\d{4}-\d{2}-\d{2}$/.test(date) ? ` ${date}` : ""}.csv`
  return new Response(toCsv(all.map(({ number, content, sender }) => ({ ...content, number, sender }))), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": attachment(name),
      "Cache-Control": "private, no-store",
    },
  })
})
