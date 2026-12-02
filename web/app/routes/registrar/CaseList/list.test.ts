import { describe, expect, it } from "vitest"
import { StatusTone } from "~/types/enums"
import type { CaseListItemView } from "~/types/views"
import { filterRequests, requestPage } from "./list"

const requests = Array.from({ length: 21 }, (_, index) => ({
  caseId: String(index), defendantName: index === 20 ? "Ada Okafor" : "Other Defendant",
  chargeNo: `IKJ/2026/${index}`, courtLabel: "Court", acceptedCount: 0,
  suretiesRequired: 1, statusLabel: "Awaiting", statusTone: StatusTone.Neutral,
  bailGrantedAt: 0, bailGrantedLabel: "Date", createdAt: 0, createdAtLabel: "Date",
})) satisfies CaseListItemView[]

describe("request search and pagination", () => {
  it("searches all rows before pagination and ignores case and surrounding whitespace", () => {
    expect(filterRequests(requests, " ADA ")[0].caseId).toBe("20")
    expect(filterRequests(requests, "2026/2").map((item) => item.caseId)).toEqual(["2", "20"])
  })

  it("clamps invalid and out-of-range pages", () => {
    expect(requestPage(requests, "2", 20).visibleItems).toHaveLength(1)
    expect(requestPage(requests, "-1", 20).page).toBe(0)
    expect(requestPage(requests, "0x2", 20).page).toBe(0)
    expect(requestPage(requests, "2e0", 20).page).toBe(0)
    expect(requestPage(requests, "100", 20).page).toBe(1)
    expect(requestPage([], "2", 20).visibleItems).toEqual([])
  })
})
