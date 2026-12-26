"use client"

import { ChevronDown } from "lucide-react"
import { Select } from "radix-ui"
import { currencySymbol } from "@/domain/money"
import { CURRENCIES, type Currency } from "@/domain/types"

const NAMES: Record<Currency, string> = { INR: "Indian rupee", USD: "US dollar", GBP: "British pound" }

export function CurrencyField({ currency, onPick }: { currency: Currency; onPick: (currency: Currency) => void }) {
  return (
    <Select.Root value={currency} onValueChange={(value) => onPick(value as Currency)}>
      <Select.Trigger
        aria-label={`Currency: ${NAMES[currency]}`}
        className="focus-visible:outline-accent flex cursor-pointer items-center gap-1 border-b border-(--field-line) pb-[3px] text-[12px] leading-[17px] font-semibold transition-[border-color,box-shadow] outline-none hover:border-(--field-active) hover:shadow-[0_1px_0_var(--field-active)] focus-visible:outline-2 focus-visible:outline-offset-4 data-[state=open]:border-(--field-active) data-[state=open]:shadow-[0_1px_0_var(--field-active)]"
      >
        {currency}
        <ChevronDown aria-hidden className="size-3.5" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          align="end"
          sideOffset={6}
          className="animate-drop-in border-line bg-raised text-light z-30 w-55 rounded-xs border p-1.5"
        >
          <Select.Viewport>
            {CURRENCIES.map((code) => (
              <Select.Item
                key={code}
                value={code}
                className="group data-highlighted:bg-canvas flex cursor-pointer items-center rounded-xs p-2.5 leading-[17px] outline-none"
              >
                <span aria-hidden className="group-data-[state=checked]:text-accent w-6 text-[14px] font-semibold">
                  {currencySymbol(code)}
                </span>
                <Select.ItemText>
                  <span className="text-[14px] font-medium">{NAMES[code]}</span>
                </Select.ItemText>
                <span aria-hidden className="text-muted ml-auto text-[12px]">
                  {code}
                </span>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}
