/** Dates are plain `2026-12-25` strings. No time, no time zone. */
export type PlainDate = string

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

export function parts(date: PlainDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) throw new Error(`Not a date: ${date}`)
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const check = new Date(Date.UTC(year, month - 1, day))
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new Error(`Not a date: ${date}`)
  }
  return { year, month, day }
}

/** 1 becomes 1st, 12 becomes 12th, 23 becomes 23rd. */
export function ordinal(day: number) {
  const lastTwo = day % 100
  if (lastTwo >= 11 && lastTwo <= 13) return `${day}th`
  return `${day}${{ 1: "st", 2: "nd", 3: "rd" }[day % 10] ?? "th"}`
}

export function monthName(month: number) {
  const name = MONTHS[month - 1]
  if (!name) throw new Error(`Not a month: ${month}`)
  return name
}

/** 25th December, 2026 */
export function formatDate(date: PlainDate) {
  const { year, month, day } = parts(date)
  return `${ordinal(day)} ${monthName(month)}, ${year}`
}

/** 31st March */
export function formatDayAndMonth(date: PlainDate) {
  const { month, day } = parts(date)
  return `${ordinal(day)} ${monthName(month)}`
}

/** December 2026 */
export function formatMonth(date: PlainDate) {
  const { year, month } = parts(date)
  return `${monthName(month)} ${year}`
}

/** Today on this computer. */
export function today(now = new Date()): PlainDate {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
