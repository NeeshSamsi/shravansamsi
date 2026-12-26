"use client"

import { TriangleAlert } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { signInWithGoogle } from "./google"

/** The button, with what went wrong above it. */
export function SignInButton({ problem }: { problem: { text: string; button: string } | null }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const start = async () => {
    setBusy(true)
    setFailed(false)
    if (await signInWithGoogle()) return
    setBusy(false)
    setFailed(true)
  }
  const text = failed ? "Sign-in didn’t finish. Try again." : problem?.text
  return (
    <>
      <div role="alert">
        {text && (
          <p className="text-danger mt-7 flex max-w-105 gap-3 text-[14px] font-medium">
            <TriangleAlert aria-hidden className="size-5 shrink-0" />
            <span className="wrap-anywhere">{text}</span>
          </p>
        )}
      </div>
      <Button variant="primary" className="mt-7" loading={busy} onClick={start}>
        {problem?.button ?? "Continue with Google"}
      </Button>
    </>
  )
}
