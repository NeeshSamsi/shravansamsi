"use client"

import { Check, Info, TriangleAlert, X } from "lucide-react"
import { type ReactNode, useCallback, useEffect, useState } from "react"
import { cn } from "./cn"

export type Message = {
  type: "success" | "error" | "info"
  title: string
  detail: string
  action?: ReactNode
}

const ICONS = {
  success: <Check aria-hidden className="text-accent size-5" />,
  error: <TriangleAlert aria-hidden className="text-danger size-5" />,
  info: <Info aria-hidden className="size-5" />,
}

const SHOWN_FOR = 6000

/** Holds one message. Success and info go away by themselves, unless they have a button. */
export function useMessage() {
  const [message, setMessage] = useState<Message | null>(null)
  useEffect(() => {
    if (!message || message.type === "error" || message.action) return
    const timer = setTimeout(() => setMessage(null), SHOWN_FOR)
    return () => clearTimeout(timer)
  }, [message])
  return { message, show: setMessage, clear: useCallback(() => setMessage(null), []) }
}

type MessageAreaProps = {
  message: Message | null
  onDismiss?: () => void
  /** 40 px from the edges at home, 48 px everywhere else. */
  edge?: "home" | "page"
}

/** The one place for messages, bottom right. Screen readers hear errors at once and the rest when they are idle. */
export function MessageArea({ message, onDismiss, edge = "page" }: MessageAreaProps) {
  const card = message && (
    <div
      key={message.title}
      className="animate-rise-in group border-line bg-raised relative flex max-w-90 gap-3 rounded-xs border py-3.5 pr-5 pl-4"
    >
      <span className={cn("shrink-0", message.action ? "pt-2" : "self-center")}>{ICONS[message.type]}</span>
      <div className="min-w-0">
        <p className="text-[14px] font-semibold">{message.title}</p>
        <p className="text-light/90 mt-0.5 text-[12px] wrap-anywhere">{message.detail}</p>
        {message.action && <div className="mt-3">{message.action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onDismiss}
          className="focusable border-line bg-raised hover:bg-pressed absolute -top-2.5 -right-2.5 grid size-6 cursor-pointer place-items-center rounded-xs border opacity-0 transition-[background-color,opacity] group-hover:opacity-100 focus-visible:opacity-100"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      )}
    </div>
  )
  const isError = message?.type === "error"
  return (
    <div className={cn("fixed z-30", edge === "home" ? "right-10 bottom-10" : "right-12 bottom-12")}>
      <div role="status">{isError ? null : card}</div>
      <div role="alert">{isError ? card : null}</div>
    </div>
  )
}
