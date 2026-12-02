import type { ReactNode } from "react"
import { AlertCircle, AlertTriangle, Info } from "lucide-react"
import { AlertTone } from "~/types/enums"
import styles from "./styles.module.css"

interface InlineAlertProps {
  tone: AlertTone
  title?: string
  children: ReactNode
}

const TONE_CLASS_NAMES: Record<AlertTone, string> = {
  [AlertTone.Attention]: styles.attention,
  [AlertTone.Danger]: styles.danger,
  [AlertTone.Info]: styles.info,
}

const InlineAlert = ({ tone, title, children }: InlineAlertProps) => {
  const alertClassName = `${styles.alert} ${TONE_CLASS_NAMES[tone]}`
  const Icon = tone === AlertTone.Info ? Info : tone === AlertTone.Danger ? AlertCircle : AlertTriangle

  return (
    <div className={alertClassName} role={tone === AlertTone.Info ? "status" : "alert"}>
      <Icon className={styles.icon} aria-hidden="true" />
      <div className={styles.body}>
        {title && <p className={styles.title}>{title}</p>}
        <div className={styles.message}>{children}</div>
      </div>
    </div>
  )
}

export default InlineAlert
