import svgpath from "svgpath"
import type { Signature } from "./types"

type Result = { ok: true; signature: Signature } | { ok: false; error: string }

const refuse = (error: string): Result => ({ ok: false, error })

const number = (element: Element, name: string) => parseFloat(element.getAttribute(name) ?? "") || 0

function pointsPath(element: Element) {
  const n = (element.getAttribute("points")?.match(/-?[\d.]+(?:e-?\d+)?/gi) ?? []).map(Number)
  const pairs = Array.from({ length: Math.floor(n.length / 2) }, (_, i) => `${n[2 * i]} ${n[2 * i + 1]}`)
  return pairs.length > 2 ? `M${pairs.join("L")}Z` : ""
}

/** The outline of one element, before transforms. */
function outline(element: Element) {
  switch (element.localName) {
    case "path":
      return element.getAttribute("d") ?? ""
    case "polygon":
    case "polyline":
      return pointsPath(element)
    case "rect": {
      const [x, y] = [number(element, "x"), number(element, "y")]
      const [w, h] = [number(element, "width"), number(element, "height")]
      return w && h ? `M${x} ${y}H${x + w}V${y + h}H${x}Z` : ""
    }
    case "circle":
    case "ellipse": {
      const rx = number(element, element.localName === "circle" ? "r" : "rx")
      const ry = number(element, element.localName === "circle" ? "r" : "ry")
      const [cx, cy] = [number(element, "cx"), number(element, "cy")]
      return rx && ry ? `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z` : ""
    }
    default:
      return ""
  }
}

/** Fills set by class, which is how Illustrator saves them. */
function classFills(svg: Element) {
  const fills = new Map<string, string>()
  for (const style of svg.querySelectorAll("style")) {
    for (const [, selectors = "", body = ""] of (style.textContent ?? "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const fill = /(?:^|;)\s*fill\s*:\s*([^;]+)/.exec(body)?.[1]?.trim()
      if (fill) for (const [, name = ""] of selectors.matchAll(/\.([\w-]+)/g)) fills.set(name, fill)
    }
  }
  return fills
}

const NOT_DRAWN = new Set(["defs", "clipPath", "mask", "pattern", "symbol", "marker", "style", "script", "title"])
const INVISIBLE = /^(none|transparent|white|#fff|#ffffff|rgb\(255,\s*255,\s*255\))$/i

/**
 * Reads a signature from an SVG file. Only the outlines of filled shapes are kept, with their
 * transforms applied, so nothing else in the file is ever stored or shown.
 */
export function parseSignature(fileName: string, text: string): Result {
  const extension = text.slice(0, 8).includes("PNG") ? "png" : (/\.(\w{2,5})$/.exec(fileName)?.[1] ?? "")
  if (extension && extension.toLowerCase() !== "svg") {
    return refuse(`That file is a ${extension.toUpperCase()}. Choose an SVG instead.`)
  }
  const document = new DOMParser().parseFromString(text, "image/svg+xml")
  const svg = document.documentElement
  if (svg.localName !== "svg" || document.querySelector("parsererror")) {
    return refuse("That file isn’t an SVG. Choose an SVG instead.")
  }

  const fills = classFills(svg)
  const paths: string[] = []
  const visit = (element: Element, transforms: string, inherited: string) => {
    if (NOT_DRAWN.has(element.localName)) return
    const own = /(?:^|;)\s*fill\s*:\s*([^;]+)/.exec(element.getAttribute("style") ?? "")?.[1]?.trim()
    const byClass = (element.getAttribute("class") ?? "").split(/\s+/).map((name) => fills.get(name))
    const fill = own ?? byClass.find(Boolean) ?? element.getAttribute("fill") ?? inherited
    const all = `${transforms} ${element.getAttribute("transform") ?? ""}`.trim()
    const d = INVISIBLE.test(fill) ? "" : outline(element)
    if (d) {
      const path = svgpath(d)
      // `err` is set when the path data can't be read.
      if (!(path as unknown as { err: string }).err) paths.push(path.transform(all).round(3).toString())
    }
    for (const child of element.children) visit(child, all, fill)
  }
  visit(svg, "", "black")
  if (paths.length === 0) return refuse("That SVG has no filled shapes. Choose another one.")

  const box = (svg.getAttribute("viewBox") ?? "")
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  const [x = 0, y = 0, width = 0, height = 0] =
    box.length === 4 && box.every(Number.isFinite) ? box : [0, 0, number(svg, "width"), number(svg, "height")]
  if (width <= 0 || height <= 0) return refuse("That SVG has no size. Choose another one.")
  return { ok: true, signature: { viewBox: [x, y, width, height], paths } }
}
