import { formatLagosDateTime } from "~/lib/format"
import type { NominationHistoryEntry } from "~/types/documents"
import { NominatorSource, SuretyStatus } from "~/types/enums"
import { REJECTION_LABELS } from "./DecisionDialog"
import styles from "./styles.module.css"

const HISTORY_LABELS = {
  [SuretyStatus.AwaitingSurety]: "Awaiting surety",
  [SuretyStatus.AgreementRecorded]: "Identity check pending",
  [SuretyStatus.AwaitingReview]: "Awaiting review",
  [SuretyStatus.Accepted]: "Accepted",
  [SuretyStatus.Declined]: "Declined",
  [SuretyStatus.Rejected]: "Rejected",
  [SuretyStatus.HandedOff]: "Handed off",
}

export default function NominationHistory({ entries }: { entries: NominationHistoryEntry[] }) {
  if (!entries.length) return null

  return (
    <section aria-labelledby="nomination-history-heading">
      <h2 id="nomination-history-heading">Previous nominations</h2>
      <ol>
        {entries.map((entry) => {
          const { nominationActor: actor, nominatedBy, rejectionReason } = entry
          const source = nominatedBy === NominatorSource.Registrar ? "Registry" : "Nominator"
          const reason = entry.reason ?? (rejectionReason && REJECTION_LABELS[rejectionReason])
          const resolvedAt = entry.resolvedAt === undefined ? undefined : formatLagosDateTime(entry.resolvedAt)
          const nominatedAt = entry.nominatedAt === undefined ? undefined : formatLagosDateTime(entry.nominatedAt)
          return (
            <li key={entry.id} className={styles.card}>
              <div className={styles.cardBody}>
                <h3>Surety {entry.slot} · {entry.suretyName ?? "Name unavailable"}</h3>
                {actor && (
                  <p>
                    Nominated by {actor.name} · {source}
                    {actor.phone && <> · {actor.phone}</>}
                    {actor.email && <> · {actor.email}</>}
                    {nominatedAt && <> · {nominatedAt}</>}
                  </p>
                )}
                <p>
                  {HISTORY_LABELS[entry.status]}
                  {entry.resolvedBy && <> by {entry.resolvedBy}</>}
                  {resolvedAt && <> · {resolvedAt}</>}
                  {reason && <> · {reason}</>}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
