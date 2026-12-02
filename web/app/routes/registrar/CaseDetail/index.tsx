import { useCallback, useEffect, useState } from "react"
import {
  Link,
  useLoaderData,
  useLocation,
  useRevalidator,
  type LoaderFunctionArgs,
} from "react-router"
import Spinner from "~/components/Spinner"
import Button from "~/components/Button"
import InlineAlert from "~/components/InlineAlert"
import ProgressSegments from "~/components/ProgressSegments"
import StatusPill from "~/components/StatusPill"
import { formatBailDate, formatNaira } from "~/lib/format"
import { getCourtLabel } from "~/lib/status"
import { requireRegistrar } from "~/services/auth"
import { review } from "~/services/repository"
import { AlertTone, CaseStatus, StatusTone, SuretyStatus } from "~/types/enums"
import SuretyReviewCard from "./SuretyReviewCard"
import NominationPanel from "./NominationPanel"
import NominationHistory from "./NominationHistory"
import ReissueAccess from "./ReissueAccess"
import RemoveNominator from "./RemoveNominator"
import styles from "./styles.module.css"

const STAGES = [
  { status: CaseStatus.AwaitingSureties, label: "Awaiting sureties" },
  { status: CaseStatus.SuretiesVerified, label: "Sureties verified" },
  { status: CaseStatus.BondSigned, label: "Bond signed" },
]

/**
 * Loads registrar-only case and surety records.
 * @param args - The route arguments.
 * @return The case and its current surety slots.
 */
export async function caseDetailLoader({ params }: LoaderFunctionArgs) {
  await requireRegistrar()
  if (!params.caseId) {
    throw new Response("Case unavailable", { status: 404 })
  }
  return review.getCaseDetail(params.caseId)
}

export default function CaseDetail() {
  const { caseDocument, sureties, nominationHistory } = useLoaderData<typeof caseDetailLoader>()
  const { revalidate } = useRevalidator()
  const location = useLocation()
  const returnTo = typeof location.state?.returnTo === "string" && /^\/app\/cases(?:\?|$)/.test(location.state.returnTo)
    ? location.state.returnTo
    : "/app/cases"
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null)
  const closed = caseDocument.status === CaseStatus.BondSigned
  const verified = caseDocument.status === CaseStatus.SuretiesVerified
  const casePath = `/app/cases/${caseDocument.id}`
  const stage = STAGES.find((entry) => entry.status === caseDocument.status)
  const hasOnlyEmptySlots = sureties.every(
    (surety) => surety.status === SuretyStatus.AwaitingNomination,
  )
  const caseStatusLabel =
    !closed && !verified && hasOnlyEmptySlots
      ? "Awaiting nomination"
      : (stage?.label ?? "Awaiting sureties")
  useEffect(() => {
    setSelectedSlot(null)
  }, [caseDocument.id])

  const handleChanged = useCallback(() => {
    return revalidate()
  }, [revalidate])
  const handleSign = () => {
    if (busy || !verified) return
    setBusy(true)
    setError("")
    review
      .markBondSigned(caseDocument.id)
      .then(handleChanged)
      .catch((err: Error) => setError(err.message))
      .finally(() => setBusy(false))
  }

  return (
    <div className={styles.page}>
      <Link className={styles.back} to={returnTo}>
        ← Back to requests
      </Link>
      <header className={styles.caseHeader}>
        <div>
          <p className={styles.muted}>
            {caseDocument.chargeNo}{" "}
            <StatusPill
              label={caseStatusLabel}
              tone={verified ? StatusTone.Success : StatusTone.Neutral}
            />
          </p>
          <h1>{caseDocument.defendant.fullName}</h1>
          <p className={styles.muted}>{getCourtLabel(caseDocument.court)}</p>
        </div>
        <div className={styles.actions}>
          {!closed && <ReissueAccess key={caseDocument.id} caseId={caseDocument.id} hasNominator={Boolean(caseDocument.nominator)} onChanged={handleChanged} />}
          {!closed && (
            <RemoveNominator
              caseId={caseDocument.id}
              caseUpdatedAt={caseDocument.updatedAt}
              nominator={caseDocument.nominator}
              sureties={sureties}
              onChanged={handleChanged}
            />
          )}
          {(verified || closed) && (
            <Link className={styles.reportLink} to={`${casePath}/report`}>
              View verification report
            </Link>
          )}
        </div>
      </header>
      {closed && (
        <InlineAlert tone={AlertTone.Info}>
          This case is closed. The nominator’s access has ended.
        </InlineAlert>
      )}
      <dl className={styles.summary}>
        <div>
          <dt>Bond amount</dt>
          <dd>{formatNaira(caseDocument.bondAmountNaira)}</dd>
        </div>
        <div>
          <dt>Bail granted</dt>
          <dd>
            {formatBailDate(caseDocument.bailGrantedAt)}
          </dd>
        </div>
        <div>
          <dt>Court area</dt>
          <dd>
            {caseDocument.courtAreaLgas.map((lga) => lga.name).join(", ")}
          </dd>
        </div>
        <div>
          <dt>Sureties required</dt>
          <dd>{caseDocument.suretiesRequired}</dd>
        </div>
        <div>
          <dt>Accepted</dt>
          <dd>
            {caseDocument.acceptedCount} of {caseDocument.suretiesRequired}
          </dd>
          <ProgressSegments
            accepted={caseDocument.acceptedCount}
            required={caseDocument.suretiesRequired}
          />
        </div>
      </dl>
      {caseDocument.nominator && (
        <dl className={styles.summary}>
          <div><dt>Nominator</dt><dd>{caseDocument.nominator.name}</dd></div>
          <div><dt>Relationship</dt><dd>{caseDocument.nominator.relationship}</dd></div>
          <div><dt>Phone</dt><dd>{caseDocument.nominator.phone}</dd></div>
          {caseDocument.nominator.email && <div><dt>Email</dt><dd>{caseDocument.nominator.email}</dd></div>}
        </dl>
      )}
      <ol className={styles.stages} aria-label="Case progress">
        {STAGES.map(({ status, label }, index) => (
          <li
            key={status}
            aria-current={status === caseDocument.status ? "step" : undefined}
          >
            <span>{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      <div className={styles.sectionTitle}>
        <h2>Sureties</h2>
        <p className={styles.muted}>
          {caseDocument.acceptedCount} of {caseDocument.suretiesRequired}{" "}
          accepted
        </p>
      </div>
      {Array.from({ length: caseDocument.suretiesRequired }, (_, index) => {
        const slot = index + 1
        const surety = sureties.find((entry) => entry.slot === slot)
        const status = surety?.status ?? SuretyStatus.AwaitingNomination
        const canReplace = surety?.canReplace === true
        const canNominate =
          !closed && (status === SuretyStatus.AwaitingNomination || canReplace)
        return (
          <div key={`${caseDocument.id}-${slot}`}>
            <SuretyReviewCard
              caseId={caseDocument.id}
              slot={slot}
              surety={surety}
              closed={closed}
              onChanged={handleChanged}
              nominationOpen={selectedSlot === slot}
              onNominate={() => setSelectedSlot(slot)}
            />
            {canNominate && selectedSlot === slot && (
              <NominationPanel
                caseId={caseDocument.id}
                slot={slot}
                replace={canReplace}
                onCancel={() => setSelectedSlot(null)}
                onComplete={() => {
                  setSelectedSlot((current) =>
                    current === slot ? null : current,
                  )
                  handleChanged()
                }}
              />
            )}
          </div>
        )
      })}
      <NominationHistory entries={nominationHistory} />
      {error && <p role="alert">{error}</p>}
      {verified && (
        <div className={styles.actions}>
          <Button variant="brand" disabled={busy} onClick={handleSign}>
            {busy && <Spinner size={18} inverse />}
            {busy ? "Signing…" : "Mark bond signed"}
          </Button>
        </div>
      )}
    </div>
  )
}
