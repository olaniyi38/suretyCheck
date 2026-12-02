import type { CSSProperties } from "react"
import styles from "./styles.module.css"

interface SpinnerProps {
  size?: number
  inverse?: boolean
}

export default function Spinner({ size = 24, inverse = false }: SpinnerProps) {
  const style = { "--spinner-size": `${size}px` } as CSSProperties
  const className = inverse ? `${styles.spinner} ${styles.inverse}` : styles.spinner

  return <span aria-hidden="true" className={className} style={style} />
}
