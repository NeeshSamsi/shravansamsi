"use client"

import { type ReactNode, useEffect } from "react"

const PLACE = "home-place"

const script = (code: string) => <script dangerouslySetInnerHTML={{ __html: code }} />

/**
 * Opens the list where it was left in this tab, however he comes back to it. The scripts run while the page
 * loads: the first keeps it dark until the whole list is there, so the top never flashes by.
 */
export function KeepPlace({ children }: { children: ReactNode }) {
  useEffect(() => {
    const remember = () => sessionStorage.setItem(PLACE, String(scrollY))
    addEventListener("pagehide", remember)
    return () => removeEventListener("pagehide", remember)
  }, [])
  return (
    <>
      {script(`if(+sessionStorage.getItem("${PLACE}"))document.body.style.opacity=0`)}
      {children}
      {script(
        `if(+sessionStorage.getItem("${PLACE}")){scrollTo(0,+sessionStorage.getItem("${PLACE}"));document.body.removeAttribute("style")}`,
      )}
    </>
  )
}
