import { saveSchema } from "@/domain/schemas"
import { fail, readBody, route } from "@/server/api"
import { deleteInvoice, saveInvoice } from "@/server/invoices"

type Params = { id: string }

const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)

export const PUT = route<Params>(async ({ request, params, db }) => {
  const body = await readBody(request, saveSchema)
  if (!body || !isUuid(params.id)) return fail(400, "invalid")
  const result = await saveInvoice(db, params.id, body.version, body.content)
  if (!result.ok) return fail(result.reason === "conflict" ? 409 : 422, result.reason)
  return Response.json({ version: result.version, number: result.number })
})

export const DELETE = route<Params>(async ({ params, db }) => {
  if (!isUuid(params.id)) return fail(400, "invalid")
  const { ok } = await deleteInvoice(db, params.id)
  return ok ? Response.json({ ok }) : fail(409, "not-newest")
})
