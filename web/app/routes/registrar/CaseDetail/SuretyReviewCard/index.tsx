import { useCallback, useEffect, useRef, useState } from "react"
import Spinner from "~/components/Spinner"
import Button from "~/components/Button"
import Modal from "~/components/Modal"
import { DialogDescription, DialogTitle } from "~/shadcn/ui/dialog"
import StatusPill from "~/components/StatusPill"
import { review } from "~/services/repository"
import { formatLagosDateTime, IS_DEMO_MODE } from "~/lib/format"
import type { SuretyDocument } from "~/types/documents"
import { NominatorSource, StatusTone, SuretyStatus } from "~/types/enums"
import DecisionDialog, {
  REJECTION_LABELS,
  ReviewAction,
} from "../DecisionDialog"
import styles from "../styles.module.css"
import Evidence from "./Evidence"
import { useSuretyReview } from "./useSuretyReview"
import { PhotoState } from "./photoReview"

interface Props {
  caseId: string
  slot: number
  surety?: SuretyDocument
  closed: boolean
  onChanged: () => void | Promise<void>
  onNominate: () => void
  nominationOpen: boolean
}

const STATUS_LABELS: Record<SuretyStatus, string> = {
  [SuretyStatus.AwaitingNomination]: "Awaiting nomination",
  [SuretyStatus.AwaitingSurety]: "Awaiting registry visit",
  [SuretyStatus.AgreementRecorded]: "Identity check pending",
  [SuretyStatus.AwaitingReview]: "Awaiting face check",
  [SuretyStatus.Accepted]: "Accepted",
  [SuretyStatus.Rejected]: "Rejected",
  [SuretyStatus.Declined]: "Declined",
  [SuretyStatus.HandedOff]: "Handed off",
  [SuretyStatus.Replaced]: "Replaced",
}

const STATUS_TONES: Partial<Record<SuretyStatus, StatusTone>> = {
  [SuretyStatus.Accepted]: StatusTone.Success,
  [SuretyStatus.AwaitingSurety]: StatusTone.Brand,
  [SuretyStatus.AwaitingReview]: StatusTone.Attention,
}

export default function SuretyReviewCard({
  caseId,
  slot,
  surety,
  closed,
  onChanged,
  onNominate,
  nominationOpen,
}: Props) {
  const [retryError, setRetryError] = useState("")
  const [retrying, setRetrying] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<{ updatedAt: number; suretyName?: string; status: SuretyStatus }>()
  const [removeReason, setRemoveReason] = useState("")
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState("")
  const [removeStale, setRemoveStale] = useState(false)
  const autoRetryKey = useRef("")
  const [photo, setPhoto] = useState<{ key: string; state: PhotoState }>()
  const { display, decision, nominationActor } = surety ?? {}
  const photoUrl = display?.photoUrl
  const photoKey = JSON.stringify([surety?.reference, photoUrl])
  const photoState = photo?.key === photoKey ? photo.state : PhotoState.Loading
  const status = surety?.status ?? SuretyStatus.AwaitingNomination
  const awaitingReview = status === SuretyStatus.AwaitingReview
  const canReview = !closed && awaitingReview
  const photoFailed = photoState === PhotoState.Failed || (canReview && !photoUrl)
  const demoPhotoFallback = IS_DEMO_MODE && !!photoUrl && photoState === PhotoState.Failed
  const needsHandoff = awaitingReview && (surety?.handoffRequired === true || (photoFailed && !demoPhotoFallback))
  const canAccept = canReview && !needsHandoff && (photoState === PhotoState.Loaded || demoPhotoFallback)
  const handlePhotoLoad = useCallback(() => {
    setPhoto({ key: photoKey, state: PhotoState.Loaded })
  }, [photoKey])
  const handlePhotoError = useCallback(() => {
    setPhoto({ key: photoKey, state: PhotoState.Failed })
  }, [photoKey])
  const { action, photoUnavailable, openReview, dismissReview, handleDecision } = useSuretyReview(
    caseId,
    slot,
    surety,
    { canAccept, photoFailed, photoKey },
    onChanged,
  )
  const handleHandoff = useCallback(
    () => openReview(ReviewAction.Handoff),
    [openReview],
  )
  const handleReject = useCallback(
    () => openReview(ReviewAction.Reject),
    [openReview],
  )
  const handleAccept = useCallback(
    () => openReview(ReviewAction.Accept),
    [openReview],
  )

  const handleRetry = useCallback(() => {
    if (retrying) return
    setRetrying(true)
    setRetryError("")
    review.retrySuretyReview(caseId, slot)
      .then(onChanged)
      .catch((error: unknown) => setRetryError(error instanceof Error ? error.message : "Identity check failed."))
      .finally(() => setRetrying(false))
  }, [caseId, slot, onChanged, retrying])

  const handleRemove = useCallback(() => {
    if (!removeTarget || removing || !removeReason.trim()) return
    setRemoving(true)
    setRemoveError("")
    review.removeSurety({ caseId, slot, updatedAt: removeTarget.updatedAt, reason: removeReason.trim() })
      .then(() => Promise.resolve(onChanged()).then(() => setRemoveTarget(undefined)))
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Could not remove this surety."
        const stale = /changed|refresh/i.test(message)
        setRemoveStale(stale)
        setRemoveError(stale
          ? "The nomination changed while this dialog was open. The case has been refreshed; close this dialog and reopen Remove surety for the current nomination."
          : message)
        return onChanged()
      })
      .finally(() => setRemoving(false))
  }, [caseId, slot, removeTarget, removing, removeReason, onChanged])

  useEffect(() => {
    const pending = status === SuretyStatus.AwaitingSurety || status === SuretyStatus.AgreementRecorded
    const retryKey = `${caseId}:${slot}:${surety?.updatedAt ?? ""}`
    if (closed || !pending || !surety || autoRetryKey.current === retryKey) return
    autoRetryKey.current = retryKey
    handleRetry()
  }, [caseId, slot, status, surety, closed, handleRetry])

  const isEmpty = status === SuretyStatus.AwaitingNomination
  const isAccepted = status === SuretyStatus.Accepted
  const canReplace = surety?.canReplace === true
  const canNominate = isEmpty || canReplace
  const nominationLabel = canReplace ? "Replace surety" : "Nominate surety"
  const statusLabel = needsHandoff ? "Handoff required" : STATUS_LABELS[status]
  const tone = STATUS_TONES[status] ?? StatusTone.Neutral
  const name = display?.fullName ?? surety?.suretyName
  const source =
    surety?.nominatedBy === NominatorSource.Registrar ? "Registry" : "Nominator"
  const bodyClass = isEmpty ? styles.emptySlot : styles.cardBody
  const decisionReason = decision?.reason
    ? REJECTION_LABELS[decision.reason]
    : undefined
  const decisionDate = decision?.decidedAt
    ? formatLagosDateTime(decision.decidedAt)
    : undefined

  return (
    <section className={styles.card}>
      <header className={styles.cardHeader}>
        <h3>Surety {slot}</h3>
        <StatusPill label={statusLabel} tone={tone} />
      </header>
      <div className={bodyClass}>
        {name && (
          <>
            <h4>{name}</h4>
            <p className={styles.muted}>
              Nominated by {nominationActor?.name ?? "Unavailable"} · {source}
              {nominationActor?.phone && <> · {nominationActor.phone}</>}
              {nominationActor?.email && <> · {nominationActor.email}</>}
            </p>
          </>
        )}
        {decisionReason && (
          <p>
            Rejection reason: {decisionReason}
            {decision?.explanation && <> · {decision.explanation}</>}
          </p>
        )}
        {surety?.handoff?.reason && (
          <p>Handoff reason: {surety.handoff.reason}</p>
        )}
        {isEmpty && (
          <div>
            <p>Awaiting nomination</p>
            <p className={styles.muted}>
              Nominate a surety to begin verification.
            </p>
          </div>
        )}
        {surety && (
          <Evidence
            surety={surety}
            closed={closed}
            canReview={canReview}
            needsHandoff={needsHandoff}
            photoFailed={photoFailed}
            photoKey={photoKey}
            onPhotoLoad={handlePhotoLoad}
            onPhotoError={handlePhotoError}
          />
        )}
        {isAccepted && (
          <>
            <p>
              Accepted by {decision?.decidedByName ?? "Registry"}
              {decisionDate && <> · {decisionDate}</>}
            </p>
            {decision?.identityMethod && (
              <p className={styles.muted}>
                {decision.identityMethod === "lasrra_photo"
                  ? "Identity declaration: compared the surety with the LASRRA photo."
                  : "Identity declaration: checked the identification presented by the surety."}
              </p>
            )}
          </>
        )}
        {!closed && (
          <div className={styles.actions}>
            {canNominate && !nominationOpen && (
              <Button variant="brandOutline" onClick={onNominate}>
                {nominationLabel}
              </Button>
            )}
            {surety && !isEmpty && (
              <Button variant="outline" onClick={() => {
                setRemoveStale(false)
                setRemoveError("")
                setRemoveTarget({ updatedAt: surety.updatedAt, suretyName: surety.suretyName, status: surety.status })
              }}>
                Remove surety
              </Button>
            )}
            {(status === SuretyStatus.AgreementRecorded || status === SuretyStatus.AwaitingSurety) && (
              <Button variant="outline" disabled={retrying} onClick={handleRetry}>
                {retrying && <Spinner size={18} />}
                {retrying ? "Checking identity…" : "Retry identity check"}
              </Button>
            )}
            {retryError && <p role="alert">{retryError}</p>}
            {canReview && (needsHandoff || demoPhotoFallback) && (
              <Button variant="outline" onClick={handleHandoff}>
                Hand off
              </Button>
            )}
            {canReview && !needsHandoff && (
              <>
                <Button variant="outline" onClick={handleReject}>
                  Reject
                </Button>
                <Button variant="brand" disabled={!canAccept} onClick={handleAccept}>
                  Accept
                </Button>
                {!canAccept && <p role="status">Loading the LASRRA photo…</p>}
              </>
            )}
          </div>
        )}
      </div>
      {action && (
        <DecisionDialog
          action={action}
          photoUnavailable={photoUnavailable}
          onDismiss={dismissReview}
          onSubmit={handleDecision}
        />
      )}
      {removeTarget && (
        <Modal open onDismiss={() => !removing && setRemoveTarget(undefined)} contentClassName={styles.dialog} showCloseButton={!removing}>
          <div className={styles.dialogForm}>
            <DialogTitle>Remove surety?</DialogTitle>
            <DialogDescription>
              {removeTarget.status === SuretyStatus.Accepted
                ? `Accepted surety ${removeTarget.suretyName ?? "(name unavailable)"} will be archived, the accepted count will decrease, and the slot will reopen for nomination.`
                : `Surety ${removeTarget.suretyName ?? "(name unavailable)"} will be archived and the slot will reopen for nomination.`}
            </DialogDescription>
            <label>
              Reason for removal
              <textarea required maxLength={1000} value={removeReason} onChange={(event) => setRemoveReason(event.target.value)} />
            </label>
            {removeError && <p role="alert">{removeError}</p>}
            <div className={styles.actions}>
              <Button variant="outline" disabled={removing} onClick={() => setRemoveTarget(undefined)}>Cancel</Button>
              <Button variant="brand" disabled={removing || removeStale || !removeReason.trim()} onClick={handleRemove}>
                {removing && <Spinner size={18} inverse />}
                {removing ? "Removing…" : "Remove surety"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
