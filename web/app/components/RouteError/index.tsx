import { Link, useRouteError } from "react-router"
import styles from "./styles.module.css"

const RouteError = () => {
  const error = useRouteError()
  const detail = error instanceof Error ? error.message : "The page could not be loaded."

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Something went wrong</h1>
        <p className={styles.description}>{detail}</p>
        <Link className={styles.link} to="/app/cases">
          Back to surety requests
        </Link>
      </div>
    </main>
  )
}

export default RouteError
