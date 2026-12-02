import { differenceInCalendarDays } from "date-fns"

/** Milliseconds in one calendar day. */
export const MILLIS_PER_DAY = 86_400_000

/** How long a surety confirmation link stays valid. */
export const TOKEN_TTL_MS = 72 * 60 * 60 * 1000

/** Number of wrong access codes tolerated before a link locks. */
export const MAX_ACCESS_ATTEMPTS = 5

/** The single clock used by the mock backend. */
export function nowMillis(): number {
  return Date.now()
}

/**
 * Converts a `yyyy-MM-dd` input value into epoch milliseconds.
 *
 * The value is anchored to local noon so a daylight-saving shift can never
 * move the stored day backwards.
 *
 * @param value - Date input value in `yyyy-MM-dd` form.
 * @return Epoch milliseconds, or null when the value is not a real date.
 */
export function toMillisFromDateInput(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) {
    return null
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day, 12, 0, 0, 0)

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }

  return date.getTime()
}

/**
 * Converts epoch milliseconds back into a `yyyy-MM-dd` input value.
 *
 * @param millis - Epoch milliseconds.
 * @return The local calendar date in `yyyy-MM-dd` form.
 */
export function toDateInputValue(millis: number): string {
  const date = new Date(millis)
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Counts whole calendar days between two instants.
 *
 * @param millis - The earlier instant.
 * @param referenceMillis - The later instant, defaulting to now.
 * @return Calendar days from the earlier instant to the later one.
 */
export function countCalendarDaysBetween(millis: number, referenceMillis: number): number {
  return differenceInCalendarDays(new Date(referenceMillis), new Date(millis))
}
