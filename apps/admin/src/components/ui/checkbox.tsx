"use client"

import { Check } from "lucide-react"
import { Checkbox as Radix } from "radix-ui"

type CheckboxProps = { label: string; checked: boolean; onChange: (checked: boolean) => void }

export function Checkbox({ label, checked, onChange }: CheckboxProps) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-[14px] font-medium">
      <Radix.Root
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
        className="focusable border-muted hover:border-light data-[state=checked]:border-accent data-[state=checked]:bg-accent grid size-5 shrink-0 cursor-pointer place-items-center rounded-xs border transition-colors"
      >
        <Radix.Indicator className="animate-fade-in">
          <Check aria-hidden className="text-dark size-3.5" strokeWidth={2.5} />
        </Radix.Indicator>
      </Radix.Root>
      {label}
    </label>
  )
}
