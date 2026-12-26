import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { InvoiceContent } from "@/domain/types"
import { invoice, item } from "../../../tests/fixtures"
import { type Answer, createSaver, type LocalCopy, type SaveStatus } from "./saver"

const named = (name: string): InvoiceContent => invoice({ client: { name, address: "", gstin: "", pan: "" } })
const blank = () => invoice({ client: { name: "", address: "", gstin: "", pan: "" }, items: [] })

/** A pretend server that behaves like saveInvoice(), and can go wrong. */
function setUp({ version = 1, content = named("A"), copy = null as LocalCopy | null } = {}) {
  const server = { version, content }
  const log = { sent: [] as string[], status: [] as SaveStatus[], kept: copy }
  const trouble: ("lost-request" | "lost-answer" | "error" | "signed-out" | "offline")[] = []
  const number = { prefix: "SS", fyStart: 2026, seq: 7 }
  const same = (a: InvoiceContent, b: InvoiceContent) => JSON.stringify(a) === JSON.stringify(b)

  const send = vi.fn(async (from: number, next: InvoiceContent): Promise<Answer> => {
    log.sent.push(next.client.name)
    const problem = trouble.shift()
    await new Promise((done) => setTimeout(done, 50))
    if (problem === "lost-request") return { kind: "no-answer" }
    if (problem === "offline") return { kind: "no-answer" }
    if (problem === "error") return { kind: "failed" }
    if (problem === "signed-out") return { kind: "signed-out" }
    if (!same(server.content, next)) {
      if (from !== server.version) return { kind: "conflict" }
      server.version++
      server.content = next
    }
    return problem === "lost-answer" ? { kind: "no-answer" } : { kind: "saved", version: server.version, number }
  })
  const online = { now: true }
  const saver = createSaver({
    version,
    content,
    copy,
    send,
    keep: (kept) => (log.kept = kept),
    isOnline: () => online.now,
  })
  saver.listen({ onStatus: (status) => log.status.push(status), onSaved: () => undefined })
  return { saver, server, log, trouble, online, send }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

describe("saving by itself", () => {
  it("waits until he stops typing", async () => {
    const { saver, server, log } = setUp()
    saver.change(named("Ab"))
    await wait(700)
    saver.change(named("Abc"))
    await wait(700)
    expect(log.sent).toEqual([])
    await wait(200)
    expect(log.sent).toEqual(["Abc"])
    expect(server.content.client.name).toBe("Abc")
    expect(log.status).toEqual(["saving", "saving", "saved"])
    expect(log.kept).toBeNull()
  })

  it("saves at once when asked", async () => {
    const { saver, server } = setUp()
    saver.change(named("Ab"))
    const done = saver.flush()
    await wait(60)
    expect(await done).toBe(true)
    expect(server.content.client.name).toBe("Ab")
  })

  it("saves what was typed during a save, on top of the new version", async () => {
    const { saver, server, log } = setUp()
    saver.change(named("Ab"))
    const done = saver.flush()
    await wait(10)
    saver.change(named("Abc"))
    await wait(200)
    expect(await done).toBe(true)
    expect(log.sent).toEqual(["Ab", "Abc"])
    expect(server).toMatchObject({ version: 3, content: named("Abc") })
  })

  it("doesn't save when nothing changed", async () => {
    const { saver, log } = setUp()
    saver.change(named("Ab"))
    saver.change(named("A"))
    await wait(2000)
    expect(await saver.flush()).toBe(true)
    expect(log.sent).toEqual([])
    expect(log.status.at(-1)).toBe("saved")
    expect(saver.isDirty()).toBe(false)
  })

  it("doesn't create an invoice until something is typed", async () => {
    const { saver, log } = setUp({ version: 0, content: blank() })
    saver.change({ ...blank(), currency: "USD" })
    await wait(2000)
    expect(log.sent).toEqual([])
    expect(saver.isDirty()).toBe(false)
    saver.change({ ...blank(), items: [item(1)] })
    await wait(2000)
    expect(log.sent).toHaveLength(1)
  })
})

describe("when saving goes wrong", () => {
  it("tries again, waiting longer each time", async () => {
    const { saver, log, trouble } = setUp()
    trouble.push("error", "error", "error")
    saver.change(named("Ab"))
    const first = saver.flush()
    await wait(60)
    expect(await first).toBe(false)
    expect(log.status.at(-1)).toBe("failing")
    expect(log.kept?.content).toEqual(named("Ab"))
    await wait(2100)
    expect(log.sent).toHaveLength(2)
    await wait(2100)
    expect(log.sent).toHaveLength(2)
    await wait(2100)
    expect(log.sent).toHaveLength(3)
    await wait(8200)
    expect(log.sent).toHaveLength(4)
    expect(log.status.at(-1)).toBe("saved")
    expect(log.kept).toBeNull()
  })

  it("waits for the connection when offline", async () => {
    const { saver, log, online, server } = setUp()
    online.now = false
    saver.change(named("Ab"))
    await wait(5000)
    expect(log.sent).toEqual([])
    expect(log.status.at(-1)).toBe("offline")
    expect(saver.isDirty()).toBe(true)
    online.now = true
    saver.connectionChanged()
    await wait(100)
    expect(server.content.client.name).toBe("Ab")
    expect(log.status.at(-1)).toBe("saved")
  })

  it("isn't confused by an answer that got lost", async () => {
    const { saver, server, log, trouble } = setUp()
    trouble.push("lost-answer")
    saver.change(named("Ab"))
    await wait(900)
    saver.change(named("Abc"))
    await wait(5000)
    expect(server).toMatchObject({ version: 3, content: named("Abc") })
    expect(log.status).not.toContain("conflict")
    expect(log.status.at(-1)).toBe("saved")
  })

  it("stops when the invoice changed in another tab", async () => {
    const { saver, server, log } = setUp()
    server.version = 5
    server.content = named("Other tab")
    saver.change(named("Ab"))
    await wait(900)
    expect(log.status.at(-1)).toBe("conflict")
    saver.change(named("Abc"))
    await wait(60_000)
    expect(log.sent).toEqual(["Ab"])
    expect(server.content.client.name).toBe("Other tab")
    expect(log.kept).toBeNull()
  })

  it("keeps the changes on this computer when he is signed out", async () => {
    const { saver, log, trouble } = setUp()
    trouble.push("signed-out")
    saver.change(named("Ab"))
    await wait(900)
    expect(log.status.at(-1)).toBe("signed-out")
    expect(log.kept).toMatchObject({ version: 1, content: named("Ab") })
    await wait(60_000)
    expect(log.sent).toHaveLength(1)
  })
})

describe("changes kept from last time", () => {
  it("saves them", async () => {
    const { saver, server } = setUp({ copy: { version: 1, content: named("Kept"), sent: null } })
    expect(saver.latest()).toEqual(named("Kept"))
    void saver.flush()
    await wait(100)
    expect(server.content.client.name).toBe("Kept")
  })

  it("ignores them when the invoice has changed since", () => {
    const { saver, log } = setUp({ version: 4, copy: { version: 1, content: named("Kept"), sent: null } })
    expect(saver.latest()).toEqual(named("A"))
    expect(saver.isDirty()).toBe(false)
    expect(log.kept).toBeNull()
  })

  it("still uses them when only the answer to the last save got lost", async () => {
    const copy = { version: 1, content: named("Abc"), sent: named("Ab") }
    const { saver, server } = setUp({ version: 2, content: named("Ab"), copy })
    void saver.flush()
    await wait(200)
    expect(server).toMatchObject({ version: 3, content: named("Abc") })
  })

  it("finishes creating a new invoice", async () => {
    const copy = { version: 0, content: named("Kept"), sent: named("Ke") }
    const { saver, log, server } = setUp({ version: 0, content: blank(), copy })
    void saver.flush()
    await wait(200)
    expect(log.sent).toEqual(["Ke", "Kept"])
    expect(server.content.client.name).toBe("Kept")
  })
})
