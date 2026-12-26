import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { item } from "../fixtures"
import { expect, test } from "./app"

const check = async (page: Page) => {
  // Colours change over at least one frame, even with reduced motion. Read them once they have settled.
  await page.evaluate(async () => {
    for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
    await Promise.allSettled(document.getAnimations().map((animation) => animation.finished))
  })
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => ({ id, where: nodes.map((node) => node.html.slice(0, 160)) }))).toEqual([])
}

test("signed out pages", async ({ page }) => {
  await page.goto("/sign-in")
  await check(page)
  await page.goto("/sign-in?error=not_approved&error_description=someone@example.com")
  await check(page)
  await page.goto("/nothing")
  await check(page)
  await page.setViewportSize({ width: 800, height: 900 })
  await check(page)
})

test("home and its dialog", async ({ page, ready }) => {
  await ready.invoice()
  await ready.invoice({ items: [] })
  await page.goto("/")
  await check(page)
  await page.getByRole("button", { name: "Delete SS/002/26-27" }).click()
  await check(page)
})

test("editor, dark and light, with errors and open menus", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/invoices/new")
  await page.getByLabel("Client name").pressSequentially("blue")
  await expect(page.getByRole("option")).toHaveCount(1)
  await check(page)
  await page.getByRole("button", { name: /^Date:/ }).click()
  await check(page)
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Download PDF" }).click()
  await check(page)
  await page.getByText("Light", { exact: true }).click()
  await check(page)
})

test("preview", async ({ page, ready }) => {
  const id = await ready.invoice({ items: Array.from({ length: 13 }, (_, i) => item(i + 1)) })
  await page.goto(`/invoices/${id}/preview`)
  await check(page)
  await page.getByText("Light", { exact: true }).click()
  await check(page)
})

test("settings, with an error", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/settings")
  await check(page)
  await page.getByLabel("IFSC code*").fill("EXAM1")
  await page.getByLabel("Branch*").focus()
  await check(page)
})
