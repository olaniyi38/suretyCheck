import { useState, type FormEvent } from "react"
import Button from "~/components/Button"
import Modal from "~/components/Modal"
import { DialogTitle } from "~/shadcn/ui/dialog"
import { RejectReason } from "~/types/enums"
import styles from "./styles.module.css"

export enum ReviewAction {
  Consent = "consent",
  Accept = "accept",
  Reject = "reject",
  Handoff = "handoff",
}

export const REJECTION_LABELS: Record<RejectReason, string> = {
  [RejectReason.FaceMismatch]: "Face doesn’t match",
  [RejectReason.DeclinedAtCounter]: "Declined at the counter",
  [RejectReason.Other]: "Other",
}

const TITLES: Record<ReviewAction, string> = {
  [ReviewAction.Consent]: "Confirm in person",
  [ReviewAction.Accept]: "Accept surety",
  [ReviewAction.Reject]: "Reject surety",
  [ReviewAction.Handoff]: "Hand off to the court’s existing process",
}

export interface DecisionValues {
  checked: boolean
  note: string
  reason?: RejectReason
}

interface Props {
  action: ReviewAction
  photoUnavailable?: boolean
  onDismiss: () => void
  onSubmit: (values: DecisionValues) => Promise<void>
}

const rejectionReasons = Object.values(RejectReason)

export default function DecisionDialog({ action, photoUnavailable, onDismiss, onSubmit }: Props) {
  const [checked, setChecked] = useState(false)
  const [note, setNote] = useState("")
  const [reason, setReason] = useState<RejectReason>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const isAccept = action === ReviewAction.Accept
  const isConsent = action === ReviewAction.Consent
  const isReject = action === ReviewAction.Reject
  const needsNote =
    isAccept || action === ReviewAction.Handoff || reason === RejectReason.Other
  const canSubmit =
    (!(isAccept || isConsent) || checked) &&
    (!isReject || !!reason) &&
    (!needsNote || !!note.trim())
  const title = TITLES[action]
  const faceCheckLabel = photoUnavailable
    ? "I checked the person’s face against their identification at the counter."
    : "I compared the person’s face with the LASRRA photo at the counter."

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || !canSubmit) return
    setBusy(true)
    setError("")
    onSubmit({ checked, note: note.trim(), reason })
      .catch((err: unknown) =>
        setError(
          err instanceof Error ? err.message : "Could not update this surety.",
        ),
      )
      .finally(() => setBusy(false))
  }

  return (
    <Modal
      open
      onDismiss={() => {
        if (!busy) onDismiss()
      }}
      contentClassName={styles.dialog}
    >
      <DialogTitle>{title}</DialogTitle>
      <form className={styles.dialogForm} onSubmit={handleSubmit}>
        {(isAccept || isConsent) && (
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => setChecked(event.target.checked)}
            />
            {isAccept
              ? faceCheckLabel
              : "I confirm this person is present and agreed to stand as surety."}
          </label>
        )}
        {isReject && (
          <label>
            Rejection reason
            <select
              value={reason ?? ""}
              onChange={(event) => {
                const selectedReason = event.currentTarget.value
                setReason(rejectionReasons.find((option) => option === selectedReason))
              }}
            >
              <option value="">Choose a reason</option>
              {Object.entries(REJECTION_LABELS).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {needsNote && (
          <label>
            {isAccept
              ? "Physical verification note"
              : action === ReviewAction.Handoff
                ? "Handoff reason"
                : "Explanation"}
            <textarea
              required
              value={note}
              maxLength={1000}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className={styles.actions}>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onDismiss}
          >
            Cancel
          </Button>
          <Button type="submit" variant="brand" disabled={busy || !canSubmit}>
            {title}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
