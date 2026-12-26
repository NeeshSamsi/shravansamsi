import { timingSafeEqual } from "node:crypto"
import { fail } from "@/server/api"
import { runBackup } from "@/server/backup"
import { blobStore } from "@/server/blob-store"
import { getDb } from "@/server/db/client"
import { getEnv } from "@/server/env"

function same(a: string, b: string) {
  const [left, right] = [Buffer.from(a), Buffer.from(b)]
  return left.length === right.length && timingSafeEqual(left, right)
}

/** Vercel Cron calls this once a week. See vercel.json. */
export async function GET(request: Request) {
  const { CRON_SECRET, BLOB_READ_WRITE_TOKEN } = getEnv()
  if (!CRON_SECRET || !same(request.headers.get("authorization") ?? "", `Bearer ${CRON_SECRET}`)) {
    return fail(401, "signed-out")
  }
  if (!BLOB_READ_WRITE_TOKEN) return fail(503, "no-store")
  return Response.json(await runBackup(await getDb(), blobStore(BLOB_READ_WRITE_TOKEN)))
}
