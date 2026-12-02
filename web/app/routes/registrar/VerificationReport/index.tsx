import { Link, useLoaderData } from "react-router"
import BrandLogo from "~/components/BrandLogo"
import StatusPill from "~/components/StatusPill"
import { formatBailDate, formatNaira, formatLagosDateTime } from "~/lib/format"
import { getCourtLabel } from "~/lib/status"
import {
  CaseStatus,
  ConfirmedVia,
  Outcome,
  StatusTone,
  SuretyStatus,
} from "~/types/enums"
import { caseDetailLoader } from "../CaseDetail"
import styles from "./styles.module.css"

export default function VerificationReport() {
  const { caseDocument, sureties } = useLoaderData<typeof caseDetailLoader>()
  const canView =
    caseDocument.status === CaseStatus.SuretiesVerified ||
    caseDocument.status === CaseStatus.BondSigned
  const casePath = `/app/cases/${caseDocument.id}`
  const court = getCourtLabel(caseDocument.court)
  const courtArea = caseDocument.courtAreaLgas.map((lga) => lga.name).join(", ")
  const orderedSureties = sureties
    .filter((surety) => surety.status === SuretyStatus.Accepted)
    .sort((a, b) => a.slot - b.slot)

  return (
    <div className={styles.page}>
      <Link className={styles.back} to={casePath}>
        ← Back to case
      </Link>
      {canView ? (
        <section className={styles.paper}>
          <header className={styles.header}>
            <BrandLogo />
            <span>Court registry · Read-only</span>
          </header>
          <h1>Verification report</h1>
          <p className={styles.muted}>Case reference {caseDocument.chargeNo}</p>
          <dl className={styles.facts}>
            <div>
              <dt>Court</dt>
              <dd>{court}</dd>
            </div>
            <div>
              <dt>Charge number</dt>
              <dd>{caseDocument.chargeNo}</dd>
            </div>
            <div>
              <dt>Defendant</dt>
              <dd>{caseDocument.defendant.fullName}</dd>
            </div>
            <div>
              <dt>Bail date</dt>
              <dd>
                {formatBailDate(caseDocument.bailGrantedAt)}
              </dd>
            </div>
            <div>
              <dt>Bond amount</dt>
              <dd>{formatNaira(caseDocument.bondAmountNaira)}</dd>
            </div>
            <div>
              <dt>Nominator</dt>
              <dd>{caseDocument.nominator?.name ?? "Not provided"}</dd>
            </div>
          </dl>
          <h2>Surety verification</h2>
          {orderedSureties.map((surety) => {
            const { checks, decision, display, confirmedVia } = surety
            const corroborated = surety.outcome === Outcome.Corroborated
            const method = decision?.identityMethod === "lasrra_photo"
              ? "Identity checked in person against the LASRRA photo"
              : decision?.identityMethod === "presented_identification"
                ? "Identity checked in person using presented identification"
                : confirmedVia === ConfirmedVia.InPerson
                  ? "In person"
                  : confirmedVia === ConfirmedVia.RegisteredPhone
                    ? "Registered phone"
                    : "Unavailable"
            const maskedId = surety.lagId
              ? `${surety.lagId.slice(0, 4)}•••${surety.lagId.slice(-2)}`
              : "Unavailable"
            const areaResult = checks?.addressLga
              ? checks.inCourtArea
                ? "In court area"
                : "Outside court area"
              : "Unavailable"
            return (
              <article className={styles.surety} key={surety.slot}>
                <header className={styles.header}>
                  <div>
                    <h3>
                      {surety.suretyName ??
                        display?.fullName ??
                        "Surety " + surety.slot}
                    </h3>
                    <p className={styles.muted}>{maskedId}</p>
                  </div>
                  <StatusPill
                    label={corroborated ? "Corroborated" : "Check needed"}
                    tone={
                      corroborated ? StatusTone.Success : StatusTone.Attention
                    }
                  />
                </header>
                <dl className={styles.checks}>
                  <div>
                    <dt>LASRRA LGA</dt>
                    <dd>
                      {display?.addressLga ??
                        checks?.addressLga ??
                        "Unavailable"}
                    </dd>
                  </div>
                  <div>
                    <dt>Court area</dt>
                    <dd>{courtArea}</dd>
                  </div>
                  <div>
                    <dt>Verification checks</dt>
                    <dd>
                      {checks?.verified
                        ? "Verified record"
                        : "Verification unavailable"}{" "}
                      · {areaResult}
                    </dd>
                  </div>
                  <div>
                    <dt>Identity verification method</dt>
                    <dd>{method}</dd>
                  </div>
                  <div>
                    <dt>Registrar’s decision</dt>
                    <dd>
                      Accepted
                      {decision?.photoUnavailable && <> · In-person identification check</>}
                    </dd>
                  </div>
                  <div>
                    <dt>Registrar</dt>
                    <dd>
                      {decision?.decidedByName ?? "Unavailable"}
                      {decision?.decidedAt && (
                        <>
                          <br />
                          {formatLagosDateTime(decision.decidedAt)}
                        </>
                      )}
                    </dd>
                  </div>
                </dl>
              </article>
            )
          })}
        </section>
      ) : (
        <p>The report is available once all sureties are accepted.</p>
      )}
    </div>
  )
}
