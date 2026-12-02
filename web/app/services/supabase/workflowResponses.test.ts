import { describe, expect, it } from "vitest"
import { IdentityLookupKind, NominationResultKind } from "~/types/enums"
import { parseIdentityResponse, parseNominationResponse } from "./workflowResponses"

describe("workflow identity response privacy", () => {
  it("parses the limited public identity shape", () => {
    expect(parseIdentityResponse({
      kind: IdentityLookupKind.Found,
      identity: { lagId: "LAG100001", fullName: "Ada Example", maskedPhone: "••••0001" },
    })).toEqual({
      kind: "public", lagId: "LAG100001", fullName: "Ada Example", maskedPhone: "••••0001",
    })
  })

  it("parses the full registrar profile shape", () => {
    expect(parseIdentityResponse({
      kind: IdentityLookupKind.Found,
      identity: {
        lagId: "LAG100001", fullName: "Ada Example", phone: "08030000001",
        email: "ada@example.test", address: "10 Sample Road, Ikeja", photoUrl: "https://example.test/photo.jpg",
      },
    })).toEqual({
      kind: "registrar", lagId: "LAG100001", fullName: "Ada Example", phone: "08030000001",
      email: "ada@example.test", fullAddress: "10 Sample Road, Ikeja", photoUrl: "https://example.test/photo.jpg",
    })
  })

  it("rejects a public identity response containing registrar fields", () => {
    expect(() => parseIdentityResponse({
      kind: IdentityLookupKind.Found,
      identity: { lagId: "LAG100001", fullName: "Ada Example", maskedPhone: "••••0001", email: "ada@example.test" },
    })).toThrow("Invalid identity lookup response.")
  })

  it("keeps a saved nomination informational when automatic review is pending", () => {
    expect(parseNominationResponse({
      kind: NominationResultKind.Confirmed,
      info: "Nomination saved. Identity review is pending.",
    })).toEqual({
      kind: NominationResultKind.Confirmed,
      info: "Nomination saved. Identity review is pending.",
    })
  })
})
