import { Link } from "react-router"
import ProgressSegments from "~/components/ProgressSegments"
import StatusPill from "~/components/StatusPill"
import { getProgressLabel } from "~/lib/status"
import type { CaseListItemView } from "~/types/views"
import styles from "./styles.module.css"

interface CaseRowProps {
  item: CaseListItemView
}

const CaseRow = ({ item }: CaseRowProps) => {
  return (
    <tr className={styles.row}>
      <td>
        <Link className={styles.chargeNumber} to={`/app/cases/${item.caseId}`}>{item.chargeNo}</Link>
      </td>
      <td>
        <span className={styles.defendant}>{item.defendantName}</span>
      </td>
      <td>
        <span className={styles.court}>{item.courtLabel}</span>
      </td>
      <td>
        <span className={styles.progress}>
          <span className={styles.progressLabel}>
            {getProgressLabel(item.acceptedCount, item.suretiesRequired)}
          </span>
          <ProgressSegments accepted={item.acceptedCount} required={item.suretiesRequired} />
        </span>
      </td>
      <td>
        <StatusPill label={item.statusLabel} tone={item.statusTone} />
      </td>
      <td>
        <span className={styles.bail}>{item.bailGrantedLabel}</span>
      </td>
      <td>
        <span className={styles.control}>
          <Link to={`/app/cases/${item.caseId}`}>View case</Link>
        </span>
      </td>
    </tr>
  )
}

export default CaseRow
