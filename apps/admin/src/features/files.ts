import type { Version } from "@/domain/types"

type Fetched = { ok: true; blob: Blob } | { ok: false; reason: "signed-out" | "failed" }

async function fetchFile(url: string): Promise<Fetched> {
  try {
    const response = await fetch(url, { cache: "no-store" })
    if (response.status === 401) return { ok: false, reason: "signed-out" }
    if (!response.ok) return { ok: false, reason: "failed" }
    return { ok: true, blob: await response.blob() }
  } catch {
    return { ok: false, reason: "failed" }
  }
}

function save(blob: Blob, name: string) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

/** Fetches a file and saves it under this name. */
async function download(url: string, name: string) {
  const file = await fetchFile(url)
  if (file.ok) save(file.blob, name)
  return file
}

export const downloadPdf = (id: string, version: Version, name: string) =>
  download(`/api/invoices/${id}/pdf?version=${version}`, name)

export const downloadCsv = (date: string, name: string) => download(`/api/export?date=${date}`, name)
