// Fills the local development database with invented invoices: pnpm --filter admin seed [how many]
// They run from April two years back until today, so there are three financial years. Stop the dev server first.
// It never uses DATABASE_URL, so it can't reach a real database.
import { randomUUID } from "node:crypto"
import { connect } from "@/server/db/client"
import { listInvoices, saveInvoice } from "@/server/invoices"
import { writeSettings } from "@/server/settings"
import { today } from "@/domain/dates"
import { financialYearOf } from "@/domain/invoice-number"
import type { Client, Currency, InvoiceContent, Item } from "@/domain/types"
import { gstin, sender } from "../tests/fixtures"

const FOLDER = ".data/db"

// The same numbers every time, so two runs can be compared.
let state = 7
const random = () => {
  state = (state * 48271) % 2147483647
  return state / 2147483647
}
const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1))
const pick = <T>(from: readonly T[]) => from[between(0, from.length - 1)]!

const client = (name: string, address: string, details: Partial<Client> = {}): Client => ({
  name,
  address,
  gstin: "",
  pan: "",
  ...details,
})
const INDIAN = [
  client("BLUE LANTERN FILMS PRIVATE LIMITED", "601, Sample Heights, Lake Road,\nMumbai - 400001", { gstin }),
  client("Shared Sample Festival", "Example Grounds, Hill Road,\nPune - 411001"),
  client("Paper Kite Studios LLP", "4 Example Lane,\nMumbai - 400002", { pan: "ABCDE1234F" }),
  client("Sample Rhythm Academy", "22 Example Street,\nBengaluru - 560001"),
  client("Test Card Records", "Unit 9, Example Mills,\nMumbai - 400003"),
  client("Ravi Example", "Flat 3, Sample Apartments,\nMumbai - 400004"),
  client(
    "THE VERY LONG EXAMPLE CULTURAL AND PERFORMING ARTS FOUNDATION OF WESTERN INDIA (MUMBAI CHAPTER)",
    "First Floor, Example Memorial Hall,\nSample Marg, Near Example Circle,\nMumbai - 400005",
  ),
]
const ABROAD: Record<Exclude<Currency, "INR">, Client> = {
  USD: client("Example Pictures Inc.", "210 Example Street,\nBrooklyn, NY 11201,\nUnited States"),
  GBP: client("Example Music School", "14 Example Road,\nLondon E1 6AN,\nUnited Kingdom"),
}
const WORK = [
  "Percussion recording",
  "Live performance",
  "Drum masterclass",
  "Background score sessions",
  "Studio rental",
  "Rehearsals",
  "Percussion workshop for students, with instruments, travel and an assistant included",
  "Travel",
  "Online lesson\nTwo sessions of one hour",
]

function makeItems(currency: Currency): Item[] {
  const chance = random()
  const count = chance < 0.55 ? 1 : chance < 0.9 ? between(2, 5) : chance < 0.98 ? between(8, 14) : between(25, 40)
  return Array.from({ length: count }, () => ({
    id: randomUUID(),
    work: pick(WORK),
    amount: currency === "INR" ? between(3, 240) * 500 : between(4, 60) * 25,
  }))
}

function makeInvoice(date: string): InvoiceContent {
  const chance = random()
  const currency = chance < 0.06 ? "USD" : chance < 0.12 ? "GBP" : "INR"
  return { date, currency, client: currency === "INR" ? pick(INDIAN) : ABROAD[currency], items: makeItems(currency) }
}

/** Random days in date order, because invoices are numbered in the order they are made. One month stays empty. */
function makeDates(count: number, last: string) {
  const first = Date.UTC(financialYearOf(last) - 2, 3, 1)
  const days = Math.round((Date.parse(last) - first) / 86_400_000)
  const empty = `${financialYearOf(last) - 1}-08`
  const dates: string[] = []
  while (dates.length < count) {
    const date = new Date(first + between(0, days) * 86_400_000).toISOString().slice(0, 10)
    if (!date.startsWith(empty)) dates.push(date)
  }
  return dates.sort()
}

const count = Number(process.argv[2] ?? 300)
if (!Number.isInteger(count) || count < 1 || count > 5000) {
  console.error("Give a number from 1 to 5000: pnpm --filter admin seed 300")
  process.exit(1)
}
if (await fetch("http://localhost:3001/robots.txt").catch(() => null)) {
  console.error("Stop the Admin dev server first. Two programs can't have the local database open at once.")
  process.exit(1)
}
const db = await connect(undefined, FOLDER)
if ((await listInvoices(db)).length > 0) {
  console.error(`The local database already has invoices. To start again, delete apps/admin/${FOLDER} first.`)
  process.exit(1)
}
await writeSettings(db, { ...sender, instagram: "@ashaexample", youtube: "@ashaexample", prefix: "SS" })
for (const date of makeDates(count, today())) await saveInvoice(db, randomUUID(), 0, makeInvoice(date))
// The newest one isn't finished, so it can't be downloaded yet.
const blank = client("", "")
await saveInvoice(db, randomUUID(), 0, { ...makeInvoice(today()), client: blank })
console.log(`Added settings and ${count + 1} invoices. Start the dev server and sign in as asha@example.com.`)
process.exit(0)
