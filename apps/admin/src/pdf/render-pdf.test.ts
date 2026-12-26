import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs"
import { describe, expect, it } from "vitest"
import { invoice, item, sender } from "../../tests/fixtures"
import type { InvoiceContent, Version } from "@/domain/types"
import { renderPdf } from "./render-pdf"

const number = { prefix: "SS", fyStart: 2026, seq: 6 }

async function read(change: Partial<InvoiceContent> = {}, version: Version = "dark") {
  const file = await renderPdf({ ...invoice(change), number }, sender, version)
  const pdf = await getDocument({ data: new Uint8Array(file), verbosity: 0 }).promise
  const pages = await Promise.all(
    Array.from({ length: pdf.numPages }, async (_, i) => {
      const page = await pdf.getPage(i + 1)
      const content = await page.getTextContent()
      return {
        size: page.view.slice(2),
        text: content.items.map((t) => ("str" in t ? t.str : "")).filter((t) => t.trim()),
        links: (await page.getAnnotations()).map((a: { url?: string; unsafeUrl?: string }) => a.url ?? a.unsafeUrl),
      }
    }),
  )
  const { info } = (await pdf.getMetadata()) as { info: { Title?: string; Author?: string } }
  return { file, pages, info }
}

describe("PDF", () => {
  it.each(["dark", "light"] as const)("is a small A4 page with real text and links, %s", async (version) => {
    const { file, pages, info } = await read({}, version)
    expect(file.length).toBeLessThan(200_000)
    expect(pages).toHaveLength(1)
    expect(pages[0]!.size).toEqual([595, 842])
    expect(pages[0]!.text).toEqual(
      expect.arrayContaining(["ASHA EXAMPLE", "SS/006/26-27", "₹1,10,000/-", "₹", "1,10,000/-"]),
    )
    expect(pages[0]!.links).toEqual(
      expect.arrayContaining(["tel:+919000000000", "mailto:asha@example.com", "https://example.com/"]),
    )
    expect(info).toMatchObject({ Title: "SS/006/26-27", Author: "Asha Example" })
  })
  it("embeds the fonts", async () => {
    const raw = (await read()).file.toString("latin1")
    expect(raw).toContain("/FontFile2")
    expect(raw).toMatch(/\+DarkerGrotesque-900/)
    expect(raw).toMatch(/\+Montserrat-400/)
  })
  it("prints long invoices on several pages", async () => {
    const { pages } = await read({ items: Array.from({ length: 30 }, (_, i) => item(i + 1)) })
    expect(pages.length).toBeGreaterThan(1)
    expect(pages[0]!.text).toContain("Continued on page 2")
    expect(pages.filter((p) => p.text.includes("BANK DETAILS"))).toHaveLength(1)
  })
  it("prints pounds with the SWIFT code", async () => {
    const { pages } = await read({ currency: "GBP", items: [item(1, "Lesson", 140)] })
    expect(pages[0]!.text).toEqual(
      expect.arrayContaining(["£140", "SWIFT code:", "British Pounds :- One Hundred Forty Only"]),
    )
  })
})
