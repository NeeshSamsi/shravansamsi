import { sql } from "drizzle-orm"
import { afterEach, beforeAll } from "vitest"
import { createLocalDb, type Db } from "@/server/db/client"

/** An in-memory database for one test file, emptied after every test. */
export function testDb() {
  const holder = {} as { db: Db }
  beforeAll(async () => {
    holder.db = await createLocalDb()
  }, 30_000)
  afterEach(() => holder.db.execute(sql`truncate invoices, settings, "user", session, account, verification`))
  return holder
}
