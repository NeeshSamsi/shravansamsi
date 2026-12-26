import type { Metadata } from "next"
import type { ReactNode } from "react"
import { FreshOnBack } from "@/components/fresh-on-back"
import { Poster } from "@/components/poster"
import { TooltipProvider } from "@/components/ui/tooltip"
import "./globals.css"

export const metadata: Metadata = {
  title: { default: "Invoices", template: "%s | Invoices" },
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <FreshOnBack />
        <div className="hidden lg:contents">
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        </div>
        <div className="lg:hidden">
          <Poster title="Screen too small" text="Open this on a computer, in a window at least 1024 pixels wide." />
        </div>
      </body>
    </html>
  )
}
