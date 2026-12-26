import { expect, TODAY, test } from "./app"

test("saves by itself and keeps it after a reload", async ({ page, ready }) => {
  const id = await ready.invoice()
  await page.goto(`/invoices/${id}`)
  await page.getByLabel("Client name").fill("Northern Sample Films")
  await expect(page.getByText("Saving…")).toBeVisible()
  await expect(page.getByText("All changes saved")).toBeVisible()
  await page.reload()
  await expect(page.getByLabel("Client name")).toHaveValue("Northern Sample Films")
})

test("keeps changes while offline and saves them on the way back", async ({ page, context, ready }) => {
  const id = await ready.invoice()
  await page.goto(`/invoices/${id}`)
  await context.setOffline(true)
  await expect(page.getByText("Offline. Changes will save when you reconnect.")).toBeVisible()
  await page.getByLabel("Client name").fill("Typed offline")
  await page.getByLabel("Client address").click()
  await expect(page.getByText("Offline. Changes will save when you reconnect.")).toBeVisible()
  // Going home would lose sight of the change, so it stays.
  await page.getByRole("link", { name: "Invoices" }).click()
  await expect(page).toHaveURL(`/invoices/${id}`)
  await context.setOffline(false)
  await expect(page.getByText("All changes saved")).toBeVisible()
  await page.reload()
  await expect(page.getByLabel("Client name")).toHaveValue("Typed offline")
})

test("tries again when saving fails", async ({ page, ready }) => {
  const id = await ready.invoice()
  await page.goto(`/invoices/${id}`)
  await page.route("**/api/invoices/*", (route) => route.fulfill({ status: 500 }))
  await page.getByLabel("Client name").fill("Second time lucky")
  await expect(page.getByText("Couldn’t save. Trying again…")).toBeVisible()
  await page.unroute("**/api/invoices/*")
  await expect(page.getByText("All changes saved")).toBeVisible()
})

test("a closed tab warns, and its changes come back", async ({ page, ready }) => {
  const id = await ready.invoice()
  await page.goto(`/invoices/${id}`)
  await page.route("**/api/invoices/*", (route) => route.abort())
  await page.getByLabel("Client name").fill("Never sent")
  await expect(page.getByText("Couldn’t save. Trying again…")).toBeVisible()
  const warning = page.waitForEvent("dialog")
  page.once("dialog", (dialog) => void dialog.accept())
  const reload = page.reload()
  expect((await warning).type()).toBe("beforeunload")
  await reload
  await page.unroute("**/api/invoices/*")
  await expect(page.getByLabel("Client name")).toHaveValue("Never sent")
  await expect(page.getByText("All changes saved")).toBeVisible()
})

test("signed out: what he typed is still there after signing in again", async ({ page, context, ready }) => {
  const id = await ready.invoice()
  await page.goto(`/invoices/${id}`)
  await context.clearCookies()
  await page.getByLabel("Client name").fill("Typed while signed out")
  const dialog = page.getByRole("dialog", { name: "You’ve been signed out" })
  await expect(dialog).toContainText("Your changes are kept on this computer. Sign in again to save them.")
  await page.keyboard.press("Escape")
  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "Continue with Google" }).click()
  await page.getByRole("link", { name: "asha@example.com" }).click()
  await expect(page).toHaveURL(`/invoices/${id}`)
  await expect(page.getByLabel("Client name")).toHaveValue("Typed while signed out")
  await expect(page.getByText("All changes saved")).toBeVisible()
})

test("a new invoice survives being signed out too", async ({ page, context, ready }) => {
  await ready.invoice()
  await page.goto("/invoices/new")
  await context.clearCookies()
  await page.getByLabel("Client name").fill("Brand new")
  await page.getByRole("button", { name: "Continue with Google" }).click()
  await page.getByRole("link", { name: "asha@example.com" }).click()
  await expect(page.getByLabel("Client name")).toHaveValue("Brand new")
  await expect(page.getByText("All changes saved")).toBeVisible()
  await expect(page.getByRole("heading", { name: "SS/002/26-27" })).toBeVisible()
})

test("two tabs: the older one can't overwrite the newer one", async ({ page, context, ready }) => {
  const id = await ready.invoice()
  const other = await context.newPage()
  await other.clock.setFixedTime(new Date(`${TODAY}T10:00:00+05:30`))
  await page.goto(`/invoices/${id}`)
  await other.goto(`/invoices/${id}`)
  await other.getByLabel("Client name").fill("From the other tab")
  await expect(other.getByText("All changes saved")).toBeVisible()

  await page.getByLabel("Client name").fill("From this tab")
  const dialog = page.getByRole("dialog", { name: "Changed in another tab" })
  await expect(dialog).toContainText(
    "This invoice was edited in another tab. Reload to see the latest version before you carry on.",
  )
  await dialog.getByRole("button", { name: "Reload" }).click()
  await expect(page.getByLabel("Client name")).toHaveValue("From the other tab")
})

test("Back shows the saved invoice", async ({ page, ready }) => {
  const id = await ready.invoice()
  await page.goto("/")
  await page.getByRole("link", { name: "Edit SS/001/26-27" }).click()
  await page.getByLabel("Client name").fill("Renamed Films")
  await page.getByRole("link", { name: "Invoices" }).click()
  await expect(page.getByRole("row").filter({ hasText: "Renamed Films" })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(`/invoices/${id}`)
  await expect(page.getByLabel("Client name")).toHaveValue("Renamed Films")
  await page.goBack()
  await expect(page.getByRole("row").filter({ hasText: "Renamed Films" })).toBeVisible()
})
