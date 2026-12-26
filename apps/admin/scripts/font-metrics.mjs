// Reads the font files and writes the widths the invoice layout needs, so the browser
// and the server measure text the same way without loading a font library.
// Run with `pnpm --filter admin fonts` after changing a font.
import * as fontkit from "fontkit"
import { writeFileSync } from "node:fs"

const FONTS = {
  "montserrat-400": "Montserrat-400",
  "montserrat-500": "Montserrat-500",
  "montserrat-600": "Montserrat-600",
  "montserrat-700": "Montserrat-700",
  "montserrat-800": "Montserrat-800",
  "darker-700": "DarkerGrotesque-700",
  "darker-800": "DarkerGrotesque-800",
  "darker-900": "DarkerGrotesque-900",
}

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i))
const KERNED = range(0x20, 0x7e).concat([..."₹£’‘“”–…"])
const KNOWN = KERNED.concat(range(0xa1, 0x17f), [..."—•™"])

const metrics = {}
for (const [key, file] of Object.entries(FONTS)) {
  const font = fontkit.openSync(`assets/fonts/${file}.ttf`)
  const has = (c) => font.hasGlyphForCodePoint(c.codePointAt(0))
  const width = (text) => font.layout(text).advanceWidth
  const advance = {}
  for (const c of KNOWN.filter(has)) advance[c] = Math.round(width(c))
  const kern = {}
  const letters = KERNED.filter(has)
  for (const a of letters)
    for (const b of letters) {
      const k = Math.round(width(a + b) - advance[a] - advance[b])
      if (k) kern[a + b] = k
    }
  metrics[key] = {
    unitsPerEm: font.unitsPerEm,
    ascent: font.ascent,
    descent: font.descent,
    capHeight: font.capHeight,
    advance,
    kern,
  }
  console.log(key, font.unitsPerEm, font.ascent, font.descent, font.capHeight, Object.keys(kern).length, "pairs")
}
writeFileSync("src/invoice-layout/font-metrics.json", JSON.stringify(metrics))
