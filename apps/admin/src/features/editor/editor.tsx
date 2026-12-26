"use client"

import { Download, Eye } from "lucide-react"
import { type MouseEvent, useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react"
import { flushSync } from "react-dom"
import { type Message, MessageArea, useMessage } from "@/components/message"
import { TopBar } from "@/components/top-bar"
import { Button, ButtonLink } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { VersionSwitch } from "@/components/version-switch"
import { formatDayAndMonth, type PlainDate, today } from "@/domain/dates"
import { pdfFileName } from "@/domain/file-names"
import {
  financialYearLabel,
  financialYearOf,
  financialYearRange,
  formatNumber,
  type InvoiceNumber,
} from "@/domain/invoice-number"
import { describeProblems, type FieldKey, isSenderComplete } from "@/domain/readiness"
import type { Client, InvoiceContent, Sender, Version } from "@/domain/types"
import { downloadPdf } from "../files"
import { pdfDownloaded, pdfFailed } from "../messages"
import { signInWithGoogle } from "../sign-in/google"
import { fetchLatestDetails, sendInvoice } from "./api"
import { InvoiceForm } from "./invoice-form"
import { keepCopy, readCopy } from "./local-copy"
import { SaveIndicator } from "./save-indicator"
import { createSaver, type SaveStatus } from "./saver"
import { edit, type EditorAction, open, shownProblems, toSave } from "./state"

export type EditorProps = {
  /** Null for a new invoice. */
  invoice: {
    id: string
    number: InvoiceNumber
    version: number
    content: InvoiceContent
    wasDownloaded: boolean
    hasOlderDetails: boolean
  } | null
  sender: Sender
  prefix: string
  /** The highest number used in each financial year. */
  highest: Record<number, number>
  pastClients: Client[]
  /** Came back from the preview because something is missing. */
  check: boolean
}

const never = () => () => undefined

/** Today's date and changes kept on this computer are only known in the browser, so the form waits for it. */
export function Editor(props: EditorProps) {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  )
  if (inBrowser) return <LoadedEditor {...props} />
  return (
    <div className="bg-canvas min-h-dvh">
      <TopBar title={props.invoice ? formatNumber(props.invoice.number) : undefined}>{null}</TopBar>
    </div>
  )
}

const emptyInvoice = (date: PlainDate): InvoiceContent => ({
  date,
  currency: "INR",
  client: { name: "", address: "", gstin: "", pan: "" },
  items: [],
})

const movedMessage = (number: InvoiceNumber, date: PlainDate): Message => ({
  type: "info",
  title: `Number is now ${formatNumber(number)}`,
  detail: `${formatDayAndMonth(date)} falls in ${financialYearLabel(number.fyStart)}.`,
})

function LoadedEditor({
  invoice,
  sender: firstSender,
  prefix,
  highest: firstHighest,
  pastClients,
  check,
}: EditorProps) {
  const [status, setStatus] = useState<SaveStatus>("none")
  /** The number it has. Null until the first save. */
  const [given, setGiven] = useState(invoice?.number ?? null)
  const [highest, setHighest] = useState(firstHighest)
  const [sender, setSender] = useState(firstSender)
  const [hasOlderDetails, setHasOlderDetails] = useState(invoice?.hasOlderDetails ?? false)
  const [version, setVersion] = useState<Version>("dark")
  const [busy, setBusy] = useState(false)
  const { message, show, clear } = useMessage()
  const leaving = useRef(false)
  const downloaded = useRef(invoice?.wasDownloaded ?? false)
  const toldAboutDownload = useRef(false)

  const [{ id, saver }] = useState(() => {
    const copy = readCopy(invoice?.id ?? null)
    const id = invoice?.id ?? copy?.id ?? crypto.randomUUID()
    const saver = createSaver({
      version: invoice?.version ?? 0,
      content: invoice?.content ?? emptyInvoice(today()),
      copy,
      send: (from, content) => sendInvoice(id, from, content),
      keep: (kept) => keepCopy(id, kept),
      isOnline: () => navigator.onLine,
    })
    return { id, saver }
  })
  const [state, dispatch] = useReducer(edit, null, () => open(saver.latest()))
  const { content } = state

  const fyStart = financialYearOf(content.date)
  const number = given ?? { prefix, fyStart, seq: (highest[fyStart] ?? 0) + 1 }
  // Only the last invoice of a year can move to another one. Any other would leave a gap.
  const canChangeYear = !given || highest[given.fyStart] === given.seq
  const problems = shownProblems(state)
  const errors: Partial<Record<FieldKey, string>> = Object.fromEntries(problems.map((p) => [p.field, p.message]))

  useEffect(() => {
    saver.listen({
      onStatus: setStatus,
      onSaved({ number: next, content: stored }) {
        setGiven(next)
        if (!given) window.history.replaceState(null, "", `/invoices/${id}`)
        if (given?.fyStart === next.fyStart) return
        setHighest((all) => ({
          ...all,
          ...(given && { [given.fyStart]: given.seq - 1 }),
          [next.fyStart]: Math.max(all[next.fyStart] ?? 0, next.seq),
        }))
        if (given) show(movedMessage(next, stored.date))
      },
    })
  }, [saver, given, id, show])

  useEffect(() => {
    saver.change(toSave(content))
  }, [saver, content])

  useEffect(() => {
    const connection = () => saver.connectionChanged()
    const hide = () => document.visibilityState === "hidden" && void saver.flush()
    const ask = (event: BeforeUnloadEvent) => !leaving.current && saver.isDirty() && event.preventDefault()
    addEventListener("online", connection)
    addEventListener("offline", connection)
    addEventListener("beforeunload", ask)
    document.addEventListener("visibilitychange", hide)
    return () => {
      removeEventListener("online", connection)
      removeEventListener("offline", connection)
      removeEventListener("beforeunload", ask)
      document.removeEventListener("visibilitychange", hide)
    }
  }, [saver])

  const act = (action: EditorAction) => {
    const next = edit(state, action)
    dispatch(action)
    if (JSON.stringify(next.content) === JSON.stringify(content)) return
    if (action.type === "date") {
      const year = financialYearOf(action.date)
      if (!given && year !== fyStart) {
        show(movedMessage({ prefix, fyStart: year, seq: (highest[year] ?? 0) + 1 }, action.date))
      }
      // A new number should show up straight away.
      setTimeout(() => void saver.flush())
    }
    if (downloaded.current && !toldAboutDownload.current) {
      toldAboutDownload.current = true
      show({ type: "info", title: "Already downloaded once", detail: "Send the client the new copy." })
    }
  }

  /** Shows every error and goes to the first. True when there are none. */
  const isReady = () => {
    const [first] = shownProblems(edit(state, { type: "check" }))
    clear()
    if (first) {
      flushSync(() => dispatch({ type: "check" }))
      const input = document.getElementById(first.field)
      input?.focus({ preventScroll: true })
      input?.scrollIntoView({ block: "center" })
      return false
    }
    if (!isSenderComplete(sender)) {
      show({ type: "error", title: "Not ready to download", detail: "Add your details in Settings first." })
      return false
    }
    return true
  }

  const checkedAtStart = useRef(false)
  useEffect(() => {
    if (!check || checkedAtStart.current) return
    checkedAtStart.current = true
    window.history.replaceState(null, "", location.pathname)
    // After this render, because the check renders again before it moves the cursor.
    setTimeout(isReady)
  })

  const download = async () => {
    if (!isReady()) return
    setBusy(true)
    // When it can't be saved, the top bar says why.
    if (await saver.flush()) {
      const name = pdfFileName(saver.number() ?? number, content.client.name)
      const file = await downloadPdf(id, version, name)
      if (file.ok) {
        downloaded.current = true
        show(pdfDownloaded(version, name))
      } else if (file.reason === "signed-out") setStatus("signed-out")
      else show(pdfFailed)
    }
    setBusy(false)
  }

  /** Saves before following a link in the top bar. It stays here if that fails. */
  const saveFirst = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || !saver.isDirty()) return
    event.preventDefault()
    const { href } = event.currentTarget
    if (await saver.flush()) location.assign(href)
  }

  const takeLatestDetails = async () => {
    setBusy(true)
    const latest = await fetchLatestDetails(id)
    setBusy(false)
    if (latest === "signed-out") return setStatus("signed-out")
    if (!latest) {
      return show({ type: "error", title: "Couldn’t get your details", detail: "Check your connection and try again." })
    }
    setSender(latest)
    setHasOlderDetails(false)
  }

  const notReady: Message | null = state.checked
    ? { type: "error", title: "Not ready to download", detail: describeProblems(problems, content.items) ?? "" }
    : null
  const olderDetails: Message | null = hasOlderDetails
    ? {
        type: "info",
        title: "Your settings have changed",
        detail: "This invoice has the older details.",
        action: <Button onClick={takeLatestDetails}>Use latest details</Button>,
      }
    : null

  const isBlank = !given && !saver.isDirty()
  return (
    <div className="bg-canvas min-h-dvh" onBlur={() => void saver.flush()}>
      <TopBar title={formatNumber(number)} status={<SaveIndicator status={status} />} onLeave={saveFirst}>
        <VersionSwitch version={version} onChange={setVersion} />
        {isBlank ? (
          <Button icon={Eye} aria-disabled title="Type something first">
            Preview
          </Button>
        ) : (
          <ButtonLink icon={Eye} href={`/invoices/${id}/preview`} onClick={saveFirst}>
            Preview
          </ButtonLink>
        )}
        <Button variant="primary" icon={Download} loading={busy} aria-disabled={state.checked} onClick={download}>
          {busy ? "Making PDF…" : "Download PDF"}
        </Button>
      </TopBar>
      <main>
        <InvoiceForm
          content={content}
          number={number}
          sender={sender}
          version={version}
          pastClients={pastClients}
          errors={errors}
          dates={canChangeYear ? undefined : financialYearRange(fyStart)}
          act={act}
        />
      </main>
      <MessageArea
        message={notReady ?? message ?? olderDetails}
        onDismiss={notReady ? undefined : message ? clear : () => setHasOlderDetails(false)}
      />
      {status === "signed-out" && (
        <Dialog
          title="You’ve been signed out"
          text="Your changes are kept on this computer. Sign in again to save them."
          buttons={
            <Button
              variant="primary"
              onClick={() => {
                leaving.current = true
                void signInWithGoogle(location.pathname)
              }}
            >
              Continue with Google
            </Button>
          }
        />
      )}
      {status === "conflict" && (
        <Dialog
          title="Changed in another tab"
          text="This invoice was edited in another tab. Reload to see the latest version before you carry on."
          buttons={
            <Button
              variant="primary"
              onClick={() => {
                leaving.current = true
                location.reload()
              }}
            >
              Reload
            </Button>
          }
        />
      )}
    </div>
  )
}
