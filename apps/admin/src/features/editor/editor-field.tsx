import type { ReactNode } from "react"
import { cn } from "@/components/cn"

export const errorId = (field: string) => `${field}-error`

/** What links an input to its error. */
export const errorProps = (field: string, error: string | undefined) => ({
  id: field,
  "aria-invalid": Boolean(error),
  "aria-describedby": error ? errorId(field) : undefined,
})

export function FieldError({ field, error, className }: { field: string; error?: string; className?: string }) {
  if (!error) return null
  return (
    <p
      id={errorId(field)}
      className={cn("animate-fade-in mt-1 text-[12px] leading-[17.4px] font-medium text-(--field-danger)", className)}
    >
      {error}
    </p>
  )
}

export function FieldBox({ error, className, children }: { error?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("field pb-[5px]", className)} data-error={Boolean(error)}>
      {children}
    </div>
  )
}
