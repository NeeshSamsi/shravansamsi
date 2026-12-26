import { type ComponentProps, useId } from "react"
import { TextArea } from "@/components/text-area"

type SettingsFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  error?: string
  help?: string
  required?: boolean
  multiline?: boolean
  maxLength: number
} & Pick<ComponentProps<"input">, "inputMode" | "autoCapitalize" | "spellCheck">

export function SettingsField(props: SettingsFieldProps) {
  const { label, value, onChange, onBlur, error, help, required, multiline, ...rest } = props
  const id = useId()
  const notes = [error && `${id}-error`, help && `${id}-help`].filter(Boolean).join(" ")
  const shared = {
    id,
    value,
    onBlur,
    required,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
    "aria-invalid": Boolean(error),
    "aria-describedby": notes || undefined,
    autoComplete: "off",
    ...rest,
  }
  return (
    <div className={multiline ? "col-span-2" : ""}>
      <label htmlFor={id} className="text-muted block text-[13px]">
        {label}
        {required && "*"}
      </label>
      <div className="field mt-1.5 text-[15px]" data-error={Boolean(error)}>
        {multiline ? (
          <TextArea className="pt-1 pb-2.5" {...shared} />
        ) : (
          <input className="block w-full bg-transparent pt-1 pb-2.5" {...shared} />
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="animate-fade-in text-danger mt-1.5 text-[12px] font-medium">
          {error}
        </p>
      )}
      {help && (
        <p id={`${id}-help`} className="text-muted mt-1.5 text-[12px]">
          {help}
        </p>
      )}
    </div>
  )
}
