import { z } from "zod"
import type { Db } from "./db/client"
import { invoices, settings } from "./db/schema"

/** Where backups are kept. Production uses Vercel Blob, and tests use memory. */
export type BackupStore = {
  put(path: string, text: string): Promise<void>
  list(prefix: string): Promise<string[]>
  remove(paths: string[]): Promise<void>
}

const FOLDER = "backups/"
const KEEP = 52

const backupSchema = z.object({
  format: z.literal(1),
  settings: z.array(z.record(z.string(), z.unknown())).max(1),
  invoices: z.array(z.record(z.string(), z.unknown())),
})

/** Settings and invoices as JSON. Users and sessions are left out. */
export async function dumpBackup(db: Db) {
  const [settingsRows, invoiceRows] = await Promise.all([db.select().from(settings), db.select().from(invoices)])
  return JSON.stringify({ format: 1, settings: settingsRows, invoices: invoiceRows })
}

/** Writes today's backup and deletes all but the latest 52. */
export async function runBackup(db: Db, store: BackupStore, now = new Date()) {
  const path = `${FOLDER}${now.toISOString().slice(0, 10)}.json`
  await store.put(path, await dumpBackup(db))
  const old = (await store.list(FOLDER)).sort().reverse().slice(KEEP)
  if (old.length > 0) await store.remove(old)
  return { path, removed: old.length }
}

const revive = <Row>(row: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, key.endsWith("At") && value ? new Date(String(value)) : value]),
  ) as Row

/** Loads a backup. Refuses if the database already has invoices. */
export async function restoreBackup(db: Db, text: string) {
  const backup = backupSchema.parse(JSON.parse(text))
  await db.transaction(async (tx) => {
    if ((await tx.select({ id: invoices.id }).from(invoices).limit(1)).length > 0) {
      throw new Error("This database already has invoices, so nothing was restored.")
    }
    await tx.delete(settings)
    for (const row of backup.settings) await tx.insert(settings).values(revive<typeof settings.$inferInsert>(row))
    for (const row of backup.invoices) await tx.insert(invoices).values(revive<typeof invoices.$inferInsert>(row))
  })
  return { invoices: backup.invoices.length }
}
