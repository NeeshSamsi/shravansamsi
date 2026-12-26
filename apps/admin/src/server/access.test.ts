import { globSync } from "node:fs"
import { randomUUID } from "node:crypto"
import { eq, sql } from "drizzle-orm"
import { afterEach, describe, expect, it } from "vitest"
import { invoice, item, sender } from "../../tests/fixtures"
import { signIn } from "../../tests/sign-in"
import { currentUser } from "./auth"
import { getDb } from "./db/client"
import { session, user } from "./db/schema"

type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>
type Module = Partial<Record<"GET" | "POST" | "PUT" | "PATCH" | "DELETE", Handler>>

/** Found on disk, so a new route is covered without anyone remembering to add it here. */
const files = globSync("src/app/api/**/route.ts").filter((file) => !file.includes("[...all]") && !file.includes("cron"))
const load = (file: string) => import(/* @vite-ignore */ `../../${file}`) as Promise<Module>

const call = async (
  file: string,
  method: keyof Module,
  {
    id = randomUUID(),
    cookie = "",
    body,
    query = "",
  }: { id?: string; cookie?: string; body?: unknown; query?: string } = {},
) =>
  (await load(file))[method]!(
    new Request(`http://localhost:3001/api/x${query}`, {
      method,
      headers: { Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  )

afterEach(async () => {
  await (await getDb()).execute(sql`truncate invoices, settings, "user", session, account, verification`)
})

describe("signing in", () => {
  it("lets an approved email in", async () => {
    const { location, cookie } = await signIn({ code: "asha@example.com" })
    expect(location).toBe("/")
    expect(await currentUser(new Headers({ Cookie: cookie }))).toEqual({ email: "asha@example.com" })
  })
  it("turns anyone else away with their email, and keeps nothing", async () => {
    const { location, cookie } = await signIn({ code: "stranger@example.com" })
    const url = new URL(location!, "http://localhost:3001")
    expect(url.pathname).toBe("/sign-in")
    expect(url.searchParams.get("error")).toBe("not_approved")
    expect(url.searchParams.get("error_description")).toBe("stranger@example.com")
    expect(await currentUser(new Headers({ Cookie: cookie }))).toBeNull()
    const db = await getDb()
    expect(await db.select().from(user)).toEqual([])
    expect(await db.select().from(session)).toEqual([])
  })
  it("comes back with an error when it is cancelled", async () => {
    const { location } = await signIn({ error: "access_denied" })
    expect(location).toBe("/sign-in?error=access_denied")
  })
})

describe("every route", () => {
  it("is found", () => expect(files.length).toBeGreaterThanOrEqual(5))
  it.each(files)("%s refuses no session, and a session that is no longer approved", async (file) => {
    const { cookie } = await signIn({ code: "asha@example.com" })
    await (await getDb()).update(user).set({ email: "stranger@example.com" }).where(eq(user.email, "asha@example.com"))
    const methods = Object.keys(await load(file)) as (keyof Module)[]
    expect(methods.length).toBeGreaterThan(0)
    for (const method of methods) {
      const body = method === "GET" ? undefined : {}
      expect((await call(file, method, { body })).status, `${method} without a session`).toBe(401)
      expect((await call(file, method, { body, cookie })).status, `${method} without approval`).toBe(401)
    }
  })
  it("refuses the backup without the secret", async () => {
    const { GET } = (await import("@/app/api/cron/backup/route")) as { GET: (request: Request) => Promise<Response> }
    for (const headers of [
      { Authorization: "" },
      { Authorization: "Bearer " },
      { Authorization: "Bearer undefined" },
    ]) {
      expect((await GET(new Request("http://localhost:3001/api/cron/backup", { headers }))).status).toBe(401)
    }
  })
})

describe("the invoice routes", () => {
  const save = "src/app/api/invoices/[id]/route.ts"
  const pdf = "src/app/api/invoices/[id]/pdf/route.ts"

  it("save, refuse an old version, download and delete", async () => {
    const { cookie } = await signIn({ code: "asha@example.com" })
    const id = randomUUID()
    const settings = await call("src/app/api/settings/route.ts", "PUT", { cookie, body: { ...sender, prefix: "SS" } })
    expect(settings.status).toBe(200)

    const created = await call(save, "PUT", { id, cookie, body: { version: 0, content: invoice() } })
    expect(await created.json()).toEqual({ version: 1, number: { prefix: "SS", fyStart: 2026, seq: 1 } })
    const changed = { version: 1, content: invoice({ items: [item(1)] }) }
    expect((await call(save, "PUT", { id, cookie, body: changed })).status).toBe(200)
    const stale = { version: 1, content: invoice({ items: [item(2)] }) }
    expect((await call(save, "PUT", { id, cookie, body: stale })).status).toBe(409)
    expect((await call(save, "PUT", { id, cookie, body: { version: 2 } })).status).toBe(400)

    const file = await call(pdf, "GET", { id, cookie, query: "?version=light" })
    expect(file.headers.get("content-type")).toBe("application/pdf")
    expect(file.headers.get("content-disposition")).toContain('filename="SS-001-26-27 BLUE LANTERN FILMS.pdf"')

    const csv = await call("src/app/api/export/route.ts", "GET", { cookie, query: "?date=2026-12-25" })
    expect(csv.headers.get("content-disposition")).toContain('filename="Shravan Samsi invoices 2026-12-25.csv"')
    expect(await csv.text()).toContain("SS/001/26-27")

    expect((await call(save, "DELETE", { cookie })).status).toBe(409)
    expect((await call(save, "DELETE", { id, cookie })).status).toBe(200)
    expect((await call(pdf, "GET", { id, cookie })).status).toBe(404)
  })
  it("don't make a PDF of an unfinished invoice", async () => {
    const { cookie } = await signIn({ code: "asha@example.com" })
    const id = randomUUID()
    await call(save, "PUT", { id, cookie, body: { version: 0, content: invoice() } })
    expect((await call(pdf, "GET", { id, cookie })).status).toBe(422)
  })
})
