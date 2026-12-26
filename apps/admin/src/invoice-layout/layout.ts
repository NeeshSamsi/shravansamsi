import { formatDate } from "@/domain/dates"
import { formatNumber, type InvoiceNumber } from "@/domain/invoice-number"
import { amountInWords, currencySuffix, currencySymbol, formatAmount, groupDigits, totalOf } from "@/domain/money"
import { filledItems } from "@/domain/readiness"
import type { InvoiceContent, Sender } from "@/domain/types"
import { FOOTER_ICONS } from "./icons"
import { baselineIn, capHeightOf, drawable, type FontKey, widthOf, wrap } from "./measure"

/**
 * Works out where everything on the invoice goes, in points, on A4 pages of 595 × 842.
 * The preview and the PDF both draw exactly what this returns. Neither wraps or measures text.
 */

export const PAGE = { width: 595, height: 842 } as const

/** `ink` and `paper` depend on the version. `accent` and `dark` don't. */
export type Paint = "ink" | "paper" | "accent" | "dark"

export type Shape =
  | {
      kind: "text"
      text: string
      x: number
      baseline: number
      font: FontKey
      size: number
      spacing: number
      paint: Paint
    }
  | { kind: "rect"; x: number; y: number; width: number; height: number; paint: Paint }
  | { kind: "frame"; x: number; y: number; width: number; height: number; thickness: number; paint: Paint }
  | { kind: "path"; d: string; x: number; y: number; scale: number; paint: Paint }

export type Link = { x: number; y: number; width: number; height: number; url: string; label: string }

export type Page = { shapes: Shape[]; links: Link[] }

export type InvoiceToDraw = InvoiceContent & { number: InvoiceNumber }

const LEFT = 48
const RIGHT = 547
const WIDTH = RIGHT - LEFT
const TOP = 64
const GAP = 24
const LINE = 16
const HAIRLINE = 0.5

const COLUMNS = [
  { heading: "To", x: 48, width: 202 },
  { heading: "Invoice no.", x: 282.5, width: 104 },
  { heading: "Date", x: 419, width: 128 },
] as const
const DIVIDERS = [266, 402.5]

const ITEM_WIDTH = 379
const ITEM_PADDING = 6

const TOTAL_BOTTOM = 577
const TOTAL_PADDING = { top: 16, bottom: 18, side: 12 }
const PAYMENT_TOP = 601
const FOOTER_RULE = 751.5
const FOOTER_TOP = 776
const CONTINUED_RULE = 703
const BANK_ROW = 20

/** The least space between the last item and whatever is under it. */
const CLEARANCE = 16

const TOTAL_SIZE = { largest: 32, smallest: 20, step: 0.5 }

const BODY = { font: "montserrat-400", size: 11, spacing: 0 } as const
const STRONG = { font: "montserrat-500", size: 11, spacing: 0 } as const
const BOLD = { font: "montserrat-700", size: 11, spacing: 0 } as const
const WORDS = { font: "montserrat-600", size: 11, spacing: 0 } as const
const HEADING = { font: "darker-800", size: 18, spacing: -0.02 } as const
const TITLE = { font: "darker-900", size: 32, spacing: -0.02 } as const
const FOOTER = { font: "darker-700", size: 16, spacing: -0.02 } as const

type Style = { font: FontKey; size: number; spacing: number }

/** Collects the shapes of one page. */
class PageBuilder {
  readonly page: Page = { shapes: [], links: [] }

  text(text: string, x: number, baseline: number, style: Style, paint: Paint = "ink") {
    const visible = drawable(text, style.font)
    if (visible) this.page.shapes.push({ kind: "text", text: visible, x, baseline, ...style, paint })
    return measure(visible, style)
  }

  textRight(text: string, right: number, baseline: number, style: Style, paint: Paint = "ink") {
    const visible = drawable(text, style.font)
    return this.text(visible, right - measure(visible, style), baseline, style, paint)
  }

  /** Text whose lines are 16 pt high, starting at `y`. */
  lines(lines: readonly string[], x: number, y: number, style: Style = BODY) {
    lines.forEach((line, i) => this.text(line, x, y + i * LINE + baselineIn(LINE, style.font, style.size), style))
  }

  /** Capitals whose tops sit at `y`. */
  heading(text: string, x: number, y: number, style: Style = HEADING) {
    this.text(text.toUpperCase(), x, y + capHeightOf(style.font, style.size), style)
  }

  headingRight(text: string, right: number, y: number, style: Style = HEADING) {
    this.textRight(text.toUpperCase(), right, y + capHeightOf(style.font, style.size), style)
  }

  rule(x: number, y: number, width: number) {
    this.page.shapes.push({ kind: "rect", x, y, width, height: HAIRLINE, paint: "ink" })
  }

  rect(x: number, y: number, width: number, height: number, paint: Paint) {
    this.page.shapes.push({ kind: "rect", x, y, width, height, paint })
  }

  link(url: string, label: string, x: number, y: number, width: number, height: number) {
    this.page.links.push({ url, label, x, y, width, height })
  }
}

const measure = (text: string, { font, size, spacing }: Style) => widthOf(text, font, size, spacing)

/** His name, on a patch of background that breaks the frame. */
function drawName(page: PageBuilder, name: string) {
  const text = name.toUpperCase()
  let size = 40
  while (size > 16 && widthOf(text, "darker-900", size, -0.02) > 480) size -= 1
  const style = { font: "darker-900", size, spacing: -0.02 } as const
  const cap = capHeightOf(style.font, size)
  // Starts 2 pt outside the frame, or a hairline of it shows on screens.
  page.rect(14, 14, measure(text, style) + 10, cap + 10, "paper")
  page.text(text, 16, 16 + cap, style)
}

function drawFrame(page: PageBuilder, name: string) {
  page.page.shapes.push({ kind: "frame", x: 16, y: 16, width: 563, height: 810, thickness: 8, paint: "accent" })
  drawName(page, name)
}

/** Labels and values in two columns, with the longest value touching the right edge. */
function drawPairs(page: PageBuilder, y: number, pairs: { label: string; value: string; url?: string }[]) {
  const shown = pairs.filter((pair) => pair.value)
  const valuesX = RIGHT - Math.max(0, ...shown.map((p) => measure(p.value, STRONG)))
  const labelsX = valuesX - 12 - Math.max(0, ...shown.map((p) => measure(p.label, BODY)))
  shown.forEach(({ label, value, url }, i) => {
    page.lines([label], labelsX, y + i * LINE)
    page.lines([value], valuesX, y + i * LINE, STRONG)
    if (url) page.link(url, value, valuesX, y + i * LINE, measure(value, STRONG), LINE)
  })
  return shown.length * LINE
}

/** His details and the three headings. Returns where the headings are and where the values under them start. */
function drawTop(page: PageBuilder, sender: Sender) {
  const address = wrap(sender.address, BODY.font, BODY.size, 270)
  page.lines(address, LEFT, TOP)
  const contact = drawPairs(page, TOP, [
    { label: "Mobile:", value: sender.mobile, url: `tel:+91${sender.mobile.replace(/\D/g, "").slice(-10)}` },
    { label: "Email:", value: sender.email, url: `mailto:${sender.email}` },
    { label: "PAN:", value: sender.pan },
  ])

  const titleY = TOP + Math.max(address.length * LINE, contact) + GAP
  page.heading("Invoice", LEFT, titleY, TITLE)

  const headingY = titleY + 18 + GAP
  const ruleY = headingY + 22
  for (const { heading, x, width } of COLUMNS) {
    page.heading(heading, x, headingY)
    page.rule(x, ruleY, width)
  }

  return { headingY, valuesY: ruleY + HAIRLINE + 12 }
}

/** Everything above the items on page 1. Returns where the table starts. */
function drawFirstHeader(page: PageBuilder, invoice: InvoiceToDraw, sender: Sender) {
  const { headingY, valuesY } = drawTop(page, sender)
  const [to, no, date] = COLUMNS
  page.lines([formatNumber(invoice.number)], no.x, valuesY)
  page.lines([formatDate(invoice.date)], date.x, valuesY)

  const { name, address: clientAddress, gstin, pan } = invoice.client
  let y = valuesY
  for (const text of [name, clientAddress]) {
    if (!text.trim()) continue
    const lines = wrap(text, BODY.font, BODY.size, to.width)
    page.lines(lines, to.x, y)
    y += lines.length * LINE + 6
  }
  for (const [label, value] of [
    ["GSTIN:", gstin],
    ["PAN No.:", pan],
  ] as const) {
    if (!value) continue
    const labelWidth = page.text(`${label} `, to.x, y + baselineIn(LINE, BOLD.font, BOLD.size), BOLD)
    page.lines([value], to.x + labelWidth, y)
    y += LINE + 6
  }
  const bottom = Math.max(y - 6, valuesY + LINE)
  for (const x of DIVIDERS) page.rect(x, headingY, HAIRLINE, bottom - headingY, "ink")
  return bottom + GAP
}

/** The short header on later pages. Returns where the table starts. */
function drawLaterHeader(page: PageBuilder, invoice: InvoiceToDraw, pageNo: number, pages: number) {
  page.heading("Invoice", LEFT, TOP, TITLE)
  const height = drawPairs(page, TOP, [
    { label: "Invoice no.:", value: formatNumber(invoice.number) },
    { label: "Date:", value: formatDate(invoice.date) },
    { label: "Page:", value: `${pageNo} of ${pages}` },
  ])
  return TOP + height + GAP
}

/** From the top of the table to the top of the first item. */
const TABLE_HEADER = 34 + HAIRLINE + ITEM_PADDING

function drawTableHeader(page: PageBuilder, y: number) {
  page.heading("Particulars", LEFT, y + 12)
  page.headingRight("Amount", RIGHT, y + 12)
  page.rule(LEFT, y + 34, WIDTH)
}

type Row = { lines: string[]; amount: string; height: number }

function drawRows(page: PageBuilder, rows: Row[], y: number) {
  for (const row of rows) {
    page.lines(row.lines, LEFT, y + ITEM_PADDING)
    page.textRight(row.amount, RIGHT, y + ITEM_PADDING + baselineIn(LINE, STRONG.font, STRONG.size), STRONG)
    y += row.height
  }
}

type Total = {
  size: number
  words: string[]
  symbol: Style
  digits: Style
  symbolText: string
  digitsText: string
  height: number
}

/** Shrinks the amount until the words fit on two lines, so the bar keeps its height. */
function fitTotal({ items, currency }: InvoiceContent): Total {
  const amount = totalOf(items)
  const words = amountInWords(amount, currency)
  const symbolText = currencySymbol(currency)
  const digitsText = groupDigits(amount, currency) + currencySuffix(currency)
  for (let size: number = TOTAL_SIZE.largest; ; size -= TOTAL_SIZE.step) {
    const digits: Style = { font: "darker-900", size, spacing: -0.02 }
    // Darker Grotesque has no ₹, so it comes from Montserrat at three quarters of the size.
    const symbol: Style = currency === "INR" ? { font: "montserrat-800", size: size * 0.75, spacing: 0.06 } : digits
    const taken = measure(symbolText, symbol) + measure(digitsText, digits) + measure("TOTAL:", HEADING) + 24
    const lines = words ? wrap(words, WORDS.font, WORDS.size, WIDTH - 2 * TOTAL_PADDING.side - taken) : []
    if (lines.length <= 2 || size <= TOTAL_SIZE.smallest) {
      const text = capHeightOf(WORDS.font, WORDS.size) + Math.max(0, lines.length - 1) * LINE
      const height = TOTAL_PADDING.top + Math.max(18, text) + TOTAL_PADDING.bottom
      return { size, words: lines, symbol, digits, symbolText, digitsText, height }
    }
  }
}

function drawTotal(page: PageBuilder, total: Total, bottom: number) {
  page.rect(LEFT, bottom - total.height, WIDTH, total.height, "accent")
  const baseline = bottom - TOTAL_PADDING.bottom
  const right = RIGHT - TOTAL_PADDING.side
  const digitsX = right - measure(total.digitsText, total.digits)
  const symbolX = digitsX - measure(total.symbolText, total.symbol)
  page.text(total.symbolText, symbolX, baseline, total.symbol, "dark")
  page.text(total.digitsText, digitsX, baseline, total.digits, "dark")
  page.textRight("TOTAL:", symbolX - 12, baseline, HEADING, "dark")
  total.words.forEach((line, i) =>
    page.text(line, LEFT + TOTAL_PADDING.side, baseline - (total.words.length - 1 - i) * LINE, WORDS, "dark"),
  )
}

const bankRows = (sender: Sender, showSwift: boolean) =>
  [
    ["Bank:", sender.bank],
    ["Branch:", sender.branch],
    ["Type of A/C:", sender.accountType],
    ["Account no.:", sender.accountNo],
    ["IFSC code:", sender.ifsc],
    ["SWIFT code:", showSwift ? sender.swift : ""],
  ]
    .filter(([, value]) => value)
    .map(([label = "", value = ""]) => ({ label, lines: wrap(value, STRONG.font, STRONG.size, 187) }))

type BankRows = ReturnType<typeof bankRows>

const bankHeight = (rows: BankRows) => 22 + rows.reduce((sum, r) => sum + r.lines.length * LINE + 4, 0) - 4

/** How much taller the bank details are than the usual five lines. Everything above moves up by this. */
const extraHeight = (rows: BankRows) => Math.max(0, bankHeight(rows) - (22 + 5 * BANK_ROW - 4))

function drawPayment(page: PageBuilder, sender: Sender, rows: BankRows, extra: number) {
  const ruleY = PAYMENT_TOP - extra
  page.rule(LEFT, ruleY, WIDTH)
  page.heading("Bank details", LEFT, ruleY + 16.5)
  let y = ruleY + 16.5 + 22
  for (const { label, lines } of rows) {
    page.lines([label], LEFT, y)
    page.lines(lines, 144, y, STRONG)
    y += lines.length * LINE + 4
  }

  const nameY = 715.5
  const signatory = { font: "montserrat-600", size: 14, spacing: 0 } as const
  const errors = { font: "montserrat-400", size: 12, spacing: 0 } as const
  page.text(sender.name, 363, nameY + baselineIn(20, signatory.font, signatory.size), signatory)
  page.textRight("E. & O.E.", RIGHT, 717 + baselineIn(17, errors.font, errors.size), errors)
  if (sender.signature) {
    const [vx, vy, vw, vh] = sender.signature.viewBox
    const scale = Math.min(184 / vw, 72 / vh)
    const top = nameY - 12 - Math.ceil(vh * scale)
    for (const d of sender.signature.paths) {
      page.page.shapes.push({ kind: "path", d, x: 363 - vx * scale, y: top - vy * scale, scale, paint: "ink" })
    }
  }
}

function drawFooter(page: PageBuilder, sender: Sender) {
  page.rule(LEFT, FOOTER_RULE, WIDTH)
  const website = sender.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")
  const instagram = sender.instagram.replace(/^@/, "")
  const youtube = sender.youtube.replace(/^@/, "")
  const blocks = [
    { icon: FOOTER_ICONS.website, text: website, url: `https://${website}`, show: website },
    {
      icon: FOOTER_ICONS.instagram,
      text: `@${instagram}`,
      url: `https://www.instagram.com/${instagram}`,
      show: instagram,
    },
    { icon: FOOTER_ICONS.youtube, text: `@${youtube}`, url: `https://www.youtube.com/@${youtube}`, show: youtube },
  ]
    .filter((block) => block.show)
    .map((block) => ({ ...block, width: 22 + measure(block.text.toUpperCase(), FOOTER) }))

  const free = WIDTH - blocks.reduce((sum, b) => sum + b.width, 0)
  const gap = blocks.length > 1 ? free / (blocks.length - 1) : 0
  let x: number = LEFT
  for (const { icon, text, url, width } of blocks) {
    page.page.shapes.push({ kind: "path", d: icon.d, x: x + icon.x, y: FOOTER_TOP + icon.y, scale: 1, paint: "ink" })
    page.heading(text, x + 22, FOOTER_TOP + 4.5, FOOTER)
    page.link(url, text, x, FOOTER_TOP, width, 18)
    x += width + gap
  }
}

/** Splits the rows into pages. The last page always has the total and at least one row. */
function paginate(rows: Row[], firstTop: number, laterTop: number, endWithTotal: number) {
  const height = (some: Row[]) => some.reduce((sum, row) => sum + row.height, 0)
  const pages: Row[][] = []
  let rest = rows
  for (;;) {
    const top = pages.length === 0 ? firstTop : laterTop
    if (top + height(rest) + CLEARANCE <= endWithTotal) return [...pages, rest]
    let count = 0
    let used = 0
    for (const row of rest) {
      if (top + used + row.height + CLEARANCE > CONTINUED_RULE) break
      used += row.height
      count++
    }
    // Leave at least one row for the page with the total.
    count = Math.min(count, rest.length - 1)
    // A later page always has room for one row and the total, so this can't go on for ever.
    if (count <= 0 && pages.length > 0) return [...pages, rest]
    pages.push(rest.slice(0, Math.max(0, count)))
    rest = rest.slice(Math.max(0, count))
  }
}

const LATER_TABLE = TOP + 3 * LINE + GAP

/** Works out the total and which rows go on which page. `table` is where the table starts on page 1. */
function plan(invoice: InvoiceToDraw, sender: Sender, table: number) {
  const rows: Row[] = filledItems(invoice.items).map(({ work, amount }) => {
    const lines = wrap(work.trim(), BODY.font, BODY.size, ITEM_WIDTH)
    return {
      lines,
      amount: formatAmount(amount ?? 0, invoice.currency),
      height: lines.length * LINE + 2 * ITEM_PADDING,
    }
  })
  const total = fitTotal(invoice)
  const bank = bankRows(sender, invoice.currency !== "INR")
  const extra = extraHeight(bank)
  const groups = paginate(rows, table + TABLE_HEADER, LATER_TABLE + TABLE_HEADER, TOTAL_BOTTOM - extra - total.height)
  return { total, bank, extra, groups }
}

function drawContinued(page: PageBuilder, pageNo: number, pages: number) {
  page.rule(LEFT, CONTINUED_RULE, WIDTH)
  page.lines([`Continued on page ${pageNo + 1}`], LEFT, CONTINUED_RULE + 16.5)
  const baseline = CONTINUED_RULE + 16.5 + baselineIn(LINE, BODY.font, BODY.size)
  page.textRight(`Page ${pageNo} of ${pages}`, RIGHT, baseline, BODY)
}

export function layoutInvoice(invoice: InvoiceToDraw, sender: Sender): Page[] {
  const first = new PageBuilder()
  drawFrame(first, sender.name)
  const firstTable = drawFirstHeader(first, invoice, sender)
  const { total, bank, extra, groups } = plan(invoice, sender, firstTable)

  return groups.map((group, index) => {
    const page = index === 0 ? first : new PageBuilder()
    const isLast = index === groups.length - 1
    if (index > 0) {
      drawFrame(page, sender.name)
      drawLaterHeader(page, invoice, index + 1, groups.length)
    }
    const table = index === 0 ? firstTable : LATER_TABLE
    // A page can be all client details, with every item on the next one.
    if (group.length > 0 || isLast) {
      drawTableHeader(page, table)
      drawRows(page, group, table + TABLE_HEADER)
    }
    if (isLast) {
      drawTotal(page, total, TOTAL_BOTTOM - extra)
      drawPayment(page, sender, bank, extra)
    } else {
      drawContinued(page, index + 1, groups.length)
    }
    drawFooter(page, sender)
    return page.page
  })
}

/** How many of the filled items go on each page. */
export function splitItems(invoice: InvoiceToDraw, sender: Sender): number[] {
  const table = drawFirstHeader(new PageBuilder(), invoice, sender)
  return plan(invoice, sender, table).groups.map((group) => group.length)
}

/** A strip of a page, from `y` down. */
export type Block = { shapes: Shape[]; y: number; height: number }

/**
 * The parts of the invoice that can't be typed in. The editor draws these between its fields, so they are
 * always the same as in the PDF.
 */
export function editorBlocks(invoice: InvoiceToDraw, sender: Sender) {
  const block = (y: number, bottom: number, draw: (page: PageBuilder) => void): Block => {
    const page = new PageBuilder()
    draw(page)
    return { shapes: page.page.shapes, y, height: bottom - y }
  }
  const { total, bank, extra } = plan(invoice, sender, LATER_TABLE)
  const { headingY, valuesY } = drawTop(new PageBuilder(), sender)
  return {
    headingY,
    top: block(0, valuesY, (page) => {
      drawName(page, sender.name)
      drawTop(page, sender)
    }),
    later: (pageNo: number, pages: number) =>
      block(0, LATER_TABLE, (page) => {
        drawName(page, sender.name)
        drawLaterHeader(page, invoice, pageNo, pages)
      }),
    table: block(0, 34 + HAIRLINE, (page) => drawTableHeader(page, 0)),
    end: block(TOTAL_BOTTOM - extra - total.height, PAGE.height, (page) => {
      drawTotal(page, total, TOTAL_BOTTOM - extra)
      drawPayment(page, sender, bank, extra)
      drawFooter(page, sender)
    }),
    continued: (pageNo: number, pages: number) =>
      block(CONTINUED_RULE, PAGE.height, (page) => {
        drawContinued(page, pageNo, pages)
        drawFooter(page, sender)
      }),
  }
}
