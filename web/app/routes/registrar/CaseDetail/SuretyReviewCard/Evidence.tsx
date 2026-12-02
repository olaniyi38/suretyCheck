import InlineAlert from "~/components/InlineAlert"
import StatusPill from "~/components/StatusPill"
import type { SuretyDocument } from "~/types/documents"
import { AlertTone, Outcome, StatusTone } from "~/types/enums"
import styles from "../styles.module.css"

interface Props {
  surety: SuretyDocument
  closed: boolean
  canReview: boolean
  needsHandoff: boolean
  photoFailed: boolean
  photoKey: string
  onPhotoLoad: () => void
  onPhotoError: () => void
}

export default function Evidence({
  surety,
  closed,
  canReview,
  needsHandoff,
  photoFailed,
  photoKey,
  onPhotoLoad,
  onPhotoError,
}: Props) {
  const { checks, display, outcome, reviewBlockers } = surety
  const blockers =
    reviewBlockers?.join(" ") ||
    (surety.handoffRequired ? "The LASRRA review evidence is unavailable." : "")
  const checkNeeded = outcome === Outcome.CheckNeeded
  const outcomeLabel = checkNeeded ? "Check needed" : "Corroborated"
  const outcomeTone = checkNeeded ? StatusTone.Attention : StatusTone.Success
  const photoUrl = closed || photoFailed ? undefined : display?.photoUrl
  const courtAreaLabel = checks?.addressLga
    ? checks.inCourtArea
      ? "In court area"
      : "Outside court area"
    : "Unknown"

  return (
    <>
      {needsHandoff ? (
        <InlineAlert tone={AlertTone.Attention} title="Handoff required">
          {photoFailed && "The LASRRA photo could not be loaded. "}
          {blockers}
        </InlineAlert>
      ) : (
        checks && <StatusPill label={outcomeLabel} tone={outcomeTone} />
      )}
      {canReview && photoFailed && !needsHandoff && (
        <InlineAlert tone={AlertTone.Info}>
          The demo LASRRA photo could not be loaded. Check identification in person and record what you checked.
        </InlineAlert>
      )}
      {checks && (
        <div className={styles.evidence}>
          {photoUrl && (
            <img
              key={photoKey}
              className={styles.photo}
              src={photoUrl}
              alt="LASRRA record"
              onLoad={onPhotoLoad}
              onError={onPhotoError}
            />
          )}
          <dl className={styles.facts}>
            <div>
              <dt>LASRRA street</dt>
              <dd>{display?.street ?? "Unavailable"}</dd>
            </div>
            <div>
              <dt>LASRRA LGA</dt>
              <dd>
                {display?.addressLga ?? checks.addressLga ?? "Unavailable"}
              </dd>
            </div>
            <div>
              <dt>Court-area result</dt>
              <dd>{courtAreaLabel}</dd>
            </div>
            <div>
              <dt>Verified record</dt>
              <dd>{checks.verified ? "Yes" : "No"}</dd>
            </div>
            <div>
              <dt>Masked phone</dt>
              <dd>{display?.maskedPhone || "Unavailable"}</dd>
            </div>
            <div>
              <dt>Registration year</dt>
              <dd>{display?.registeredYear || "Unavailable"}</dd>
            </div>
          </dl>
        </div>
      )}
      {checks && closed && (
        <p className={styles.muted}>
          Historical verification evidence; photo no longer retained.
        </p>
      )}
      {canReview && !needsHandoff && (
        <p className={styles.muted}>
          Review the paper affidavit during the physical check.
        </p>
      )}
    </>
  )
}
