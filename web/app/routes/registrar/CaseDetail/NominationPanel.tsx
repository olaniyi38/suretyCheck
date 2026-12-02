import { useEffect, useRef, useState, type FormEvent } from "react"
import Button from "~/components/Button"
import FormField from "~/components/FormField"
import { validateNominationLagId } from "~/lib/validation"
import { review } from "~/services/repository"
import { NominationResultKind } from "~/types/enums"
import type { SuretyIdentitySummary } from "~/types/views"
import styles from "./styles.module.css"

interface Props {
  caseId: string
  slot: number
  replace: boolean
  onCancel: () => void
  onComplete: () => void
}

export default function NominationPanel({
  caseId,
  slot,
  replace,
  onCancel,
  onComplete,
}: Props) {
  const [lagId, setLagId] = useState("")
  const [identity, setIdentity] = useState<SuretyIdentitySummary | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const validationError = validateNominationLagId(lagId)
    if (validationError) {
      setError(validationError)
      return
    }
    const normalized = lagId.trim().toUpperCase()
    setBusy(true)
    setError("")
    const operation =
      identity?.lagId === normalized
        ? review
            .nominateSurety({ caseId, slot, lagId: normalized }, replace)
            .then((result) => {
              if (result.kind !== NominationResultKind.Confirmed)
                throw new Error(result.message || "No LAG ID record found.")
              onComplete()
            })
        : review
            .findSuretyIdentity(caseId, normalized)
            .then((match) => {
              if (!match) throw new Error("No LAG ID record found.")
              if (active.current) setIdentity(match)
            })
    operation
      .catch((err: Error) => {
        if (active.current) setError(err.message)
      })
      .finally(() => {
        if (active.current) setBusy(false)
      })
  }

  const title = replace ? "Nominate a replacement" : "Nominate a surety"
  return (
    <form
      className={styles.nomination}
      onSubmit={handleSubmit}
      aria-labelledby={`nomination-heading-${slot}`}
    >
      <h3 id={`nomination-heading-${slot}`}>{title}</h3>
      <p className={styles.muted}>
        Enter the surety’s LAG ID and review the name returned by LASRRA.
      </p>
      <div className={styles.nominationFields}>
        <FormField
          id={`registrar-lag-id-${slot}`}
          name="lagId"
          label="LAG ID"
          required
          autoFocus
          value={lagId}
          readOnly={busy}
          onChange={(event) => {
            setLagId(event.target.value)
            setIdentity(null)
            setError("")
          }}
        />
        {identity && <p>Matched name: {identity.fullName}</p>}
        {error && <p role="alert">{error}</p>}
        <div className={styles.actions}>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button type="submit" variant="brand" disabled={busy}>
            {identity
              ? replace
                ? "Replace surety"
                : "Nominate surety"
              : "Find surety"}
          </Button>
        </div>
      </div>
    </form>
  )
}
