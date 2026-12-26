import { ArrowLeft } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"
import { ButtonLink } from "./ui/button"

type TopBarProps = {
  /** The invoice number. The settings bar has none. */
  title?: string
  status?: ReactNode
  onLeave?: ComponentProps<"a">["onClick"]
  children: ReactNode
}

export function TopBar({ title, status, onLeave, children }: TopBarProps) {
  return (
    <header className="border-line bg-dark sticky top-0 z-20 flex h-16 items-center justify-between border-b py-3 pr-6 pl-3">
      <div className="flex min-w-0 items-center gap-5">
        <ButtonLink variant="ghost" icon={ArrowLeft} href="/" onClick={onLeave}>
          Invoices
        </ButtonLink>
        {title && <h1 className="display text-[22px] font-extrabold whitespace-nowrap">{title}</h1>}
        {status}
      </div>
      <div className="flex shrink-0 items-center gap-4">{children}</div>
    </header>
  )
}
