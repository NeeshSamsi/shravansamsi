import { randomUUID } from "node:crypto"
import { sql } from "drizzle-orm"
import { expect, it } from "vitest"
import { testDb } from "../../tests/db"
import { invoice, sender } from "../../tests/fixtures"
import { type BackupStore, dumpBackup, restoreBackup, runBackup } from "./backup"
import { getInvoice, markDownloaded, saveInvoice } from "./invoices"
import { readSettings, writeSettings } from "./settings"
import { user } from "./db/schema"

const test = testDb()

function memory(paths: string[] = []) {
  const files = new Map(paths.map((path) => [path, "{}"]))
  const store: BackupStore = {
    put: async (path, text) => void files.set(path, text),
    list: async (prefix) => [...files.keys()].filter((path) => path.startsWith(prefix)),
    remove: async (gone) => gone.forEach((path) => files.delete(path)),
  }
  return { files, store }
}

async function fill() {
  await writeSettings(test.db, { ...sender, prefix: "SS" })
  const ids = [randomUUID(), randomUUID()]
  for (const id of ids) await saveInvoice(test.db, id, 0, invoice())
  await markDownloaded(test.db, ids[0]!)
  return ids
}

it("comes back exactly as it was, into an empty database only", async () => {
  const ids = await fill()
  const read = async () => ({
    invoices: await Promise.all(ids.map((id) => getInvoice(test.db, id))),
    settings: await readSettings(test.db),
  })
  const { files, store } = memory()
  await runBackup(test.db, store, new Date("2026-12-27T21:10:00Z"))
  const text = files.get("backups/2026-12-27.json")!
  const before = await read()
  expect(before.invoices[0]?.sender.signature).toEqual(sender.signature)

  await expect(restoreBackup(test.db, text)).rejects.toThrow("already has invoices")
  await test.db.execute(sql`truncate invoices, settings`)
  expect(await restoreBackup(test.db, text)).toEqual({ invoices: 2 })
  expect(await read()).toEqual(before)
  expect(await dumpBackup(test.db)).toBe(text)
})

it("never holds users or sessions", async () => {
  await fill()
  await test.db.insert(user).values({ id: "1", name: "Asha", email: "someone@example.com" })
  expect(await dumpBackup(test.db)).not.toContain("someone@example.com")
})

it("keeps the latest 52", async () => {
  const weeks = Array.from({ length: 53 }, (_, i) => {
    const day = new Date(Date.UTC(2025, 0, 5 + i * 7)).toISOString().slice(0, 10)
    return `backups/${day}.json`
  })
  const { files, store } = memory(weeks)
  expect(await runBackup(test.db, store, new Date("2026-12-27T21:10:00Z"))).toMatchObject({ removed: 2 })
  expect(files.size).toBe(52)
  expect(files.has(weeks[0]!)).toBe(false)
  expect(files.has(weeks[2]!)).toBe(true)
  expect(files.has("backups/2026-12-27.json")).toBe(true)
})
