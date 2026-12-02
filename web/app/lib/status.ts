import type { LgaRef, SuretyDocument } from "~/types/documents"
import {
  CaseStatus,
  CourtId,
  Outcome,
  Relationship,
  SlotAction,
  SlotRole,
  SlotUiState,
  StatusTone,
  SuretyStatus,
} from "~/types/enums"

const COURT_LABELS: Record<CourtId, string> = {
  [CourtId.Ikeja]: "Ikeja Magistrate Court",
  [CourtId.Yaba]: "Yaba Magistrate Court",
}

const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  [Relationship.Counsel]: "Counsel",
  [Relationship.Parent]: "Parent",
  [Relationship.Sibling]: "Sibling",
  [Relationship.Other]: "Other",
}

const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  [CaseStatus.AwaitingSureties]: "Awaiting nomination",
  [CaseStatus.SuretiesVerified]: "Sureties verified",
  [CaseStatus.BondSigned]: "Bond signed",
}

const CASE_STATUS_TONES: Record<CaseStatus, StatusTone> = {
  [CaseStatus.AwaitingSureties]: StatusTone.Neutral,
  [CaseStatus.SuretiesVerified]: StatusTone.Success,
  [CaseStatus.BondSigned]: StatusTone.Neutral,
}

const NOMINATOR_SLOT_LABELS: Record<SlotUiState, string> = {
  [SlotUiState.AwaitingNomination]: "Awaiting nomination",
  [SlotUiState.AwaitingSurety]: "Awaiting registry visit",
  [SlotUiState.AgreementRecorded]: "Registry is checking the surety",
  [SlotUiState.AwaitingFaceCheck]: "With the registry",
  [SlotUiState.CheckNeeded]: "Needs attention",
  [SlotUiState.NeedsAttention]: "Needs attention",
  [SlotUiState.Accepted]: "Accepted",
  [SlotUiState.Rejected]: "Needs attention",
  [SlotUiState.Declined]: "Declined",
  [SlotUiState.HandedOff]: "Handed off",
  [SlotUiState.HandoffRequired]: "With the registry",
  [SlotUiState.Replaced]: "Awaiting nomination",
}

const REGISTRAR_SLOT_LABELS: Record<SlotUiState, string> = {
  [SlotUiState.AwaitingNomination]: "Awaiting nomination",
  [SlotUiState.AwaitingSurety]: "Awaiting registry visit",
  [SlotUiState.AgreementRecorded]: "Identity check pending",
  [SlotUiState.AwaitingFaceCheck]: "Awaiting face check",
  [SlotUiState.CheckNeeded]: "Check needed",
  [SlotUiState.NeedsAttention]: "Needs attention",
  [SlotUiState.Accepted]: "Accepted",
  [SlotUiState.Rejected]: "Rejected",
  [SlotUiState.Declined]: "Declined",
  [SlotUiState.HandedOff]: "Handed off",
  [SlotUiState.HandoffRequired]: "With the registry",
  [SlotUiState.Replaced]: "Replaced",
}

const NOMINATOR_SLOT_TONES: Record<SlotUiState, StatusTone> = {
  [SlotUiState.AwaitingNomination]: StatusTone.Neutral,
  [SlotUiState.AwaitingSurety]: StatusTone.Brand,
  [SlotUiState.AgreementRecorded]: StatusTone.Attention,
  [SlotUiState.AwaitingFaceCheck]: StatusTone.Brand,
  [SlotUiState.CheckNeeded]: StatusTone.Attention,
  [SlotUiState.NeedsAttention]: StatusTone.Attention,
  [SlotUiState.Accepted]: StatusTone.Success,
  [SlotUiState.Rejected]: StatusTone.Attention,
  [SlotUiState.Declined]: StatusTone.Neutral,
  [SlotUiState.HandedOff]: StatusTone.Attention,
  [SlotUiState.HandoffRequired]: StatusTone.Attention,
  [SlotUiState.Replaced]: StatusTone.Neutral,
}

const REGISTRAR_SLOT_TONES: Record<SlotUiState, StatusTone> = {
  [SlotUiState.AwaitingNomination]: StatusTone.Neutral,
  [SlotUiState.AwaitingSurety]: StatusTone.Brand,
  [SlotUiState.AgreementRecorded]: StatusTone.Attention,
  [SlotUiState.AwaitingFaceCheck]: StatusTone.Brand,
  [SlotUiState.CheckNeeded]: StatusTone.Attention,
  [SlotUiState.NeedsAttention]: StatusTone.Attention,
  [SlotUiState.Accepted]: StatusTone.Success,
  [SlotUiState.Rejected]: StatusTone.Danger,
  [SlotUiState.Declined]: StatusTone.Neutral,
  [SlotUiState.HandedOff]: StatusTone.Attention,
  [SlotUiState.HandoffRequired]: StatusTone.Attention,
  [SlotUiState.Replaced]: StatusTone.Neutral,
}

const NOMINATOR_SLOT_NOTES: Partial<Record<SlotUiState, string>> = {
  [SlotUiState.AwaitingSurety]:
    "The surety should attend the registry.",
  [SlotUiState.AwaitingFaceCheck]: "The registry is checking this surety's record.",
  [SlotUiState.CheckNeeded]: "The registry is checking this surety's record.",
  [SlotUiState.NeedsAttention]: "The registry needs to check this surety's record.",
  [SlotUiState.Declined]: "This surety declined. Nominate someone else.",
}

const SLOT_ACTION_LABELS: Record<SlotAction, string> = {
  [SlotAction.None]: "",
  [SlotAction.Nominate]: "Nominate surety",
  [SlotAction.Replace]: "Nominate replacement",
}

/**
 * Resolves the display state for a stored surety document.
 *
 * Review-stage documents are split into "with the registry", "check needed"
 * and "needs attention" so the nominator never sees registry jargon.
 *
 * @param surety - The stored surety document.
 * @return The slot state used by every screen.
 */
export function getSlotUiState(surety: SuretyDocument): SlotUiState {
  switch (surety.status) {
    case SuretyStatus.AwaitingNomination:
      return SlotUiState.AwaitingNomination
    case SuretyStatus.AgreementRecorded:
      return SlotUiState.AgreementRecorded
    case SuretyStatus.AwaitingSurety:
      return SlotUiState.AwaitingSurety
    case SuretyStatus.Declined:
      return SlotUiState.Declined
    case SuretyStatus.Accepted:
      return SlotUiState.Accepted
    case SuretyStatus.Rejected:
      return SlotUiState.Rejected
    case SuretyStatus.HandedOff:
      return SlotUiState.HandedOff
    case SuretyStatus.Replaced:
      return SlotUiState.Replaced
    case SuretyStatus.AwaitingReview:
      return getReviewSlotState(surety)
  }
}

/**
 * Splits an awaiting-review surety into its three visible outcomes.
 *
 * @param surety - An awaiting-review surety document.
 * @return The review-stage slot state.
 */
function getReviewSlotState(surety: SuretyDocument): SlotUiState {
  if (!surety.checks?.found) {
    return SlotUiState.NeedsAttention
  }

  if (surety.outcome === Outcome.CheckNeeded) {
    return SlotUiState.CheckNeeded
  }

  return SlotUiState.AwaitingFaceCheck
}

/**
 * Returns the role-specific words for a slot state.
 *
 * @param state - The slot state.
 * @param role - The role reading the screen.
 * @return A human label.
 */
export function getSlotLabel(state: SlotUiState, role: SlotRole): string {
  if (role === SlotRole.Nominator) {
    return NOMINATOR_SLOT_LABELS[state]
  }
  return REGISTRAR_SLOT_LABELS[state]
}

/**
 * Returns the status tone for a slot state.
 *
 * @param state - The slot state.
 * @param role - The role reading the screen.
 * @return The tone used by `StatusPill`.
 */
export function getSlotTone(state: SlotUiState, role: SlotRole): StatusTone {
  if (role === SlotRole.Nominator) {
    return NOMINATOR_SLOT_TONES[state]
  }
  return REGISTRAR_SLOT_TONES[state]
}

/**
 * Returns the explanatory sentence under a nominator slot card.
 *
 * @param state - The slot state.
 * @param role - The role reading the screen.
 * @return The note, or an empty string when the state needs none.
 */
export function getSlotNote(state: SlotUiState, role: SlotRole): string {
  if (role !== SlotRole.Nominator) {
    return ""
  }
  return NOMINATOR_SLOT_NOTES[state] ?? ""
}

/**
 * Returns the button words for a slot action.
 *
 * @param action - The offered action.
 * @return The button label, or an empty string for no action.
 */
export function getSlotActionLabel(action: SlotAction): string {
  return SLOT_ACTION_LABELS[action]
}

/**
 * Returns the court name for a stored court id.
 *
 * @param court - The stored court id.
 * @return The full court name.
 */
export function getCourtLabel(court: CourtId): string {
  return COURT_LABELS[court]
}

/**
 * Returns the human label for a nominator relationship.
 *
 * @param relationship - The stored relationship.
 * @return The display label.
 */
export function getRelationshipLabel(relationship: Relationship): string {
  return RELATIONSHIP_LABELS[relationship]
}

/**
 * Returns the case-level status label.
 *
 * @param status - The stored case status.
 * @return The display label.
 */
export function getCaseStatusLabel(status: CaseStatus): string {
  return CASE_STATUS_LABELS[status]
}

/**
 * Returns the case-level status tone.
 *
 * @param status - The stored case status.
 * @return The display tone.
 */
export function getCaseStatusTone(status: CaseStatus): StatusTone {
  return CASE_STATUS_TONES[status]
}

/**
 * Joins residency LGA names into a readable list.
 *
 * @param lgas - One or more residency areas.
 * @return Names joined with commas and a final "and".
 */
function joinLgaNames(lgas: LgaRef[]): string {
  const names = lgas.map((lga) => lga.name)
  if (names.length <= 1) {
    return names.join("")
  }
  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`
  }
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
}

/**
 * Builds the one-sentence bail-terms summary used on case cards.
 *
 * @param suretiesRequired - Number of sureties required.
 * @param courtAreaLgas - Residency areas attached to the bail.
 * @return The bail-terms sentence.
 */
export function getBailTerms(suretiesRequired: number, courtAreaLgas: LgaRef[]): string {
  const suretyWord = suretiesRequired === 1 ? "surety" : "sureties"
  const areaWord = courtAreaLgas.length === 1 ? "LGA" : "LGAs"
  const areaNames = joinLgaNames(courtAreaLgas)
  return `${suretiesRequired} ${suretyWord} residing within ${areaNames} ${areaWord}. Other bail conditions remain with the court.`
}

/**
 * Builds the accepted-sureties progress label.
 *
 * @param acceptedCount - Number of accepted sureties.
 * @param suretiesRequired - Number of sureties required.
 * @return A label such as `0 of 2 accepted`.
 */
export function getProgressLabel(acceptedCount: number, suretiesRequired: number): string {
  return `${acceptedCount} of ${suretiesRequired} accepted`
}
