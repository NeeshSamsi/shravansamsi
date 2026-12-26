"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker } from "react-day-picker"
import { parts, type PlainDate, today } from "@/domain/dates"

const toDate = (date: PlainDate) => {
  const { year, month, day } = parts(date)
  return new Date(year, month - 1, day)
}

type CalendarProps = {
  selected: PlainDate
  onSelect: (date: PlainDate) => void
  /** Days outside this can't be picked. */
  within?: { first: PlainDate; last: PlainDate }
}

export function Calendar({ selected, onSelect, within }: CalendarProps) {
  const range = within && { from: toDate(within.first), to: toDate(within.last) }
  const arrow =
    "focusable transition-colors grid size-9 cursor-pointer place-items-center rounded-xs hover:bg-pressed aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent"
  return (
    <DayPicker
      mode="single"
      required
      autoFocus
      showOutsideDays
      selected={toDate(selected)}
      defaultMonth={toDate(selected)}
      onSelect={(date) => onSelect(today(date))}
      weekStartsOn={0}
      disabled={range && { before: range.from, after: range.to }}
      startMonth={range?.from}
      endMonth={range?.to}
      components={{
        Chevron: ({ orientation }) =>
          orientation === "left" ? <ChevronLeft className="size-4.5" /> : <ChevronRight className="size-4.5" />,
      }}
      labels={{
        labelDayButton: (date, { selected }) =>
          `${date.toLocaleDateString("en-GB", { dateStyle: "long" })}${selected ? ", selected" : ""}`,
      }}
      classNames={{
        root: "relative w-[278px]",
        nav: "absolute -inset-x-2 -top-2 flex justify-between",
        button_previous: arrow,
        button_next: arrow,
        month_caption: "flex h-5 items-center justify-center",
        caption_label: "display text-[20px] font-bold",
        month_grid: "border-separate border-spacing-0.5 -m-0.5",
        weekday: "h-[36.5px] w-9.5 p-0 pt-[12.5px] text-[13px] font-normal text-muted",
        day: "size-9.5 h-9 p-0",
        day_button:
          "transition-colors size-full cursor-pointer rounded-xs text-[13px] outline-none hover:bg-pressed focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default disabled:hover:bg-transparent",
        // 40% in the design. That is too faint to read.
        outside: "opacity-55",
        disabled: "opacity-25",
        selected: "[&>button]:bg-accent [&>button]:font-semibold [&>button]:text-dark [&>button]:hover:bg-accent",
      }}
    />
  )
}
