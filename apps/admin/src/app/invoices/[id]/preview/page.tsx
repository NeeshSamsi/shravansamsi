import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Preview } from "@/features/preview/preview"
import { getInvoice } from "@/server/invoices"
import { requireUser } from "@/server/page"

export const metadata: Metadata = { title: "Preview" }

export default async function PreviewPage({ params }: PageProps<"/invoices/[id]/preview">) {
  const db = await requireUser()
  const invoice = await getInvoice(db, (await params).id)
  if (!invoice) notFound()
  const { id, number, content, sender } = invoice
  return <Preview id={id} number={number} content={content} sender={sender} />
}
