import { describe, expect, it } from "vitest"
import { gstin } from "../../tests/fixtures"
import { gstinCheckDigit, gstinError, normaliseCode, panError } from "./gstin"

const TYPO = "This GSTIN has a typo. Check it with the client."

describe("GSTIN", () => {
  it("accepts an empty one and a correct one", () => {
    expect(gstinError("")).toBeNull()
    expect(gstinError(gstin)).toBeNull()
  })
  it("counts the characters", () => {
    expect(gstinError(gstin.slice(0, 14))).toBe("A GSTIN has 15 characters. This has 14.")
  })
  it("catches every wrong character", () => {
    const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    for (let i = 0; i < 15; i++)
      for (const c of alphabet)
        if (c !== gstin[i]) expect(gstinError(gstin.slice(0, i) + c + gstin.slice(i + 1))).toBe(TYPO)
  })
  it("refuses unknown states and a wrong PAN part, even with the right check digit", () => {
    for (const start of ["00", "39", "96", "99"]) {
      const first = start + gstin.slice(2, 14)
      expect(gstinError(first + gstinCheckDigit(first))).toBe(TYPO)
    }
    const first = "271BCDE1234F1Z"
    expect(gstinError(first + gstinCheckDigit(first))).toBe(TYPO)
  })
  it("accepts Other Territory", () => {
    const first = "97" + gstin.slice(2, 14)
    expect(gstinError(first + gstinCheckDigit(first))).toBeNull()
  })
  it("tidies what is typed", () => expect(normaliseCode(" 27ab cde ")).toBe("27ABCDE"))
})

describe("PAN", () => {
  it("checks length, then shape", () => {
    expect(panError("")).toBeNull()
    expect(panError("ABCDE1234F")).toBeNull()
    expect(panError("ABCDE1234")).toBe("A PAN has 10 characters. This has 9.")
    expect(panError("ABCD11234F")).toBe("This PAN has a typo. Check it with the client.")
  })
})
