import type {
  CaseDocument,
  NominatorStatusDocument,
  NominatorStatusSlot,
} from "~/types/documents"
import { SlotAction, SlotRole, SlotUiState } from "~/types/enums"
import type {
  CaseListItemView,
  CaseSummaryView,
  CreatedCaseView,
  NominatorCaseView,
  NominatorSlotView,
} from "~/types/views"
import { formatBailDate, formatLagosDateTime, formatNaira } from "./format"
import {
  getBailTerms,
  getCaseStatusLabel,
  getCaseStatusTone,
  getCourtLabel,
  getSlotLabel,
  getSlotNote,
  getSlotTone,
} from "./status"

/**
 * Derives one registrar table row from a stored case.
 *
 * @param caseDoc - The stored case document.
 * @return The row view model.
 */
export function toCaseListItem(caseDoc: CaseDocument): CaseListItemView {
  return {
    caseId: caseDoc.id,
    chargeNo: caseDoc.chargeNo,
    defendantName: caseDoc.defendant.fullName,
    courtLabel: getCourtLabel(caseDoc.court),
    acceptedCount: caseDoc.acceptedCount,
    suretiesRequired: caseDoc.suretiesRequired,
    statusLabel: getCaseStatusLabel(caseDoc.status),
    statusTone: getCaseStatusTone(caseDoc.status),
    bailGrantedAt: caseDoc.bailGrantedAt,
    bailGrantedLabel: formatBailDate(caseDoc.bailGrantedAt),
    createdAt: caseDoc.createdAt,
    createdAtLabel: formatLagosDateTime(caseDoc.createdAt),
  }
}

/**
 * Derives the shared case summary card model.
 *
 * @param caseDoc - The stored case document.
 * @return The summary view model.
 */
export function toCaseSummary(caseDoc: CaseDocument): CaseSummaryView {
  return {
    caseId: caseDoc.id,
    courtLabel: getCourtLabel(caseDoc.court),
    defendantName: caseDoc.defendant.fullName,
    chargeNo: caseDoc.chargeNo,
    bondAmountLabel: formatNaira(caseDoc.bondAmountNaira),
    suretiesRequired: caseDoc.suretiesRequired,
    bailTerms: getBailTerms(caseDoc.suretiesRequired, caseDoc.courtAreaLgas),
  }
}

/**
 * Builds the one-time created-case view shown right after creation.
 *
 * @param caseDoc - The freshly created case document.
 * @param token - The plain nominator token.
 * @param accessCode - The plain six-digit access code.
 * @param origin - The browser origin used to build an absolute link.
 * @return The created-case view model.
 */
export function toCreatedCase(
  caseDoc: CaseDocument,
  token: string,
  accessCode: string,
  origin: string,
): CreatedCaseView {
  const summary = toCaseSummary(caseDoc)
  return {
    caseId: summary.caseId,
    courtLabel: summary.courtLabel,
    defendantName: summary.defendantName,
    chargeNo: summary.chargeNo,
    bondAmountLabel: summary.bondAmountLabel,
    suretiesRequired: summary.suretiesRequired,
    nominatorLink: `${origin}/n/${token}`,
    accessCode,
    deliveryMessage: caseDoc.nominator?.phone && caseDoc.nominator.email
      ? "Request created. The demo inbox contains the nominator’s link by SMS and access code by email."
      : caseDoc.nominator?.phone
        ? "Request created. The demo inbox contains the nominator’s link by SMS. Share the access code separately."
        : "Request created. Copy the link and access code to share access.",
  }
}

/**
 * Derives one nominator slot card from the status projection.
 *
 * @param statusSlot - The projected slot state.
 * @return The slot view model.
 */
export function toNominatorSlot(statusSlot: NominatorStatusSlot): NominatorSlotView {
  const action = statusSlot.state === SlotUiState.AwaitingNomination
    ? SlotAction.Nominate
    : statusSlot.canReplace
      ? SlotAction.Replace
      : SlotAction.None
  return {
    slot: statusSlot.slot,
    suretyName: statusSlot.suretyName,
    state: statusSlot.state,
    statusLabel: getSlotLabel(statusSlot.state, SlotRole.Nominator),
    tone: getSlotTone(statusSlot.state, SlotRole.Nominator),
    note: statusSlot.reason || getSlotNote(statusSlot.state, SlotRole.Nominator),
    action,
  }
}

/**
 * Derives the nominator case page from the case and its projection.
 *
 * @param caseDoc - The stored case document.
 * @param statusDoc - The projection the nominator is allowed to read.
 * @return The nominator case view model.
 */
export function toNominatorCase(
  caseDoc: CaseDocument,
  statusDoc: NominatorStatusDocument,
): NominatorCaseView {
  const slots = statusDoc.slots
    .slice()
    .sort((left, right) => left.slot - right.slot)
    .map(toNominatorSlot)

  return {
    caseId: caseDoc.id,
    nominatorRequired: statusDoc.nominatorRequired ?? false,
    summary: toCaseSummary(caseDoc),
    slots,
  }
}
