import type { ReactNode } from "react"
import { Building2 } from "lucide-react"
import type { CaseSummaryView } from "~/types/views"
import styles from "./styles.module.css"

interface CaseSummaryCardProps {
  summary: CaseSummaryView
  showBailTerms?: boolean
  children?: ReactNode
}

const CaseSummaryCard = ({
  summary,
  showBailTerms = true,
  children,
}: CaseSummaryCardProps) => {
  return (
    <article className={styles.card}>
      <p className={styles.court}>
        <Building2 className={styles.courtIcon} aria-hidden="true" />
        {summary.courtLabel}
      </p>

      <h2 className={styles.defendant}>{summary.defendantName}</h2>
      <p className={styles.charge}>{summary.chargeNo}</p>

      <div className={styles.divider} />

      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt className={styles.factLabel}>Bond amount</dt>
          <dd className={styles.factValue}>{summary.bondAmountLabel}</dd>
        </div>
        <div className={styles.fact}>
          <dt className={styles.factLabel}>Sureties required</dt>
          <dd className={styles.factValue}>{summary.suretiesRequired}</dd>
        </div>
      </dl>

      {showBailTerms && (
        <>
          <div className={styles.divider} />
          <div className={styles.bailTerms}>
            <p className={styles.bailTermsLabel}>Bail terms</p>
            <p className={styles.bailTermsText}>{summary.bailTerms}</p>
          </div>
        </>
      )}

      {children}
    </article>
  )
}

export default CaseSummaryCard
