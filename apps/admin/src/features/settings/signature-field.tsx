"use client"

import { Upload } from "lucide-react"
import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { parseSignature } from "@/domain/signature"
import type { Signature } from "@/domain/types"

type SignatureFieldProps = { signature: Signature | null; onChange: (signature: Signature) => void }

export function SignatureField({ signature, onChange }: SignatureFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const read = async (file: File | undefined) => {
    if (!file) return
    const result = parseSignature(file.name, await file.text())
    setError(result.ok ? null : result.error)
    if (result.ok) onChange(result.signature)
  }

  return (
    <div className="grid grid-cols-2 items-center gap-6">
      <div className="border-line grid h-26 grid-cols-2 border">
        <Sample signature={signature} label="Signature on the dark version" />
        <Sample signature={signature} label="Signature on the light version" className="text-dark bg-white" />
      </div>
      <div>
        <input
          ref={input}
          type="file"
          accept=".svg,image/svg+xml"
          aria-label="Signature file"
          tabIndex={-1}
          className="hidden"
          onChange={(event) => {
            void read(event.target.files?.[0])
            // So that choosing the same file again counts as a change.
            event.target.value = ""
          }}
        />
        <Button icon={Upload} aria-describedby="signature-notes" onClick={() => input.current?.click()}>
          {signature ? "Replace SVG" : "Choose SVG"}
        </Button>
        <div id="signature-notes" className="mt-3.5 grid gap-3.5 text-[12px]">
          <div role="alert" className="contents">
            {error && <p className="animate-fade-in text-danger font-medium">{error}</p>}
          </div>
          <p className="text-muted">
            SVG only, in one colour. It turns cream on the dark version and black on the white one.
          </p>
        </div>
      </div>
    </div>
  )
}

function Sample({
  signature,
  label,
  className = "",
}: {
  signature: Signature | null
  label: string
  className?: string
}) {
  return (
    <div className={`grid place-items-center px-4.5 ${className}`}>
      {signature && (
        <svg
          role="img"
          aria-label={label}
          viewBox={signature.viewBox.join(" ")}
          className="max-h-17 w-full fill-current"
        >
          <path fillRule="evenodd" d={signature.paths.join(" ")} />
        </svg>
      )}
    </div>
  )
}
