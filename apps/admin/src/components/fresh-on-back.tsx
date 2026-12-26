"use client"

import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"

/**
 * Browsers can bring back an old copy of a page on Back, and it could show old amounts. Pages that only show
 * things are updated where they are. The editor and settings hold what was typed, so they are loaded again.
 */
export function FreshOnBack() {
  const router = useRouter()
  const path = usePathname()
  useEffect(() => {
    const update = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      if (path === "/" || path.endsWith("/preview")) router.refresh()
      else location.reload()
    }
    addEventListener("pageshow", update)
    return () => removeEventListener("pageshow", update)
  }, [router, path])
  return null
}
