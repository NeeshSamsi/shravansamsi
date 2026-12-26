"use client"

import { Download, LogOut, Plus, Settings } from "lucide-react"
import { useRouter } from "next/navigation"
import { memo, useCallback, useState, useSyncExternalStore } from "react"
import { MessageArea, useMessage } from "@/components/message"
import { Button, ButtonLink } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog } from "@/components/ui/dialog"
import { ordinal, parts, today } from "@/domain/dates"
import { pdfFileName } from "@/domain/file-names"
import { financialYearOf, formatNumber, formatSeq } from "@/domain/invoice-number"
import { downloadCsv, downloadPdf } from "../files"
import { pdfDownloaded, pdfFailed } from "../messages"
import { signOut } from "../sign-in/google"
import { InvoiceRow, type ListedInvoice, ROW } from "./invoice-row"
import { KeepPlace } from "./keep-place"
import { groupByMonth } from "./months"

type HomeProps = {
  invoices: ListedInvoice[]
  prefix: string
  /** The highest number used in each financial year. */
  highest: Record<number, number>
  /** Only until the browser says what day it is. */
  serverToday: string
}

const HEADING = "display text-[18px] font-bold"

/** The parts of the header that stay while the list scrolls under them. Each one's top is where the last one ends. */
const STAYS = "bg-dark z-3 tall:sticky"

const never = () => () => undefined

export function Home({ invoices, prefix, highest, serverToday }: HomeProps) {
  const now = useSyncExternalStore(never, today, () => serverToday)
  const router = useRouter()
  const { message, show, clear } = useMessage()
  const [deleting, setDeleting] = useState<ListedInvoice | null>(null)
  const [exporting, setExporting] = useState(false)

  const exportCsv = async () => {
    setExporting(true)
    clear()
    const name = `Shravan Samsi invoices ${now}.csv`
    const file = await downloadCsv(now, name)
    setExporting(false)
    if (file.ok) {
      const count = invoices.length === 1 ? "1 invoice exported" : `${invoices.length} invoices exported`
      show({ type: "success", title: count, detail: name })
    } else if (file.reason === "signed-out") location.assign("/sign-in")
    else show({ type: "error", title: "Couldn’t export the CSV", detail: "Check your connection and try again." })
  }

  // These two stay the same function, so a message or the dialog doesn't redraw the list.
  const download = useCallback(
    async ({ id, number, clientName }: ListedInvoice) => {
      clear()
      const name = pdfFileName(number, clientName)
      const file = await downloadPdf(id, "dark", name)
      if (file.ok) show(pdfDownloaded("dark", name))
      else if (file.reason === "signed-out") location.assign("/sign-in")
      else show(pdfFailed)
    },
    [clear, show],
  )
  const askToDelete = useCallback(
    (invoice: ListedInvoice) => {
      clear()
      setDeleting(invoice)
    },
    [clear],
  )

  const nextSeq = (highest[financialYearOf(now)] ?? 0) + 1
  return (
    <>
      <KeepPlace>
        <Frame />
        <main className="mx-auto max-w-396 px-12 pb-20 xl:px-18">
          <div className={`${STAYS} -top-8 flex h-46 items-start justify-between pt-27`}>
            <h1 className="display text-[72px] font-black">Invoices</h1>
            <div className="flex gap-3">
              {invoices.length > 0 && (
                <Button variant="ghost" icon={Download} loading={exporting} onClick={exportCsv}>
                  Export CSV
                </Button>
              )}
              <ButtonLink variant="ghost" icon={Settings} href="/settings">
                Settings
              </ButtonLink>
              <Button variant="ghost" icon={LogOut} onClick={signOut}>
                Sign out
              </Button>
            </div>
          </div>

          <div role="table" aria-label="Invoices">
            <div role="rowgroup" className={`${STAYS} top-38`}>
              <div role="row" className={`${ROW} border-light h-6 border-b`}>
                <span role="columnheader" className={HEADING}>
                  Date
                </span>
                <span role="columnheader" className={HEADING}>
                  No.
                </span>
                <span role="columnheader" className={HEADING}>
                  Client
                </span>
                <span role="columnheader" className={`${HEADING} text-right`}>
                  Amount
                </span>
                <span role="columnheader" className="w-[190px] xl:w-auto">
                  <span className="sr-only">Actions</span>
                </span>
              </div>
            </div>
            <Months
              invoices={invoices}
              now={now}
              prefix={prefix}
              nextSeq={nextSeq}
              onDownload={download}
              onDelete={askToDelete}
            />
          </div>
        </main>
      </KeepPlace>
      {deleting && (
        <DeleteDialog
          number={formatNumber(deleting.number)}
          onKeep={() => setDeleting(null)}
          onDelete={async () => {
            const answer = await fetch(`/api/invoices/${deleting.id}`, { method: "DELETE" }).catch(() => null)
            if (answer?.status === 401) return location.assign("/sign-in")
            setDeleting(null)
            router.refresh()
            const number = formatNumber(deleting.number)
            if (answer?.ok)
              show({ type: "success", title: `${number} deleted`, detail: "Your next invoice will use this number." })
            else
              show({
                type: "error",
                title: `Couldn’t delete ${number}`,
                detail:
                  answer?.status === 409
                    ? "It isn’t the newest invoice any more."
                    : "Check your connection and try again.",
              })
          }}
        />
      )}
      <MessageArea message={message} onDismiss={clear} edge="home" />
    </>
  )
}

type MonthsProps = Pick<HomeProps, "invoices" | "prefix"> & {
  now: string
  nextSeq: number
  onDownload: (invoice: ListedInvoice) => Promise<void>
  onDelete: (invoice: ListedInvoice) => void
}

/**
 * All the rows. There can be hundreds, so they are only drawn again when they change. Each month's heading stays
 * under the column names until the next one pushes it away. The space between months is inside the earlier one, so
 * the next heading follows right behind.
 */
const Months = memo(function Months({ invoices, now, prefix, nextSeq, onDownload, onDelete }: MonthsProps) {
  return groupByMonth(invoices, now, prefix).map((month, index, all) => {
    const next = all[index + 1]
    return (
      <div role="rowgroup" key={month.key}>
        <div
          role="row"
          className="border-light bg-dark tall:sticky top-44 z-2 flex h-12.5 items-end gap-6 border-b px-4 pb-4"
        >
          <div role="rowheader" className="w-42">
            <h2 className="display text-[20px] font-extrabold whitespace-nowrap">{month.name}</h2>
          </div>
          <span role="cell" className="display text-[20px] font-extrabold whitespace-nowrap">
            {month.series}
          </span>
        </div>
        <div className={`pt-3 ${!next ? "" : next.startsYear ? "pb-16" : "pb-7"}`}>
          {month.isNow && <NewInvoiceRow day={ordinal(parts(now).day)} number={formatSeq(nextSeq)} />}
          {month.invoices.map((invoice) => (
            <InvoiceRow
              key={invoice.id}
              invoice={invoice}
              onDownload={() => onDownload(invoice)}
              onDelete={() => onDelete(invoice)}
            />
          ))}
        </div>
      </div>
    )
  })
})

/** The amber frame. It stays still, and the page scrolls away underneath it. */
function Frame() {
  return (
    <div
      aria-hidden
      className="border-accent pointer-events-none fixed inset-4 z-10 border-8 shadow-[0_0_0_16px_var(--color-dark)]"
    >
      <p className="display bg-dark absolute -top-2 -left-2 pr-[13px] pb-3 text-[56px] font-black whitespace-nowrap">
        Shravan Samsi
      </p>
    </div>
  )
}

function NewInvoiceRow({ day, number }: { day: string; number: string }) {
  return (
    <div role="row" className={`${ROW} group hover:bg-raised relative mb-1 h-14 items-center transition-colors`}>
      <svg
        aria-hidden
        className="stroke-muted group-hover:stroke-accent pointer-events-none absolute inset-0 size-full overflow-visible transition-[stroke,stroke-width] group-hover:stroke-[1.5]"
      >
        <rect
          x="0.5"
          y="0.5"
          rx="2"
          fill="none"
          strokeDasharray="6 6"
          className="h-[calc(100%-1px)] w-[calc(100%-1px)]"
        />
      </svg>
      <span role="cell" className="text-muted group-hover:text-light text-[14px] transition-colors">
        {day}
      </span>
      <span role="cell" className="text-muted group-hover:text-light text-[14px] transition-colors">
        {number}
      </span>
      <span role="cell" className="flex">
        <a
          href="/invoices/new"
          className="text-accent focus-visible:after:outline-accent flex items-center gap-2 outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2"
        >
          <Plus aria-hidden className="size-5" />
          <span className="display text-[20px] font-bold">New invoice</span>
        </a>
      </span>
    </div>
  )
}

type DeleteDialogProps = { number: string; onKeep: () => void; onDelete: () => Promise<void> }

function DeleteDialog({ number, onKeep, onDelete }: DeleteDialogProps) {
  const [notSent, setNotSent] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <Dialog
      title={`Delete ${number}?`}
      text="Only delete this invoice if you haven’t sent it to anyone. Its number will be used again for your next invoice, so a sent copy would leave two invoices with the same number."
      onClose={onKeep}
      buttons={
        <>
          <Button onClick={onKeep}>Keep invoice</Button>
          <Button
            variant="danger"
            disabled={!notSent}
            loading={busy}
            onClick={() => {
              setBusy(true)
              void onDelete()
            }}
          >
            Delete invoice
          </Button>
        </>
      }
    >
      <Checkbox label="I haven’t sent this invoice to anyone" checked={notSent} onChange={setNotSent} />
    </Dialog>
  )
}
