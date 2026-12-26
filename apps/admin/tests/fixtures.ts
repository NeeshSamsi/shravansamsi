import { gstinCheckDigit } from "@/domain/gstin"
import type { InvoiceContent, Item, Sender } from "@/domain/types"

/** Invented details. Never put real ones here: the repo is public. */
export const sender: Sender = {
  name: "Asha Example",
  pan: "ABCDE1234F",
  address: "Sample House,\n12 Example Road,\nMumbai - 400001",
  mobile: "9000000000",
  email: "asha@example.com",
  bank: "EXAMPLE BANK LIMITED",
  branch: "Example Road",
  accountNo: "00000000001234",
  ifsc: "EXAM0000001",
  accountType: "Savings",
  swift: "EXAMINBB",
  signature: {
    viewBox: [0, 0, 184, 68],
    paths: ["M2 60C40 0 60 80 90 30S150 60 182 20L182 23C150 63 120 5 92 33S40 5 5 62Z"],
  },
  website: "example.com",
  instagram: "ashaexample",
  youtube: "ashaexample",
}

export const gstin = "27ABCDE1234F1Z" + gstinCheckDigit("27ABCDE1234F1Z")

export const item = (id: number, work = `Rehearsal ${id}`, amount: number | null = 5000): Item => ({
  id: String(id),
  work,
  amount,
})

export const invoice = (change: Partial<InvoiceContent> = {}): InvoiceContent => ({
  date: "2026-12-23",
  currency: "INR",
  client: {
    name: "BLUE LANTERN FILMS PRIVATE LIMITED",
    address: "601, Sample Heights, Lake Road,\nMumbai, Mumbai Suburban,\nMaharashtra 400001, India",
    gstin,
    pan: "",
  },
  items: [item(1, "Percussion recording\n11th, 12th and 13th December, 2026", 110000)],
  ...change,
})
