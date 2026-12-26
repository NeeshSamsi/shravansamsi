import type { Locator } from "@playwright/test"
import { expect, test } from "./app"

const seconds = (target: Locator, property: "transitionDuration" | "animationDuration") =>
  target.evaluate((element, name) => parseFloat(getComputedStyle(element)[name]), property)

test.describe("with motion", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } })

  test("hovers and things that open move briefly, and still close", async ({ page, ready }) => {
    const id = await ready.invoice()
    await page.goto("/")
    expect(await seconds(page.getByRole("link", { name: "Settings" }), "transitionDuration")).toBe(0.15)

    await page.getByRole("button", { name: "Delete SS/001/26-27" }).click()
    const dialog = page.getByRole("dialog")
    expect(await seconds(dialog, "animationDuration")).toBe(0.15)
    await page.keyboard.press("Escape")
    await expect(dialog).toHaveCount(0)

    await page.goto(`/invoices/${id}`)
    await page.getByRole("button", { name: /^Date:/ }).click()
    await expect(page.getByRole("grid")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("grid")).toHaveCount(0)
  })
})

test("nothing moves when the computer asks for less motion", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/")
  expect(await seconds(page.getByRole("link", { name: "Settings" }), "transitionDuration")).toBeLessThan(0.001)
  await page.getByRole("button", { name: "Delete SS/001/26-27" }).click()
  expect(await seconds(page.getByRole("dialog"), "animationDuration")).toBeLessThan(0.001)
})
