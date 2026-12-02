import { Link } from "react-router"
import BrandLogo from "~/components/BrandLogo"
import styles from "./styles.module.css"

const NotFound = () => {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <BrandLogo />
        <h1 className={styles.title}>Page not found</h1>
        <p className={styles.description}>
          The page you asked for does not exist in this demo.
        </p>
        <Link className={styles.link} to="/app/cases">
          Back to surety requests
        </Link>
      </div>
    </main>
  )
}

export default NotFound
