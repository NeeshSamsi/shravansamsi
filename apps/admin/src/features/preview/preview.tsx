"use client"

import { Download, Pencil } from "lucide-react"
import { useMemo, useState } from "react"
import { MessageArea, useMessage } from "@/components/message"
import { TopBar } from "@/components/top-bar"
import { Button, ButtonLink } from "@/components/ui/button"
import { VersionSwitch } from "@/components/version-switch"
import { pdfFileName } from "@/domain/file-names"
import { formatNumber, type InvoiceNumber } from "@/domain/invoice-number"
import { findProblems, isSenderComplete } from "@/domain/readiness"
import type { InvoiceContent, Sender, Version } from "@/domain/types"
import { InvoiceSvg } from "@/invoice-layout/invoice-svg"
import { layoutInvoice } from "@/invoice-layout/layout"
import { downloadPdf } from "../files"
import { pdfDownloaded, pdfFailed } from "../messages"

type PreviewProps = { id: string; number: InvoiceNumber; content: InvoiceContent; sender: Sender }

export function Preview({ id, number, content, sender }: PreviewProps) {
  const [version, setVersion] = useState<Version>("dark")
  const [busy, setBusy] = useState(false)
  const { message, show, clear } = useMessage()
  const pages = useMemo(() => layoutInvoice({ ...content, number }, sender), [content, number, sender])

  const download = async () => {
    // The editor shows what is missing, so an unfinished invoice goes back there.
    if (findProblems(content).length > 0 || !isSenderComplete(sender)) return location.assign(`/invoices/${id}?check=1`)
    setBusy(true)
    clear()
    const name = pdfFileName(number, content.client.name)
    const file = await downloadPdf(id, version, name)
    setBusy(false)
    if (file.ok) show(pdfDownloaded(version, name))
    else if (file.reason === "signed-out") location.assign("/sign-in")
    else show(pdfFailed)
  }

  return (
    <div className="bg-canvas min-h-dvh">
      <TopBar title={formatNumber(number)}>
        <VersionSwitch version={version} onChange={setVersion} />
        <ButtonLink icon={Pencil} href={`/invoices/${id}`}>
          Edit
        </ButtonLink>
        <Button variant="primary" icon={Download} loading={busy} onClick={download}>
          {busy ? "Making PDF…" : "Download PDF"}
        </Button>
      </TopBar>
      <main className="paper-column grid gap-8 py-10">
        {pages.map((page, i) => (
          <InvoiceSvg
            key={i}
            page={page}
            version={version}
            label={pages.length > 1 ? `Invoice, page ${i + 1} of ${pages.length}` : "Invoice"}
          />
        ))}
      </main>
      <MessageArea message={message} onDismiss={clear} />
    </div>
  )
}
