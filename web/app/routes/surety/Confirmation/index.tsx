import { Form, useActionData, useLoaderData, useNavigation } from "react-router"
import DemoModeNote from "~/components/DemoModeNote"
import { formatNaira } from "~/lib/format"
import { getCourtLabel } from "~/lib/status"
import { ConfirmationResponse } from "~/types/enums"
import type { confirmationAction, confirmationLoader } from "./action"
import styles from "./styles.module.css"

export default function Confirmation() {
  const data = useLoaderData<typeof confirmationLoader>()
  const result = useActionData<typeof confirmationAction>()
  const navigation = useNavigation()
  const summary = "summary" in data ? data.summary : undefined
  const response = result && "response" in result ? result.response : undefined
  const actionError = result && "error" in result ? result.error : undefined
  const loadError = "error" in data ? data.error : undefined
  return (
    <section className={styles.card}>
      <h1>Surety confirmation</h1>
      {response ? (
        <p>
          {response === ConfirmationResponse.Agree
            ? "Thank you. Your agreement has been recorded; the registry will review your details."
            : "Your response has been recorded."}
        </p>
      ) : (
        <>
          {loadError && <p role="alert">{loadError}</p>}
          {summary && (
            <>
              <p>
                You have been nominated as a surety for {summary.defendantName}.
              </p>
              <p>
                {getCourtLabel(summary.court)} · Bond{" "}
                {formatNaira(summary.bondAmountNaira)}
              </p>
              <p>Do you agree to act as a surety?</p>
              <Form method="post">
                <button
                  name="response"
                  value={ConfirmationResponse.Agree}
                  disabled={navigation.state !== "idle"}
                >
                  I agree
                </button>{" "}
                <button
                  name="response"
                  value={ConfirmationResponse.Decline}
                  disabled={navigation.state !== "idle"}
                >
                  I decline
                </button>
              </Form>
            </>
          )}
          {actionError && <p role="alert">{actionError}</p>}
        </>
      )}
      <DemoModeNote />
    </section>
  )
}
