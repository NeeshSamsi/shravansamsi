import { describe, expect, it } from "vitest"
import { readEnv } from "./env"

/** Invented values. */
const real = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://user:pass@localhost/db",
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "https://invoices.example.com",
  GOOGLE_CLIENT_ID: "id",
  GOOGLE_CLIENT_SECRET: "secret",
  ALLOWED_EMAILS: "Asha@example.com, second@example.com,",
  BLOB_READ_WRITE_TOKEN: "token",
  CRON_SECRET: "y".repeat(16),
}

describe("in production", () => {
  it("reads everything", () => {
    const env = readEnv(real)
    expect(env.testMode).toBe(false)
    expect(env.ALLOWED_EMAILS).toEqual(["asha@example.com", "second@example.com"])
  })
  it.each(Object.keys(real).filter((key) => key !== "NODE_ENV"))("refuses to start without %s, and names it", (key) => {
    expect(() => readEnv({ ...real, [key]: undefined })).toThrow(key)
    expect(() => readEnv({ ...real, [key]: "" })).toThrow(key)
  })
  it("never puts a value in the error", () => {
    expect(() => readEnv({ ...real, BETTER_AUTH_SECRET: "too-short" })).toThrow(/^(?!.*too-short).*BETTER_AUTH_SECRET/s)
  })
})

describe("in development", () => {
  it("can do without a database, backups and the cron secret", () => {
    const { DATABASE_URL, BLOB_READ_WRITE_TOKEN, CRON_SECRET, ...some } = { ...real, NODE_ENV: "development" }
    expect([DATABASE_URL, BLOB_READ_WRITE_TOKEN, CRON_SECRET]).toHaveLength(3)
    expect(readEnv(some).DATABASE_URL).toBeUndefined()
    expect(() => readEnv({ ...some, GOOGLE_CLIENT_ID: undefined })).toThrow("GOOGLE_CLIENT_ID")
  })
})

describe("test sign-in", () => {
  it("needs nothing else", () => {
    for (const NODE_ENV of ["production", "development"]) {
      const env = readEnv({ NODE_ENV, AUTH_TEST_MODE: "1" })
      expect(env.testMode).toBe(true)
      expect(env.DATABASE_URL).toBeUndefined()
    }
  })
  it("refuses to start next to a real database or on Vercel", () => {
    expect(() => readEnv({ ...real, AUTH_TEST_MODE: "1" })).toThrow("AUTH_TEST_MODE")
    expect(() => readEnv({ AUTH_TEST_MODE: "1", DATABASE_URL: real.DATABASE_URL })).toThrow("DATABASE_URL")
    expect(() => readEnv({ AUTH_TEST_MODE: "1", VERCEL: "1" })).toThrow("VERCEL")
  })
  it("is off for any other value", () => {
    for (const AUTH_TEST_MODE of ["0", "true", "yes"]) expect(readEnv({ ...real, AUTH_TEST_MODE }).testMode).toBe(false)
  })
})
