import { useCallback, useState, type FormEvent } from "react"
import { Form, useNavigation } from "react-router"
import { ChevronRight, Lock } from "lucide-react"
import Spinner from "~/components/Spinner"
import AccessCodeInput from "~/components/AccessCodeInput"
import Button from "~/components/Button"
import DemoModeNote from "~/components/DemoModeNote"
import InlineAlert from "~/components/InlineAlert"
import { AlertTone, NominatorIntent, UnlockResultKind } from "~/types/enums"
import type { UnlockResult } from "~/types/views"
import styles from "./styles.module.css"

interface AccessFormProps {
  attemptsLeft: number
  unlockResult?: UnlockResult
}

const CODE_LENGTH = 6

const AccessForm = ({ attemptsLeft, unlockResult }: AccessFormProps) => {
  const navigation = useNavigation()
  const isSubmitting = navigation.state !== "idle" && navigation.formData?.get("intent") === NominatorIntent.Unlock
  const [code, setCode] = useState("")
  const [formError, setFormError] = useState("")

  const handleCodeChange = useCallback((nextCode: string) => {
    setCode(nextCode)
    setFormError("")
  }, [])

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      if (isSubmitting) {
        event.preventDefault()
        return
      }
      if (code.length !== CODE_LENGTH) {
        event.preventDefault()
        setFormError("Enter all six digits.")
        return
      }

      setFormError("")
    },
    [code, isSubmitting],
  )

  const isWrongCode = unlockResult?.kind === UnlockResultKind.WrongCode
  const errorMessage = formError || (isWrongCode ? "That code is not correct." : "")
  const attemptsMessage =
    isWrongCode && unlockResult.attemptsLeft > 0
      ? `${unlockResult.attemptsLeft} attempts left.`
      : ""

  return (
    <div className={styles.accessPage}>
      <section className={styles.accessCard}>
        <span className={styles.lockMark} aria-hidden="true">
          <Lock className={styles.lockIcon} />
        </span>

        <h1 className={styles.accessTitle}>Access your surety request</h1>
        <p className={styles.accessDescription}>
          Enter the six-digit access code provided by the court registry.
        </p>

        <Form method="post" className={styles.accessForm} onSubmit={handleSubmit} noValidate>
          <input type="hidden" name="intent" value={NominatorIntent.Unlock} />
          <input type="hidden" name="code" value={code} />

          <span className={styles.accessLabel}>Access code</span>
          <AccessCodeInput
            value={code}
            onChange={handleCodeChange}
            invalid={Boolean(errorMessage)}
            autoFocus
            ariaDescribedBy={errorMessage ? "access-code-error" : undefined}
          />

          {errorMessage && (
            <div id="access-code-error">
              <InlineAlert tone={AlertTone.Danger}>
                {errorMessage}
                {attemptsMessage && <span className={styles.attempts}> {attemptsMessage}</span>}
              </InlineAlert>
            </div>
          )}

          <Button className={styles.accessSubmit} type="submit" variant="brand" disabled={isSubmitting}>
            {isSubmitting && <Spinner size={18} inverse />}
            {isSubmitting ? "Checking code…" : "Continue"}
            <ChevronRight className={styles.accessSubmitIcon} aria-hidden="true" />
          </Button>
        </Form>

        {!errorMessage && attemptsLeft < 5 && (
          <p className={styles.attemptsHint}>{attemptsLeft} attempts left.</p>
        )}
      </section>

      <div className={styles.accessDemoNote}>
        <DemoModeNote />
      </div>
    </div>
  )
}

export default AccessForm
