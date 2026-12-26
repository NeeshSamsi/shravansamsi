export const CURRENCIES = ["INR", "USD", "GBP"] as const
export type Currency = (typeof CURRENCIES)[number]

/** Which colours the invoice is shown and downloaded in. */
export type Version = "dark" | "light"

export type Item = { id: string; work: string; amount: number | null }

export type Client = { name: string; address: string; gstin: string; pan: string }

export type Signature = { viewBox: [number, number, number, number]; paths: string[] }

/** Shravan's own details. Each invoice keeps a copy of the ones it was made with. */
export type Sender = {
  name: string
  pan: string
  address: string
  mobile: string
  email: string
  bank: string
  branch: string
  accountNo: string
  ifsc: string
  accountType: string
  swift: string
  signature: Signature | null
  website: string
  instagram: string
  youtube: string
}

/** His details without the signature. Lists leave it out, because it is far bigger than the rest of an invoice. */
export type SenderDetails = Omit<Sender, "signature">

export type InvoiceContent = {
  date: string
  currency: Currency
  client: Client
  items: Item[]
}
