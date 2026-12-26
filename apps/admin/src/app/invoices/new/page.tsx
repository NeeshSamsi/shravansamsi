import type { Metadata } from "next"
import { Editor } from "@/features/editor/editor"
import { listInvoices, pastClients, readNumbering } from "@/server/invoices"
import { requireUser } from "@/server/page"
import { readSettings, senderOf } from "@/server/settings"

export const metadata: Metadata = { title: "New invoice" }

export default async function NewInvoice() {
  const db = await requireUser()
  const [all, { highest }, { settings }] = await Promise.all([listInvoices(db), readNumbering(db), readSettings(db)])
  return (
    <Editor
      invoice={null}
      sender={senderOf(settings)}
      prefix={settings.prefix}
      highest={highest}
      pastClients={pastClients(all)}
      check={false}
    />
  )
}
