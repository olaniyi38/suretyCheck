import type {
  CaseDocument,
  LgaRef,
  NominationActor,
  NominationHistoryEntry,
  NominatorStatusSlot,
  SuretyChecks,
  SuretyDecision,
  SuretyDisplay,
  SuretyDocument,
} from "~/types/documents"
import {
  CaseStatus,
  ConditionCode,
  ConfirmedVia,
  CourtId,
  IdentityLookupKind,
  NominationResultKind,
  NominatorSource,
  Outcome,
  RejectReason,
  Relationship,
  SlotUiState,
  SuretyStatus,
  UnlockResultKind,
} from "~/types/enums"
import type { NominationResult, SuretyIdentitySummary } from "~/types/views"
import type { CreatedCaseRecord } from "../repository"

interface ConfirmationSummary {
  defendantName: string
  court: CourtId
  bondAmountNaira: number
}

interface UnlockSummary extends ConfirmationSummary {
  chargeNo: string
  suretiesRequired: number
  courtAreaLgas: LgaRef[]
}

type UnlockResponse =
  | { kind: UnlockResultKind.Closed }
  | {
      kind:
        | UnlockResultKind.Locked
        | UnlockResultKind.CodeRequired
        | UnlockResultKind.WrongCode
      attemptsLeft: number
    }
  | {
      kind: UnlockResultKind.Unlocked
      caseId: string
      nominatorRequired: boolean
      summary: UnlockSummary
      slots: NominatorStatusSlot[]
    }

/** Checks that a JSON value has named fields.
 * @param value Untrusted JSON value.
 * @return Whether the value is an object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Validates the public summary shared by confirmation and unlock responses.
 * @param value Untrusted summary.
 * @return Whether the required summary fields are present.
 */
function isConfirmationSummary(value: unknown): value is ConfirmationSummary {
  return (
    isRecord(value) &&
    typeof value.defendantName === "string" &&
    (value.court === CourtId.Ikeja || value.court === CourtId.Yaba) &&
    typeof value.bondAmountNaira === "number" &&
    Number.isSafeInteger(value.bondAmountNaira)
  )
}

/** Validates a single court-area reference.
 * @param value Untrusted reference.
 * @return Whether code and name are present.
 */
function isLgaRef(value: unknown): value is LgaRef {
  return (
    isRecord(value) &&
    typeof value.code === "string" &&
    typeof value.name === "string"
  )
}

/** Validates the case summary supplied with an unlocked session.
 * @param value Untrusted summary.
 * @return Whether the case summary can be rendered.
 */
function isUnlockSummary(value: unknown): value is UnlockSummary {
  return (
    isRecord(value) &&
    typeof value.chargeNo === "string" &&
    typeof value.suretiesRequired === "number" &&
    Number.isSafeInteger(value.suretiesRequired) &&
    Array.isArray(value.courtAreaLgas) &&
    value.courtAreaLgas.every(isLgaRef) &&
    isConfirmationSummary(value)
  )
}

const slotStates: ReadonlySet<unknown> = new Set(Object.values(SlotUiState))

/** Validates a slot in the nominator's projection.
 * @param value Untrusted slot.
 * @return Whether the slot has a recognized state and replacement eligibility.
 */
function isPublicSlot(value: unknown): value is NominatorStatusSlot {
  return (
    isRecord(value) &&
    typeof value.slot === "number" &&
    Number.isSafeInteger(value.slot) &&
    slotStates.has(value.state) &&
    typeof value.canReplace === "boolean" &&
    (value.suretyName === undefined || typeof value.suretyName === "string") &&
    (value.reason === undefined || typeof value.reason === "string")
  )
}

/** Parses the possible states returned when opening a nominator link.
 * @param value Untrusted workflow result.
 * @return The validated state with only the fields that belong to that state.
 */
export function parseUnlockResponse(value: unknown): UnlockResponse {
  if (isRecord(value)) {
    switch (value.kind) {
      case UnlockResultKind.Closed:
        return { kind: value.kind }
      case UnlockResultKind.Locked:
        if (value.attemptsLeft === undefined || value.attemptsLeft === 0) {
          return { kind: value.kind, attemptsLeft: 0 }
        }
        break
      case UnlockResultKind.CodeRequired:
      case UnlockResultKind.WrongCode:
        if (
          typeof value.attemptsLeft === "number" &&
          Number.isSafeInteger(value.attemptsLeft) &&
          value.attemptsLeft > 0
        ) {
          return { kind: value.kind, attemptsLeft: value.attemptsLeft }
        }
        break
      case UnlockResultKind.Unlocked: {
        const { caseId, summary, projection, nominatorRequired } = value
        if (
          typeof caseId === "string" &&
          typeof nominatorRequired === "boolean" &&
          isUnlockSummary(summary) &&
          isRecord(projection) &&
          Array.isArray(projection.slots) &&
          projection.slots.every(isPublicSlot)
        ) {
          return { kind: value.kind, caseId, nominatorRequired, summary, slots: projection.slots }
        }
        break
      }
    }
  }
  throw new Error("Invalid unlock response.")
}

/** Parses the result of submitting a surety nomination.
 * @param value Untrusted workflow result.
 * @return The validated nomination outcome.
 */
export function parseNominationResponse(value: unknown): NominationResult {
  if (
    isRecord(value) &&
    (value.kind === NominationResultKind.Confirmed ||
      value.kind === NominationResultKind.NotConfirmed) &&
    (value.message === undefined || typeof value.message === "string") &&
    (value.info === undefined || typeof value.info === "string")
  ) {
    return { kind: value.kind, message: value.message, info: value.info }
  }
  throw new Error("Invalid nomination response.")
}

/** Validates the first-writer nominator details response.
 * @param value Untrusted workflow result.
 * @return Nothing when the saved state is valid.
 */
export function parseNominatorDetailsResponse(value: unknown): void {
  if (!isRecord(value) || value.nominatorRequired !== false) {
    throw new Error("Invalid nominator details response.")
  }
}

/** Parses the permitted identity preview after a lookup.
 * @param value Untrusted workflow result.
 * @return The validated preview or null when no identity was found.
 */
export function parseIdentityResponse(
  value: unknown,
): SuretyIdentitySummary | null {
  if (isRecord(value)) {
    if (value.kind === IdentityLookupKind.NotConfirmed) {
      return null
    }
    const { identity } = value
    if (
      value.kind === IdentityLookupKind.Found &&
      isRecord(identity) &&
      typeof identity.lagId === "string" &&
      typeof identity.fullName === "string" &&
      ((typeof identity.maskedPhone === "string" && Object.keys(identity).every((key) => ["lagId", "fullName", "maskedPhone"].includes(key))) ||
        (typeof identity.phone === "string" && typeof identity.email === "string" &&
          typeof identity.address === "string" && typeof identity.photoUrl === "string" &&
          (!identity.photoUrl || /^https:\/\//.test(identity.photoUrl))))
    ) {
      if (typeof identity.maskedPhone === "string") {
        return { kind: "public", lagId: identity.lagId, fullName: identity.fullName, maskedPhone: identity.maskedPhone }
      }
      return {
        kind: "registrar",
        lagId: identity.lagId,
        fullName: identity.fullName,
        phone: identity.phone as string,
        email: identity.email as string,
        fullAddress: identity.address as string,
        photoUrl: identity.photoUrl as string,
      }
    }
  }
  throw new Error("Invalid identity lookup response.")
}

/** Parses the summary visible from a pending confirmation link.
 * @param value Untrusted workflow result.
 * @return The validated public summary.
 */
export function parseConfirmationSummary(value: unknown): ConfirmationSummary {
  if (!isConfirmationSummary(value)) {
    throw new Error("Invalid confirmation response.")
  }
  return value
}

const caseStatuses: ReadonlySet<unknown> = new Set(Object.values(CaseStatus))
const nominationSources: ReadonlySet<unknown> = new Set(Object.values(NominatorSource))
const confirmationMethods: ReadonlySet<unknown> = new Set(Object.values(ConfirmedVia))
const outcomes: ReadonlySet<unknown> = new Set(Object.values(Outcome))
const rejectionReasons: ReadonlySet<unknown> = new Set(Object.values(RejectReason))

/** Validates the case fields used by the registrar's workflow.
 * @param value Untrusted case.
 * @return Whether the required case fields are available.
 */
function isCaseDocument(value: unknown): value is CaseDocument {
  if (!isRecord(value)) {
    return false
  }
  const { defendant, nominator } = value
  return (
    typeof value.id === "string" &&
    typeof value.chargeNo === "string" &&
    (value.court === CourtId.Ikeja || value.court === CourtId.Yaba) &&
    caseStatuses.has(value.status) &&
    typeof value.bailGrantedAt === "number" &&
    typeof value.bondAmountNaira === "number" &&
    typeof value.acceptedCount === "number" &&
    typeof value.suretiesRequired === "number" &&
    Array.isArray(value.courtAreaLgas) &&
    value.courtAreaLgas.every(isLgaRef) &&
    isRecord(defendant) &&
    typeof defendant.fullName === "string" &&
    (nominator === undefined || (
      isRecord(nominator) &&
      typeof nominator.name === "string" &&
      typeof nominator.phone === "string" &&
      (nominator.email === undefined || typeof nominator.email === "string") &&
      Object.values(Relationship).some((relationship) => relationship === nominator.relationship)
    )) &&
    typeof value.createdBy === "string" &&
    typeof value.createdAt === "number" &&
    typeof value.updatedAt === "number" &&
    Array.isArray(value.conditions) &&
    value.conditions.every(
      (condition) => condition === ConditionCode.ResidentInCourtArea,
    ) &&
    (value.bondSignedAt === undefined || typeof value.bondSignedAt === "number")
  )
}

/** Parses the credentials returned when nominator access is issued.
 * @param value Untrusted workflow result.
 * @return The validated link token and access code.
 */
export function parseAccessReceipt(value: unknown) {
  if (
    isRecord(value) &&
    typeof value.token === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(value.token) &&
    typeof value.accessCode === "string" &&
    /^\d{6}$/.test(value.accessCode)
  ) {
    return {
      token: value.token,
      accessCode: value.accessCode,
    }
  }
  throw new Error("Invalid nominator access receipt.")
}

/** Parses the created case and its one-time credentials.
 * @param value Untrusted workflow result.
 * @return The validated case and access details.
 */
export function parseCreatedCase(value: unknown): CreatedCaseRecord {
  if (!isRecord(value) || !isCaseDocument(value.caseDocument)) {
    throw new Error("Invalid case creation receipt.")
  }
  const receipt = parseAccessReceipt(value)
  return { caseDocument: value.caseDocument, ...receipt }
}

/** Checks the registrar-only attribution attached to a nomination.
 * @param value Untrusted actor.
 * @return Whether the actor fields are valid.
 */
function isNominationActor(value: unknown): value is NominationActor {
  return isRecord(value) && typeof value.uid === "string" && typeof value.name === "string" &&
    (value.phone === undefined || typeof value.phone === "string") &&
    (value.email === undefined || typeof value.email === "string")
}

/** Checks the evidence shared by all reviewed slots.
 * @param value Untrusted checks.
 * @return Whether all required checks are present.
 */
function isSuretyChecks(value: unknown): value is SuretyChecks {
  return isRecord(value) && typeof value.found === "boolean" && typeof value.verified === "boolean" &&
    (value.addressLga === null || typeof value.addressLga === "string") &&
    typeof value.inCourtArea === "boolean" && typeof value.photoAvailable === "boolean" &&
    typeof value.checkedAt === "number"
}

/** Checks the minimized registry identity shown on a reviewed slot.
 * @param value Untrusted display details.
 * @return Whether the identity can be rendered.
 */
function isSuretyDisplay(value: unknown): value is SuretyDisplay {
  return isRecord(value) && typeof value.fullName === "string" &&
    typeof value.maskedPhone === "string" && typeof value.registeredYear === "string" &&
    (value.addressLga === null || typeof value.addressLga === "string") &&
    typeof value.street === "string" &&
    (value.fullAddress === undefined || typeof value.fullAddress === "string") &&
    (value.photoUrl === undefined || (typeof value.photoUrl === "string" && value.photoUrl.startsWith("https://")))
}

/** Checks the saved registrar decision.
 * @param value Untrusted decision.
 * @return Whether the decision details are valid.
 */
function isSuretyDecision(value: unknown): value is SuretyDecision {
  return isRecord(value) && typeof value.decidedBy === "string" && typeof value.decidedAt === "number" &&
    (value.decidedByName === undefined || typeof value.decidedByName === "string") &&
    (value.faceChecked === undefined || typeof value.faceChecked === "boolean") &&
    (value.identityMethod === undefined || value.identityMethod === "lasrra_photo" || value.identityMethod === "presented_identification") &&
    (value.photoUnavailable === undefined || typeof value.photoUnavailable === "boolean") &&
    (value.note === undefined || typeof value.note === "string") &&
    (value.explanation === undefined || typeof value.explanation === "string") &&
    (value.reason === undefined || rejectionReasons.has(value.reason))
}

/** Checks the common attribution fields on current and historical nominations.
 * @param value Untrusted nomination row.
 * @return Whether its optional attribution has the expected shape.
 */
function hasNominationAttribution(value: Record<string, unknown>): boolean {
  return (value.suretyName === undefined || typeof value.suretyName === "string") &&
    (value.nominatedBy === undefined || nominationSources.has(value.nominatedBy)) &&
    (value.nominatedAt === undefined || typeof value.nominatedAt === "number") &&
    (value.nominationActor === undefined || isNominationActor(value.nominationActor))
}

/** Validates common slot fields and the evidence required by its current state.
 * @param value Untrusted surety.
 * @return Whether the slot can be displayed and reviewed.
 */
function isSuretyDocument(value: unknown): value is SuretyDocument {
  if (!isRecord(value) ||
    typeof value.id !== "string" || typeof value.caseId !== "string" ||
    !Number.isInteger(value.slot) || typeof value.updatedAt !== "number" ||
    typeof value.canReplace !== "boolean" || typeof value.handoffRequired !== "boolean" ||
    !hasNominationAttribution(value) ||
    (value.lagId !== undefined && typeof value.lagId !== "string") ||
    (value.reference !== undefined && typeof value.reference !== "string") ||
    (value.outcome !== undefined && !outcomes.has(value.outcome)) ||
    (value.confirmedVia !== undefined && !confirmationMethods.has(value.confirmedVia)) ||
    (value.nominationCheck !== undefined && (!isRecord(value.nominationCheck) ||
      typeof value.nominationCheck.found !== "boolean")) ||
    (value.checks !== undefined && !isSuretyChecks(value.checks)) ||
    (value.display !== undefined && !isSuretyDisplay(value.display)) ||
    (value.decision !== undefined && !isSuretyDecision(value.decision)) ||
    (value.reviewBlockers !== undefined && (!Array.isArray(value.reviewBlockers) ||
      !value.reviewBlockers.every((blocker) => typeof blocker === "string"))) ||
    (value.handoff !== undefined && (!isRecord(value.handoff) || typeof value.handoff.reason !== "string" ||
      typeof value.handoff.by !== "string" || typeof value.handoff.byName !== "string" ||
      typeof value.handoff.at !== "number" ||
      (value.handoff.photoUnavailable !== undefined && typeof value.handoff.photoUnavailable !== "boolean")))) {
    return false
  }
  switch (value.status) {
    case SuretyStatus.AwaitingNomination:
    case SuretyStatus.Declined:
    case SuretyStatus.Replaced:
      return true
    case SuretyStatus.AwaitingSurety:
    case SuretyStatus.AgreementRecorded:
      return typeof value.lagId === "string" && typeof value.suretyName === "string" &&
        nominationSources.has(value.nominatedBy)
    case SuretyStatus.AwaitingReview:
    case SuretyStatus.Accepted:
    case SuretyStatus.Rejected:
    case SuretyStatus.HandedOff:
      return !!value.checks && typeof value.reference === "string" && outcomes.has(value.outcome)
    default:
      return false
  }
}

/** Validates a record of a nomination that was replaced.
 * @param value Untrusted archive entry.
 * @return Whether the preserved outcome and attribution can be displayed.
 */
function isNominationHistoryEntry(value: unknown): value is NominationHistoryEntry {
  const archivedStatus = isRecord(value) && Object.values(SuretyStatus).some((status) =>
    status !== SuretyStatus.AwaitingNomination && status !== SuretyStatus.Replaced && status === value.status,
  )
  return (
    isRecord(value) &&
    Number.isInteger(value.id) && Number.isInteger(value.slot) &&
    archivedStatus &&
    hasNominationAttribution(value) &&
    (value.decision === undefined || isSuretyDecision(value.decision)) &&
    (value.handoff === undefined || (isRecord(value.handoff) && typeof value.handoff.reason === "string" &&
      typeof value.handoff.by === "string" && typeof value.handoff.byName === "string" &&
      typeof value.handoff.at === "number" &&
      (value.handoff.photoUnavailable === undefined || typeof value.handoff.photoUnavailable === "boolean"))) &&
    (value.reason === undefined || typeof value.reason === "string") &&
    (value.rejectionReason === undefined || rejectionReasons.has(value.rejectionReason)) &&
    (value.resolvedBy === undefined || typeof value.resolvedBy === "string") &&
    (value.resolvedAt === undefined || typeof value.resolvedAt === "number") &&
    (value.removedBy === undefined || typeof value.removedBy === "string") &&
    (value.removedAt === undefined || typeof value.removedAt === "number")
  )
}

/** Verifies the registrar detail response before enabling workflow actions.
 * @param value Workflow response.
 * @return The verified case and its surety slots.
 */
export function validateCaseDetail(value: unknown) {
  if (
    !isRecord(value) ||
    !isCaseDocument(value.caseDocument) ||
    !Array.isArray(value.sureties) ||
    !value.sureties.every(isSuretyDocument) ||
    !Array.isArray(value.nominationHistory) ||
    !value.nominationHistory.every(isNominationHistoryEntry)
  ) {
    throw new Error("Invalid case detail response.")
  }
  return {
    caseDocument: value.caseDocument,
    sureties: value.sureties,
    nominationHistory: value.nominationHistory,
  }
}
