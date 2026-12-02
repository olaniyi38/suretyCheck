import { StatusTone } from "~/types/enums"
import styles from "./styles.module.css"

interface StatusPillProps {
  label: string
  tone: StatusTone
  withDot?: boolean
}

const TONE_CLASS_NAMES: Record<StatusTone, string> = {
  [StatusTone.Neutral]: styles.neutral,
  [StatusTone.Brand]: styles.brand,
  [StatusTone.Success]: styles.success,
  [StatusTone.Attention]: styles.attention,
  [StatusTone.Danger]: styles.danger,
}

const DOT_CLASS_NAMES: Record<StatusTone, string> = {
  [StatusTone.Neutral]: styles.dotNeutral,
  [StatusTone.Brand]: styles.dotBrand,
  [StatusTone.Success]: styles.dotSuccess,
  [StatusTone.Attention]: styles.dotAttention,
  [StatusTone.Danger]: styles.dotDanger,
}

const StatusPill = ({ label, tone, withDot = true }: StatusPillProps) => {
  const pillClassName = `${styles.pill} ${TONE_CLASS_NAMES[tone]}`
  const dotClassName = `${styles.dot} ${DOT_CLASS_NAMES[tone]}`

  return (
    <span className={pillClassName}>
      {withDot && <span className={dotClassName} aria-hidden="true" />}
      {label}
    </span>
  )
}

export default StatusPill
