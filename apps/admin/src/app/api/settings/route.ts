import { settingsSchema } from "@/domain/schemas"
import { fail, readBody, route } from "@/server/api"
import { writeSettings } from "@/server/settings"

export const PUT = route(async ({ request, db }) => {
  const settings = await readBody(request, settingsSchema)
  if (!settings) return fail(400, "invalid")
  await writeSettings(db, settings)
  return Response.json({ settings })
})
