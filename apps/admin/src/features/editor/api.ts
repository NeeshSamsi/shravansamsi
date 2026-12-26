import type { InvoiceNumber } from "@/domain/invoice-number"
import type { InvoiceContent, Sender } from "@/domain/types"
import type { Answer } from "./saver"

export async function sendInvoice(id: string, version: number, content: InvoiceContent): Promise<Answer> {
  const body = JSON.stringify({ version, content })
  try {
    const response = await fetch(`/api/invoices/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(20_000),
      // Lets a save finish after the tab is closed. Browsers only allow it for small ones.
      keepalive: body.length < 60_000,
    })
    if (response.ok)
      return { kind: "saved", ...((await response.json()) as { version: number; number: InvoiceNumber }) }
    if (response.status === 401) return { kind: "signed-out" }
    if (response.status === 409 || response.status === 422) return { kind: "conflict" }
    return { kind: "failed" }
  } catch {
    return { kind: "no-answer" }
  }
}

export async function fetchLatestDetails(id: string): Promise<Sender | "signed-out" | null> {
  const response = await fetch(`/api/invoices/${id}/details`, { method: "POST" }).catch(() => null)
  if (response?.status === 401) return "signed-out"
  return response?.ok ? ((await response.json()) as { sender: Sender }).sender : null
}
