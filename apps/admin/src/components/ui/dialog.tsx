"use client"

import { Dialog as Radix } from "radix-ui"
import { type ReactNode, useState } from "react"

type DialogProps = {
  title: string
  text: string
  /** What Escape and a click outside do. Leave it out when there is nothing safe to go back to. */
  onClose?: () => void
  /** The buttons, bottom right. */
  buttons: ReactNode
  children?: ReactNode
}

/** An open dialog. Render it only while it should be seen. */
export function Dialog({ title, text, onClose, buttons, children }: DialogProps) {
  const [opener] = useState(() => document.activeElement)
  return (
    <Radix.Root open onOpenChange={(open) => (open ? undefined : onClose?.())}>
      <Radix.Portal>
        <Radix.Overlay className="animate-fade-in bg-dark/80 fixed inset-0 z-40" />
        <Radix.Content
          // Radix only gives focus back to its own trigger button.
          onCloseAutoFocus={() => opener instanceof HTMLElement && opener.focus()}
          className="animate-grow-in border-line bg-raised fixed top-1/2 left-1/2 z-50 grid w-120 -translate-1/2 gap-6 rounded-xs border p-8 outline-none"
        >
          <Radix.Title className="display text-[32px] font-black">{title}</Radix.Title>
          <Radix.Description className="text-[14px]">{text}</Radix.Description>
          {children}
          <div className="flex justify-end gap-3">{buttons}</div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
