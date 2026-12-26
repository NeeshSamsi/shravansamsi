const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/

/** 01 to 38, and 97 for Other Territory. From the GST portal's own list. */
const isStateCode = (code: string) => /^\d{2}$/.test(code) && ((+code >= 1 && +code <= 38) || code === "97")

/** Uppercase, without spaces. Used while typing. */
export const normaliseCode = (value: string) => value.replace(/\s/g, "").toUpperCase()

/** The 15th character of a GSTIN, worked out from the first 14. */
export function gstinCheckDigit(first14: string) {
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const product = ALPHABET.indexOf(first14.charAt(i)) * (i % 2 === 0 ? 1 : 2)
    sum += Math.floor(product / 36) + (product % 36)
  }
  return ALPHABET.charAt((36 - (sum % 36)) % 36)
}

/** The error to show, or null when the GSTIN is empty or correct. */
export function gstinError(value: string) {
  if (!value) return null
  if (value.length !== 15) return `A GSTIN has 15 characters. This has ${value.length}.`
  const correct =
    /^[0-9A-Z]+$/.test(value) &&
    isStateCode(value.slice(0, 2)) &&
    PAN.test(value.slice(2, 12)) &&
    gstinCheckDigit(value) === value[14]
  return correct ? null : "This GSTIN has a typo. Check it with the client."
}

export function panError(value: string) {
  if (!value) return null
  if (value.length !== 10) return `A PAN has 10 characters. This has ${value.length}.`
  return PAN.test(value) ? null : "This PAN has a typo. Check it with the client."
}
