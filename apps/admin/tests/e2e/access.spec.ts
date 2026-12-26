import { expect, startApp, test } from "./app"

test("sends him to sign in, and back out again", async ({ page, setup }) => {
  for (const path of ["/", "/invoices/new", "/settings", "/invoices/00000000-0000-4000-8000-000000000001/preview"]) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/sign-in/)
  }
  await setup.signIn()
  await page.getByRole("button", { name: "Sign out" }).click()
  await expect(page).toHaveURL(/\/sign-in/)
  await page.goto("/")
  await expect(page).toHaveURL(/\/sign-in/)
})

test("refuses an account that isn't approved", async ({ page }) => {
  await page.goto("/sign-in")
  await page.getByRole("button", { name: "Continue with Google" }).click()
  await page.getByRole("link", { name: "someone@example.com" }).click()
  await expect(page.getByText("someone@example.com doesn’t have access. Try a different Google account.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Try another account" })).toBeVisible()
  await page.goto("/")
  await expect(page).toHaveURL(/\/sign-in/)
})

test("says so when signing in is cancelled", async ({ page }) => {
  await page.goto("/sign-in")
  await page.getByRole("button", { name: "Continue with Google" }).click()
  await page.getByRole("link", { name: "Cancel" }).click()
  await expect(page.getByText("Sign-in didn’t finish. Try again.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible()
})

test("page not found, for wrong addresses and deleted invoices", async ({ page, ready }) => {
  await ready.invoice()
  for (const path of ["/nothing", "/invoices/not-an-id", "/invoices/00000000-0000-4000-8000-000000000099/preview"]) {
    await page.goto(path)
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible()
    await expect(page.getByText("This page or invoice doesn’t exist. It may have been deleted.")).toBeVisible()
  }
  await page.getByRole("link", { name: "Go to invoices" }).click()
  await expect(page.getByRole("heading", { name: "Invoices" })).toBeVisible()
})

test("asks for a bigger window below 1024 px", async ({ page, ready }) => {
  await ready.invoice()
  await page.goto("/")
  await page.setViewportSize({ width: 1023, height: 800 })
  await expect(page.getByRole("heading", { name: "Screen too small" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Invoices" })).toBeHidden()
  await page.setViewportSize({ width: 1024, height: 800 })
  await expect(page.getByRole("heading", { name: "Screen too small" })).toBeHidden()
  await expect(page.getByRole("heading", { name: "Invoices" })).toBeVisible()
})

test("stays out of search engines", async ({ page }) => {
  const answer = await page.goto("/sign-in")
  expect(answer?.headers()["x-robots-tag"]).toContain("noindex")
  expect(await (await page.request.get("/robots.txt")).text()).toContain("Disallow: /")
})

test("the app refuses to start with the test sign-in on a real server, or with variables missing", async () => {
  await expect(startApp({ VERCEL: "1" })).rejects.toThrow("AUTH_TEST_MODE lets anyone sign in")
  await expect(startApp({ DATABASE_URL: "postgres://example" })).rejects.toThrow("AUTH_TEST_MODE lets anyone sign in")
  await expect(startApp({ AUTH_TEST_MODE: "" })).rejects.toThrow("Missing or wrong environment variables: DATABASE_URL")
})
