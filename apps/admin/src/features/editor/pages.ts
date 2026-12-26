import { filledItems } from "@/domain/readiness"
import type { Item } from "@/domain/types"

/** Deals the editor's rows out over pages. `split` says how many filled items each page has in the PDF. */
export function dealRows(items: Item[], split: number[]): Item[][] {
  const pages: Item[][] = split.map(() => [])
  let page = 0
  let used = 0
  for (const item of items) {
    if (filledItems([item]).length > 0) {
      while (used === split[page] && page < split.length - 1) {
        page++
        used = 0
      }
      used++
    }
    pages[page]?.push(item)
  }
  return pages
}
