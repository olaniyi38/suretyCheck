import type { LgaRef } from "~/types/documents"

/**
 * Serialises the selected residency areas into a hidden form value.
 *
 * @param lgas - Selected areas.
 * @return A JSON string safe to carry through form data.
 */
export function serialiseLgaRefs(lgas: LgaRef[]): string {
  return JSON.stringify(lgas)
}

/**
 * Reads residency areas from the hidden form value.
 *
 * Malformed JSON or entries without a code and name are dropped rather than
 * throwing, so a tampered form never crashes the action.
 *
 * @param rawValue - The hidden input value.
 * @return The usable areas, preserving order.
 */
export function deserialiseLgaRefs(rawValue: string): LgaRef[] {
  if (!rawValue) {
    return []
  }

  try {
    const parsed: unknown = JSON.parse(rawValue)
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter((entry): entry is LgaRef => {
      if (typeof entry !== "object" || entry === null) {
        return false
      }
      const candidate = entry as Record<string, unknown>
      return typeof candidate.code === "string" && typeof candidate.name === "string"
    })
  } catch {
    return []
  }
}
