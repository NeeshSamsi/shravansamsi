import { normaliseCode, panError } from "./gstin"
import type { Sender } from "./types"

/** Everything on the settings page: his details, and the prefix for new invoice numbers. */
export type Settings = Sender & { prefix: string }

export const EMPTY_SETTINGS: Settings = {
  name: "",
  pan: "",
  address: "",
  mobile: "",
  email: "",
  bank: "",
  branch: "",
  accountNo: "",
  ifsc: "",
  accountType: "",
  swift: "",
  signature: null,
  website: "",
  instagram: "",
  youtube: "",
  prefix: "SS",
}

/** In the order they appear on the page. */
export const SETTINGS_LABELS = {
  name: "Name",
  pan: "PAN No.",
  address: "Address",
  mobile: "Mobile",
  email: "Email",
  bank: "Bank",
  branch: "Branch",
  accountNo: "Account no.",
  ifsc: "IFSC code",
  accountType: "Type of A/C",
  swift: "SWIFT code",
  signature: "Signature",
  website: "Website",
  instagram: "Instagram",
  youtube: "YouTube",
  prefix: "Prefix",
} as const satisfies Record<keyof Settings, string>

export type TextField = Exclude<keyof Settings, "signature">
export type SettingsErrors = Partial<Record<TextField, string>>

const MISSING: Partial<Record<TextField, string>> = {
  name: "Add the name.",
  pan: "Add the PAN No.",
  address: "Add the address.",
  mobile: "Add the mobile number.",
  email: "Add the email address.",
  bank: "Add the bank.",
  branch: "Add the branch.",
  accountNo: "Add the account number.",
  ifsc: "Add the IFSC code.",
  accountType: "Add the type of account.",
  prefix: "Add the prefix.",
}

export const isRequired = (field: TextField) => field in MISSING

const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/

const RULES: Partial<Record<TextField, (value: string) => string | null>> = {
  pan: (v) => (v.length === 10 && panError(v) ? "This PAN has a typo." : panError(v)),
  mobile: (v) => (v.length === 10 ? null : `A mobile number has 10 digits. This has ${v.length}.`),
  email: (v) => (EMAIL.test(v) ? null : "Enter the full email address."),
  accountNo: (v) => (/^\d{9,18}$/.test(v) ? null : `An account number has 9 to 18 digits. This has ${v.length}.`),
  ifsc: (v) => {
    if (v.length !== 11) return `An IFSC code has 11 characters. This has ${v.length}.`
    return IFSC.test(v) ? null : "This IFSC code has a typo."
  },
  swift: (v) => (/^(.{8}|.{11})$/.test(v) ? null : `A SWIFT code has 8 or 11 characters. This has ${v.length}.`),
  prefix: (v) => (/^[A-Z]{1,5}$/.test(v) ? null : "A prefix has 1 to 5 letters."),
}

const handle = (value: string) => {
  const name = value
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?(instagram|youtube)\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@+/, "")
  return name && `@${name}`
}

const digits = (value: string) => value.replace(/\D/g, "")

const TIDY: Partial<Record<TextField, (value: string) => string>> = {
  pan: normaliseCode,
  ifsc: normaliseCode,
  swift: normaliseCode,
  prefix: normaliseCode,
  accountNo: digits,
  mobile: (v) => digits(v).replace(/^(?:0|91)(?=\d{10}$)/, ""),
  website: (v) =>
    v
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/\/$/, ""),
  instagram: handle,
  youtube: handle,
}

export const cleanField = (field: TextField, value: string) => (TIDY[field] ?? ((v: string) => v.trim()))(value)

export function fieldError(field: TextField, raw: string): string | null {
  const value = cleanField(field, raw)
  if (!value) return MISSING[field] ?? null
  return RULES[field]?.(value) ?? null
}

export const TEXT_FIELDS = (Object.keys(SETTINGS_LABELS) as (keyof Settings)[]).filter(
  (field): field is TextField => field !== "signature",
)

export function cleanSettings(settings: Settings): Settings {
  const clean = { ...settings }
  for (const field of TEXT_FIELDS) clean[field] = cleanField(field, settings[field])
  return clean
}

export function settingsErrors(settings: Settings): SettingsErrors {
  const errors: SettingsErrors = {}
  for (const field of TEXT_FIELDS) {
    const error = fieldError(field, settings[field])
    if (error) errors[field] = error
  }
  return errors
}

/** The fields that differ, by their labels. */
export const changedLabels = (before: Settings, after: Settings) =>
  (Object.keys(SETTINGS_LABELS) as (keyof Settings)[])
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => SETTINGS_LABELS[field])

/** Branch and IFSC code. Long lists end in "and 3 more fields". */
export function listOf(names: string[]) {
  const shown = names.length > 4 ? [...names.slice(0, 2), `${names.length - 2} more fields`] : names
  return shown.length < 2 ? (shown[0] ?? "") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`
}
