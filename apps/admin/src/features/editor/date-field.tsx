"use client"

import { Calendar as CalendarIcon } from "lucide-react"
import { Popover } from "radix-ui"
import { useState } from "react"
import { Calendar } from "@/components/ui/calendar"
import { formatDate, type PlainDate } from "@/domain/dates"

type DateFieldProps = {
  date: PlainDate
  onPick: (date: PlainDate) => void
  /** Days outside this can't be picked. */
  within?: { first: PlainDate; last: PlainDate }
  /** How far above the date its heading is. */
  headingOffset: number
}

export function DateField({ date, onPick, within, headingOffset }: DateFieldProps) {
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <div className="field pb-[5px]" data-open={open}>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label={`Date: ${formatDate(date)}`}
              className="block w-full cursor-pointer text-left"
            >
              {formatDate(date)}
            </button>
          </Popover.Trigger>
        </div>
      </Popover.Anchor>
      <button
        type="button"
        aria-hidden
        tabIndex={-1}
        onClick={() => setOpen(true)}
        style={{ top: -headingOffset - 2 }}
        className="absolute right-0 cursor-pointer"
      >
        <CalendarIcon className="size-4.5" />
      </button>
      <Popover.Portal>
        <Popover.Content
          align="end"
          alignOffset={-8}
          sideOffset={7}
          aria-label="Choose a date"
          // The calendar puts the cursor on the picked day by itself.
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="animate-drop-in data-[state=closed]:animate-fade-out border-line bg-raised text-light z-30 rounded-xs border p-4 outline-none"
        >
          <Calendar
            selected={date}
            within={within}
            onSelect={(picked) => {
              setOpen(false)
              if (picked !== date) onPick(picked)
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
