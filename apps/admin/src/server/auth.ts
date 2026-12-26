import { drizzleAdapter } from "@better-auth/drizzle-adapter"
import { betterAuth } from "better-auth"
import { getDb } from "./db/client"
import * as schema from "./db/schema"
import { getEnv } from "./env"
import { testGoogle } from "./test-google"

export const isApproved = (email: string) => getEnv().ALLOWED_EMAILS.includes(email.toLowerCase())

async function create() {
  const env = getEnv()
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(await getDb(), { provider: "pg", schema }),
    socialProviders: env.testMode
      ? {}
      : {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
            // Lets him pick another account after one is refused.
            prompt: "select_account",
          },
        },
    plugins: env.testMode ? [testGoogle(env.BETTER_AUTH_URL)] : [],
    user: {
      // Runs before anything is stored, so nobody else leaves a user or a session behind.
      validateUserInfo: ({ user }) => {
        const email = user.email ?? ""
        return isApproved(email) && user.emailVerified ? undefined : { error: "not_approved", errorDescription: email }
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 30 },
    onAPIError: { errorURL: "/sign-in" },
    rateLimit: { enabled: !env.testMode },
    telemetry: { enabled: false },
  })
}

let auth: ReturnType<typeof create> | undefined

export const getAuth = () => (auth ??= create())

/** The person signed in, or null. The approved list is checked every time, not only when signing in. */
export async function currentUser(headers: Headers): Promise<{ email: string } | null> {
  const session = await (await getAuth()).api.getSession({ headers })
  return session && isApproved(session.user.email) ? { email: session.user.email } : null
}
