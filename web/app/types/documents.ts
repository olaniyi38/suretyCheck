import type {
  CaseStatus,
  ConditionCode,
  ConfirmedVia,
  CourtId,
  DemoChannel,
  DemoMessageKind,
  NominatorSource,
  Outcome,
  Relationship,
  RejectReason,
  SlotUiState,
  SuretyStatus,
} from "./enums"

/** A stored reference to a Local Government Area, kept with its code. */
export interface LgaRef {
  code: string
  name: string
}

export interface CaseDefendant {
  fullName: string
  custodyFacility?: string
}

export interface CaseNominator {
  name: string
  relationship: Relationship
  phone: string
  email?: string
}

/** The case record exposed to registrars. */
export interface CaseDocument {
  id: string
  court: CourtId
  chargeNo: string
  offence?: string
  bailGrantedAt: number
  bondAmountNaira: number
  suretiesRequired: number
  conditions: ConditionCode[]
  courtAreaLgas: LgaRef[]
  defendant: CaseDefendant
  nominator?: CaseNominator
  status: CaseStatus
  acceptedCount: number
  createdBy: string
  createdAt: number
  updatedAt: number
  bondSignedAt?: number
}

export interface SuretyChecks {
  found: boolean
  verified: boolean
  addressLga: string | null
  inCourtArea: boolean
  photoAvailable: boolean
  checkedAt: number
}

export interface SuretyDisplay {
  fullName: string
  maskedPhone: string
  registeredYear: string
  addressLga: string | null
  street: string
  fullAddress?: string
  photoUrl?: string
}

export interface SuretyDecision {
  decidedByName?: string
  faceChecked?: boolean
  identityMethod?: "lasrra_photo" | "presented_identification"
  photoUnavailable?: boolean
  note?: string
  explanation?: string
  reason?: RejectReason
  decidedBy: string
  decidedAt: number
}

export interface NominationActor {
  uid: string
  name: string
  phone?: string
  email?: string
}

/** The surety record exposed to registrars. */
interface SuretySlot {
  id: string
  caseId: string
  slot: number
  nominatedAt?: number
  nominatedBy?: NominatorSource
  confirmedVia?: ConfirmedVia
  lagId?: string
  nominationActor?: NominationActor
  suretyName?: string
  nominationCheck?: { found: boolean }
  checks?: SuretyChecks
  outcome?: Outcome
  display?: SuretyDisplay
  reviewBlockers?: string[]
  canReplace: boolean
  handoffRequired: boolean
  handoff?: { reason: string; by: string; byName: string; at: number; photoUnavailable?: boolean }
  decision?: SuretyDecision
  reference?: string
  updatedAt: number
}

type ReviewedStatus = SuretyStatus.AwaitingReview | SuretyStatus.Accepted |
  SuretyStatus.Rejected | SuretyStatus.HandedOff

export type SuretyDocument = SuretySlot & (
  | { status: SuretyStatus.AwaitingNomination | SuretyStatus.Declined | SuretyStatus.Replaced }
  | { status: SuretyStatus.AwaitingSurety | SuretyStatus.AgreementRecorded; lagId: string; suretyName: string; nominatedBy: NominatorSource }
  | { status: ReviewedStatus; checks: SuretyChecks; reference: string; outcome: Outcome }
)

export interface NominationHistoryEntry {
  id: number
  slot: number
  status: Exclude<SuretyStatus, SuretyStatus.AwaitingNomination | SuretyStatus.Replaced>
  suretyName?: string
  nominatedBy?: NominatorSource
  nominationActor?: NominationActor
  nominatedAt?: number
  resolvedAt?: number
  resolvedBy?: string
  reason?: string
  rejectionReason?: RejectReason
  decision?: SuretyDecision
  removedBy?: string
  removedAt?: number
  handoff?: { reason: string; by: string; byName: string; at: number; photoUnavailable?: boolean }
}

export interface NominatorStatusSlot {
  slot: number
  state: SlotUiState
  canReplace: boolean
  suretyName?: string
  reason?: string
}

/** The only case-shaped document a nominator may read. */
export interface NominatorStatusDocument {
  caseId: string
  nominatorRequired?: boolean
  caseStatus: CaseStatus
  acceptedCount: number
  suretiesRequired: number
  slots: NominatorStatusSlot[]
  updatedAt: number
}

export interface DemoInboxMessage {
  id: string
  channel: DemoChannel
  toMasked: string
  body: string
  path?: string
  kind: DemoMessageKind
  caseId: string
  suretyId?: string
  createdAt: number
}

export interface BondspersonDocument {
  lagId: string
  name: string
  registeredAt: number
}
