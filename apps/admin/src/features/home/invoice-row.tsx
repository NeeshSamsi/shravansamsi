"use client"

import { Download, Eye, Pencil, Trash2 } from "lucide-react"
import { useState } from "react"
import { Button, ButtonLink } from "@/components/ui/button"
import { Tooltip } from "@/components/ui/tooltip"
import { ordinal, parts } from "@/domain/dates"
import { formatNumber, formatSeq, type InvoiceNumber } from "@/domain/invoice-number"

export type ListedInvoice = {
  id: string
  date: string
  number: InvoiceNumber
  clientName: string
  summary: string
  amount: string
  isReady: boolean
  isNewest: boolean
}

type InvoiceRowProps = {
  invoice: ListedInvoice
  onDownload: () => Promise<void>
  onDelete: () => void
}

const square = "relative size-10 px-0"

export const ROW =
  "grid grid-cols-[168px_120px_minmax(0,1fr)_130px_auto] gap-x-6 px-4 xl:grid-cols-[168px_120px_minmax(0,1fr)_130px_326px]"

/** One invoice. The client's name is a link that covers the whole row, underneath the buttons. */
export function InvoiceRow({ invoice, onDownload, onDelete }: InvoiceRowProps) {
  const { id, number, clientName, isReady, isNewest } = invoice
  const [downloading, setDownloading] = useState(false)
  const name = formatNumber(number)
  const download = async () => {
    setDownloading(true)
    await onDownload()
    setDownloading(false)
  }
  return (
    <div
      role="row"
      className={`${ROW} group border-line hover:bg-raised relative min-h-17 items-center border-b py-3 transition-colors [&_a]:scroll-mt-64 [&_button]:scroll-mt-64`}
    >
      <div role="cell" className="text-[14px]">
        {ordinal(parts(invoice.date).day)}
      </div>
      <div role="cell" className="text-[14px]">
        {formatSeq(number.seq)}
      </div>
      <div role="cell" className="min-w-0">
        <a
          href={`/invoices/${id}/preview`}
          tabIndex={-1}
          className={`line-clamp-2 text-[15px] font-semibold wrap-anywhere after:absolute after:inset-0 ${clientName ? "" : "text-muted"}`}
        >
          {clientName || "No client yet"}
        </a>
        {invoice.summary && (
          <p className="text-muted mt-[3px] line-clamp-2 text-[13px] wrap-anywhere">{invoice.summary}</p>
        )}
      </div>
      <div role="cell" className="text-right text-[15px] font-semibold whitespace-nowrap">
        {invoice.amount}
      </div>
      <div role="cell" className="flex gap-2">
        <NarrowTooltip text="Preview">
          <ButtonLink
            icon={Eye}
            href={`/invoices/${id}/preview`}
            aria-label={`Preview ${name}`}
            className={`${narrow} xl:w-[127px]`}
            labelClassName="hidden xl:block"
          >
            Preview
          </ButtonLink>
        </NarrowTooltip>
        <NarrowTooltip text="Edit">
          <ButtonLink
            icon={Pencil}
            href={`/invoices/${id}`}
            aria-label={`Edit ${name}`}
            className={`${narrow} xl:w-[95px]`}
            labelClassName="hidden xl:block"
          >
            Edit
          </ButtonLink>
        </NarrowTooltip>
        <Tooltip
          text={isReady ? "Download PDF" : "Finish this invoice to download it"}
          align={isReady ? "center" : "end"}
        >
          <Button
            icon={Download}
            aria-label={`Download ${name}`}
            aria-disabled={!isReady}
            loading={downloading}
            onClick={download}
            className={`${square} not-aria-busy:aria-disabled:border-button-border not-aria-busy:aria-disabled:text-light not-aria-busy:aria-disabled:bg-transparent not-aria-busy:aria-disabled:opacity-45`}
          />
        </Tooltip>
        {isNewest ? (
          <Tooltip text="Delete invoice">
            <Button
              variant="danger"
              icon={Trash2}
              aria-label={`Delete ${name}`}
              onClick={onDelete}
              className={`${square} text-danger`}
            />
          </Tooltip>
        ) : (
          <Tooltip text="Only the newest invoice can be deleted" align="end">
            <Button
              icon={Trash2}
              aria-label={`Delete ${name}`}
              aria-disabled
              className={`${square} not-aria-busy:aria-disabled:border-button-border not-aria-busy:aria-disabled:text-light opacity-0 transition-[color,background-color,border-color,opacity] group-hover:opacity-45 focus-visible:opacity-45 not-aria-busy:aria-disabled:bg-transparent`}
            />
          </Tooltip>
        )}
      </div>
    </div>
  )
}

const narrow = "relative w-10.5 px-0"

/** Below 1280 px, Preview and Edit are only icons, so they need a tooltip. */
function NarrowTooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <Tooltip text={text} className="xl:hidden">
      {children}
    </Tooltip>
  )
}
