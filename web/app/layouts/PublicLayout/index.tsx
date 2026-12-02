import { Outlet } from "react-router"
import BrandLogo from "~/components/BrandLogo"
import styles from "./styles.module.css"

const PublicLayout = () => {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <BrandLogo />
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.container}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export default PublicLayout
