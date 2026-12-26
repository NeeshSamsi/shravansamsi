import { pdfFileName } from "@/domain/file-names"
import { findProblems, isSenderComplete } from "@/domain/readiness"
import { renderPdf } from "@/pdf/render-pdf"
import { attachment, fail, route } from "@/server/api"
import { getInvoice, markDownloaded } from "@/server/invoices"

export const GET = route<{ id: string }>(async ({ request, params, db }) => {
  const invoice = await getInvoice(db, params.id)
  if (!invoice) return fail(404, "not-found")
  const version = new URL(request.url).searchParams.get("version") === "light" ? "light" : "dark"
  const { content, number, sender } = invoice
  if (findProblems(content).length > 0 || !isSenderComplete(sender)) return fail(422, "not-ready")

  const pdf = await renderPdf({ ...content, number }, sender, version)
  await markDownloaded(db, invoice.id)
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": attachment(pdfFileName(number, content.client.name)),
      "Cache-Control": "private, no-store",
    },
  })
})
