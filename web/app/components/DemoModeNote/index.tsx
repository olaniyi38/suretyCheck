import { Info } from "lucide-react"
import { IS_DEMO_MODE } from "~/lib/format"
import styles from "./styles.module.css"

const DemoModeNote = () => {
  if (!IS_DEMO_MODE) {
    return null
  }

  return (
    <p className={styles.note}>
      <Info className={styles.icon} aria-hidden="true" />
      Demo mode: messages simulated
    </p>
  )
}

export default DemoModeNote
