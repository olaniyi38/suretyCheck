import type { ReactNode } from "react"
import { Link } from "react-router"
import { ChevronLeft } from "lucide-react"
import styles from "./styles.module.css"

interface PageHeaderBackLink {
  to: string
  label: string
}

interface PageHeaderProps {
  backLink?: PageHeaderBackLink
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}

const PageHeader = ({ backLink, eyebrow, title, description, actions }: PageHeaderProps) => {
  return (
    <header className={styles.header}>
      <div className={styles.text}>
        {backLink && (
          <Link className={styles.backLink} to={backLink.to}>
            <ChevronLeft className={styles.backIcon} aria-hidden="true" />
            {backLink.label}
          </Link>
        )}
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        <h1 className={styles.title}>{title}</h1>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}

export default PageHeader
export type { PageHeaderBackLink }
