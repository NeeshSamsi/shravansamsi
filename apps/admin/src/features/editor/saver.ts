import type { InvoiceNumber } from "@/domain/invoice-number"
import { hasContent } from "@/domain/readiness"
import type { InvoiceContent } from "@/domain/types"

export type SaveStatus = "none" | "saving" | "saved" | "offline" | "failing" | "signed-out" | "conflict"

export type Answer =
  | { kind: "saved"; version: number; number: InvoiceNumber }
  /** The server said no, so nothing was saved. */
  | { kind: "failed" }
  /** Nothing came back. It may or may not have been saved. */
  | { kind: "no-answer" }
  | { kind: "signed-out" }
  | { kind: "conflict" }

/** Changes kept on this computer until they are saved. `sent` is a save that was never answered. */
export type LocalCopy = { version: number; content: InvoiceContent; sent: InvoiceContent | null }

type SaverOptions = {
  /** The saved version. 0 means the invoice doesn't exist yet. */
  version: number
  content: InvoiceContent
  copy: LocalCopy | null
  send: (version: number, content: InvoiceContent) => Promise<Answer>
  keep: (copy: LocalCopy | null) => void
  isOnline: () => boolean
}

type Listener = {
  onStatus: (status: SaveStatus) => void
  onSaved: (saved: { number: InvoiceNumber; content: InvoiceContent }) => void
}

const TYPING_PAUSE = 800
const FIRST_RETRY = 2000
const LONGEST_RETRY = 60_000

const same = (a: InvoiceContent, b: InvoiceContent) => JSON.stringify(a) === JSON.stringify(b)

/** Saves an invoice while it is being typed. One save at a time, always the newest content, until it is stored. */
export function createSaver({ copy, send, keep, isOnline, ...start }: SaverOptions) {
  let version = start.version
  let saved = start.content
  let latest = start.content
  /** Sent without an answer. It goes first when trying again, so the server can recognise it. */
  let sent: InvoiceContent | null = null
  let running: Promise<boolean> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  let stopped = false
  let number: InvoiceNumber | null = null
  let listener: Listener | null = null

  const onStatus = (status: SaveStatus) => listener?.onStatus(status)

  if (copy) {
    if (copy.version === version || (copy.sent && same(copy.sent, saved))) {
      latest = copy.content
      sent = copy.sent
      if (sent && same(sent, saved)) sent = null
    } else {
      keep(null)
    }
  }

  const isDirty = () => sent !== null || (!same(latest, saved) && (version > 0 || hasContent(latest)))
  const remember = () => keep({ version, content: latest, sent })
  const schedule = (delay: number) => {
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), delay)
  }

  async function run(): Promise<boolean> {
    clearTimeout(timer)
    while (isDirty()) {
      if (stopped) return false
      if (!isOnline()) {
        remember()
        onStatus("offline")
        return false
      }
      const content: InvoiceContent = sent ?? latest
      sent = content
      remember()
      const answer = await send(version, content)
      switch (answer.kind) {
        case "saved":
          version = answer.version
          saved = content
          sent = null
          failures = 0
          number = answer.number
          listener?.onSaved({ number, content })
          break
        case "conflict":
          stopped = true
          keep(null)
          onStatus("conflict")
          return false
        case "signed-out":
          stopped = true
          sent = null
          remember()
          onStatus("signed-out")
          return false
        case "failed":
          sent = null
        // falls through
        case "no-answer":
          remember()
          onStatus(isOnline() ? "failing" : "offline")
          schedule(Math.min(FIRST_RETRY * 2 ** failures, LONGEST_RETRY))
          failures++
          return false
      }
    }
    keep(null)
    onStatus(version > 0 ? "saved" : "none")
    return true
  }

  /** Saves now. True once everything is stored. */
  function flush(): Promise<boolean> {
    running ??= run().finally(() => (running = null))
    return running
  }

  return {
    flush,
    isDirty,
    latest: () => latest,
    /** The number the last save came back with. */
    number: () => number,
    listen(to: Listener) {
      listener = to
    },
    change(content: InvoiceContent) {
      latest = content
      if (stopped) return
      if (!isDirty()) {
        clearTimeout(timer)
        keep(null)
        onStatus(version > 0 ? "saved" : "none")
        return
      }
      remember()
      // While it is failing, the next try is already on its way.
      if (failures > 0) return
      onStatus(isOnline() ? "saving" : "offline")
      schedule(TYPING_PAUSE)
    },
    /** Call when the browser goes online or offline. */
    connectionChanged() {
      if (stopped) return
      if (!isOnline()) onStatus("offline")
      else {
        failures = 0
        void flush()
      }
    },
  }
}

export type Saver = ReturnType<typeof createSaver>
