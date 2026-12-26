/** Sends him to Google, and back to `returnTo` afterwards. False when it couldn't start. */
export async function signInWithGoogle(returnTo = "/") {
  try {
    const response = await fetch("/api/auth/sign-in/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: "google", callbackURL: returnTo, errorCallbackURL: "/sign-in" }),
    })
    const { url } = (await response.json()) as { url?: string }
    if (!url) return false
    location.assign(url)
    return true
  } catch {
    return false
  }
}

export async function signOut() {
  await fetch("/api/auth/sign-out", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).catch(() => null)
  location.assign("/sign-in")
}
