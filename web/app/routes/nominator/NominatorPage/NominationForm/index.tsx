import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react"
import { Form, useNavigation } from "react-router"
import Spinner from "~/components/Spinner"
import Button from "~/components/Button"
import FormField from "~/components/FormField"
import InlineAlert from "~/components/InlineAlert"
import { validateNominationLagId } from "~/lib/validation"
import { repository } from "~/services/repository"
import { AlertTone, NominationResultKind, NominatorIntent } from "~/types/enums"
import type { NominationResult, SuretyIdentitySummary } from "~/types/views"
import styles from "./styles.module.css"

interface NominationFormProps {
  token: string
  slotNumber: number
  title: string
  replace?: boolean
  lagIdError?: string
  nominationResult?: NominationResult
  onCancel: () => void
}

const NO_RECORD_MESSAGE = "No surety was found for this LAG ID. Check the ID and try again."

const NominationForm = ({
  token,
  slotNumber,
  title,
  replace,
  lagIdError,
  nominationResult,
  onCancel,
}: NominationFormProps) => {
  const [lagId, setLagId] = useState("")
  const [identity, setIdentity] = useState<SuretyIdentitySummary | null>(null)
  const [fieldError, setFieldError] = useState<string>()
  const [lookupError, setLookupError] = useState<string>()
  const [isLookingUp, setIsLookingUp] = useState(false)
  const [hasSubmittedNomination, setHasSubmittedNomination] = useState(false)
  const cardRef = useRef<HTMLElement | null>(null)
  const navigation = useNavigation()
  const isSubmitting = navigation.state !== "idle"
  const isBusy = isLookingUp || isSubmitting

  useEffect(() => {
    cardRef.current?.scrollIntoView({ block: "nearest" })
  }, [])

  const updateLagId = useCallback((nextLagId: string) => {
    setLagId(nextLagId)
    setIdentity(null)
    setFieldError(undefined)
    setLookupError(undefined)
    setHasSubmittedNomination(false)
  }, [])

  const handleLagIdChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      updateLagId(event.target.value)
    },
    [updateLagId],
  )

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      if (isBusy) {
        event.preventDefault()
        return
      }

      const validationError = validateNominationLagId(lagId)
      setFieldError(validationError)
      if (validationError) {
        event.preventDefault()
        return
      }

      const normalizedLagId = lagId.trim().toUpperCase()
      if (identity?.lagId === normalizedLagId) {
        setHasSubmittedNomination(true)
        return
      }

      event.preventDefault()
      setLookupError(undefined)
      setIsLookingUp(true)

      repository.findSuretyIdentity(token, normalizedLagId)
        .then((match) => {
          setIdentity(match)
          if (!match) {
            setLookupError(NO_RECORD_MESSAGE)
          }
        })
        .catch(() => {
          setLookupError("Could not look up this LAG ID. Try again.")
        })
        .finally(() => {
          setIsLookingUp(false)
        })
    },
    [identity, isBusy, lagId, token],
  )

  const showNominationResult = hasSubmittedNomination && !isSubmitting
  const nominationError = nominationResult?.kind === NominationResultKind.NotConfirmed
    ? NO_RECORD_MESSAGE
    : nominationResult?.message
  let submitLabel = identity ? "Nominate surety" : "Find surety"
  if (isLookingUp) {
    submitLabel = "Finding surety…"
  } else if (isSubmitting && hasSubmittedNomination) {
    submitLabel = "Nominating…"
  }

  return (
    <article className={styles.formCard} ref={cardRef}>
      <h2 className={styles.formTitle}>{title}</h2>
      <p className={styles.formDescription}>
        Enter the surety’s LAG ID to find their record.
      </p>

      <Form method="post" className={styles.form} onSubmit={handleSubmit} noValidate>
        <input type="hidden" name="intent" value={NominatorIntent.Nominate} />
        <input type="hidden" name="slot" value={slotNumber} />
        <input type="hidden" name="replace" value={replace ? "true" : "false"} />

        <FormField
          id={`nomination-lag-id-${slotNumber}`}
          name="lagId"
          label="LAG ID"
          required
          placeholder="LAG100002"
          value={lagId}
          error={fieldError ?? (showNominationResult ? lagIdError : undefined)}
          onChange={handleLagIdChange}
          readOnly={isBusy}
          autoComplete="off"
          autoFocus
        />

        <div className={styles.lookupResult} aria-live="polite">
          {lookupError && <InlineAlert tone={AlertTone.Attention}>{lookupError}</InlineAlert>}
          {identity && (
            <dl className={styles.identity}>
              <div>
                <dt>Full name</dt>
                <dd>{identity.fullName}</dd>
              </div>
              <div>
                <dt>Phone number</dt>
                <dd>{identity.kind === "public" ? identity.maskedPhone : "Unavailable"}</dd>
              </div>
            </dl>
          )}
        </div>

        {showNominationResult && nominationError && (
          <InlineAlert tone={AlertTone.Danger}>{nominationError}</InlineAlert>
        )}
        {showNominationResult && nominationResult?.kind === NominationResultKind.Confirmed && nominationResult.info && (
          <InlineAlert tone={AlertTone.Info}>{nominationResult.info}</InlineAlert>
        )}

        <div className={styles.formActions}>
          <Button variant="brandLink" type="button" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="brand" type="submit" disabled={isBusy}>
            {isBusy && <Spinner size={18} inverse />}
            {submitLabel}
          </Button>
        </div>
      </Form>
    </article>
  )
}

export default NominationForm
