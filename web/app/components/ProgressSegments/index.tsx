import styles from "./styles.module.css"

interface ProgressSegmentsProps {
  accepted: number
  required: number
}

/**
 * Builds the list of segment states for the progress bar.
 *
 * @param accepted - Number of accepted sureties.
 * @param required - Number of sureties required.
 * @return A boolean per segment, true when the slot is accepted.
 */
function getSegmentStates(accepted: number, required: number): boolean[] {
  const segmentCount = Math.max(required, 0)
  return Array.from({ length: segmentCount }, (_, index) => index < accepted)
}

const ProgressSegments = ({ accepted, required }: ProgressSegmentsProps) => {
  const segmentStates = getSegmentStates(accepted, required)

  return (
    <span className={styles.segments} aria-hidden="true">
      {segmentStates.map((isAccepted, index) => {
        const segmentClassName = isAccepted
          ? `${styles.segment} ${styles.accepted}`
          : styles.segment
        return <span key={index} className={segmentClassName} />
      })}
    </span>
  )
}

export default ProgressSegments
