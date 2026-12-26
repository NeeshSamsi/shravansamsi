import { gstin, item } from "../fixtures"
import { client, expect, setToday, test } from "./app"

test("suggests past clients and fills in all their details", async ({ page, ready }) => {
  await ready.invoice({ client: client("Shared Sample Festival", { address: "Old Road" }), date: "2026-10-01" })
  await ready.invoice({
    client: client("Shared Sample Festival", { address: "New Road,\nMumbai", gstin, pan: "ABCDE1234F" }),
  })
  await ready.invoice({ client: client("Blue Lantern Films") })
  await page.goto("/invoices/new")

  const name = page.getByLabel("Client name")
  await name.pressSequentially("sam")
  await expect(page.getByRole("option")).toHaveCount(1)
  await name.press("Escape")
  await expect(page.getByRole("option")).toHaveCount(0)

  await name.fill("")
  await name.pressSequentially("f")
  await expect(page.getByRole("option")).toHaveCount(2)
  await name.press("ArrowDown")
  await name.press("ArrowUp")
  await expect(page.getByRole("option").first()).toHaveAttribute("aria-selected", "true")
  await page.getByRole("option", { name: "Shared Sample Festival" }).click()

  await expect(name).toHaveValue("Shared Sample Festival")
  await expect(page.getByLabel("Client address")).toHaveValue("New Road,\nMumbai")
  await expect(page.getByLabel("GSTIN:")).toHaveValue(gstin)
  await expect(page.getByLabel("PAN No.:")).toHaveValue("ABCDE1234F")
})

test("cleans up GSTIN and PAN, and checks them when he leaves the field", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/invoices/new")
  const field = page.getByLabel("GSTIN:")
  await field.fill("27abcde 1234f1z")
  await expect(field).toHaveValue("27ABCDE1234F1Z")
  await expect(page.getByText("A GSTIN has 15 characters")).toHaveCount(0)
  await field.press("Tab")
  await expect(page.getByText("A GSTIN has 15 characters. This has 14.")).toBeVisible()
  await expect(field).toHaveAttribute("aria-invalid", "true")
  await expect(field).toHaveAccessibleDescription("A GSTIN has 15 characters. This has 14.")

  await field.fill(gstin.replace("1234", "1243"))
  await expect(page.getByText("This GSTIN has a typo. Check it with the client.")).toBeVisible()
  await field.fill(gstin)
  await expect(field).toHaveAttribute("aria-invalid", "false")

  const pan = page.getByLabel("PAN No.:")
  await pan.fill("ABCDE1234")
  await pan.blur()
  await expect(page.getByText("A PAN has 10 characters. This has 9.")).toBeVisible()
  await pan.fill("ABCDE12345")
  await expect(page.getByText("This PAN has a typo. Check it with the client.")).toBeVisible()
})

test("shows what is missing on the first download, and clears it as it is fixed", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/invoices/new")
  const download = page.getByRole("button", { name: "Download PDF" })
  await expect(page.getByText("Add the client’s name")).toHaveCount(0)
  await download.click()

  await expect(page.getByRole("alert").filter({ hasText: "Not ready to download" })).toBeVisible()
  await expect(page.getByRole("alert").filter({ hasText: "Add the client’s name and address." })).toBeVisible()
  await expect(page.getByLabel("Client name")).toBeFocused()
  await expect(download).toHaveAttribute("aria-disabled", "true")
  await expect(page.getByLabel("Work, item 1")).toHaveAccessibleDescription("Describe the work")

  await page.getByLabel("Client name").fill("Blue Lantern Films")
  await page.getByLabel("Client address").fill("Mumbai")
  await expect(page.getByRole("alert").filter({ hasText: "Add at least one item with an amount." })).toBeVisible()
  await page.getByLabel("Work, item 1").fill("Recording")
  await expect(page.getByLabel("Amount, item 1")).toHaveAccessibleDescription("Add an amount")
  await page.getByLabel("Amount, item 1").fill("5000")
  await expect(page.getByText("Not ready to download")).toHaveCount(0)
  await expect(download).toHaveAttribute("aria-disabled", "false")

  const file = page.waitForEvent("download")
  await download.click()
  await file
})

test("an unfinished invoice goes from Preview back to the editor with its errors", async ({ page, ready }) => {
  const id = await ready.invoice({ items: [item(1), item(2, "Half filled in", null)] })
  await page.goto(`/invoices/${id}/preview`)
  await page.getByRole("button", { name: "Download PDF" }).click()
  await expect(page).toHaveURL(`/invoices/${id}`)
  await expect(page.getByLabel("Amount, item 2")).toHaveAccessibleDescription("Add an amount")
  await expect(page.getByLabel("Amount, item 2")).toBeFocused()
  await expect(page.getByRole("alert").filter({ hasText: "Not ready to download" })).toBeVisible()
})

test("needs his own details before the first download", async ({ page, setup }) => {
  await setup.signIn()
  const id = await setup.invoice()
  await page.goto(`/invoices/${id}`)
  await page.getByRole("button", { name: "Download PDF" }).click()
  await expect(page.getByText("Add your details in Settings first.")).toBeVisible()

  // Once they are filled in, the invoice he had already started gets them.
  await setup.saveSettings()
  await page.reload()
  const file = page.waitForEvent("download")
  await page.getByRole("button", { name: "Download PDF" }).click()
  await file
})

test("rows: adding, Enter, deleting and the total", async ({ page, ready }) => {
  const id = await ready.invoice({ items: [item(1, "First", 100000), item(2, "Second", 20000)] })
  await page.goto(`/invoices/${id}`)
  await expect(page.getByRole("group", { name: /^Item/ })).toHaveCount(3)
  await page.getByLabel("Amount, item 2").press("Enter")
  await expect(page.getByLabel("Work, item 3")).toBeFocused()
  await page.keyboard.type("Third")
  await expect(page.getByRole("group", { name: /^Item/ })).toHaveCount(4)
  await page.getByLabel("Amount, item 3").pressSequentially("3500")
  await expect(page.getByLabel("Amount, item 3")).toHaveValue("₹3,500/-")

  const total = page.getByLabel("Total, bank details and signature")
  await expect(total).toContainText("1,23,500/-")
  await expect(total).toContainText("Rupees :- One Lakh Twenty Three")

  await page.getByRole("group", { name: "Item 1", exact: true }).hover()
  await page.getByRole("button", { name: "Delete item 1" }).click()
  await expect(page.getByLabel("Work, item 1")).toHaveValue("Second")
  await expect(page.getByLabel("Work, item 1")).toBeFocused()
  await expect(total).toContainText("23,500/-")
  await expect(page.getByRole("button", { name: "Delete item 3" })).toHaveCount(0)
})

test("rows: reordering by mouse and by keyboard", async ({ page, ready }) => {
  const id = await ready.invoice({ items: [item(1, "One"), item(2, "Two"), item(3, "Three")] })
  await page.goto(`/invoices/${id}`)
  const order = () =>
    page.getByLabel(/^Work, item/).evaluateAll((all) => all.map((input) => (input as HTMLTextAreaElement).value))

  const handle = (await page.getByRole("button", { name: "Move item 1" }).boundingBox())!
  const third = (await page.getByRole("group", { name: "Item 3" }).boundingBox())!
  await page.mouse.move(handle.x + 13, handle.y + 13)
  await page.mouse.down()
  await page.mouse.move(handle.x + 13, handle.y + 30, { steps: 4 })
  await page.mouse.move(handle.x + 13, third.y + 25, { steps: 8 })
  await page.mouse.up()
  await expect.poll(order).toEqual(["Two", "Three", "One", ""])

  await page.getByRole("button", { name: "Move item 3" }).focus()
  await page.keyboard.press("Space")
  await expect(page.getByText("Item 3 is at place 3.")).toBeAttached()
  // The library starts listening to the arrow keys a moment later.
  await page.waitForTimeout(100)
  await page.keyboard.press("ArrowUp")
  await expect(page.getByText("Item 3 is at place 2.")).toBeAttached()
  await page.keyboard.press("Space")
  await expect.poll(order).toEqual(["Two", "One", "Three", ""])

  await expect(page.getByText("All changes saved")).toBeVisible()
  await page.reload()
  await expect.poll(order).toEqual(["Two", "One", "Three", ""])
})

test("currency changes how amounts look and adds the SWIFT code", async ({ page, ready }) => {
  const id = await ready.invoice({ items: [item(1, "Session", 150000)] })
  await page.goto(`/invoices/${id}`)
  const amount = page.getByLabel("Amount, item 1")
  const end = page.getByLabel("Total, bank details and signature")
  await expect(amount).toHaveValue("₹1,50,000/-")
  await expect(end).not.toContainText("SWIFT")

  await page.getByRole("combobox", { name: "Currency" }).click()
  await page.getByRole("option", { name: "US dollar" }).click()
  await expect(amount).toHaveValue("$150,000")
  await expect(end).toContainText("SWIFT")
  await expect(end).toContainText("US Dollars :- One Hundred Fifty Thousand Only")

  await page.getByRole("combobox", { name: "Currency" }).press("Enter")
  await expect(page.getByRole("option", { name: "US dollar" })).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("option", { name: "British pound" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(amount).toHaveValue("£150,000")
})

test("a date in another financial year moves the newest invoice, and is off for the rest", async ({ page, ready }) => {
  await setToday(page, "2027-04-02")
  const older = await ready.invoice({ date: "2027-04-01", client: client("Older") })
  const newest = await ready.invoice({ date: "2027-04-02", client: client("Newest") })

  await page.goto(`/invoices/${newest}`)
  await expect(page.getByRole("heading", { name: "SS/002/27-28" })).toBeVisible()
  await page.getByRole("button", { name: /^Date:/ }).click()
  await page.getByRole("button", { name: /previous month/i }).click()
  await page.getByRole("button", { name: "31 March 2027" }).click()
  await expect(page.getByText("Number is now SS/001/26-27")).toBeVisible()
  await expect(page.getByText("31st March falls in 2026–27.")).toBeVisible()
  await expect(page.getByRole("heading", { name: "SS/001/26-27" })).toBeVisible()

  // The older one is now alone in its year, so another is needed after it.
  await ready.invoice({ date: "2027-04-02", client: client("Newer") })
  await page.goto(`/invoices/${older}`)
  await page.getByRole("button", { name: /^Date:/ }).click()
  await expect(page.getByRole("button", { name: /previous month/i })).toHaveAttribute("aria-disabled", "true")
  await page.getByRole("button", { name: "15 April 2027" }).click()
  await expect(page.getByRole("button", { name: "Date: 15th April, 2027" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "SS/001/27-28" })).toBeVisible()
})

test("a new invoice takes its number from the date before anything is saved", async ({ page, ready }) => {
  await setToday(page, "2027-04-02")
  await ready.invoice({ date: "2026-12-23" })
  await page.goto("/invoices/new")
  await expect(page.getByRole("heading", { name: "SS/001/27-28" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Preview" })).toHaveAttribute("aria-disabled", "true")
  await page.getByRole("button", { name: /^Date:/ }).click()
  await page.getByRole("button", { name: /previous month/i }).click()
  await page.getByRole("button", { name: "31 March 2027" }).click()
  await expect(page.getByRole("heading", { name: "SS/002/26-27" })).toBeVisible()

  // Leaving without typing makes nothing.
  await page.getByRole("link", { name: "Invoices" }).click()
  await expect(page.getByRole("row").filter({ hasText: "₹" })).toHaveCount(1)
})

test("a long invoice gets a second page while he types, and keeps the cursor", async ({ page, ready }) => {
  const id = await ready.invoice({ items: Array.from({ length: 3 }, (_, i) => item(i + 1)) })
  await page.goto(`/invoices/${id}`)
  await expect(page.getByText("Continued on page 2")).toHaveCount(0)
  for (let place = 4; place <= 12; place++) {
    await page.getByLabel(`Work, item ${place}`).click()
    await page.keyboard.type(`Long work ${place}`)
    await expect(page.getByLabel(`Work, item ${place}`)).toHaveValue(`Long work ${place}`)
    await page.keyboard.press("Tab")
    await page.keyboard.type("4000")
  }
  await expect(page.getByLabel("Continued on page 2")).toBeVisible()
  await expect(page.getByLabel("Total, bank details and signature")).toHaveCount(1)
  await page.getByRole("link", { name: "Preview" }).click()
  await expect(page.getByLabel("Invoice, page 2 of 2")).toBeVisible()
})

test("Tab goes through the fields in order", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/invoices/new")
  await page.getByLabel("Client name").focus()
  const order = ["Client address", "GSTIN:", "PAN No.:", /^Date/, /^Currency/, "Work, item 1", "Amount, item 1"]
  for (const label of order) {
    await page.keyboard.press("Tab")
    await expect(page.getByLabel(label).first()).toBeFocused()
  }
})

test("says so when settings changed after the invoice was made", async ({ page, ready }) => {
  const id = await ready.invoice()
  await ready.saveSettings({ branch: "New Branch" })
  await page.goto(`/invoices/${id}`)
  const end = page.getByLabel("Total, bank details and signature")
  await expect(page.getByText("Your settings have changed")).toBeVisible()
  await expect(end).toContainText("Example Road")
  await page.getByRole("button", { name: "Use latest details" }).click()
  await expect(end).toContainText("New Branch")
  await expect(page.getByText("Your settings have changed")).toHaveCount(0)
  await page.getByLabel("Client name").fill("Still saves")
  await expect(page.getByText("All changes saved")).toBeVisible()
  await page.reload()
  await expect(end).toContainText("New Branch")
  await expect(page.getByLabel("Client name")).toHaveValue("Still saves")
})

test("reminds him once when he edits an invoice he has downloaded", async ({ page, ready }) => {
  const id = await ready.invoice()
  await page.goto(`/invoices/${id}`)
  const file = page.waitForEvent("download")
  await page.getByRole("button", { name: "Download PDF" }).click()
  await file
  await page.reload()
  await expect(page.getByText("Already downloaded once")).toHaveCount(0)
  await page.getByLabel("Work, item 1").fill("Changed")
  await expect(page.getByText("Already downloaded once")).toBeVisible()
  await expect(page.getByText("Send the client the new copy.")).toBeVisible()
})

test("a PDF that fails can be tried again", async ({ page, ready }) => {
  const id = await ready.invoice()
  await page.goto(`/invoices/${id}`)
  await page.route("**/pdf?*", (route) => route.fulfill({ status: 500 }))
  await page.getByRole("button", { name: "Download PDF" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t make the PDF" })).toBeVisible()
  await expect(page.getByRole("alert").filter({ hasText: "Your invoice is saved. Try again." })).toBeVisible()

  await page.unroute("**/pdf?*")
  await page.route("**/pdf?*", async (route) => {
    await new Promise((done) => setTimeout(done, 500))
    await route.continue()
  })
  const file = page.waitForEvent("download")
  await page.getByText("Light", { exact: true }).click()
  await page.getByRole("button", { name: "Download PDF" }).click()
  await expect(page.getByRole("button", { name: "Making PDF…" })).toHaveAttribute("aria-disabled", "true")
  await file
  await expect(page.getByText("Light version downloaded")).toBeVisible()
})
