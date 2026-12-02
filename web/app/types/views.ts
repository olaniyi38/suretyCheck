import type {
  NominatorSessionKind,
  NominationResultKind,
  SlotAction,
  SlotUiState,
  StatusTone,
  UnlockResultKind,
} from "./enums"

export interface CaseListItemView {
  caseId: string
  chargeNo: string
  defendantName: string
  courtLabel: string
  acceptedCount: number
  suretiesRequired: number
  statusLabel: string
  statusTone: StatusTone
  bailGrantedLabel: string
}

export interface CaseSummaryView {
  caseId: string
  courtLabel: string
  defendantName: string
  chargeNo: string
  bondAmountLabel: string
  suretiesRequired: number
  bailTerms: string
}

export interface CreatedCaseView {
  caseId: string
  courtLabel: string
  defendantName: string
  chargeNo: string
  bondAmountLabel: string
  suretiesRequired: number
  nominatorLink: string
  accessCode: string
}

export interface NominatorSlotView {
  slot: number
  state: SlotUiState
  statusLabel: string
  tone: StatusTone
  note: string
  action: SlotAction
}

export interface NominatorCaseView {
  caseId: string
  summary: CaseSummaryView
  slots: NominatorSlotView[]
}

export type NominatorSession =
  | {
      kind: NominatorSessionKind.Invalid
    }
  | {
      kind: NominatorSessionKind.Locked
      attemptsLeft: number
    }
  | {
      kind: NominatorSessionKind.CodeRequired
      attemptsLeft: number
    }
  | {
      kind: NominatorSessionKind.Closed
    }
  | {
      kind: NominatorSessionKind.Unlocked
      caseView: NominatorCaseView
    }

export interface UnlockResult {
  kind: UnlockResultKind
  attemptsLeft: number
}

export interface NominationResult {
  kind: NominationResultKind
  message?: string
}

export interface SuretyIdentitySummary {
  lagId: string
  fullName: string
  maskedPhone: string
}

export interface RegistrarSession {
  email: string
  name: string
  role: string
}

export interface CaseListPageData {
  items: CaseListItemView[]
  count: number
}
