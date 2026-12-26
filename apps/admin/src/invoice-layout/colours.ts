import type { Version } from "@/domain/types"

export const ACCENT = "#ffc038"
export const DARK = "#0d0900"
export const LIGHT = "#fff8e8"

/** `ink` is the text colour. The total bar always has dark text on amber. */
export const COLOURS: Record<Version, { paper: string; ink: string }> = {
  dark: { paper: DARK, ink: LIGHT },
  light: { paper: "#ffffff", ink: DARK },
}
