"use client"

import { type KeyboardEvent, useState } from "react"
import { TextArea } from "@/components/text-area"
import type { FieldKey } from "@/domain/readiness"
import { LIMITS } from "@/domain/schemas"
import type { Client } from "@/domain/types"
import { errorProps, FieldBox, FieldError } from "./editor-field"
import type { EditorAction } from "./state"

type ClientFieldsProps = {
  client: Client
  pastClients: Client[]
  errors: Partial<Record<FieldKey, string>>
  act: (action: EditorAction) => void
}

export function ClientFields({ client, pastClients, errors, act }: ClientFieldsProps) {
  const code = (field: "gstin" | "pan", label: string, placeholder: string) => {
    const key = `client.${field}` as const
    return (
      <div>
        <FieldBox error={errors[key]} className="flex">
          <label htmlFor={key} className="shrink-0 pr-1 font-bold">
            {label}
          </label>
          <input
            {...errorProps(key, errors[key])}
            value={client[field]}
            placeholder={placeholder}
            onChange={(event) => act({ type: "client", field, value: event.target.value })}
            onBlur={() => act({ type: "leave", field: key })}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="w-full min-w-0 bg-transparent"
          />
        </FieldBox>
        <FieldError field={key} error={errors[key]} />
      </div>
    )
  }
  return (
    <div className="grid gap-[8.2px]">
      <ClientName client={client} pastClients={pastClients} error={errors["client.name"]} act={act} />
      <div>
        <FieldBox error={errors["client.address"]}>
          <TextArea
            {...errorProps("client.address", errors["client.address"])}
            aria-label="Client address"
            aria-required
            placeholder="Client address*"
            value={client.address}
            maxLength={LIMITS.address}
            onChange={(event) => act({ type: "client", field: "address", value: event.target.value })}
            autoComplete="off"
            spellCheck={false}
          />
        </FieldBox>
        <FieldError field="client.address" error={errors["client.address"]} />
      </div>
      {code("gstin", "GSTIN:", "Enter GSTIN")}
      {code("pan", "PAN No.:", "Enter PAN No.")}
    </div>
  )
}

const MOST_SUGGESTIONS = 5
const option = (index: number) => `past-client-${index}`

type ClientNameProps = Pick<ClientFieldsProps, "client" | "pastClients" | "act"> & { error?: string }

/** The client's name, with past clients to pick from while typing. */
function ClientName({ client, pastClients, error, act }: ClientNameProps) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const typed = client.name.trim().toLowerCase()
  const matches = typed
    ? pastClients.filter(({ name }) => name.toLowerCase().includes(typed)).slice(0, MOST_SUGGESTIONS)
    : []
  const shown = open && matches.length > 0

  const pick = (picked: Client | undefined) => {
    if (picked) act({ type: "past-client", client: picked })
    setOpen(false)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault()
      if (shown) pick(matches[active])
      else document.getElementById("client.address")?.focus()
    }
    if (!shown) return
    if (event.key === "Escape") setOpen(false)
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      event.preventDefault()
      setActive((active + step + matches.length) % matches.length)
    }
  }

  return (
    <div>
      <FieldBox error={error}>
        <TextArea
          {...errorProps("client.name", error)}
          aria-label="Client name"
          aria-required
          aria-autocomplete="list"
          aria-controls={shown ? "past-clients" : undefined}
          aria-activedescendant={shown ? option(active) : undefined}
          placeholder="Client name*"
          value={client.name}
          maxLength={LIMITS.name}
          onChange={(event) => {
            act({ type: "client", field: "name", value: event.target.value })
            setOpen(true)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
          autoComplete="off"
          spellCheck={false}
        />
        {shown && (
          <div className="animate-drop-in border-line bg-raised text-light absolute top-[calc(100%+7px)] -left-2 z-10 w-88.5 rounded-xs border p-1.5 leading-[1.45]">
            <p id="past-clients-title" className="text-muted px-2.5 pt-2 pb-1 text-[12px]">
              Past clients
            </p>
            <ul id="past-clients" role="listbox" aria-labelledby="past-clients-title">
              {matches.map((match, index) => (
                <li
                  key={match.name}
                  id={option(index)}
                  role="option"
                  aria-selected={index === active}
                  onPointerMove={() => setActive(index)}
                  // Keeps the cursor in the field.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(match)}
                  className="aria-selected:bg-pressed cursor-pointer rounded-xs px-2.5 py-2"
                >
                  <p className="truncate text-[13px] font-semibold">{match.name}</p>
                  <p className="text-muted mt-0.5 truncate text-[12px]">{match.address.replace(/\s*\n\s*/g, " ")}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </FieldBox>
      <p role="status" className="sr-only">
        {shown &&
          `${matches.length === 1 ? "1 past client" : `${matches.length} past clients`}. Choose with the arrow keys and Enter.`}
      </p>
      <FieldError field="client.name" error={error} />
    </div>
  )
}
