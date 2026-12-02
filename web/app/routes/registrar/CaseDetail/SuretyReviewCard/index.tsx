import { useCallback, useState } from "react"
import Button from "~/components/Button"
import StatusPill from "~/components/StatusPill"
import { review } from "~/services/repository"
import { IS_DEMO_MODE } from "~/lib/format"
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
  onChanged: () => void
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
  const handleConsent = useCallback(
    () => openReview(ReviewAction.Consent),
    [openReview],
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

  const isEmpty = status === SuretyStatus.AwaitingNomination
  const isAccepted = status === SuretyStatus.Accepted
  const pendingConsent = status === SuretyStatus.AwaitingSurety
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
    ? new Date(decision.decidedAt).toLocaleString()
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
        {pendingConsent && (
          <p className={styles.muted}>
            The registry can review the LASRRA record after the surety consents.
          </p>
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
          <p>
            Accepted by {decision?.decidedByName ?? "Registry"}
            {decisionDate && <> · {decisionDate}</>}
          </p>
        )}
        {!closed && (
          <div className={styles.actions}>
            {canNominate && !nominationOpen && (
              <Button variant="brandOutline" onClick={onNominate}>
                {nominationLabel}
              </Button>
            )}
            {pendingConsent && (
              <Button variant="outline" onClick={handleConsent}>
                Confirm in person
              </Button>
            )}
            {status === SuretyStatus.AgreementRecorded && (
              <Button variant="outline" disabled={retrying} onClick={handleRetry}>Retry identity check</Button>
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
    </section>
  )
}
