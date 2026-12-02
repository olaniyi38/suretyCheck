import { Plus } from "lucide-react"
import Button from "~/components/Button"
import StatusPill from "~/components/StatusPill"
import type { StatusTone } from "~/types/enums"
import styles from "./styles.module.css"

interface SuretySlotCardProps {
  slotNumber: number
  statusLabel: string
  suretyName?: string
  tone: StatusTone
  note?: string
  actionLabel?: string
  onAction?: () => void
}

const SuretySlotCard = ({
  slotNumber,
  statusLabel,
  suretyName,
  tone,
  note,
  actionLabel,
  onAction,
}: SuretySlotCardProps) => {
  const showAction = Boolean(actionLabel) && Boolean(onAction)

  return (
    <article className={styles.card}>
      <div className={styles.header}>
        <h3 className={styles.title}>Surety {slotNumber}</h3>
        <StatusPill label={statusLabel} tone={tone} />
      </div>

      {note && <p className={styles.note}>{note}</p>}
      {suretyName && <p className={styles.note}>{suretyName}</p>}

      {showAction && (
        <Button className={styles.action} type="button" variant="brandOutline" onClick={onAction}>
          <Plus className={styles.actionIcon} aria-hidden="true" />
          {actionLabel}
        </Button>
      )}
    </article>
  )
}

export default SuretySlotCard
