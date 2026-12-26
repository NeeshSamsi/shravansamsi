// Loads a weekly backup into an empty database: pnpm --filter admin restore <file>
// Uses DATABASE_URL when it is set, and the local development database when it isn't.
import { readFileSync } from "node:fs"
import path from "node:path"
import { restoreBackup } from "@/server/backup"
import { connect } from "@/server/db/client"

const [file] = process.argv.slice(2)
if (!file) {
  console.error("Name the backup file: pnpm --filter admin restore 2026-12-27.json")
  process.exit(1)
}
try {
  // pnpm runs this from apps/admin, but the path was typed somewhere else.
  const text = readFileSync(path.resolve(process.env.INIT_CWD ?? ".", file), "utf8")
  const db = await connect(process.env.DATABASE_URL, ".data/db")
  const { invoices } = await restoreBackup(db, text)
  console.log(`Restored ${invoices} invoices.`)
  process.exit(0)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
