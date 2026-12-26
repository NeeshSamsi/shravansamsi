import { mkdirSync } from "node:fs"
import path from "node:path"
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core"
import { getEnv } from "../env"
import * as schema from "./schema"

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>

/** A Postgres that runs inside the app, with the same migrations as the real one. In memory without a folder. */
export async function createLocalDb(folder?: string): Promise<Db> {
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ])
  if (folder) mkdirSync(folder, { recursive: true })
  const db = drizzle({ client: new PGlite(folder), schema })
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") })
  return db
}

export async function connect(url: string | undefined, folder?: string): Promise<Db> {
  if (!url) return createLocalDb(folder && path.join(/* turbopackIgnore: true */ process.cwd(), folder))
  const { drizzle } = await import("drizzle-orm/neon-serverless")
  return drizzle(url, { schema })
}

// Next loads this file more than once in development. The local database can only be opened once.
const shared = globalThis as typeof globalThis & { adminDb?: Promise<Db> }

// Development keeps its data between runs. End-to-end tests start empty every time.
export const getDb = () =>
  (shared.adminDb ??= connect(getEnv().DATABASE_URL, process.env.NODE_ENV === "development" ? ".data/db" : undefined))
