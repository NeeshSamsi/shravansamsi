import { financialYearCode, formatSeq, type InvoiceNumber } from "./invoice-number"

const COMPANY_ENDING = /[\s,]+(private limited|pvt\.? ltd\.?|limited|ltd\.?|llp|inc\.?)$/i

/** SS-006-26-27 Blue Lantern Films.pdf */
export function pdfFileName({ prefix, seq, fyStart }: InvoiceNumber, clientName: string) {
  const client = clientName
    .trim()
    .replace(COMPANY_ENDING, "")
    // Characters Windows and macOS refuse in file names.
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/, "")
    .trim()
  return `${[prefix, formatSeq(seq), financialYearCode(fyStart)].join("-")}${client ? ` ${client}` : ""}.pdf`
}
