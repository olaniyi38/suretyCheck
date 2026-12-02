import { useRevalidator, useRouteError } from "react-router"
import Button from "~/components/Button"
import DemoModeNote from "~/components/DemoModeNote"
import styles from "./styles.module.css"

const MESSAGE = "We couldn’t load this surety request. Try again."

interface Props {
  message?: string
}

export function NominatorErrorBoundary() {
  useRouteError()
  return <LoadFailure />
}

export default function LoadFailure({ message = MESSAGE }: Props) {
  const { revalidate, state } = useRevalidator()
  const retrying = state !== "idle"

  return (
    <main className={styles.statusPage}>
      <section className={styles.statusCard} aria-labelledby="load-error-heading">
        <h1 id="load-error-heading" className={styles.statusTitle}>Request temporarily unavailable</h1>
        <p className={styles.statusText} role="status">{message}</p>
        <Button variant="brand" disabled={retrying} onClick={revalidate}>
          {retrying ? "Retrying…" : "Try again"}
        </Button>
      </section>
      <DemoModeNote />
    </main>
  )
}
