export enum PhotoState {
  Loading,
  Loaded,
  Failed,
}

export interface PhotoReview {
  canAccept: boolean
  photoFailed: boolean
  photoKey: string
}

/** Rechecks the evidence that was visible when the registrar opened acceptance.
 * @param opened The review reference, photo URL and availability captured by the dialog.
 * @param current The current evidence in the review card.
 * @return A message for the registrar when the dialog cannot be submitted.
 */
export function acceptanceError(
  opened: { photoKey: string; photoUnavailable: boolean },
  current: PhotoReview,
): Error | undefined {
  if (opened.photoKey !== current.photoKey || opened.photoUnavailable !== current.photoFailed) {
    return new Error("The LASRRA evidence has changed. Close this dialog and review it again.")
  }
  if (!current.canAccept) {
    return new Error("This nomination is no longer available for acceptance. Close this dialog to review its status.")
  }
}
