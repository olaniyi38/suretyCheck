import type { CaseDocument } from "~/types/documents"
import type { CreateCaseInput, NominatorDetailsInput, NominateSuretyInput } from "~/types/inputs"
import type {
  NominationResult,
  NominatorSession,
  SuretyIdentitySummary,
  UnlockResult,
} from "~/types/views"

export interface CreatedCaseRecord {
  caseDocument: CaseDocument
  token: string
  accessCode: string
}

/**
 * The data boundary every screen depends on.
 *
 * Supabase provides the case, nomination, and message records.
 */
export interface SuretyCheckRepository {
  listCases: () => Promise<CaseDocument[]>
  getCase: (caseId: string) => Promise<CaseDocument | null>
  createCase: (input: CreateCaseInput) => Promise<CreatedCaseRecord>
  getDemoInboxCount: () => Promise<number>
  getNominatorSession: (token: string) => Promise<NominatorSession>
  unlockNominatorCase: (token: string, code: string) => Promise<UnlockResult>
  saveNominatorDetails: (token: string, input: NominatorDetailsInput) => Promise<void>
  findSuretyIdentity: (token: string, lagId: string) => Promise<SuretyIdentitySummary | null>
  nominateSurety: (token: string, input: NominateSuretyInput) => Promise<NominationResult>
}

import { supabaseRepository } from "./supabase/repository"
export { review } from "./supabase/repository"
export const repository: SuretyCheckRepository = supabaseRepository
