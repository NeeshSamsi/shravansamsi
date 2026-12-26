import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import type { BrowserContext, Page } from "@playwright/test"
import type { InvoiceContent, Version } from "@/domain/types"
import { item } from "../fixtures"
import { expect, test } from "./app"

/** Both pictures are made at twice the size of the invoice in points. */
const WIDTH = 1190
const HEIGHT = 1684

const build = createRequire(import.meta.url).resolve("pdfjs-dist/build/pdf.min.mjs")

/** An empty page that can load the PDF reader and the PDF. */
async function openReader(context: BrowserContext, pdf: Buffer) {
  const reader = await context.newPage()
  await reader.route("http://reader.test/**", async (route) => {
    const file = new URL(route.request().url()).pathname
    if (file === "/invoice.pdf") return route.fulfill({ body: pdf, contentType: "application/pdf" })
    if (file === "/pdf.mjs") return route.fulfill({ path: build, contentType: "text/javascript" })
    if (file === "/worker.mjs")
      return route.fulfill({ path: build.replace("pdf.min", "pdf.worker.min"), contentType: "text/javascript" })
    return route.fulfill({ body: "<!doctype html>", contentType: "text/html" })
  })
  await reader.goto("http://reader.test/")
  return reader
}

/** The preview's drawing of one page, on its own in the corner of the window. */
async function pictureOf(page: Page, label: string) {
  const svg = page.getByRole("group", { name: label, exact: true })
  await svg.evaluate(
    (element, width) =>
      element.setAttribute("style", `position:fixed;inset:0 auto auto 0;width:${width}px;max-width:none;z-index:99`),
    WIDTH,
  )
  const picture = await page.screenshot({ clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } })
  await svg.evaluate((element) => element.setAttribute("style", "display:none"))
  return picture.toString("base64")
}

/** Averages both pictures over squares of 5 points, and returns the biggest difference, from 0 to 255. */
const biggestDifference = (reader: Page, pageNumber: number, picture: string) =>
  reader.evaluate(
    async ({ pageNumber, picture, width, height }) => {
      const pdfjs = await import("http://reader.test/pdf.mjs" as string)
      pdfjs.GlobalWorkerOptions.workerSrc = "/worker.mjs"
      const page = await (
        await pdfjs.getDocument({ url: `${location.origin}/invoice.pdf` }).promise
      ).getPage(pageNumber)
      const canvas = () => Object.assign(document.createElement("canvas"), { width, height })

      const fromPdf = canvas()
      await page.render({ canvas: fromPdf, viewport: page.getViewport({ scale: 2 }) }).promise
      const fromPreview = canvas()
      const image = new Image()
      image.src = `data:image/png;base64,${picture}`
      await image.decode()
      fromPreview.getContext("2d")!.drawImage(image, 0, 0)

      const [a, b] = [fromPdf, fromPreview].map((c) => c.getContext("2d")!.getImageData(0, 0, width, height).data)
      let biggest = 0
      for (let top = 0; top + 10 <= height; top += 10) {
        for (let left = 0; left + 10 <= width; left += 10) {
          const sum = [0, 0, 0]
          for (let y = top; y < top + 10; y++) {
            for (let x = left; x < left + 10; x++) {
              for (let c = 0; c < 3; c++) sum[c]! += a![(y * width + x) * 4 + c]! - b![(y * width + x) * 4 + c]!
            }
          }
          biggest = Math.max(biggest, ...sum.map((s) => Math.abs(s) / 100))
        }
      }
      return biggest
    },
    { pageNumber, picture, width: WIDTH, height: HEIGHT },
  )

const cases: [name: string, version: Version, change: Partial<InvoiceContent>, pages: number][] = [
  ["dark", "dark", {}, 1],
  ["light", "light", {}, 1],
  ["two pages", "dark", { items: Array.from({ length: 13 }, (_, i) => item(i + 1)) }, 2],
  ["dollars", "light", { currency: "USD", items: [item(1, "Session", 1750)] }, 1],
  ["pounds", "dark", { currency: "GBP", items: [item(1, "Session", 140)] }, 1],
]

for (const [name, version, change, pages] of cases) {
  test(`the PDF looks like the preview: ${name}`, async ({ page, context, ready }) => {
    await page.setViewportSize({ width: 1200, height: 1700 })
    const id = await ready.invoice(change)
    await page.goto(`/invoices/${id}/preview`)
    if (version === "light") await page.getByText("Light", { exact: true }).click()
    const download = page.waitForEvent("download")
    await page.getByRole("button", { name: "Download PDF" }).click()
    const reader = await openReader(context, await readFile(await (await download).path()))
    for (let number = 1; number <= pages; number++) {
      const picture = await pictureOf(page, pages > 1 ? `Invoice, page ${number} of ${pages}` : "Invoice")
      const difference = await biggestDifference(reader, number, picture)
      test.info().annotations.push({ type: "biggest difference", description: difference.toFixed(1) })
      // Smoothing alone gives up to 39. Half a point out of place gives 46 or more.
      expect(difference).toBeLessThan(45)
    }
  })
}
