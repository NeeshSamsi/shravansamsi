// Looks for Shravan's private details in every file git would see.
// The list holds SHA-256 hashes and lives in .private/, which git ignores.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync, statSync } from "node:fs"

const LIST = ".private/forbidden.json"

if (!existsSync(LIST)) {
  console.log(`Skipped: ${LIST} isn't on this computer.`)
  process.exit(0)
}

const forbidden = new Map(Object.entries(JSON.parse(readFileSync(LIST, "utf8"))))
const hash = (text) => createHash("sha256").update(text).digest("hex")

const files = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
)
  .split("\0")
  .filter((file) => file && !file.startsWith("apps/web/") && !file.endsWith("pnpm-lock.yaml"))

const found = []
for (const file of files) {
  if (!existsSync(file) || statSync(file).size > 5_000_000) continue
  const words = readFileSync(file, "utf8").toLowerCase().match(/[a-z0-9]{8,}/g) ?? []
  for (const word of new Set(words)) {
    const label = forbidden.get(hash(word))
    if (label) found.push(`${file}: ${label}`)
  }
  if (file.startsWith(".private/")) found.push(`${file}: inside .private`)
}

if (found.length) {
  console.error("Private details found:\n" + found.map((line) => `  ${line}`).join("\n"))
  process.exit(1)
}
console.log(`Clean: ${files.length} files checked.`)
