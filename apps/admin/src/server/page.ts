import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { currentUser } from "./auth"
import { getDb } from "./db/client"

/** Every page calls this first. It sends anyone who isn't signed in and approved to the sign-in page. */
export async function requireUser() {
  if (!(await currentUser(await headers()))) redirect("/sign-in")
  return getDb()
}
