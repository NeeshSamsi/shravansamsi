// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { parseSignature } from "./signature"

const svg = (body: string, attributes = 'viewBox="0 0 100 50"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${body}</svg>`
const ok = (text: string) => {
  const result = parseSignature("signature.svg", text)
  if (!result.ok) throw new Error(result.error)
  return result.signature
}

describe("signature", () => {
  it("keeps the path data and the viewBox", () => {
    expect(ok(svg('<path fill="#0D0900" d="M1 2L3 4L5 6Z"/>'))).toEqual({
      viewBox: [0, 0, 100, 50],
      paths: ["M1 2L3 4 5 6Z"],
    })
  })
  it("uses the width and height when there is no viewBox", () => {
    expect(ok(svg('<path d="M1 2L3 4Z"/>', 'width="80px" height="40"')).viewBox).toEqual([0, 0, 80, 40])
  })
  it("applies transforms, including those of its groups", () => {
    const { paths } = ok(
      svg('<g transform="translate(10 20)"><g transform="scale(2)"><path d="M1 1L2 1L2 2Z"/></g></g>'),
    )
    expect(paths).toEqual(["M12 22L14 22 14 24Z"])
  })
  it("turns simple shapes into paths", () => {
    const { paths } = ok(
      svg('<rect x="1" y="2" width="3" height="4"/><polygon points="0,0 5,0 5,5"/><circle cx="5" cy="5" r="2"/>'),
    )
    expect(paths).toHaveLength(3)
    expect(paths[0]).toBe("M1 2H4V6H1Z")
    expect(paths[1]).toBe("M0 0L5 0 5 5Z")
  })
  it("leaves out definitions, white backgrounds, scripts and unfilled lines", () => {
    const { paths } = ok(
      svg(
        `<style>.line{fill:none;stroke:#000}</style><script>alert(1)</script>
         <defs><path d="M9 9L8 8Z"/></defs><rect width="100" height="50" fill="#FFF"/>
         <path class="line" d="M7 7L6 6"/><path style="fill: none" d="M5 5L4 4"/><g fill="none"><path d="M3 3L2 2"/></g>
         <path onclick="alert(1)" d="M1 2L3 4Z"/>`,
      ),
    )
    expect(paths).toEqual(["M1 2L3 4Z"])
  })
  it.each([
    ["scan.png", "\u0089PNG\r\n", "That file is a PNG. Choose an SVG instead."],
    ["scan.jpeg", "xx", "That file is a JPEG. Choose an SVG instead."],
    ["renamed.svg", "\u0089PNG\r\n", "That file is a PNG. Choose an SVG instead."],
    ["notes", "hello", "That file isn’t an SVG. Choose an SVG instead."],
    ["broken.svg", "<svg><path", "That file isn’t an SVG. Choose an SVG instead."],
    ["empty.svg", svg(""), "That SVG has no filled shapes. Choose another one."],
    [
      "lines.svg",
      svg('<path fill="none" stroke="#000" d="M1 1L2 2"/>'),
      "That SVG has no filled shapes. Choose another one.",
    ],
    ["bad.svg", svg('<path d="hello"/>'), "That SVG has no filled shapes. Choose another one."],
  ])("refuses %s", (name, text, error) => expect(parseSignature(name, text)).toEqual({ ok: false, error }))
})
