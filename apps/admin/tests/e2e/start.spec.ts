import { expect, settings, test } from "./app"

test("first visit: settings, an invoice, its PDF, and home", async ({ page, setup }) => {
  await setup.signIn()
  await expect(page.getByRole("link", { name: "New invoice" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Export CSV" })).toHaveCount(0)

  await page.getByRole("link", { name: "Settings" }).click()
  await page.getByLabel("Name*").fill(settings.name)
  await page.getByLabel("PAN No.*").fill(settings.pan)
  await page.getByLabel("Address*").fill(settings.address)
  await page.getByLabel("Mobile*").fill(settings.mobile)
  await page.getByLabel("Email*").fill(settings.email)
  await page.getByLabel("Bank*").fill(settings.bank)
  await page.getByLabel("Branch*").fill(settings.branch)
  await page.getByLabel("Account no.*").fill(settings.accountNo)
  await page.getByLabel("IFSC code*").fill(settings.ifsc)
  await page.getByLabel("Type of A/C*").fill(settings.accountType)
  await page.getByRole("button", { name: "Save changes" }).click()
  await expect(page.getByText("Settings saved")).toBeVisible()
  await page.getByRole("link", { name: "Invoices" }).click()

  await page.getByRole("link", { name: "New invoice" }).click()
  await expect(page.getByRole("heading", { name: "SS/001/26-27" })).toBeVisible()
  await page.getByLabel("Client name").fill("Blue Lantern Films Private Limited")
  await page.getByLabel("Client address").fill("601 Sample Heights, Mumbai")
  await expect(page.getByText("All changes saved")).toBeVisible()
  await expect(page).toHaveURL(/\/invoices\/[0-9a-f-]{36}$/)
  // Saving for the first time didn't move the cursor.
  await expect(page.getByLabel("Client address")).toBeFocused()

  await page.getByLabel("Work, item 1").fill("Percussion recording")
  await page.getByLabel("Amount, item 1").pressSequentially("110000")
  await expect(page.getByLabel("Amount, item 1")).toHaveValue("₹1,10,000/-")

  const saved = page.waitForEvent("download")
  await page.getByRole("button", { name: "Download PDF" }).click()
  expect((await saved).suggestedFilename()).toBe("SS-001-26-27 Blue Lantern Films.pdf")
  await expect(page.getByText("Dark version downloaded")).toBeVisible()

  await page.getByRole("link", { name: "Invoices" }).click()
  const row = page.getByRole("row").filter({ hasText: "Blue Lantern Films Private Limited" })
  await expect(row).toContainText("25th")
  await expect(row).toContainText("001")
  await expect(row).toContainText("Percussion recording")
  await expect(row).toContainText("₹1,10,000/-")
})
