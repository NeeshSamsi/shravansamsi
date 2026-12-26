import type { InvoiceContent } from "@/domain/types"
import type { LocalCopy } from "./saver"

/** A new invoice that hasn't been saved yet is kept under "new", with the id it will get. */
type StoredCopy = LocalCopy & { id: string }

const keyOf = (id: string, version: number) => `invoice:${version === 0 ? "new" : id}`

const looksRight = (copy: Partial<StoredCopy> | null): copy is StoredCopy => {
  const content = copy?.content as Partial<InvoiceContent> | undefined
  return Boolean(copy?.id && typeof copy.version === "number" && content?.client && Array.isArray(content.items))
}

export function readCopy(id: string | null): StoredCopy | null {
  try {
    const copy = JSON.parse(localStorage.getItem(`invoice:${id ?? "new"}`) ?? "null") as Partial<StoredCopy> | null
    return looksRight(copy) ? copy : null
  } catch {
    return null
  }
}

export function keepCopy(id: string, copy: LocalCopy | null) {
  // Private windows and full disks can refuse this. Saving to the server still works.
  try {
    if (!copy) {
      localStorage.removeItem(keyOf(id, 1))
      if (readCopy(null)?.id === id) localStorage.removeItem(keyOf(id, 0))
      return
    }
    if (copy.version > 0 && readCopy(null)?.id === id) localStorage.removeItem(keyOf(id, 0))
    localStorage.setItem(keyOf(id, copy.version), JSON.stringify({ id, ...copy } satisfies StoredCopy))
  } catch {}
}
