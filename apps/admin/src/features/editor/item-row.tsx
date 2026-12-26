"use client"

import { useSortable } from "@dnd-kit/sortable"
import { GripVertical, Trash2 } from "lucide-react"
import { NumericFormat } from "react-number-format"
import { cn } from "@/components/cn"
import { TextArea } from "@/components/text-area"
import { currencySuffix, currencySymbol, MAX_AMOUNT } from "@/domain/money"
import type { FieldKey } from "@/domain/readiness"
import { LIMITS } from "@/domain/schemas"
import type { Currency, Item } from "@/domain/types"
import { errorProps, FieldBox, FieldError } from "./editor-field"
import type { EditorAction } from "./state"

type ItemRowProps = {
  item: Item
  /** Its place in the list, from 1. */
  place: number
  currency: Currency
  errors: Partial<Record<FieldKey, string>>
  /** The empty row at the end can't be moved or deleted. */
  isLast: boolean
  act: (action: EditorAction) => void
  onDelete: () => void
  onEnter: () => void
}

export function ItemRow({ item, place, currency, errors, isLast, act, onDelete, onEnter }: ItemRowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: isLast,
  })
  const work = `items.${item.id}.work` as const
  const amount = `items.${item.id}.amount` as const
  const control =
    "transition-opacity absolute top-1.5 grid size-6.5 cursor-pointer place-items-center rounded-xs opacity-0 outline-none group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:ring-2 focus-visible:ring-accent"
  return (
    <div
      ref={setNodeRef}
      role="group"
      aria-label={`Item ${place}`}
      style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}
      className={cn(
        "group relative mx-[34px] grid grid-cols-[492.7px_135.2px] gap-x-[20.8px] rounded-xs px-[28.4px] pt-[7.8px] pb-1 transition-colors",
        isDragging
          ? "bg-raised text-light outline-accent z-10 shadow-lg outline-[1.5px]"
          : !isLast && "hover:bg-[color-mix(in_srgb,currentColor_9%,transparent)]",
      )}
    >
      <FieldBox error={errors[work]}>
        <TextArea
          {...errorProps(work, errors[work])}
          aria-label={`Work, item ${place}`}
          placeholder="Describe the work"
          value={item.work}
          maxLength={LIMITS.work}
          onChange={(event) => act({ type: "item", id: item.id, change: { work: event.target.value } })}
        />
      </FieldBox>
      <FieldBox error={errors[amount]}>
        <NumericFormat
          {...errorProps(amount, errors[amount])}
          aria-label={`Amount, item ${place}`}
          placeholder="Enter amount"
          value={item.amount ?? ""}
          onValueChange={({ floatValue }, { source }) => {
            if (source === "event") act({ type: "item", id: item.id, change: { amount: floatValue ?? null } })
          }}
          onKeyDown={(event) => event.key === "Enter" && onEnter()}
          prefix={currencySymbol(currency)}
          suffix={currencySuffix(currency)}
          thousandSeparator=","
          thousandsGroupStyle={currency === "INR" ? "lakh" : "thousand"}
          decimalScale={0}
          allowNegative={false}
          isAllowed={({ floatValue = 0 }) => floatValue <= MAX_AMOUNT}
          inputMode="numeric"
          autoComplete="off"
          className="block w-full bg-transparent text-right font-medium placeholder:font-normal"
        />
      </FieldBox>
      <FieldError field={work} error={errors[work]} className="col-start-1" />
      <FieldError field={amount} error={errors[amount]} className="col-start-2 text-right" />
      {!isLast && (
        <>
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Move item ${place}`}
            className={cn(control, "left-px cursor-grab touch-none", isDragging && "cursor-grabbing opacity-100")}
          >
            <GripVertical aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Delete item ${place}`}
            onClick={onDelete}
            className={cn(control, "right-px text-(--field-danger)", isDragging && "invisible")}
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        </>
      )}
    </div>
  )
}
