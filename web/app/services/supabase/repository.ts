import { toNominatorSlot } from "~/lib/caseViews"
import { formatNaira } from "~/lib/format"
import { getBailTerms, getCourtLabel } from "~/lib/status"
import { call } from "~/lib/supabase"
import type {
  CaseDocument,
  DemoInboxMessage,
} from "~/types/documents"
import {
  NominationResultKind,
  NominatorSessionKind,
  type RejectReason,
  type ReviewDecision,
  UnlockResultKind,
} from "~/types/enums"
import type { SuretyCheckRepository } from "../repository"
import {
  parseAccessReceipt,
  parseCreatedCase,
  parseIdentityResponse,
  parseNominationResponse,
  parseNominatorDetailsResponse,
  parseUnlockResponse,
  validateCaseDetail,
} from "./workflowResponses"

interface SlotInput {
  caseId: string
  slot: number
}

interface NominationInput extends SlotInput {
  lagId: string
  nominator?: { name: string; phone?: string; email?: string }
}

type DecisionInput = SlotInput & { reference: string } & (
    | { decision: ReviewDecision.Accept; faceChecked: boolean; note: string; photoUnavailable?: boolean }
    | {
        decision: ReviewDecision.Reject
        reason: RejectReason
        explanation: string
      }
  )

interface HandoffInput extends SlotInput {
  reason: string
  photoUnavailable?: boolean
  reference: string
}

/** Requests and validates the nominator's current access state.
 * @param token The nominator link token.
 * @param code An optional access-code attempt.
 * @return The server's unlock state.
 */
function unlock(token: string, code = "") {
  return call<unknown>("unlockCase", { token, code }, true).then(
    parseUnlockResponse,
  )
}

/** Resolves the case ID granted to the current public session.
 * @param token The nominator link token.
 * @return The case ID, or a rejected promise if access has ended.
 */
function unlockedCaseId(token: string) {
  return unlock(token).then((result) => {
    if (result.kind !== UnlockResultKind.Unlocked) {
      throw new Error("Case is not unlocked.")
    }
    return result.caseId
  })
}

/** Looks up the identity preview using the chosen workflow session.
 * @param caseId The authorized case.
 * @param lagId The identity number to look up.
 * @param publicContext Whether the caller has a public session.
 * @return The matched preview or null.
 */
function findIdentity(caseId: string, lagId: string, publicContext = false) {
  return call<unknown>(
    "findSuretyIdentity",
    { caseId, lagId },
    publicContext,
  ).then(parseIdentityResponse)
}

/** Submits a nomination to the appropriate workflow operation.
 * @param input The candidate and slot.
 * @param replace Whether the candidate replaces a prior nomination.
 * @param publicContext Whether the caller has a public session.
 * @return The validated nomination outcome.
 */
function nominate(
  input: NominationInput,
  replace: boolean,
  publicContext = false,
) {
  const operation = replace ? "replaceSurety" : "nominateSurety"
  return call<unknown>(operation, input, publicContext).then(
    parseNominationResponse,
  )
}

export const review = {
  getCaseDetail: (caseId: string) =>
    call<unknown>("getCaseDetail", { caseId }).then(validateCaseDetail),
  reissueAccess: (caseId: string) =>
    call<unknown>("resendAccess", { caseId }).then(parseAccessReceipt),
  removeNominator: (input: { caseId: string; expectedCaseUpdatedAt: number; expectedPublicNominations: { slot: number; updatedAt: number }[] }) =>
    call<unknown>("removeNominator", input).then(parseAccessReceipt),
  listInbox: (page: number) =>
    call<{ messages: DemoInboxMessage[]; hasNext: boolean }>("listInbox", { page }),
  findSuretyIdentity: (caseId: string, lagId: string) =>
    findIdentity(caseId, lagId),
  nominateSurety: (input: NominationInput, replace: boolean) =>
    nominate(input, replace),
  confirmInPerson: (caseId: string, slot: number, updatedAt?: number) =>
    call<unknown>("confirmInPerson", {
      caseId,
      slot,
      suretyPresentAndAgreed: true,
      updatedAt,
    }),
  retrySuretyReview: (caseId: string, slot: number) =>
    call<unknown>("retrySuretyReview", { caseId, slot }),
  decideSurety: (input: DecisionInput) => call<unknown>("decideSurety", input),
  handoffSurety: (input: HandoffInput) => call<unknown>("handoffSurety", input),
  removeSurety: (input: SlotInput & { updatedAt: number; reason: string }) =>
    call<unknown>("removeSurety", input),
  markBondSigned: (caseId: string) =>
    call<unknown>("markBondSigned", { caseId }),

}

export const supabaseRepository: SuretyCheckRepository = {
  listCases: () => call<CaseDocument[]>("listCases"),
  getCase: (caseId) =>
    review.getCaseDetail(caseId).then(({ caseDocument }) => caseDocument),
  createCase: (input) =>
    call<unknown>("createCase", input).then(parseCreatedCase),
  getDemoInboxCount: () => call<number>("getDemoInboxCount"),
  getNominatorSession(token) {
    return unlock(token).then(
      (result) => {
        switch (result.kind) {
          case UnlockResultKind.Locked:
            return {
              kind: NominatorSessionKind.Locked,
              attemptsLeft: result.attemptsLeft,
            }
          case UnlockResultKind.Closed:
            return { kind: NominatorSessionKind.Closed }
          case UnlockResultKind.CodeRequired:
          case UnlockResultKind.WrongCode:
            return {
              kind: NominatorSessionKind.CodeRequired,
              attemptsLeft: result.attemptsLeft,
            }
          case UnlockResultKind.Unlocked: {
            const { caseId, summary, slots } = result
            return {
              kind: NominatorSessionKind.Unlocked,
              caseView: {
                caseId,
                nominatorRequired: result.nominatorRequired,
                summary: {
                  caseId,
                  courtLabel: getCourtLabel(summary.court),
                  defendantName: summary.defendantName,
                  chargeNo: summary.chargeNo,
                  bondAmountLabel: formatNaira(summary.bondAmountNaira),
                  suretiesRequired: summary.suretiesRequired,
                  bailTerms: getBailTerms(
                    summary.suretiesRequired,
                    summary.courtAreaLgas,
                  ),
                },
                slots: slots.map(toNominatorSlot),
              },
            }
          }
        }
      },
      (error: unknown) => {
        if (
          error instanceof Error &&
          "code" in error &&
          error.code === "not-found"
        ) {
          return { kind: NominatorSessionKind.Invalid }
        }
        throw error
      },
    )
  },
  unlockNominatorCase(token, code) {
    return unlock(token, code).then((result) => ({
      kind: result.kind,
      attemptsLeft: "attemptsLeft" in result ? result.attemptsLeft : 0,
    }))
  },
  saveNominatorDetails(token, input) {
    return unlockedCaseId(token).then((caseId) =>
      call<unknown>("saveNominatorDetails", { caseId, nominator: input }, true)
        .then(parseNominatorDetailsResponse)
        .then(() => undefined),
    )
  },
  findSuretyIdentity: (token, lagId) =>
    unlockedCaseId(token).then((caseId) => findIdentity(caseId, lagId, true)),
  nominateSurety(token, input) {
    return unlockedCaseId(token).then((caseId) => {
      const { slot, lagId, replace = false } = input
      return nominate(
        { caseId, slot, lagId },
        replace,
        true,
      ).catch((error: unknown) => ({
        kind: NominationResultKind.Failed,
        message:
          error instanceof Error
            ? error.message
            : "Could not nominate. Try again.",
      }))
    })
  },
}
