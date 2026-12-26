import type { z } from "zod"
import { currentUser } from "./auth"
import { type Db, getDb } from "./db/client"

type Context<Params> = { params: Promise<Params> }

export const fail = (status: number, error: string) => Response.json({ error }, { status })

/** Every route goes through this. Without a session, or with an unapproved email, the answer is 401. */
export function route<Params = Record<string, never>>(
  handle: (input: { request: Request; params: Params; db: Db }) => Promise<Response>,
) {
  return async (request: Request, { params }: Context<Params>) => {
    try {
      if (!(await currentUser(request.headers))) return fail(401, "signed-out")
      return await handle({ request, params: await params, db: await getDb() })
    } catch (error) {
      // Database errors can carry the values of a query, so only the kind of error is logged.
      const { name, code } = error as { name?: string; code?: string }
      console.error(
        `${request.method} ${new URL(request.url).pathname.replace(/[0-9a-f-]{36}/, "[id]")}`,
        name,
        code ?? "",
      )
      return fail(500, "failed")
    }
  }
}

/** The request's JSON, or null when it isn't what the schema expects. */
export async function readBody<Schema extends z.ZodType>(request: Request, schema: Schema) {
  const body: unknown = await request.json().catch(() => null)
  const result = schema.safeParse(body)
  return result.success ? result.data : null
}

/** Names a downloaded file. The second form carries names that aren't plain English letters. */
export const attachment = (name: string) =>
  `attachment; filename="${name.replace(/[^\x20-\x7e]|["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`
