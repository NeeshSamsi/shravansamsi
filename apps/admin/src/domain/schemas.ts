import { z } from "zod"
import { parts } from "./dates"
import { normaliseCode } from "./gstin"
import { MAX_AMOUNT } from "./money"
import { filledItems } from "./readiness"
import { cleanSettings, settingsErrors } from "./settings"
import { CURRENCIES } from "./types"

/** How much fits in each field. The inputs use the same numbers. */
export const LIMITS = { name: 100, address: 300, addressLines: 6, gstin: 15, pan: 10, work: 300, items: 500 } as const

export const limitLines = (text: string, lines: number) => text.split("\n").slice(0, lines).join("\n")

const address = z
  .string()
  .max(LIMITS.address)
  .refine((text) => text.split("\n").length <= LIMITS.addressLines)

const plainDate = z.string().refine((date) => {
  try {
    return Boolean(parts(date))
  } catch {
    return false
  }
}, "Not a date")

export const contentSchema = z.object({
  date: plainDate,
  currency: z.enum(CURRENCIES),
  client: z.object({
    name: z.string().max(LIMITS.name),
    address,
    gstin: z.string().transform(normaliseCode).pipe(z.string().max(LIMITS.gstin)),
    pan: z.string().transform(normaliseCode).pipe(z.string().max(LIMITS.pan)),
  }),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        work: z.string().max(LIMITS.work),
        amount: z.int().min(0).max(MAX_AMOUNT).nullable(),
      }),
    )
    .max(LIMITS.items)
    .transform(filledItems),
})

/** `version` is the one these changes were made on. 0 means the invoice hasn't been saved yet. */
export const saveSchema = z.object({ version: z.int().min(0), content: contentSchema })

const text = z.string().max(100)

export const signatureSchema = z.object({
  viewBox: z.tuple([z.number(), z.number(), z.number().positive(), z.number().positive()]),
  paths: z
    .array(z.string().regex(/^[MmLlHhVvCcSsQqTtAaZz\d\s,.eE+-]+$/))
    .min(1)
    .max(1000),
})

export const settingsSchema = z
  .object({
    name: z.string().max(40),
    pan: text,
    address,
    mobile: text,
    email: text,
    bank: text,
    branch: text,
    accountNo: text,
    ifsc: text,
    accountType: z.string().max(40),
    swift: text,
    signature: signatureSchema.nullable(),
    website: text,
    instagram: text,
    youtube: text,
    prefix: text,
  })
  .transform(cleanSettings)
  .refine((settings) => Object.keys(settingsErrors(settings)).length === 0)
