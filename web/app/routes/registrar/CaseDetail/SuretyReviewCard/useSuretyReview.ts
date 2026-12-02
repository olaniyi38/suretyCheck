import { useCallback, useState } from "react"
import { review } from "~/services/repository"
import type { SuretyDocument } from "~/types/documents"
import { ReviewDecision } from "~/types/enums"
import { ReviewAction, type DecisionValues } from "../DecisionDialog"
import { acceptanceError, type PhotoReview } from "./photoReview"

interface ReviewDialogState {
  action: ReviewAction
  reference?: string
  updatedAt?: number
  photoUnavailable: boolean
  photoKey: string
}

/** Runs the action against the nomination that opened the dialog.
 * @param caseId The case being reviewed.
 * @param slot The surety slot being reviewed.
 * @param dialog The action and captured nomination details.
 * @param values Validated form values.
 * @return The mutation result.
 */
function submitReview(
  caseId: string,
  slot: number,
  dialog: ReviewDialogState,
  values: DecisionValues,
) {
  const { reference, updatedAt, photoUnavailable } = dialog
  switch (dialog.action) {
    case ReviewAction.Consent:
      return review.confirmInPerson(caseId, slot, updatedAt)
    case ReviewAction.Handoff:
      return review.handoffSurety({
        caseId,
        slot,
        reference,
        photoUnavailable,
        reason: values.note,
      })
    case ReviewAction.Accept:
      return review.decideSurety({
        caseId,
        slot,
        reference,
        decision: ReviewDecision.Accept,
        faceChecked: values.checked,
        note: values.note,
        photoUnavailable,
      })
    case ReviewAction.Reject:
      if (!values.reason) {
        return Promise.reject(new Error("Choose a rejection reason."))
      }
      return review.decideSurety({
        caseId,
        slot,
        reference,
        decision: ReviewDecision.Reject,
        reason: values.reason,
        explanation: values.note,
      })
  }
}

/** Manages the registrar's review dialog and refreshes the case after a change.
 * @param caseId The case being reviewed.
 * @param slot The surety slot being reviewed.
 * @param surety The latest record for this slot.
 * @param photoReview Whether the current photo can support acceptance.
 * @param onChanged Callback to reload the case.
 * @return The dialog action and its event handlers.
 */
export function useSuretyReview(
  caseId: string,
  slot: number,
  surety: SuretyDocument | undefined,
  { canAccept, photoFailed, photoKey }: PhotoReview,
  onChanged: () => void,
) {
  const [dialog, setDialog] = useState<ReviewDialogState>()
  const reference = surety?.reference
  const updatedAt = surety?.updatedAt

  const openReview = useCallback(
    (action: ReviewAction) => {
      if (action === ReviewAction.Accept && !canAccept) return
      setDialog({ action, reference, updatedAt, photoKey, photoUnavailable: photoFailed })
    },
    [reference, updatedAt, photoKey, photoFailed, canAccept],
  )

  const dismissReview = useCallback(() => setDialog(undefined), [])

  const handleDecision = useCallback(
    (values: DecisionValues) => {
      if (!dialog) {
        return Promise.resolve()
      }
      if (dialog.action === ReviewAction.Accept) {
        const error = acceptanceError(dialog, { canAccept, photoFailed, photoKey })
        if (error) return Promise.reject(error)
      }
      const operation = submitReview(caseId, slot, dialog, values)
      return operation.then(() => {
        dismissReview()
        onChanged()
      }, (error: unknown) => {
        if (dialog.action === ReviewAction.Consent) {
          dismissReview()
          onChanged()
        }
        throw error
      })
    },
    [caseId, slot, dialog, dismissReview, onChanged, canAccept, photoFailed, photoKey],
  )

  return { action: dialog?.action, photoUnavailable: dialog?.photoUnavailable, openReview, dismissReview, handleDecision }
}
