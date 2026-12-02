import { describe, expect, it } from "vitest"
import { acceptanceError } from "./photoReview"

describe("accepting a surety with LASRRA photo evidence", () => {
  const ready = { canAccept: true, photoFailed: false, photoKey: "review-1:photo" }
  const opened = { photoKey: ready.photoKey, photoUnavailable: false }

  it("permits submission while the same evidence remains available", () => {
    expect(acceptanceError(opened, ready)).toBeUndefined()
  })

  it("requires a new declaration if the photo fails or the review changes", () => {
    expect(acceptanceError(opened, { ...ready, photoFailed: true }))
      .toEqual(expect.objectContaining({ message: expect.stringContaining("has changed") }))
    expect(acceptanceError(opened, { ...ready, photoKey: "review-2:photo" }))
      .toEqual(expect.objectContaining({ message: expect.stringContaining("has changed") }))
  })

  it("permits a demo fallback check when no other review blocker remains", () => {
    const fallback = { ...opened, photoUnavailable: true }
    expect(acceptanceError(fallback, { ...ready, photoFailed: true })).toBeUndefined()
    expect(acceptanceError(fallback, { ...ready, photoFailed: true, canAccept: false }))
      .toEqual(expect.objectContaining({ message: expect.stringContaining("no longer available") }))
  })
})
