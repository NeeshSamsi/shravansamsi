import type { ReactNode } from "react"

/** The framed page with his name at the bottom right: sign in, page not found and screen too small. */
export function Poster({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div className="border-accent absolute inset-4 border-8" />
      <p
        aria-hidden
        className="display bg-dark absolute right-4 bottom-4 pt-[0.09em] pr-[0.02em] pl-[0.095em] text-[clamp(28px,calc(13.75vw-22px),176px)] font-black whitespace-nowrap"
      >
        Shravan Samsi
      </p>
      <div className="relative px-18 pt-22 pb-60 max-sm:px-10">
        <h1 className="display text-[72px] font-black max-sm:text-[44px]">{title}</h1>
        <p className="mt-7 max-w-105 text-[18px]">{text}</p>
        {children}
      </div>
    </main>
  )
}
