"use client"

import { type MouseEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { MessageArea, useMessage } from "@/components/message"
import { TopBar } from "@/components/top-bar"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { today } from "@/domain/dates"
import { financialYearOf, formatNumber, type InvoiceNumber } from "@/domain/invoice-number"
import { limitLines, LIMITS } from "@/domain/schemas"
import {
  changedLabels,
  cleanField,
  cleanSettings,
  fieldError,
  isRequired,
  listOf,
  type Settings,
  SETTINGS_LABELS,
  settingsErrors,
  TEXT_FIELDS,
  type TextField,
} from "@/domain/settings"
import type { InvoiceContent } from "@/domain/types"
import { InvoiceSvg } from "@/invoice-layout/invoice-svg"
import { layoutInvoice } from "@/invoice-layout/layout"
import { SettingsField } from "./settings-field"
import { SignatureField } from "./signature-field"

const GROUPS: { title: string; fields: TextField[] }[] = [
  { title: "Your details", fields: ["name", "pan", "address", "mobile", "email"] },
  { title: "Bank details", fields: ["bank", "branch", "accountNo", "ifsc", "accountType", "swift"] },
  { title: "Footer links", fields: ["website", "instagram", "youtube"] },
  { title: "Invoice number", fields: ["prefix"] },
]

const MAX_LENGTH: Partial<Record<TextField, number>> = { name: 40, accountType: 40, address: LIMITS.address }

type SettingsPageProps = {
  stored: Settings
  /** The newest invoice, to show the details on. */
  example: { number: InvoiceNumber; content: InvoiceContent } | null
  highest: Record<number, number>
}

export function SettingsPage({ stored, example, highest }: SettingsPageProps) {
  const [saved, setSaved] = useState(stored)
  const [draft, setDraft] = useState(stored)
  /** Fields whose errors are showing. */
  const [checked, setChecked] = useState<ReadonlySet<TextField>>(new Set())
  const [saving, setSaving] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const { message, show, clear } = useMessage()

  const changed = changedLabels(saved, draft)
  const isDirty = changed.length > 0
  const errors = Object.fromEntries(
    [...checked].map((field) => [field, fieldError(field, draft[field])]).filter(([, error]) => error),
  ) as Partial<Record<TextField, string>>
  const errorCount = Object.keys(errors).length

  const warn = useRef(false)
  useEffect(() => {
    warn.current = isDirty
  }, [isDirty])
  useEffect(() => {
    const ask = (event: BeforeUnloadEvent) => warn.current && event.preventDefault()
    addEventListener("beforeunload", ask)
    return () => removeEventListener("beforeunload", ask)
  }, [])

  const change = (field: TextField, value: string) =>
    setDraft((before) => ({ ...before, [field]: field === "address" ? limitLines(value, LIMITS.addressLines) : value }))

  const leaveField = (field: TextField) => {
    setDraft((before) => ({ ...before, [field]: cleanField(field, before[field]) }))
    if (draft[field] !== saved[field]) setChecked((before) => new Set(before).add(field))
  }

  const discard = () => {
    setDraft(saved)
    setChecked(new Set())
    clear()
  }

  const save = async () => {
    const clean = cleanSettings(draft)
    const wrong = Object.keys(settingsErrors(clean)) as TextField[]
    setDraft(clean)
    setChecked(new Set(TEXT_FIELDS))
    if (wrong.length > 0) return
    setSaving(true)
    clear()
    const answer = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(clean),
    }).catch(() => null)
    setSaving(false)
    if (answer?.ok) {
      setSaved(clean)
      setChecked(new Set())
      show({ type: "success", title: "Settings saved", detail: "New invoices will use these details." })
    } else {
      show({
        type: "error",
        title: "Couldn’t save the settings",
        detail:
          answer?.status === 401
            ? "You’ve been signed out. Sign in again in another tab, then save."
            : "Check your connection and try again.",
      })
    }
  }

  const leave = (event: MouseEvent) => {
    if (!isDirty || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    setLeaving(true)
  }

  const now = today()
  const fyStart = financialYearOf(now)
  const next = { prefix: cleanField("prefix", draft.prefix), fyStart, seq: (highest[fyStart] ?? 0) + 1 }
  const help: Partial<Record<TextField, string>> = {
    swift: "Printed on dollar and pound invoices only.",
    prefix: `Next invoice: ${formatNumber(next)}`,
  }

  const group = ({ title, fields }: (typeof GROUPS)[number]) => (
    <Section key={title} title={title}>
      <div className="grid grid-cols-2 gap-x-6 gap-y-[20.4px]">
        {fields.map((field) => (
          <SettingsField
            key={field}
            label={SETTINGS_LABELS[field]}
            value={draft[field]}
            onChange={(value) => change(field, value)}
            onBlur={() => leaveField(field)}
            error={errors[field]}
            help={help[field]}
            required={isRequired(field)}
            multiline={field === "address"}
            maxLength={MAX_LENGTH[field] ?? 100}
            inputMode={field === "mobile" || field === "accountNo" ? "numeric" : undefined}
            spellCheck={false}
          />
        ))}
      </div>
    </Section>
  )

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar onLeave={leave}>
        <p role="status" className={`text-[13px] ${errorCount > 0 ? "text-danger" : "text-muted"}`}>
          {errorCount > 0
            ? `Fix the highlighted ${errorCount === 1 ? "field" : "fields"} to save`
            : isDirty && "Unsaved changes"}
        </p>
        {isDirty && (
          <span className="animate-fade-in flex">
            <Button variant="danger" onClick={discard}>
              Discard changes
            </Button>
          </span>
        )}
        <Button variant="primary" disabled={!isDirty || errorCount > 0} loading={saving} onClick={save}>
          Save changes
        </Button>
      </TopBar>

      <div className="flex flex-1">
        <main className="w-150 shrink-0 px-12 pt-16 pb-40 xl:box-content xl:w-160 xl:px-18">
          <h1 className="display text-[72px] font-black">Settings</h1>
          <p className="mt-6 text-[16px]">
            These details go on every new invoice. Invoices you’ve already made keep the details they had.
          </p>
          {GROUPS.slice(0, 2).map(group)}
          <Section title="Signature">
            <SignatureField
              signature={draft.signature}
              onChange={(signature) => setDraft((before) => ({ ...before, signature }))}
            />
          </Section>
          {GROUPS.slice(2).map(group)}
        </main>
        <aside aria-label="Example invoice" className="bg-canvas min-w-0 flex-1 p-6 min-[1440px]:p-12">
          <div className="sticky top-28 max-w-140">
            <Example settings={draft} example={example} next={next} date={now} />
          </div>
        </aside>
      </div>

      {leaving && (
        <Dialog
          title="Leave without saving?"
          text={`Your changes to ${listOf(changed)} won’t be saved.`}
          onClose={() => setLeaving(false)}
          buttons={
            <>
              <Button onClick={() => setLeaving(false)}>Keep editing</Button>
              <Button
                variant="danger"
                onClick={() => {
                  warn.current = false
                  location.assign("/")
                }}
              >
                Discard changes
              </Button>
            </>
          }
        />
      )}
      <MessageArea message={message} onDismiss={clear} />
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="display border-line mb-5 border-b pb-5 text-[26px] font-extrabold">{title}</h2>
      {children}
    </section>
  )
}

type ExampleProps = Pick<SettingsPageProps, "example"> & { settings: Settings; next: InvoiceNumber; date: string }

/** His newest invoice with the details being typed. Before the first invoice, a made-up one. */
function Example({ settings, example, next, date }: ExampleProps) {
  const pages = useMemo(() => {
    const { number, content } = example ?? {
      number: next,
      content: {
        date,
        currency: "INR",
        client: { name: "Client name", address: "Client address", gstin: "", pan: "" },
        items: [{ id: "1", work: "Work", amount: 10000 }],
      } satisfies InvoiceContent,
    }
    return layoutInvoice({ ...content, number }, settings)
  }, [settings, example, next, date])
  const last = pages.at(-1)
  return (
    <div className="grid gap-6">
      {pages.length === 1 && last && <InvoiceSvg page={last} version="dark" label="Example invoice" />}
      {pages.length > 1 && pages[0] && last && (
        <>
          <InvoiceSvg page={pages[0]} version="dark" label="Example invoice, first page" />
          <InvoiceSvg page={last} version="dark" label="Example invoice, last page" />
        </>
      )}
    </div>
  )
}
