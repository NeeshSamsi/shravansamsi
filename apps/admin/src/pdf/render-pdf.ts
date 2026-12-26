import path from "node:path"
import PDFDocument from "pdfkit"
import { formatNumber } from "@/domain/invoice-number"
import type { Sender, Version } from "@/domain/types"
import { ACCENT, COLOURS, DARK } from "@/invoice-layout/colours"
import { type InvoiceToDraw, layoutInvoice, PAGE, type Paint } from "@/invoice-layout/layout"
import type { FontKey } from "@/invoice-layout/measure"

const FILES: Record<FontKey, string> = {
  "montserrat-400": "Montserrat-400.ttf",
  "montserrat-500": "Montserrat-500.ttf",
  "montserrat-600": "Montserrat-600.ttf",
  "montserrat-700": "Montserrat-700.ttf",
  "montserrat-800": "Montserrat-800.ttf",
  "darker-700": "DarkerGrotesque-700.ttf",
  "darker-800": "DarkerGrotesque-800.ttf",
  "darker-900": "DarkerGrotesque-900.ttf",
}

const fontFile = (font: FontKey) => path.join(process.cwd(), "assets/fonts", FILES[font])

/** The invoice as a PDF. Text can be selected, fonts are embedded and links work. */
export async function renderPdf(invoice: InvoiceToDraw, sender: Sender, version: Version): Promise<Buffer> {
  const { paper, ink } = COLOURS[version]
  const colour: Record<Paint, string> = { paper, ink, accent: ACCENT, dark: DARK }

  const doc = new PDFDocument({
    size: [PAGE.width, PAGE.height],
    margin: 0,
    autoFirstPage: false,
    font: fontFile("montserrat-400"),
    lang: "en",
    displayTitle: true,
    info: { Title: formatNumber(invoice.number), Author: sender.name },
  })
  const chunks: Buffer[] = []
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk))
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)
  })

  for (const page of layoutInvoice(invoice, sender)) {
    doc.addPage()
    doc.rect(0, 0, PAGE.width, PAGE.height).fill(paper)
    for (const shape of page.shapes) {
      const fill = colour[shape.paint]
      switch (shape.kind) {
        case "text":
          doc
            .font(fontFile(shape.font))
            .fontSize(shape.size)
            .fillColor(fill)
            .text(shape.text, shape.x, shape.baseline, {
              lineBreak: false,
              baseline: "alphabetic",
              characterSpacing: shape.spacing * shape.size,
            })
          break
        case "rect":
          doc.rect(shape.x, shape.y, shape.width, shape.height).fill(fill)
          break
        case "frame": {
          const half = shape.thickness / 2
          doc
            .rect(shape.x + half, shape.y + half, shape.width - shape.thickness, shape.height - shape.thickness)
            .lineWidth(shape.thickness)
            .stroke(fill)
          break
        }
        case "path":
          doc.save().translate(shape.x, shape.y).scale(shape.scale).path(shape.d).fill(fill, "even-odd").restore()
          break
      }
    }
    for (const link of page.links) doc.link(link.x, link.y, link.width, link.height, link.url)
  }
  doc.end()
  return finished
}
