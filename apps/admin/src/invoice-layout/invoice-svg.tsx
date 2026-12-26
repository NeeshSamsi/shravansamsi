import type { Version } from "@/domain/types"
import { ACCENT, COLOURS, DARK } from "./colours"
import { type Block, PAGE, type Page, type Paint, type Shape } from "./layout"
import type { FontKey } from "./measure"

const FAMILY: Record<string, string> = { montserrat: "Montserrat", darker: "Darker Grotesque" }

const css = (font: FontKey) => {
  const [family = "", weight = "400"] = font.split("-")
  return { fontFamily: `"${FAMILY[family]}"`, fontWeight: Number(weight) }
}

function Shapes({ shapes, version }: { shapes: Shape[]; version: Version }) {
  const { paper, ink } = COLOURS[version]
  const colour: Record<Paint, string> = { paper, ink, accent: ACCENT, dark: DARK }
  return shapes.map((shape, i) => {
    const fill = colour[shape.paint]
    switch (shape.kind) {
      case "text":
        return (
          <text
            key={i}
            x={shape.x}
            y={shape.baseline}
            fill={fill}
            fontSize={shape.size}
            style={{
              ...css(shape.font),
              letterSpacing: `${shape.spacing}em`,
              fontKerning: "normal",
              whiteSpace: "pre",
            }}
          >
            {shape.text}
          </text>
        )
      case "rect":
        return <rect key={i} x={shape.x} y={shape.y} width={shape.width} height={shape.height} fill={fill} />
      case "frame": {
        const half = shape.thickness / 2
        return (
          <rect
            key={i}
            x={shape.x + half}
            y={shape.y + half}
            fill="none"
            stroke={fill}
            strokeWidth={shape.thickness}
            width={shape.width - shape.thickness}
            height={shape.height - shape.thickness}
          />
        )
      }
      case "path":
        return (
          <path
            key={i}
            d={shape.d}
            fill={fill}
            fillRule="evenodd"
            transform={`translate(${shape.x} ${shape.y}) scale(${shape.scale})`}
          />
        )
    }
  })
}

/** One page of an invoice, exactly as it is in the PDF. */
export function InvoiceSvg({ page, version, label }: { page: Page; version: Version; label: string }) {
  return (
    <svg
      viewBox={`0 0 ${PAGE.width} ${PAGE.height}`}
      width="100%"
      role="group"
      aria-label={label}
      style={{ display: "block" }}
    >
      <rect width={PAGE.width} height={PAGE.height} fill={COLOURS[version].paper} />
      <Shapes shapes={page.shapes} version={version} />
      {page.links.map((link, i) => (
        <a key={i} href={link.url} target="_blank" rel="noreferrer" aria-label={link.label}>
          <rect x={link.x} y={link.y} width={link.width} height={link.height} fill="transparent" />
        </a>
      ))}
    </svg>
  )
}

/** One strip of a page, for the editor. */
export function BlockSvg({ block, version, label }: { block: Block; version: Version; label: string }) {
  return (
    <svg
      viewBox={`0 ${block.y} ${PAGE.width} ${block.height}`}
      width="100%"
      role="group"
      aria-label={label}
      // Rules at the very edge would be cut off on some screens.
      style={{ display: "block", overflow: "visible" }}
    >
      <Shapes shapes={block.shapes} version={version} />
    </svg>
  )
}
