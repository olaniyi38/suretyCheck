import type { ReactNode } from "react"
import styles from "./styles.module.css"

interface FormSectionProps {
  step: number
  title: string
  description: string
  children: ReactNode
}

const FormSection = ({ step, title, description, children }: FormSectionProps) => {
  return (
    <section className={styles.card}>
      <header className={styles.header}>
        <span className={styles.step} aria-hidden="true">
          {step}
        </span>
        <div className={styles.heading}>
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.description}>{description}</p>
        </div>
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  )
}

export default FormSection
