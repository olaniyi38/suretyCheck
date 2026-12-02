import Spinner from "~/components/Spinner"
import LoadingState from "~/components/LoadingState"
import { useWorkflowRefresh } from "~/hooks/useWorkflowRefresh"
import { isLocalSupabase } from "~/lib/supabase"
import { Form, NavLink, Outlet, useLoaderData, useLocation, useNavigation } from "react-router"
import { FileText, Inbox, LogOut } from "lucide-react"
import BrandLogo from "~/components/BrandLogo"
import { getInitials } from "~/lib/format"
import { requireRegistrar } from "~/services/auth"
import { repository } from "~/services/repository"
import type { RegistrarSession } from "~/types/views"
import styles from "./styles.module.css"

export interface RegistrarLayoutData {
  session: RegistrarSession
  inboxCount: number
}

/**
 * Guards the registrar area and supplies the header data.
 *
 * @return The signed-in session and the inbox badge count.
 */
export function registrarLayoutLoader(): Promise<RegistrarLayoutData> {
  return requireRegistrar().then((session) =>
    repository
      .getDemoInboxCount()
      .then((inboxCount) => ({ session, inboxCount })),
  )
}

const RegistrarLayout = () => {
  const { session, inboxCount } = useLoaderData<RegistrarLayoutData>()
  useWorkflowRefresh()

  const navigation = useNavigation()
  const location = useLocation()
  const signingOut = navigation.state !== "idle" && navigation.formAction === "/logout"
  const navigating = navigation.state === "loading" && !navigation.formMethod &&
    navigation.location?.pathname !== location.pathname

  return (
    <div className={styles.shell}>
      <header className={styles.topBar}>
        <div className={styles.topBarInner}>
          <div className={styles.brandGroup}>
            <BrandLogo />
            {isLocalSupabase && (
              <span className={styles.demoChip}>Demo</span>
            )}
          </div>

          <nav className={styles.nav} aria-label="Registrar">
            <NavLink
              className={`${styles.navItem} ${styles.navItemActive}`}
              to="/app/cases"
            >
              <FileText className={styles.navIcon} aria-hidden="true" />
              Surety requests
            </NavLink>
          </nav>

          <div className={styles.accountGroup}>
            <span className={styles.inboxGroup}>
              <NavLink className={styles.inboxButton} to="/app/inbox">
                <Inbox className={styles.inboxIcon} aria-hidden="true" />
                Demo inbox
                <span className={styles.inboxCount}>{inboxCount}</span>
              </NavLink>
            </span>

            <span className={styles.divider} aria-hidden="true" />

            <span className={styles.account}>
              <span className={styles.avatar} aria-hidden="true">
                {getInitials(session.name)}
              </span>
              <span className={styles.accountText}>
                <span className={styles.accountName}>{session.name}</span>
                <span className={styles.accountRole}>{session.role}</span>
              </span>
            </span>

            <Form method="post" action="/logout">
              <button
                className={styles.signOut}
                type="submit"
                aria-label={signingOut ? "Signing out" : "Sign out"}
                disabled={signingOut}
              >
                {signingOut ? <Spinner size={18} /> : <LogOut className={styles.signOutIcon} aria-hidden="true" />}
              </button>
            </Form>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        {navigating ? <LoadingState /> : <Outlet />}
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>SuretyCheck · Court registry</span>
        </div>
      </footer>
    </div>
  )
}

export default RegistrarLayout
