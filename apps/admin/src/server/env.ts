import { z } from "zod"

type Source = Record<string, string | undefined>

const emails = z.string().transform((list, context) => {
  const all = list
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
  if (all.length === 0) context.addIssue({ code: "custom", message: "has no emails" })
  return all
})

const production = z.object({
  DATABASE_URL: z.string(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  GOOGLE_CLIENT_ID: z.string(),
  GOOGLE_CLIENT_SECRET: z.string(),
  ALLOWED_EMAILS: emails,
  BLOB_READ_WRITE_TOKEN: z.string(),
  CRON_SECRET: z.string().min(16),
})

const development = production.partial({ DATABASE_URL: true, BLOB_READ_WRITE_TOKEN: true, CRON_SECRET: true })

export type Env = z.output<typeof development> & { testMode: boolean }

/** Checks the environment. Errors name the variable and never show its value. */
export function readEnv(source: Source): Env {
  // An empty value in a .env file counts as missing.
  const given = Object.fromEntries(Object.entries(source).filter(([, value]) => value))

  if (given.AUTH_TEST_MODE === "1") {
    for (const name of ["DATABASE_URL", "VERCEL"]) {
      if (given[name]) throw new Error(`AUTH_TEST_MODE lets anyone sign in, so it can't be used when ${name} is set.`)
    }
    return {
      testMode: true,
      BETTER_AUTH_SECRET: "only-for-the-local-test-sign-in-0000",
      BETTER_AUTH_URL: given.BETTER_AUTH_URL ?? `http://localhost:${given.PORT ?? 3001}`,
      GOOGLE_CLIENT_ID: "test",
      GOOGLE_CLIENT_SECRET: "test",
      ALLOWED_EMAILS: ["asha@example.com"],
      CRON_SECRET: given.CRON_SECRET,
    }
  }

  const result = (given.NODE_ENV === "development" ? development : production).safeParse(given)
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))]
    throw new Error(`Missing or wrong environment variables: ${names.join(", ")}. See apps/admin/.env.example.`)
  }
  return { ...result.data, testMode: false }
}

let env: Env | undefined

export const getEnv = () => (env ??= readEnv(process.env))
