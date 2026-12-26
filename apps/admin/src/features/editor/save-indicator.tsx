import { Check, CloudOff, LoaderCircle, TriangleAlert } from "lucide-react"
import type { SaveStatus } from "./saver"

const SHOWN = {
  saving: {
    Icon: LoaderCircle,
    text: "Saving…",
    look: "text-muted [&_svg]:animate-spin",
  },
  saved: { Icon: Check, text: "All changes saved", look: "text-muted" },
  offline: { Icon: CloudOff, text: "Offline. Changes will save when you reconnect.", look: "text-danger" },
  failing: { Icon: TriangleAlert, text: "Couldn’t save. Trying again…", look: "text-danger" },
} as const

export function SaveIndicator({ status }: { status: SaveStatus }) {
  const shown = status in SHOWN ? SHOWN[status as keyof typeof SHOWN] : null
  return (
    <p role="status" className={`min-w-0 text-[13px] font-medium ${shown?.look ?? ""}`}>
      {shown && (
        <span key={status} className="animate-fade-in flex min-w-0 items-center gap-2">
          <shown.Icon aria-hidden className="size-4 shrink-0" />
          {shown.text}
        </span>
      )}
    </p>
  )
}
