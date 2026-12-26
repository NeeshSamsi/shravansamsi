import { eq } from "drizzle-orm"
import { isSenderComplete } from "@/domain/readiness"
import { EMPTY_SETTINGS, type Settings } from "@/domain/settings"
import type { Sender } from "@/domain/types"
import type { Db } from "./db/client"
import { invoices, settings } from "./db/schema"

export type StoredSettings = { settings: Settings; updatedAt: Date | null }

export async function readSettings(db: Db): Promise<StoredSettings> {
  const [row] = await db.select().from(settings)
  if (!row) return { settings: EMPTY_SETTINGS, updatedAt: null }
  const { id: _id, updatedAt, ...rest } = row
  return { settings: rest, updatedAt }
}

export const senderOf = ({ prefix: _prefix, ...sender }: Settings): Sender => sender

export async function writeSettings(db: Db, next: Settings) {
  const updatedAt = new Date()
  await db.transaction(async (tx) => {
    const row = { ...next, updatedAt }
    await tx.insert(settings).values(row).onConflictDoUpdate({ target: settings.id, set: row })

    // Invoices started before his details were filled in have nothing to keep, so they get the new ones.
    const started = await tx.select({ id: invoices.id, sender: invoices.sender }).from(invoices)
    for (const { id, sender } of started) {
      if (isSenderComplete(sender)) continue
      await tx
        .update(invoices)
        .set({ sender: senderOf(next), senderUpdatedAt: updatedAt })
        .where(eq(invoices.id, id))
    }
  })
}
