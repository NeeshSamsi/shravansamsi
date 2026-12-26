import metrics from "./font-metrics.json"

export type FontKey = keyof typeof metrics
type Metrics = {
  unitsPerEm: number
  ascent: number
  descent: number
  capHeight: number
  advance: Record<string, number>
  kern: Record<string, number>
}

const of = (font: FontKey): Metrics => metrics[font]

/** Drops characters the font can't draw, such as emoji and Indian scripts. */
export const drawable = (text: string, font: FontKey) =>
  Array.from(text.normalize("NFC"))
    .filter((c) => c in of(font).advance)
    .join("")

/** Width in points. `spacing` is a share of the size, so -0.02 is -2%. */
export function widthOf(text: string, font: FontKey, size: number, spacing = 0) {
  const { advance, kern, unitsPerEm } = of(font)
  let units = 0
  let count = 0
  let before = ""
  for (const c of text) {
    units += (advance[c] ?? 0) + (kern[before + c] ?? 0)
    before = c
    count++
  }
  return (units / unitsPerEm) * size + count * spacing * size
}

export const capHeightOf = (font: FontKey, size: number) => (of(font).capHeight / of(font).unitsPerEm) * size

/** Where the baseline sits in a line of the given height. */
export function baselineIn(lineHeight: number, font: FontKey, size: number) {
  const { ascent, descent, unitsPerEm } = of(font)
  return (lineHeight - ((ascent - descent) / unitsPerEm) * size) / 2 + (ascent / unitsPerEm) * size
}

/** Breaks text into lines. Line breaks he typed are kept, and a word too long for a line is split. */
export function wrap(text: string, font: FontKey, size: number, maxWidth: number) {
  const fits = (line: string) => widthOf(line, font, size) <= maxWidth
  const lines: string[] = []
  for (const paragraph of text.replace(/\r\n?/g, "\n").split("\n")) {
    let line = ""
    for (const word of drawable(paragraph, font).split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word
      if (fits(longer)) {
        line = longer
        continue
      }
      if (line) lines.push(line)
      line = ""
      for (const c of word) {
        if (line && !fits(line + c)) {
          lines.push(line)
          line = ""
        }
        line += c
      }
    }
    lines.push(line)
  }
  while (lines.length > 1 && lines.at(-1) === "") lines.pop()
  return lines
}
