"use client"

import { useEffect } from "react"

/** Browsers can bring back an old copy of a page on Back. It could show old amounts, so it is loaded again. */
export function FreshOnBack() {
  useEffect(() => {
    const reload = (event: PageTransitionEvent) => event.persisted && location.reload()
    addEventListener("pageshow", reload)
    return () => removeEventListener("pageshow", reload)
  }, [])
  return null
}
