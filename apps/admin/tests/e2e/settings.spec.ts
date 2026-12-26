import { expect, test } from "./app"

const svg = (body: string) => ({
  name: "signature.svg",
  mimeType: "image/svg+xml",
  buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40">${body}</svg>`),
})

test("shows changes on the example straight away, and saves them", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/settings")
  const example = page.getByRole("group", { name: "Example invoice" })
  await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled()
  await page.getByLabel("Branch*").fill("Lake Road")
  await expect(example).toContainText("Lake Road")
  await expect(page.getByText("Unsaved changes")).toBeVisible()
  await page.getByRole("button", { name: "Discard changes" }).click()
  await expect(page.getByLabel("Branch*")).toHaveValue("Example Road")

  await page.getByLabel("Branch*").fill("Lake Road")
  await page.getByLabel("Prefix*").fill("ab")
  await expect(page.getByText("Next invoice: AB/002/26-27")).toBeVisible()
  await page.getByRole("button", { name: "Save changes" }).click()
  await expect(page.getByText("Settings saved")).toBeVisible()
  await page.reload()
  await expect(page.getByLabel("Branch*")).toHaveValue("Lake Road")
  await expect(page.getByLabel("Prefix*")).toHaveValue("AB")
})

test("shows every field's error", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/settings")
  const wrong = [
    ["Address*", "", "Add the address."],
    ["Mobile*", "900000000", "A mobile number has 10 digits. This has 9."],
    ["Email*", "asha@", "Enter the full email address."],
    ["Account no.*", "1234567", "An account number has 9 to 18 digits. This has 7."],
    ["IFSC code*", "EXAM000001", "An IFSC code has 11 characters. This has 10."],
    ["SWIFT code", "EXAMINBBX", "A SWIFT code has 8 or 11 characters. This has 9."],
  ] as const
  await page.getByLabel(wrong[0][0]).fill("")
  await page.getByLabel(wrong[0][0]).blur()
  await expect(page.getByText("Fix the highlighted field to save")).toBeVisible()
  for (const [label, value, error] of wrong) {
    await page.getByLabel(label).fill(value)
    await page.getByLabel(label).blur()
    await expect(page.getByText(error)).toBeVisible()
    await expect(page.getByLabel(label)).toHaveAttribute("aria-invalid", "true")
  }
  await expect(page.getByText("Fix the highlighted fields to save")).toBeVisible()
  await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled()
})

test("asks before leaving with changes", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/settings")
  await page.getByLabel("Branch*").fill("Lake Road")
  await page.getByLabel("IFSC code*").fill("EXAM0000002")
  await page.getByRole("link", { name: "Invoices" }).click()
  const dialog = page.getByRole("dialog", { name: "Leave without saving?" })
  await expect(dialog).toContainText("Your changes to Branch and IFSC code won’t be saved.")
  await dialog.getByRole("button", { name: "Keep editing" }).click()
  await expect(page.getByLabel("Branch*")).toHaveValue("Lake Road")
  await page.getByRole("link", { name: "Invoices" }).click()
  await dialog.getByRole("button", { name: "Discard changes" }).click()
  await expect(page).toHaveURL("/")
})

test("takes an SVG signature and refuses anything else", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/settings")
  const file = page.getByLabel("Signature file")
  await file.setInputFiles({ name: "signature.png", mimeType: "image/png", buffer: Buffer.from("not a picture") })
  await expect(page.getByText("That file is a PNG. Choose an SVG instead.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled()

  await file.setInputFiles(svg('<g transform="translate(5 5)"><path d="M0 0H90V30H0Z"/></g>'))
  await expect(page.getByText("That file is a PNG")).toHaveCount(0)
  await expect(page.getByRole("img", { name: "Signature on the dark version" }).locator("path")).toHaveAttribute(
    "d",
    /^M5 5/,
  )
  await page.getByRole("button", { name: "Save changes" }).click()
  await expect(page.getByText("Settings saved")).toBeVisible()
})

test("says so when saving fails", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/settings")
  await page.route("**/api/settings", (route) => route.fulfill({ status: 500 }))
  await page.getByLabel("Branch*").fill("Lake Road")
  await page.getByRole("button", { name: "Save changes" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t save the settings" })).toBeVisible()
  await expect(page.getByLabel("Branch*")).toHaveValue("Lake Road")
})
