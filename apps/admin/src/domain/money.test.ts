import { describe, expect, it } from "vitest"
import { amountInWords, formatAmount, MAX_AMOUNT, totalOf } from "./money"

describe("amounts", () => {
  it.each([
    [0, "₹0/-", "$0", "£0"],
    [1, "₹1/-", "$1", "£1"],
    [999, "₹999/-", "$999", "£999"],
    [1000, "₹1,000/-", "$1,000", "£1,000"],
    [100000, "₹1,00,000/-", "$100,000", "£100,000"],
    [1275500, "₹12,75,500/-", "$1,275,500", "£1,275,500"],
    [10000000, "₹1,00,00,000/-", "$10,000,000", "£10,000,000"],
    [MAX_AMOUNT, "₹99,99,99,999/-", "$999,999,999", "£999,999,999"],
  ])("%d", (amount, inr, usd, gbp) => {
    expect(formatAmount(amount, "INR")).toBe(inr)
    expect(formatAmount(amount, "USD")).toBe(usd)
    expect(formatAmount(amount, "GBP")).toBe(gbp)
  })
  it("adds up, ignoring empty rows", () => {
    expect(
      totalOf([
        { id: "1", work: "a", amount: 5 },
        { id: "2", work: "", amount: null },
      ]),
    ).toBe(5)
  })
})

describe("words", () => {
  it.each([
    [0, "INR", ""],
    [120000, "INR", "Rupees :- One Lakh Twenty Thousand Only"],
    [133500, "INR", "Rupees :- One Lakh Thirty Three Thousand Five Hundred Only"],
    [127550500, "INR", "Rupees :- Twelve Crore Seventy Five Lakh Fifty Thousand Five Hundred Only"],
    [1750, "USD", "US Dollars :- One Thousand Seven Hundred Fifty Only"],
    [1275500, "USD", "US Dollars :- One Million Two Hundred Seventy Five Thousand Five Hundred Only"],
    [140, "GBP", "British Pounds :- One Hundred Forty Only"],
    [101, "GBP", "British Pounds :- One Hundred One Only"],
  ] as const)("%d %s", (amount, currency, words) => expect(amountInWords(amount, currency)).toBe(words))
})
