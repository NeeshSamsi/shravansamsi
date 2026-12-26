import { del, list, put } from "@vercel/blob"
import type { BackupStore } from "./backup"

export const blobStore = (token: string): BackupStore => ({
  async put(path, text) {
    await put(path, text, { access: "private", allowOverwrite: true, contentType: "application/json", token })
  },
  async list(prefix) {
    const paths: string[] = []
    let cursor: string | undefined
    do {
      const page = await list({ prefix, cursor, token })
      paths.push(...page.blobs.map((blob) => blob.pathname))
      cursor = page.hasMore ? page.cursor : undefined
    } while (cursor)
    return paths
  },
  remove: (paths) => del(paths, { token }),
})
