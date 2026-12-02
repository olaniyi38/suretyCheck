import type { ReactNode } from "react"
import styles from "./styles.module.css"

interface FormSectionProps {
  step: number
  title: string
  description: string
  children: ReactNode
  expanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
}

const FormSection = ({ step, title, description, children, expanded, onExpandedChange }: FormSectionProps) => {
  const header = (
    <div className={styles.header}>
      <span className={styles.step} aria-hidden="true">
        {step}
      </span>
      <div className={styles.heading}>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.description}>{description}</p>
      </div>
    </div>
  )

  if (onExpandedChange) {
    return (
      <details className={styles.card} open={expanded} onToggle={(event) => onExpandedChange(event.currentTarget.open)}>
        <summary className={styles.summary}>
          {header}
          <span className={styles.chevron} aria-hidden="true">⌄</span>
        </summary>
        <div className={styles.body}>{children}</div>
      </details>
    )
  }

  return (
    <section className={styles.card}>
      {header}
      <div className={styles.body}>{children}</div>
    </section>
  )
}

export default FormSection
