import { notFound } from "next/navigation"
import { getEnv } from "@/server/env"

/** Stands in for Google's account chooser. It only exists when the test sign-in is on. */
export default async function TestGoogle({ searchParams }: PageProps<"/test-google">) {
  // Reading the address first keeps this page out of the build, which has no environment.
  const { redirect_uri, state } = await searchParams
  const { testMode, BETTER_AUTH_URL, ALLOWED_EMAILS } = getEnv()
  if (!testMode || typeof state !== "string" || redirect_uri !== `${BETTER_AUTH_URL}/api/auth/callback/google`)
    notFound()

  const back = (answer: Record<string, string>) => `${redirect_uri}?${new URLSearchParams({ ...answer, state })}`
  const choices = [
    [ALLOWED_EMAILS[0] ?? "", back({ code: ALLOWED_EMAILS[0] ?? "" })],
    ["someone@example.com (not approved)", back({ code: "someone@example.com" })],
    ["Cancel", back({ error: "access_denied" })],
  ] as const
  return (
    <main className="mx-auto max-w-120 p-18">
      <h1 className="display text-[32px] font-black">Test sign-in</h1>
      <p className="mt-6">This stands in for Google on this computer. Choose an account.</p>
      <ul className="mt-6 grid gap-3">
        {choices.map(([label, href]) => (
          <li key={label}>
            <a
              className="focusable border-button-border hover:bg-raised block rounded-xs border px-4 py-3 transition-colors"
              href={href}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
