import Spinner from "../Spinner"
import styles from "./styles.module.css"

export default function LoadingState() {
  return (
    <div className={styles.loading} role="status" aria-live="polite">
      <Spinner size={36} />
      <span>Loading…</span>
    </div>
  )
}
