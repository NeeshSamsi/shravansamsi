import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { Poster } from "@/components/poster"
import { SignInButton } from "@/features/sign-in/sign-in-button"
import { currentUser } from "@/server/auth"

export const metadata: Metadata = { title: "Sign in" }

const looksLikeEmail = (text: unknown): text is string =>
  typeof text === "string" && text.length <= 100 && /^[^\s@]+@[^\s@]+$/.test(text)

export default async function SignIn({ searchParams }: PageProps<"/sign-in">) {
  if (await currentUser(await headers())) redirect("/")
  const { error, error_description: email } = await searchParams
  const refused = error === "not_approved"
  const problem = error
    ? {
        text: refused
          ? `${looksLikeEmail(email) ? email : "That account"} doesn’t have access. Try a different Google account.`
          : "Sign-in didn’t finish. Try again.",
        button: refused ? "Try another account" : "Continue with Google",
      }
    : null
  return (
    <Poster title="Invoices" text="Sign in to create, edit and download your invoices.">
      <SignInButton problem={problem} />
    </Poster>
  )
}
