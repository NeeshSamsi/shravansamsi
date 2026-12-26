import { readFile } from "node:fs/promises"
import { invoice, item } from "../fixtures"
import { client, expect, setToday, test } from "./app"

test("lists invoices by month, with the new one on top", async ({ page, ready }) => {
  await ready.invoice({ date: "2026-10-04", client: client("Monsoon Sample Trust") })
  await ready.invoice({
    date: "2026-12-12",
    client: client(""),
    items: [item(1, "One"), item(2, "Two"), item(3, "Three")],
  })
  await page.goto("/")
  const rows = page.getByRole("row")
  await expect(rows.nth(1)).toHaveText("December 2026SS/26-27")
  await expect(rows.nth(2)).toContainText("25th003New invoice")
  await expect(rows.nth(3)).toContainText("No client yet")
  await expect(rows.nth(3)).toContainText("One and 2 more")
  await expect(rows.nth(4)).toHaveText("October 2026SS/26-27")
  await expect(rows.nth(5)).toContainText("4th001Monsoon Sample Trust")

  await rows.nth(5).click({ position: { x: 300, y: 20 } })
  await expect(page).toHaveURL(/\/preview$/)
})

test("a new financial year starts again at 001", async ({ page, ready }) => {
  await ready.invoice({ date: "2027-03-31" })
  await setToday(page, "2027-04-01")
  await page.goto("/")
  await expect(page.getByRole("row").nth(1)).toHaveText("April 2027SS/27-28")
  await expect(page.getByRole("row").nth(2)).toContainText("1st001New invoice")
})

test("deletes only the newest, and only when it wasn't sent", async ({ page, ready }) => {
  await ready.invoice({ date: "2026-12-12", client: client("Stays") })
  await ready.invoice({ date: "2026-12-23", client: client("Goes") })
  await page.goto("/")
  const older = page.getByRole("button", { name: "Delete SS/001/26-27" })
  await older.focus()
  await expect(page.getByRole("tooltip")).toHaveText("Only the newest invoice can be deleted")
  await expect(older).toHaveAttribute("aria-disabled", "true")
  await older.press("Enter")
  await expect(page.getByRole("dialog")).toHaveCount(0)

  const bin = page.getByRole("button", { name: "Delete SS/002/26-27" })
  await bin.click()
  const dialog = page.getByRole("dialog", { name: "Delete SS/002/26-27?" })
  await expect(dialog.getByRole("button", { name: "Delete invoice" })).toBeDisabled()
  await page.keyboard.press("Escape")
  await expect(dialog).toHaveCount(0)
  await expect(bin).toBeFocused()

  await bin.click()
  await dialog.getByLabel("I haven’t sent this invoice to anyone").check()
  await dialog.getByRole("button", { name: "Delete invoice" }).click()
  await expect(page.getByText("SS/002/26-27 deleted")).toBeVisible()
  await expect(page.getByText("Your next invoice will use this number.")).toBeVisible()
  await expect(page.getByText("Goes")).toHaveCount(0)
  await expect(page.getByRole("row").filter({ hasText: "New invoice" })).toContainText("002")
})

test("downloads from the list, and explains when it can't", async ({ page, ready }) => {
  await ready.invoice({ client: client("Blue Lantern Films LLP") })
  await ready.invoice({ client: client("") })
  await page.goto("/")
  const file = page.waitForEvent("download")
  await page.getByRole("button", { name: "Download SS/001/26-27" }).click()
  expect((await file).suggestedFilename()).toBe("SS-001-26-27 Blue Lantern Films.pdf")
  await expect(page.getByText("Dark version downloaded")).toBeVisible()

  await page.getByRole("button", { name: "Download SS/002/26-27" }).hover()
  await expect(page.getByRole("tooltip")).toHaveText("Finish this invoice to download it")

  // Without a single item it isn't finished either.
  const empty = await ready.invoice({ items: [] })
  await page.goto("/")
  await expect(page.getByRole("button", { name: "Download SS/003/26-27" })).toHaveAttribute("aria-disabled", "true")
  expect((await page.request.get(`/api/invoices/${empty}/pdf?version=dark`)).ok()).toBe(false)
  await page.goto(`/invoices/${empty}/preview`)
  await page.getByRole("button", { name: "Download PDF" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "Add at least one item with an amount." })).toBeVisible()
})

test("exports every item as CSV", async ({ page, ready }) => {
  await ready.invoice({
    client: client('Films, "Sample"'),
    items: [item(1, "Recording\nday 1", 1000), item(2, "Mixing", 500)],
  })
  await ready.invoice({ client: client("Second"), currency: "USD", items: [item(1, "Session", 200)] })
  await page.goto("/")
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Export CSV" }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe("Shravan Samsi invoices 2026-12-25.csv")
  await expect(page.getByText("2 invoices exported")).toBeVisible()

  const csv = await readFile(await file.path(), "utf8")
  expect(csv.startsWith("\uFEFFInvoice no.,Date,Client name")).toBe(true)
  expect(csv).toContain('"Films, ""Sample"""')
  expect(csv).toContain('"Recording\nday 1",1000,INR,1500')
  expect(csv).toContain("Mixing,500,INR,1500")
  expect(csv).toContain("Session,200,USD,200,US Dollars :- Two Hundred Only")
})

test("says so when the export fails", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/")
  await page.route("**/api/export*", (route) => route.abort())
  await page.getByRole("button", { name: "Export CSV" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t export the CSV" })).toBeVisible()
  await expect(page.getByRole("alert").filter({ hasText: "Check your connection and try again." })).toBeVisible()
})

test("comes back to the same place in a long list", async ({ page, ready }) => {
  for (let i = 0; i < 25; i++) await ready.invoice()
  await page.goto("/")
  const place = () => page.evaluate(() => Math.round(scrollY))
  expect(await place()).toBe(0)
  const link = page.getByRole("link", { name: "Preview SS/005/26-27" })
  await link.scrollIntoViewIfNeeded()
  const left = await place()
  expect(left).toBeGreaterThan(300)

  // Through the preview and the editor, then the Invoices button.
  await link.click()
  await page.getByRole("link", { name: "Edit" }).click()
  await page.getByRole("link", { name: "Invoices" }).click()
  await expect(link).toBeInViewport()
  expect(await place()).toBe(left)

  await link.click()
  await expect(page.getByRole("link", { name: "Invoices" })).toBeVisible()
  await page.goBack()
  await expect(link).toBeInViewport()
  expect(await place()).toBe(left)
})

test("a page the browser kept is updated where it is, without loading again", async ({ page, ready }) => {
  const id = await ready.invoice()
  await page.goto("/")
  await page.evaluate(() => Object.assign(window, { kept: true }))
  await ready.put(`/api/invoices/${id}`, { version: 1, content: invoice({ client: client("Renamed Films") }) })
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })))
  await expect(page.getByRole("row").filter({ hasText: "Renamed Films" })).toBeVisible()
  expect(await page.evaluate(() => "kept" in window)).toBe(true)
})

test("the header stays, with the month he is looking at", async ({ page, ready }) => {
  for (const month of ["10", "11", "12"])
    for (let day = 10; day < 20; day++) await ready.invoice({ date: `2026-${month}-${day}` })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/")

  // All the way down in small steps: every name is there once, and the one in the header belongs to the first row.
  const problems = await page.evaluate(async () => {
    const wrong: string[] = []
    const months = [...document.querySelectorAll("h2")].map((h2) => h2.closest("[role=rowgroup]")!)
    const end = document.documentElement.scrollHeight - innerHeight
    for (let y = 0; y <= end; y += 9) {
      scrollTo(0, y)
      await new Promise((done) => requestAnimationFrame(done))
      const names = [...document.querySelectorAll("[role=table] *")]
        .filter((el) => !el.children.length && /^\w+ 2026$/.test(el.textContent))
        .map((el) => el.textContent)
      if (new Set(names).size !== names.length) wrong.push(`${y}: a name is there twice`)
      if (y < 40) continue
      const heading = document.elementFromPoint(900, 200)?.closest("[role=rowgroup]")
      const row = document.elementFromPoint(900, 230)?.closest("[role=rowgroup]")
      if (!heading || !months.includes(heading)) wrong.push(`${y}: no month in the header`)
      // While one pushes the other, the lower one can be the next month's heading.
      else if (row !== heading && row !== months[months.indexOf(heading) + 1]) wrong.push(`${y}: the wrong month`)
    }
    return wrong
  })
  expect(problems).toEqual([])
  await expect(page.getByRole("heading", { name: "Invoices" })).toBeInViewport()
  await expect(page.getByRole("heading", { name: "October 2026" })).toBeInViewport()
  await expect(page.getByRole("link", { name: "New invoice" })).not.toBeInViewport()

  // Moving through the rows with the keyboard never leaves one hidden behind the header.
  await page.getByRole("link", { name: "Preview SS/005/26-27" }).focus()
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Shift+Tab")
    const y = await page.evaluate(() => document.activeElement!.getBoundingClientRect().top)
    expect(y).toBeGreaterThan(226)
  }
})
