"use client"

import { cva, type VariantProps } from "class-variance-authority"
import { LoaderCircle, type LucideIcon } from "lucide-react"
import type { ComponentProps, MouseEvent, ReactNode } from "react"
import { cn } from "../cn"

const buttonStyles = cva(
  [
    "focusable inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xs px-4 whitespace-nowrap",
    "cursor-pointer transition-colors select-none [&_svg]:size-4.5 [&_svg]:shrink-0",
    "disabled:cursor-default aria-disabled:cursor-default",
  ],
  {
    variants: {
      variant: {
        primary: [
          "bg-accent text-dark hover:bg-accent-hover active:bg-accent-pressed",
          "disabled:border disabled:border-line disabled:bg-raised disabled:text-muted",
          "not-aria-busy:aria-disabled:border not-aria-busy:aria-disabled:border-line not-aria-busy:aria-disabled:bg-raised not-aria-busy:aria-disabled:text-muted",
        ],
        secondary: [
          "border border-button-border text-light hover:border-light hover:bg-raised active:bg-pressed",
          "disabled:border-line disabled:bg-raised disabled:text-muted",
          "not-aria-busy:aria-disabled:border-line not-aria-busy:aria-disabled:bg-raised not-aria-busy:aria-disabled:text-muted",
        ],
        ghost: [
          "text-light hover:bg-raised active:bg-pressed",
          "disabled:bg-transparent disabled:text-muted not-aria-busy:aria-disabled:bg-transparent not-aria-busy:aria-disabled:text-muted",
        ],
        danger: [
          "border border-danger text-light hover:bg-raised active:bg-pressed",
          "disabled:border-line disabled:bg-raised disabled:text-muted",
          "not-aria-busy:aria-disabled:border-line not-aria-busy:aria-disabled:bg-raised not-aria-busy:aria-disabled:text-muted",
        ],
      },
    },
    defaultVariants: { variant: "secondary" },
  },
)

type Look = VariantProps<typeof buttonStyles> & {
  icon?: LucideIcon
  children?: ReactNode
  /** For labels that only fit on wide screens. */
  labelClassName?: string
}

const Label = ({ className, children }: { className?: string; children: ReactNode }) =>
  children ? <span className={cn("display text-[18px] font-bold", className)}>{children}</span> : null

type ButtonProps = Look & Omit<ComponentProps<"button">, "children"> & { loading?: boolean }

/** `aria-disabled` keeps the button reachable by keyboard, for when something nearby explains why it's off. */
export function Button({
  variant,
  icon: Icon,
  loading = false,
  className,
  labelClassName,
  children,
  onClick,
  ...rest
}: ButtonProps) {
  const off = loading || rest["aria-disabled"] === true
  const press = (event: MouseEvent<HTMLButtonElement>) => (off ? event.preventDefault() : onClick?.(event))
  return (
    <button
      type="button"
      aria-busy={loading || undefined}
      className={cn(buttonStyles({ variant }), loading && "cursor-default", className)}
      onClick={press}
      {...rest}
      aria-disabled={off || rest["aria-disabled"]}
    >
      {loading ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
      {!loading && Icon ? <Icon aria-hidden /> : null}
      <Label className={labelClassName}>{children}</Label>
    </button>
  )
}

export function ButtonLink({
  variant,
  icon: Icon,
  className,
  labelClassName,
  children,
  ...rest
}: Look & ComponentProps<"a">) {
  return (
    <a className={cn(buttonStyles({ variant }), className)} {...rest}>
      {Icon ? <Icon aria-hidden /> : null}
      <Label className={labelClassName}>{children}</Label>
    </a>
  )
}
