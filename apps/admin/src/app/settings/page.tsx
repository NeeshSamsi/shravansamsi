import type { Metadata } from "next"
import { SettingsPage } from "@/features/settings/settings-page"
import { listInvoices, readNumbering } from "@/server/invoices"
import { requireUser } from "@/server/page"
import { readSettings } from "@/server/settings"

export const metadata: Metadata = { title: "Settings" }

export default async function Page() {
  const db = await requireUser()
  const [{ settings }, [newest], { highest }] = await Promise.all([
    readSettings(db),
    listInvoices(db),
    readNumbering(db),
  ])
  return (
    <SettingsPage
      stored={settings}
      example={newest ? { number: newest.number, content: newest.content } : null}
      highest={highest}
    />
  )
}
