import { beforeEach, describe, expect, it, vi } from "vitest"
import { NominatorSessionKind } from "~/types/enums"
import { repository } from "~/services/repository"
import { nominatorLoader } from "./action"

vi.mock("~/services/repository", () => ({ repository: { getNominatorSession: vi.fn() } }))

const getSession = vi.mocked(repository.getNominatorSession)

describe("nominator loader recovery", () => {
  beforeEach(() => getSession.mockReset())

  it.each([
    { kind: NominatorSessionKind.Invalid },
    { kind: NominatorSessionKind.Closed },
    { kind: NominatorSessionKind.Locked, attemptsLeft: 0 },
  ])("preserves the existing terminal session state: %j", async (session) => {
    getSession.mockResolvedValueOnce(session as never)
    await expect(nominatorLoader({ params: { token: "token" } } as never)).resolves.toEqual({ session })
  })

  it("returns a retry state for a temporary loader failure", async () => {
    getSession.mockRejectedValueOnce(Object.assign(new Error("network unavailable"), { code: "unavailable" }))
    await expect(nominatorLoader({ params: { token: "token" } } as never)).resolves.toEqual({
      loadError: "We couldn’t load this surety request. Try again.",
    })
  })

  it("maps a missing link to the established expired-link state", async () => {
    getSession.mockRejectedValueOnce(Object.assign(new Error("expired"), { code: "not-found" }))
    await expect(nominatorLoader({ params: { token: "token" } } as never)).resolves.toEqual({
      session: { kind: NominatorSessionKind.Invalid },
    })
  })
})
