import { desc, eq, getTableColumns, sql } from "drizzle-orm"
import type { PlainDate } from "@/domain/dates"
import {
  financialYearOf,
  highestSeq,
  type InvoiceNumber,
  newestInvoice,
  nextSeq,
  renumber,
} from "@/domain/invoice-number"
import type { Client, InvoiceContent, Sender, SenderDetails } from "@/domain/types"
import type { Db } from "./db/client"
import { invoices } from "./db/schema"
import { readSettings, senderOf } from "./settings"

type Row = typeof invoices.$inferSelect

export type Invoice = {
  id: string
  number: InvoiceNumber
  content: InvoiceContent
  sender: Sender
  version: number
  lastDownloadedAt: Date | null
}

/** An invoice as it is in lists. */
export type ListedInvoice = Omit<Invoice, "sender"> & { sender: SenderDetails }

const contentOf = (row: Omit<Row, "sender">): InvoiceContent => ({
  date: row.date,
  currency: row.currency,
  client: { name: row.clientName, address: row.clientAddress, gstin: row.clientGstin, pan: row.clientPan },
  items: row.items.map(({ id, work, amount }) => ({ id, work, amount })),
})

const columnsOf = ({ date, currency, client, items }: InvoiceContent) => ({
  date,
  currency,
  clientName: client.name,
  clientAddress: client.address,
  clientGstin: client.gstin,
  clientPan: client.pan,
  items,
})

const toInvoice = <S extends SenderDetails>(row: Omit<Row, "sender"> & { sender: S }) => ({
  id: row.id,
  number: { prefix: row.prefix, fyStart: row.fyStart, seq: row.seq },
  content: contentOf(row),
  sender: row.sender,
  version: row.version,
  lastDownloadedAt: row.lastDownloadedAt,
})

/** Newest date first, then the highest number first. */
export async function listInvoices(db: Db): Promise<ListedInvoice[]> {
  const sender = sql<SenderDetails>`${invoices.sender} - 'signature'`.mapWith(invoices.sender)
  const rows = await db
    .select({ ...getTableColumns(invoices), sender })
    .from(invoices)
    .orderBy(desc(invoices.date), desc(invoices.fyStart), desc(invoices.seq))
  return rows.map(toInvoice)
}

export async function getInvoice(db: Db, id: string): Promise<Invoice | null> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null
  const [row] = await db.select().from(invoices).where(eq(invoices.id, id))
  return row ? toInvoice(row) : null
}

const allNumbers = (db: Db) =>
  db.select({ id: invoices.id, fyStart: invoices.fyStart, seq: invoices.seq }).from(invoices)

export type Numbering = {
  /** The highest number used in each financial year. */
  highest: Record<number, number>
}

export async function readNumbering(db: Db): Promise<Numbering> {
  const numbers = await allNumbers(db)
  return { highest: Object.fromEntries(numbers.map(({ fyStart }) => [fyStart, highestSeq(numbers, fyStart)])) }
}

const isTaken = (error: unknown): boolean =>
  error instanceof Error && ((error as { code?: string }).code === "23505" || isTaken(error.cause))

/**
 * Runs something that gives out or frees a number. A lock keeps two of them from running at once, and
 * the unique constraint is there in case one ever does.
 */
async function withNumbers<T>(db: Db, work: (tx: Db) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(1)`)
        return work(tx)
      })
    } catch (error) {
      if (!isTaken(error) || attempt === 5) throw error
    }
  }
}

export type SaveResult =
  | { ok: true; version: number; number: InvoiceNumber }
  | { ok: false; reason: "conflict" | "leaves-a-gap" }

/** Saves an invoice. `version` is the one the changes were made on, and 0 creates it. */
export function saveInvoice(db: Db, id: string, version: number, content: InvoiceContent): Promise<SaveResult> {
  return withNumbers(db, async (tx) => {
    const [row] = await tx.select().from(invoices).where(eq(invoices.id, id))
    const numbers = await allNumbers(tx)

    if (!row) {
      if (version !== 0) return { ok: false, reason: "conflict" }
      const { settings, updatedAt } = await readSettings(tx)
      const fyStart = financialYearOf(content.date)
      const number = { prefix: settings.prefix, fyStart, seq: nextSeq(numbers, fyStart) }
      await tx.insert(invoices).values({
        id,
        ...number,
        ...columnsOf(content),
        sender: senderOf(settings),
        senderUpdatedAt: updatedAt,
      })
      return { ok: true, version: 1, number }
    }

    const current = toInvoice(row)
    if (JSON.stringify(current.content) === JSON.stringify(content)) {
      // Nothing to change. This also covers a save that arrived but whose answer got lost.
      return { ok: true, version: current.version, number: current.number }
    }
    if (current.version !== version) return { ok: false, reason: "conflict" }

    const others = numbers.filter((n) => n.id !== id)
    const moved = renumber({ fyStart: row.fyStart, seq: row.seq }, content.date, others)
    if (!moved.ok) return { ok: false, reason: "leaves-a-gap" }
    const number = { prefix: row.prefix, fyStart: moved.fyStart, seq: moved.seq }
    await tx
      .update(invoices)
      .set({ ...columnsOf(content), ...number, version: version + 1, updatedAt: new Date() })
      .where(eq(invoices.id, id))
    return { ok: true, version: version + 1, number }
  })
}

/** Deletes an invoice, but only if it is the newest one. */
export function deleteInvoice(db: Db, id: string): Promise<{ ok: boolean }> {
  return withNumbers(db, async (tx) => {
    if (newestInvoice(await allNumbers(tx))?.id !== id) return { ok: false }
    await tx.delete(invoices).where(eq(invoices.id, id))
    return { ok: true }
  })
}

/** Gives an invoice the details that are in settings now. */
export async function refreshDetails(db: Db, id: string): Promise<Sender | null> {
  const { settings, updatedAt } = await readSettings(db)
  const sender = senderOf(settings)
  const changed = await db
    .update(invoices)
    .set({ sender, senderUpdatedAt: updatedAt, updatedAt: new Date() })
    .where(eq(invoices.id, id))
    .returning({ id: invoices.id })
  return changed.length > 0 ? sender : null
}

/** Whether his details have changed since this invoice was made. The prefix doesn't count. */
export async function hasOlderDetails(db: Db, invoice: Invoice) {
  const [row] = await db.select({ at: invoices.senderUpdatedAt }).from(invoices).where(eq(invoices.id, invoice.id))
  const { settings, updatedAt } = await readSettings(db)
  if (!updatedAt || row?.at?.getTime() === updatedAt.getTime()) return false
  const now = senderOf(settings)
  return (Object.keys(now) as (keyof Sender)[]).some((key) =>
    key === "signature"
      ? now.signature?.paths.join() !== invoice.sender.signature?.paths.join()
      : now[key] !== invoice.sender[key],
  )
}

export const markDownloaded = (db: Db, id: string) =>
  db.update(invoices).set({ lastDownloadedAt: new Date() }).where(eq(invoices.id, id))

/** One entry per client name, with the details from their latest invoice. */
export function pastClients(all: Pick<Invoice, "content">[]): Client[] {
  const clients = new Map<string, Client & { date: PlainDate }>()
  for (const { content } of all) {
    const key = content.client.name.trim().toLowerCase()
    const known = clients.get(key)
    if (key && (!known || content.date > known.date)) clients.set(key, { ...content.client, date: content.date })
  }
  return [...clients.values()].map(({ date: _date, ...client }) => client)
}
