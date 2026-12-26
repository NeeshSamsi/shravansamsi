import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import { testDb } from "../../tests/db"
import { invoice, item, sender } from "../../tests/fixtures"
import { EMPTY_SETTINGS } from "@/domain/settings"
import type { InvoiceContent } from "@/domain/types"
import { invoices } from "./db/schema"
import {
  deleteInvoice,
  getInvoice,
  hasOlderDetails,
  listInvoices,
  markDownloaded,
  pastClients,
  readNumbering,
  saveInvoice,
  refreshDetails,
} from "./invoices"
import { readSettings, writeSettings } from "./settings"

const test = testDb()
const good = { ...sender, prefix: "SS" }

async function create(change: Partial<InvoiceContent> = {}) {
  const id = randomUUID()
  const result = await saveInvoice(test.db, id, 0, invoice(change))
  if (!result.ok) throw new Error(result.reason)
  return { id, ...result }
}

describe("numbers", () => {
  it("start at 001 and follow the invoice's date", async () => {
    expect((await create()).number).toEqual({ prefix: "SS", fyStart: 2026, seq: 1 })
    expect((await create()).number.seq).toBe(2)
    expect((await create({ date: "2027-04-01" })).number).toEqual({ prefix: "SS", fyStart: 2027, seq: 1 })
    expect((await create({ date: "2027-03-31" })).number).toEqual({ prefix: "SS", fyStart: 2026, seq: 3 })
    expect(await readNumbering(test.db)).toEqual({ highest: { 2026: 3, 2027: 1 } })
  })
  it("are all different, without gaps, when 20 invoices are made at once", async () => {
    const made = await Promise.all(Array.from({ length: 20 }, () => create()))
    expect(made.map((m) => m.number.seq).sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
  })
  it("can't be used twice, whatever the code does", async () => {
    await create()
    const [row] = await test.db.select().from(invoices)
    await expect(test.db.insert(invoices).values({ ...row!, id: randomUUID() })).rejects.toThrow()
  })
  it("use the prefix from settings for new invoices only", async () => {
    const first = await create()
    await writeSettings(test.db, { ...good, prefix: "AE" })
    expect((await create()).number).toEqual({ prefix: "AE", fyStart: 2026, seq: 2 })
    expect((await getInvoice(test.db, first.id))!.number.prefix).toBe("SS")
  })
})

describe("saving", () => {
  it("raises the version, and refuses changes made on an old one", async () => {
    const { id } = await create()
    expect(await saveInvoice(test.db, id, 1, invoice({ items: [item(1)] }))).toMatchObject({ ok: true, version: 2 })
    expect(await saveInvoice(test.db, id, 1, invoice({ items: [item(2)] }))).toEqual({ ok: false, reason: "conflict" })
    expect((await getInvoice(test.db, id))!.content.items).toEqual([item(1)])
  })
  it("answers the same when a save arrives twice", async () => {
    const { id, number } = await create()
    expect(await saveInvoice(test.db, id, 0, invoice())).toEqual({ ok: true, version: 1, number })
    expect(await saveInvoice(test.db, id, 0, invoice({ items: [] }))).toEqual({ ok: false, reason: "conflict" })
    expect(await listInvoices(test.db)).toHaveLength(1)
  })
  it("doesn't bring back a deleted invoice", async () => {
    const { id } = await create()
    await deleteInvoice(test.db, id)
    expect(await saveInvoice(test.db, id, 1, invoice({ items: [] }))).toEqual({ ok: false, reason: "conflict" })
  })
  it("keeps the number inside the same financial year", async () => {
    const first = await create()
    await create()
    expect(await saveInvoice(test.db, first.id, 1, invoice({ date: "2026-04-01" }))).toMatchObject({
      number: { fyStart: 2026, seq: 1 },
    })
  })
  it("moves the last number to another year, and refuses any other", async () => {
    await create({ date: "2026-03-31" })
    const first = await create()
    const last = await create()
    const back = invoice({ date: "2026-03-30" })
    expect(await saveInvoice(test.db, first.id, 1, back)).toEqual({ ok: false, reason: "leaves-a-gap" })
    expect(await saveInvoice(test.db, last.id, 1, back)).toMatchObject({ number: { fyStart: 2025, seq: 2 } })
    expect((await create()).number.seq).toBe(2)
  })
})

describe("deleting", () => {
  it("is only for the newest, and frees its number", async () => {
    const first = await create()
    const second = await create({ date: "2026-05-01" })
    expect(await deleteInvoice(test.db, first.id)).toEqual({ ok: false })
    expect(await deleteInvoice(test.db, randomUUID())).toEqual({ ok: false })
    expect(await deleteInvoice(test.db, second.id)).toEqual({ ok: true })
    expect((await create()).number.seq).toBe(2)
  })
  it("treats the latest financial year as the newest", async () => {
    const old = await create()
    const next = await create({ date: "2027-04-02" })
    expect(await deleteInvoice(test.db, old.id)).toEqual({ ok: false })
    expect(await deleteInvoice(test.db, next.id)).toEqual({ ok: true })
  })
})

describe("his details", () => {
  it("are copied to each invoice, and only change when he asks", async () => {
    await writeSettings(test.db, good)
    const { id } = await create()
    const read = async () => (await getInvoice(test.db, id))!
    expect((await read()).sender).toEqual(sender)
    expect(await hasOlderDetails(test.db, await read())).toBe(false)

    await writeSettings(test.db, { ...good, branch: "New Road" })
    expect((await read()).sender.branch).toBe("Example Road")
    expect(await hasOlderDetails(test.db, await read())).toBe(true)

    expect((await refreshDetails(test.db, id))!.branch).toBe("New Road")
    expect(await hasOlderDetails(test.db, await read())).toBe(false)
    expect((await read()).version).toBe(1)
  })
  it("don't count as changed after a new prefix, or after saving the same ones", async () => {
    await writeSettings(test.db, good)
    const { id } = await create()
    await writeSettings(test.db, { ...good, prefix: "AE" })
    expect(await hasOlderDetails(test.db, (await getInvoice(test.db, id))!)).toBe(false)
  })
  it("go onto invoices that were started before they were filled in", async () => {
    expect((await readSettings(test.db)).settings).toEqual(EMPTY_SETTINGS)
    const { id } = await create()
    await writeSettings(test.db, good)
    expect((await getInvoice(test.db, id))!.sender).toEqual(sender)
  })
})

describe("reading", () => {
  it("lists the newest date first, then the highest number", async () => {
    for (const date of ["2026-12-01", "2026-12-20", "2026-12-20", "2026-11-05"]) await create({ date })
    expect((await listInvoices(test.db)).map((i) => i.number.seq)).toEqual([3, 2, 1, 4])
  })
  it("leaves the signature out of lists, because it is the biggest part of an invoice", async () => {
    await writeSettings(test.db, good)
    const { id } = await create()
    const { signature, ...details } = (await getInvoice(test.db, id))!.sender
    expect(signature).not.toBeNull()
    expect((await listInvoices(test.db))[0]?.sender).toEqual(details)
  })
  it("finds nothing for an id that isn't one", async () => {
    expect(await getInvoice(test.db, "'; drop table invoices")).toBeNull()
    expect(await getInvoice(test.db, randomUUID())).toBeNull()
  })
  it("remembers downloads", async () => {
    const { id } = await create()
    await markDownloaded(test.db, id)
    expect((await getInvoice(test.db, id))!.lastDownloadedAt).toBeInstanceOf(Date)
  })
  it("suggests each past client once, with the latest details", async () => {
    const client = (name: string, address: string) => ({ name, address, gstin: "", pan: "" })
    await create({ date: "2026-12-01", client: client("Blue Lantern", "New address") })
    await create({ date: "2026-10-01", client: client("BLUE LANTERN ", "Old address") })
    await create({ date: "2026-10-02", client: client("", "Nobody") })
    expect(pastClients(await listInvoices(test.db))).toEqual([client("Blue Lantern", "New address")])
  })
})
