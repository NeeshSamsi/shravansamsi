"use client"

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { type FormEvent, type ReactNode, useLayoutEffect, useRef } from "react"
import type { PlainDate } from "@/domain/dates"
import { formatNumber, type InvoiceNumber } from "@/domain/invoice-number"
import type { FieldKey } from "@/domain/readiness"
import type { Client, InvoiceContent, Sender, Version } from "@/domain/types"
import { COLOURS } from "@/invoice-layout/colours"
import { BlockSvg } from "@/invoice-layout/invoice-svg"
import { editorBlocks, PAGE, splitItems } from "@/invoice-layout/layout"
import { widthOf } from "@/invoice-layout/measure"
import { ClientFields } from "./client-fields"
import { CurrencyField } from "./currency-field"
import { DateField } from "./date-field"
import { ItemRow } from "./item-row"
import { dealRows } from "./pages"
import type { EditorAction } from "./state"

/** The editor shows the invoice at 1.3 times its size. */
const px = (points: number) => points * 1.3

/** From the right edge of the paper to the currency, 14 px left of the Amount heading. */
const CURRENCY_RIGHT = px(PAGE.width - 547) + px(widthOf("AMOUNT", "darker-800", 18, -0.02)) + 15.5

type InvoiceFormProps = {
  content: InvoiceContent
  number: InvoiceNumber
  sender: Sender
  version: Version
  pastClients: Client[]
  errors: Partial<Record<FieldKey, string>>
  dates?: { first: PlainDate; last: PlainDate }
  act: (action: EditorAction) => void
}

/**
 * The invoice as something to type in. The fixed parts are drawn by the same code as the PDF, and the fields sit
 * between them. It can be taller than a page, because it also shows empty fields and errors.
 */
export function InvoiceForm(props: InvoiceFormProps) {
  const { content, number, sender, version, pastClients, errors, dates, act } = props
  const invoice = { ...content, number }
  const split = splitItems(invoice, sender)
  const blocks = editorBlocks(invoice, sender)
  const pages = dealRows(content.items, split)
  const { paper, ink } = COLOURS[version]
  const keepCursor = useCursorAcrossPages(split.join())

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const drop = ({ active, over }: DragEndEvent) => {
    if (over && over.id !== active.id) act({ type: "move", id: String(active.id), over: String(over.id) })
  }
  const focusWork = (index: number) => {
    const id = content.items[index]?.id
    if (id) document.getElementById(`items.${id}.work`)?.focus()
  }
  const place = (id: string | number) => content.items.findIndex((item) => item.id === id) + 1

  const headings = (first: boolean) => (
    <div className="relative mb-[7.8px]">
      <BlockSvg block={blocks.table} version={version} label="Particulars and amount" />
      {first && (
        <div className="absolute top-3" style={{ right: CURRENCY_RIGHT }}>
          <CurrencyField currency={content.currency} onPick={(currency) => act({ type: "currency", currency })} />
        </div>
      )}
    </div>
  )

  return (
    <form
      className="paper-column grid gap-8 py-10 text-[14.3px] leading-[20.8px]"
      onSubmit={(event) => event.preventDefault()}
      {...keepCursor}
    >
      <DndContext
        id="items"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={drop}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Press Space to pick up this item, the arrow keys to move it, and Space again to put it down. Escape cancels.",
          },
          announcements: {
            onDragStart: ({ active }) => `Picked up item ${place(active.id)}.`,
            onDragOver: ({ active, over }) =>
              over ? `Item ${place(active.id)} is at place ${place(over.id)}.` : undefined,
            onDragEnd: ({ over }) => (over ? `Put down at place ${place(over.id)}.` : "Put back."),
            onDragCancel: () => "Put back.",
          },
        }}
      >
        <SortableContext items={content.items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
          {pages.map((rows, index) => {
            const isLast = index === pages.length - 1
            return (
              <Paper key={index} paper={paper} ink={ink} isLight={version === "light"}>
                {index === 0 ? (
                  <>
                    <BlockSvg block={blocks.top} version={version} label="Your name and contact details" />
                    <div className="relative">
                      {[266, 402.5].map((x) => (
                        <div
                          key={x}
                          className="absolute bottom-0 w-px bg-current opacity-70"
                          style={{ left: px(x), top: px(blocks.headingY - blocks.top.height) }}
                        />
                      ))}
                      <div style={{ marginLeft: px(48), width: px(202) }}>
                        <ClientFields client={content.client} pastClients={pastClients} errors={errors} act={act} />
                      </div>
                      <p className="absolute top-0" style={{ left: px(282.5) }}>
                        <span className="sr-only">Invoice number: </span>
                        {formatNumber(number)}
                      </p>
                      <div className="absolute top-0" style={{ left: px(419), width: px(128) }}>
                        <DateField
                          date={content.date}
                          within={dates}
                          headingOffset={px(blocks.top.height - blocks.headingY)}
                          onPick={(date) => act({ type: "date", date })}
                        />
                      </div>
                    </div>
                    <div className="h-[31.2px]" />
                  </>
                ) : (
                  <BlockSvg
                    block={blocks.later(index + 1, pages.length)}
                    version={version}
                    label="Invoice, continued"
                  />
                )}
                {(rows.length > 0 || isLast) && headings(index === 0)}
                {rows.map((item) => {
                  const at = place(item.id)
                  return (
                    <ItemRow
                      key={item.id}
                      item={item}
                      place={at}
                      currency={content.currency}
                      errors={errors}
                      isLast={at === content.items.length}
                      act={act}
                      onDelete={() => {
                        // The next row takes this one's place, so the cursor goes there.
                        focusWork(at)
                        act({ type: "delete", id: item.id })
                      }}
                      onEnter={() => focusWork(at)}
                    />
                  )
                })}
                <div className="mt-auto pt-3.5">
                  <BlockSvg
                    block={isLast ? blocks.end : blocks.continued(index + 1, pages.length)}
                    version={version}
                    label={isLast ? "Total, bank details and signature" : `Continued on page ${index + 2}`}
                  />
                </div>
              </Paper>
            )
          })}
        </SortableContext>
      </DndContext>
    </form>
  )
}

function Paper({
  paper,
  ink,
  isLight,
  children,
}: {
  paper: string
  ink: string
  isLight: boolean
  children: ReactNode
}) {
  return (
    <div
      className={`relative flex flex-col ${isLight ? "light-paper" : ""}`}
      style={{ background: paper, color: ink, minHeight: px(PAGE.height) }}
    >
      <div aria-hidden className="border-accent absolute" style={{ inset: px(16), borderWidth: px(8) }} />
      <div className="relative flex flex-1 flex-col">{children}</div>
    </div>
  )
}

/**
 * When a row moves to another page while he types in it, the browser drops the cursor. This puts it back.
 */
function useCursorAcrossPages(split: string) {
  const typing = useRef<{ id: string; fromEnd: number } | null>(null)
  useLayoutEffect(() => {
    if (!typing.current || document.activeElement !== document.body) return
    const { id, fromEnd } = typing.current
    const input = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null
    input?.focus()
    input?.setSelectionRange(input.value.length - fromEnd, input.value.length - fromEnd)
  }, [split])
  return {
    onInputCapture: ({ target }: FormEvent) => {
      const { id, value, selectionEnd } = target as HTMLInputElement
      typing.current = { id, fromEnd: value.length - (selectionEnd ?? value.length) }
    },
    onBlur: () => {
      typing.current = null
    },
  }
}
