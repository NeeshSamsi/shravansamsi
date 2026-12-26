import { ToWords } from "to-words"
import type { Currency, Item } from "./types"

export const MAX_AMOUNT = 999_999_999

const RULES = {
  INR: { symbol: "₹", suffix: "/-", locale: "en-IN", name: "Indian rupee", words: "Rupees" },
  USD: { symbol: "$", suffix: "", locale: "en-US", name: "US dollar", words: "US Dollars" },
  GBP: { symbol: "£", suffix: "", locale: "en-GB", name: "British pound", words: "British Pounds" },
} as const satisfies Record<Currency, unknown>

export const currencySymbol = (currency: Currency) => RULES[currency].symbol
export const currencyName = (currency: Currency) => RULES[currency].name
export const currencySuffix = (currency: Currency) => RULES[currency].suffix

/** 1275500 is 12,75,500 in rupees and 1,275,500 in dollars and pounds. */
export function groupDigits(amount: number, currency: Currency) {
  const digits = String(amount)
  if (digits.length <= 3) return digits
  const last = digits.slice(-3)
  const size = currency === "INR" ? 2 : 3
  const rest = digits.slice(0, -3).replace(new RegExp(`\\B(?=(\\d{${size}})+(?!\\d))`, "g"), ",")
  return `${rest},${last}`
}

/** ₹1,20,000/-  $1,750  £140 */
export function formatAmount(amount: number, currency: Currency) {
  const { symbol, suffix } = RULES[currency]
  return `${symbol}${groupDigits(amount, currency)}${suffix}`
}

const writers = new Map<Currency, ToWords>()

/** Rupees :- One Lakh Twenty Thousand Only. Blank for zero. */
export function amountInWords(amount: number, currency: Currency) {
  if (amount === 0) return ""
  let writer = writers.get(currency)
  if (!writer) {
    writer = new ToWords({ localeCode: RULES[currency].locale })
    writers.set(currency, writer)
  }
  const words = writer.convert(amount).replace(/-/g, " ").replace(/ And /g, " ")
  return `${RULES[currency].words} :- ${words} Only`
}

export const totalOf = (items: Item[]) => items.reduce((sum, item) => sum + (item.amount ?? 0), 0)
