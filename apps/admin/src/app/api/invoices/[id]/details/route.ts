import { fail, route } from "@/server/api"
import { getInvoice, refreshDetails } from "@/server/invoices"

/** Gives this invoice his latest details from settings. */
export const POST = route<{ id: string }>(async ({ params, db }) => {
  const invoice = await getInvoice(db, params.id)
  const sender = invoice && (await refreshDetails(db, invoice.id))
  return sender ? Response.json({ sender }) : fail(404, "not-found")
})
