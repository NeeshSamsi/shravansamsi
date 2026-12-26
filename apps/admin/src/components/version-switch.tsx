"use client"

import { Moon, Sun } from "lucide-react"
import type { Version } from "@/domain/types"

const SIDES = [
  { version: "dark", label: "Dark", Icon: Moon },
  { version: "light", label: "Light", Icon: Sun },
] as const

/** Which version of the invoice is shown and downloaded. */
export function VersionSwitch({ version, onChange }: { version: Version; onChange: (version: Version) => void }) {
  return (
    <fieldset className="border-line flex h-9.5 w-[185px] rounded-xs border p-[3px]">
      <legend className="sr-only">Invoice version</legend>
      {SIDES.map(({ version: side, label, Icon }) => (
        <label
          key={side}
          className="text-muted hover:text-light has-checked:bg-accent has-checked:text-dark has-focus-visible:outline-accent flex grow cursor-pointer items-center justify-center gap-1.5 rounded-[1px] transition-colors select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-4"
        >
          <input
            type="radio"
            name="version"
            value={side}
            checked={version === side}
            onChange={() => onChange(side)}
            className="sr-only"
          />
          <Icon aria-hidden className="size-4" />
          <span className="display text-[18px] font-bold">{label}</span>
        </label>
      ))}
    </fieldset>
  )
}
