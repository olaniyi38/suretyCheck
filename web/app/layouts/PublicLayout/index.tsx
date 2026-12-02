import LoadingState from "~/components/LoadingState"
import { Outlet, useNavigation } from "react-router"
import BrandLogo from "~/components/BrandLogo"
import styles from "./styles.module.css"

const PublicLayout = () => {
  const navigation = useNavigation()
  const navigating = navigation.state === "loading" && !navigation.formMethod

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <BrandLogo />
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.container}>
          {navigating ? <LoadingState /> : <Outlet />}
        </div>
      </main>
    </div>
  )
}

export default PublicLayout
