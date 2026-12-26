import { type ChildProcess, spawn } from "node:child_process"
import { createServer } from "node:net"
import { fileURLToPath } from "node:url"
import { type Page, test as base } from "@playwright/test"
import type { InvoiceContent } from "@/domain/types"
import type { Settings } from "@/domain/settings"
import { invoice, sender } from "../fixtures"

export { expect } from "@playwright/test"

const ROOT = fileURLToPath(new URL("../..", import.meta.url))

/** The day the browser thinks it is, unless a test says otherwise. */
export const TODAY = "2026-12-25"

export const settings: Settings = { ...sender, instagram: "@ashaexample", youtube: "@ashaexample", prefix: "SS" }

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createServer()
    probe.on("error", reject)
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address()
      probe.close(() => (address && typeof address === "object" ? resolve(address.port) : reject(new Error("No port"))))
    })
  })

/** Starts the built app with an empty database in memory, and nothing from the environment but the test sign-in. */
export async function startApp(change: Record<string, string> = {}) {
  const port = await freePort()
  const app: ChildProcess = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", String(port)],
    {
      cwd: ROOT,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        NODE_ENV: "production",
        AUTH_TEST_MODE: "1",
        PORT: String(port),
        ...change,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  )
  let output = ""
  app.stdout?.on("data", (data: Buffer) => (output += data))
  app.stderr?.on("data", (data: Buffer) => (output += data))
  const url = `http://localhost:${port}`
  for (let tries = 0; tries < 100; tries++) {
    if (app.exitCode !== null) throw new Error(`The app stopped:\n${output}`)
    const up = await fetch(`${url}/robots.txt`).catch(() => null)
    if (up?.ok) return { url, stop: () => app.kill(), output: () => output }
    await new Promise((done) => setTimeout(done, 100))
  }
  app.kill()
  throw new Error(`The app didn't start:\n${output}`)
}

/** Shortcuts for getting to a starting point without clicking through it. */
export class Setup {
  private count = 0
  constructor(private readonly page: Page) {}

  async signIn() {
    await this.page.goto("/sign-in")
    await this.page.getByRole("button", { name: "Continue with Google" }).click()
    await this.page.getByRole("link", { name: "asha@example.com" }).click()
    await this.page.getByRole("button", { name: "Sign out" }).waitFor()
  }

  async saveSettings(change: Partial<Settings> = {}) {
    await this.put("/api/settings", { ...settings, ...change })
  }

  /** Saves an invoice and returns its id. */
  async invoice(change: Partial<InvoiceContent> = {}) {
    const id = `00000000-0000-4000-8000-${String(++this.count).padStart(12, "0")}`
    await this.put(`/api/invoices/${id}`, { version: 0, content: invoice(change) })
    return id
  }

  async put(url: string, data: unknown) {
    const answer = await this.page.request.put(url, { data })
    if (!answer.ok()) throw new Error(`${url} answered ${answer.status()}`)
  }
}

export const client = (name: string, change: Partial<InvoiceContent["client"]> = {}) => ({
  name,
  address: "14 Sample Road, Mumbai",
  gstin: "",
  pan: "",
  ...change,
})

type Fixtures = {
  app: { url: string; output: () => string }
  setup: Setup
  /** Signed in, with settings filled in. */
  ready: Setup
}

export const test = base.extend<Fixtures>({
  app: async ({}, use) => {
    const { stop, ...app } = await startApp()
    await use(app)
    stop()
  },
  baseURL: async ({ app }, use) => use(app.url),
  page: async ({ page }, use) => {
    await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00+05:30`))
    await use(page)
  },
  setup: async ({ page }, use) => use(new Setup(page)),
  ready: async ({ setup }, use) => {
    await setup.signIn()
    await setup.saveSettings()
    await use(setup)
  },
})

/** Goes to a day in the browser. */
export const setToday = (page: Page, day: string) => page.clock.setFixedTime(new Date(`${day}T10:00:00+05:30`))
