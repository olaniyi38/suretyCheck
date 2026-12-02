import type { CourtId, CreateCaseField } from "./enums"
import type { CaseDefendant, CaseNominator, LgaRef } from "./documents"

export interface CreateCaseInput {
  court: CourtId
  courtAreaLgas: LgaRef[]
  chargeNo: string
  bailGrantedAt: number
  bondAmountNaira: number
  suretiesRequired: number
  defendant: CaseDefendant
  nominator?: CaseNominator
}

export interface NominateSuretyInput {
  slot: number
  replace?: boolean
  lagId: string
}

export type NominatorDetailsInput = CaseNominator

export interface SuretyContact {
  name: string
  phone: string
  email: string
}

/** Raw string values held by the new-request form. */
export interface CreateCaseFormValues {
  court: string
  courtAreaLgas: string
  chargeNo: string
  bailGrantedAt: string
  bondAmountNaira: string
  suretiesRequired: string
  defendantName: string
  custodyFacility: string
  nominatorName: string
  nominatorRelationship: string
  nominatorPhone: string
  nominatorEmail: string
}

export type CreateCaseFieldErrors = Partial<Record<CreateCaseField, string>>
