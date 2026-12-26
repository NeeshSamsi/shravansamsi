import { getAuth } from "@/server/auth"

const base = "http://localhost:3001"

/** Goes through the whole sign-in, as a browser would, and returns where it ends and the cookies. */
export async function signIn(answer: { code: string } | { error: string }) {
  const auth = await getAuth()
  const started = await auth.handler(
    new Request(`${base}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ provider: "google", callbackURL: "/", errorCallbackURL: "/sign-in" }),
    }),
  )
  const { url } = (await started.json()) as { url: string }
  const jar = new Map<string, string>()
  const keep = (response: Response) => {
    for (const cookie of response.headers.getSetCookie()) {
      const [, name = "", value = ""] = /^([^=]+)=([^;]*)/.exec(cookie) ?? []
      if (value) jar.set(name, value)
      else jar.delete(name)
    }
  }
  const cookie = () => [...jar].map(([name, value]) => `${name}=${value}`).join("; ")
  keep(started)
  const state = new URL(url).searchParams.get("state") ?? ""
  const back = await auth.handler(
    new Request(`${base}/api/auth/callback/google?${new URLSearchParams({ ...answer, state })}`, {
      headers: { Cookie: cookie() },
    }),
  )
  keep(back)
  return { location: back.headers.get("location"), cookie: cookie() }
}
