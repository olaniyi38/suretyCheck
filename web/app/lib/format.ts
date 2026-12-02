import { nowMillis, countCalendarDaysBetween } from "./dates"

const NAIRA_FORMATTER = new Intl.NumberFormat("en-NG", {
  maximumFractionDigits: 0,
})

const NAIRA_SYMBOL = "₦"
const LAGOS_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", year: "numeric",
})
const LAGOS_YEAR_FORMATTER = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", year: "numeric" })
const LAGOS_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Lagos", hour: "numeric", minute: "2-digit", hour12: true,
})
const BAIL_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" })

/** Marks whether the demo backend and its simulated messages are active. */
export const IS_DEMO_MODE = true

/**
 * Formats an integer naira amount with the naira sign and grouping.
 *
 * @param amountNaira - Whole naira amount.
 * @return Display string such as `₦500,000`.
 */
export function formatNaira(amountNaira: number): string {
  return `${NAIRA_SYMBOL}${NAIRA_FORMATTER.format(amountNaira)}`
}

/**
 * Formats an event timestamp in Lagos time.
 * @param millis The event timestamp.
 * @return The formatted date and time.
 */
export function formatLagosDateTime(millis: number): string {
  const parts = LAGOS_DATE_FORMATTER.formatToParts(millis)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? ""
  const year = part("year")
  const showYear = year !== LAGOS_YEAR_FORMATTER.format(Date.now())
  const date = `${part("weekday")}, ${part("day")} ${part("month")}${showYear ? ` ${year}` : ""}`
  const time = LAGOS_TIME_FORMATTER.format(millis).toUpperCase()
  return `${date} · ${time}`
}

/**
 * Formats a bail date using the same local calendar date used by the form.
 * @param millis The stored date-only timestamp.
 * @return The calendar date with year.
 */
export function formatBailDate(millis: number): string {
  return BAIL_DATE_FORMATTER.format(millis)
}

/**
 * Describes how long ago a date occurred.
 *
 * @param millis - The instant being described.
 * @param referenceMillis - The instant to compare against, defaulting to now.
 * @return `today`, `1 day ago` or `N days ago`.
 */
export function formatRelativeDay(millis: number, referenceMillis: number = nowMillis()): string {
  const elapsedDays = countCalendarDaysBetween(millis, referenceMillis)
  if (elapsedDays <= 0) {
    return "today"
  }
  if (elapsedDays === 1) {
    return "1 day ago"
  }
  return `${elapsedDays} days ago`
}

/**
 * Extracts up to two uppercase initials from a person's name.
 *
 * @param fullName - Free-text person name.
 * @return Initials such as `AO`.
 */
export function getInitials(fullName: string): string {
  const tokens = fullName.trim().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) {
    return ""
  }

  const firstToken = tokens[0]
  const lastToken = tokens[tokens.length - 1]
  const initials = tokens.length === 1 ? firstToken[0] : `${firstToken[0]}${lastToken[0]}`
  return initials.toUpperCase()
}

/**
 * Masks a phone number so simulated messages do not show all digits.
 *
 * @param phone - Raw phone number.
 * @return A masked value such as `0803•••4567`.
 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.length < 7) {
    return digits
  }
  return `${digits.slice(0, 4)}•••${digits.slice(-4)}`
}
