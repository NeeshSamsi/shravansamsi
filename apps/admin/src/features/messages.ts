import type { Message } from "@/components/message"
import type { Version } from "@/domain/types"

/** Messages that more than one page shows. */
export const pdfDownloaded = (version: Version, fileName: string): Message => ({
  type: "success",
  title: `${version === "dark" ? "Dark" : "Light"} version downloaded`,
  detail: fileName,
})

export const pdfFailed: Message = {
  type: "error",
  title: "Couldn’t make the PDF",
  detail: "Your invoice is saved. Try again.",
}
