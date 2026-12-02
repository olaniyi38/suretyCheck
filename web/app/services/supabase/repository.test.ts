import { beforeEach, describe, expect, it, vi } from "vitest"
import { call } from "~/lib/supabase"
import {
  CaseStatus,
  ConditionCode,
  CourtId,
  NominatorSessionKind,
  NominatorSource,
  Outcome,
  Relationship,
  SuretyStatus,
  UnlockResultKind,
} from "~/types/enums"
import { review, supabaseRepository } from "./repository"

vi.mock("~/lib/supabase", () => ({ call: vi.fn() }))

const callWorkflow = vi.mocked(call)

const caseInput = {
  court: CourtId.Ikeja,
  chargeNo: "SC-TEST",
  courtAreaLgas: [{ code: "ikeja", name: "Ikeja" }],
  defendant: { fullName: "Test Case" },
  nominator: {
    name: "Test Contact",
    relationship: Relationship.Parent,
    phone: "08030000000",
  },
  bailGrantedAt: 1,
  bondAmountNaira: 1000,
  suretiesRequired: 1,
}
const caseDocument = {
  ...caseInput,
  id: "case-1",
  status: CaseStatus.AwaitingSureties,
  acceptedCount: 0,
  conditions: [ConditionCode.ResidentInCourtArea],
  createdBy: "registrar-1",
  createdAt: 2,
  updatedAt: 2,
}

describe("Supabase workflow repository", () => {
  beforeEach(() => callWorkflow.mockReset())
  it("returns the creation receipt without requesting case details", async () => {
    const receipt = {
      caseDocument,
      token: "a".repeat(43),
      accessCode: "000042",
    }
    callWorkflow.mockResolvedValueOnce({ caseId: caseDocument.id, ...receipt })

    await expect(supabaseRepository.createCase(caseInput)).resolves.toEqual(receipt)
    expect(callWorkflow).toHaveBeenCalledExactlyOnceWith("createCase", caseInput)
  })

  it("accepts empty, pending and reviewed slots without declared details", async () => {
    const empty = {
      id: "slot-1", caseId: caseDocument.id, slot: 1, updatedAt: 2,
      canReplace: false, handoffRequired: false, status: SuretyStatus.AwaitingNomination,
    }
    const pending = {
      ...empty, status: SuretyStatus.AwaitingSurety, lagId: "LAG100001",
      suretyName: "Test Surety", nominatedBy: NominatorSource.Registrar,
    }
    const reviewed = {
      ...pending, status: SuretyStatus.AwaitingReview, reference: "review-1",
      outcome: Outcome.CheckNeeded, handoffRequired: true,
      checks: {
        found: true, verified: true, addressLga: null,
        inCourtArea: false, photoAvailable: false, checkedAt: 3,
      },
    }
    for (const surety of [empty, pending, reviewed, { ...empty, status: SuretyStatus.Declined }]) {
      const response = { caseDocument, sureties: [surety], nominationHistory: [] }
      callWorkflow.mockResolvedValueOnce(response)
      await expect(review.getCaseDetail(caseDocument.id)).resolves.toEqual(response)
    }
    callWorkflow.mockResolvedValueOnce({
      caseDocument, sureties: [{ ...reviewed, checks: undefined }], nominationHistory: [],
    })
    await expect(review.getCaseDetail(caseDocument.id)).rejects.toThrow("Invalid case detail response.")
  })

  it("accepts legacy case documents without a nominator and rejects malformed nominator values", async () => {
    const legacyCase = { ...caseDocument, nominator: undefined }
    callWorkflow.mockResolvedValueOnce({ caseDocument: legacyCase, sureties: [], nominationHistory: [] })
    await expect(review.getCaseDetail(caseDocument.id)).resolves.toMatchObject({ caseDocument: legacyCase })

    callWorkflow.mockResolvedValueOnce({
      caseDocument: { ...legacyCase, nominator: { name: "Incomplete" } },
      sureties: [], nominationHistory: [],
    })
    await expect(review.getCaseDetail(caseDocument.id)).rejects.toThrow("Invalid case detail response.")
  })

  it("parses a first-unlock response with missing nominator details and public surety names", async () => {
    callWorkflow.mockResolvedValueOnce({
      kind: UnlockResultKind.Unlocked,
      caseId: caseDocument.id,
      nominatorRequired: true,
      summary: {
        court: CourtId.Ikeja,
        chargeNo: caseDocument.chargeNo,
        defendantName: caseDocument.defendant.fullName,
        bondAmountNaira: caseDocument.bondAmountNaira,
        suretiesRequired: 1,
        courtAreaLgas: caseDocument.courtAreaLgas,
      },
      projection: {
        slots: [{ slot: 1, state: "awaiting_surety", canReplace: false, suretyName: "A Surety" }],
      },
    })

    await expect(supabaseRepository.getNominatorSession("token")).resolves.toMatchObject({
      kind: NominatorSessionKind.Unlocked,
      caseView: {
        nominatorRequired: true,
        slots: [{ suretyName: "A Surety" }],
      },
    })
  })

  it("uses separate operations for the badge count and paged inbox", async () => {
    const page = { messages: [], hasNext: false }
    callWorkflow.mockResolvedValueOnce(21).mockResolvedValueOnce(page)

    await expect(supabaseRepository.getDemoInboxCount()).resolves.toBe(21)
    await expect(review.listInbox(2)).resolves.toEqual(page)
    expect(callWorkflow.mock.calls).toEqual([["getDemoInboxCount"], ["listInbox", { page: 2 }]])
  })

  it("reissues access and validates the returned one-time credentials", async () => {
    const receipt = { token: "b".repeat(43), accessCode: "000048" }
    callWorkflow.mockResolvedValueOnce(receipt).mockResolvedValueOnce({ ...receipt, accessCode: "wrong" })

    await expect(review.reissueAccess(caseDocument.id)).resolves.toEqual(receipt)
    expect(callWorkflow).toHaveBeenCalledWith("resendAccess", { caseId: caseDocument.id })
    await expect(review.reissueAccess(caseDocument.id)).rejects.toThrow("Invalid nominator access receipt.")
  })

  it("keeps a case closed between opening the link and submitting the code", async () => {
    callWorkflow.mockResolvedValue({ kind: UnlockResultKind.Closed })

    await expect(
      supabaseRepository.unlockNominatorCase("token", "123456"),
    ).resolves.toMatchObject({
      kind: UnlockResultKind.Closed,
    })
    await expect(
      supabaseRepository.getNominatorSession("token"),
    ).resolves.toEqual({
      kind: NominatorSessionKind.Closed,
    })
  })

  it("rejects unsupported states and incomplete unlocked responses", async () => {
    callWorkflow.mockResolvedValueOnce({ kind: "unknown" })
    callWorkflow.mockResolvedValueOnce({
      kind: UnlockResultKind.Unlocked,
      caseId: "case-1",
    })

    await expect(
      supabaseRepository.getNominatorSession("token"),
    ).rejects.toThrow("Invalid unlock response.")
    await expect(
      supabaseRepository.unlockNominatorCase("token", "123456"),
    ).rejects.toThrow("Invalid unlock response.")
  })
})
