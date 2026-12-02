import type { CreatedCaseView } from "~/types/views"

let pendingReceipt: CreatedCaseView | undefined

/**
 * Keeps the one-time receipt in memory until the created page mounts.
 * @param receipt - The case details and one-time access code.
 * @return Nothing.
 */
export function saveCaseReceipt(receipt: CreatedCaseView): void {
  pendingReceipt = receipt
}

/**
 * Reads the receipt without consuming it during React's render phase.
 * @param caseId - The case requested by the route.
 * @return The matching receipt, if available.
 */
export function readCaseReceipt(caseId: string): CreatedCaseView | undefined {
  return pendingReceipt?.caseId === caseId ? pendingReceipt : undefined
}

/**
 * Clears the matching receipt after the created page mounts.
 * @param caseId - The case shown on the page.
 * @return Nothing.
 */
export function clearCaseReceipt(caseId: string): void {
  if (pendingReceipt?.caseId === caseId) {
    pendingReceipt = undefined
  }
}
