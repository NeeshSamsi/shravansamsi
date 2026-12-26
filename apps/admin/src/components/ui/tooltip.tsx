"use client"

import { Tooltip as Radix } from "radix-ui"
import type { ReactNode } from "react"
import { cn } from "../cn"

export const TooltipProvider = Radix.Provider

type TooltipProps = {
  /** The button it explains. */
  children: ReactNode
  text: string
  align?: "center" | "end"
  className?: string
}

/** Shows on hover and on keyboard focus. */
export function Tooltip({ children, text, align = "center", className }: TooltipProps) {
  return (
    <Radix.Root>
      <Radix.Trigger asChild>{children}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          side="bottom"
          align={align}
          sideOffset={8}
          collisionPadding={24}
          className={cn(
            "animate-fade-in data-[state=closed]:animate-fade-out bg-light text-dark z-50 rounded-xs px-2.5 py-[7px] text-[12px] leading-[1.2] font-medium select-none",
            className,
          )}
        >
          {text}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
