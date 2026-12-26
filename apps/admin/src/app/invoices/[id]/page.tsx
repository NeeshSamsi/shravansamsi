import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Editor } from "@/features/editor/editor"
import { getInvoice, hasOlderDetails, listInvoices, pastClients, readNumbering } from "@/server/invoices"
import { requireUser } from "@/server/page"

export const metadata: Metadata = { title: "Edit" }

export default async function EditInvoice({ params, searchParams }: PageProps<"/invoices/[id]">) {
  const db = await requireUser()
  const invoice = await getInvoice(db, (await params).id)
  if (!invoice) notFound()
  const [all, { highest }, older] = await Promise.all([
    listInvoices(db),
    readNumbering(db),
    hasOlderDetails(db, invoice),
  ])
  const { id, number, version, content, sender, lastDownloadedAt } = invoice
  return (
    <Editor
      invoice={{ id, number, version, content, wasDownloaded: lastDownloadedAt !== null, hasOlderDetails: older }}
      sender={sender}
      prefix={number.prefix}
      highest={highest}
      pastClients={pastClients(all)}
      check={(await searchParams).check === "1"}
    />
  )
}
