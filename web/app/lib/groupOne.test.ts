import { describe, expect, it } from "vitest"
import { formatBailDate, formatLagosDateTime } from "./format"
import { parseBondAmount } from "./validation"

describe("bond amount validation", () => {
  it("accepts positive whole naira within the safe integer range", () => {
    expect(parseBondAmount("500000")).toBe(500000)
    expect(parseBondAmount("0001")).toBe(1)
  })

  it("rejects invalid, formatted and unsafe amounts", () => {
    for (const value of ["", "0", "500,000", "₦500000", "1.5", "-1", " 1", "9007199254740992"]) {
      expect(parseBondAmount(value)).toBeNull()
    }
  })
})

describe("registrar date formatting", () => {
  it("shows the Lagos time and includes the year for older events", () => {
    const expected = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", year: "numeric" }).format(Date.now())
    const timestamp = Date.parse(`${expected}-08-17T09:00:00Z`)
    const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "short" }).format(timestamp)
    expect(formatLagosDateTime(timestamp)).toBe(`${weekday}, 17 Aug · 10:00 AM`)
    expect(formatLagosDateTime(Date.parse(`${expected}-08-17T08:00:00Z`))).toBe(`${weekday}, 17 Aug · 9:00 AM`)
    expect(formatLagosDateTime(Date.parse("2000-01-01T09:00:00Z"))).toContain("2000")
  })

  it("shows a calendar date without a time", () => {
    expect(formatBailDate(new Date(2026, 7, 17, 12).getTime())).toBe("17 Aug 2026")
  })
})
