import type { ComponentProps } from "react"
import { cn } from "./cn"

/** A text area as tall as its text. A hidden copy of the text sets the height. */
export function TextArea({ className, value, ...rest }: ComponentProps<"textarea"> & { value: string }) {
  return (
    <span className={cn("grid", className)}>
      <textarea
        rows={1}
        value={value}
        className="col-start-1 row-start-1 block w-full resize-none overflow-hidden bg-transparent wrap-anywhere"
        {...rest}
      />
      <span aria-hidden className="invisible col-start-1 row-start-1 wrap-anywhere whitespace-pre-wrap">
        {value}{" "}
      </span>
    </span>
  )
}
