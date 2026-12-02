import { AlertTriangle } from "lucide-react"
import styles from "./styles.module.css"

interface FollowUpBadgeProps {
  label?: string
  title?: string
}

const DEFAULT_LABEL = "Needs follow-up"
const DEFAULT_TITLE = "This control waits for a screen that has not been designed yet."

const FollowUpBadge = ({ label = DEFAULT_LABEL, title = DEFAULT_TITLE }: FollowUpBadgeProps) => {
  return (
    <span className={styles.badge} title={title}>
      <AlertTriangle className={styles.icon} aria-hidden="true" />
      {label}
    </span>
  )
}

export default FollowUpBadge
