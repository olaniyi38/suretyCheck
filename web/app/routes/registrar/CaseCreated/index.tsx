import { Link, Navigate, useParams } from "react-router"
import { useEffect, useState } from "react"
import { Building2, CheckCircle2, ChevronRight, Inbox } from "lucide-react"
import { buttonVariants } from "~/shadcn/ui/button"
import { cn } from "~/lib/utils"
import CopyField, { CopyFieldKind } from "~/components/CopyField"
import { clearCaseReceipt, readCaseReceipt } from "./receipt"
import styles from "./styles.module.css"

const CaseCreated = () => {
  const { caseId = "" } = useParams()
  const [created] = useState(() => readCaseReceipt(caseId))

  useEffect(() => {
    clearCaseReceipt(caseId)
  }, [caseId])

  if (!created) {
    return <Navigate to="/app/cases" replace />
  }

  return (
    <div className={styles.page}>
      <span className={styles.successMark} aria-hidden="true">
        <CheckCircle2 className={styles.successIcon} />
      </span>

      <h1 className={styles.title}>Surety request created</h1>
      <p className={styles.subtitle}>
        The case has been created. Share the access details with the person
        arranging the sureties.
      </p>

      <article className={styles.card}>
        <p className={styles.court}>
          <Building2 className={styles.courtIcon} aria-hidden="true" />
          {created.courtLabel}
        </p>
        <h2 className={styles.defendant}>{created.defendantName}</h2>
        <p className={styles.charge}>{created.chargeNo}</p>

        <div className={styles.divider} />

        <dl className={styles.facts}>
          <div className={styles.fact}>
            <dt className={styles.factLabel}>Bond amount</dt>
            <dd className={styles.factValue}>{created.bondAmountLabel}</dd>
          </div>
          <div className={styles.fact}>
            <dt className={styles.factLabel}>Sureties required</dt>
            <dd className={styles.factValue}>{created.suretiesRequired}</dd>
          </div>
        </dl>

        <div className={styles.divider} />

        <div className={styles.shareFields}>
          <CopyField
            label="Nominator link"
            value={created.nominatorLink}
            href={created.nominatorLink}
          />
          <CopyField
            label="Six-digit access code"
            value={created.accessCode}
            kind={CopyFieldKind.Code}
            hint="Shown once"
          />
        </div>

        <div className={styles.actions}>
          <Link
            to="/app/inbox"
            className={cn(
              buttonVariants({ variant: "outline" }),
              styles.actionLink,
            )}
          >
            <Inbox className={styles.actionIcon} aria-hidden="true" /> Demo
            inbox
          </Link>
          <Link
            to={`/app/cases/${created.caseId}`}
            className={cn(
              buttonVariants({ variant: "brand" }),
              styles.actionLink,
            )}
          >
            View case{" "}
            <ChevronRight className={styles.actionIcon} aria-hidden="true" />
          </Link>
        </div>
      </article>

      <p className={styles.backNote}>
        <Link className={styles.backLink} to="/app/cases">
          Back to surety requests
        </Link>
      </p>
    </div>
  )
}

export default CaseCreated
