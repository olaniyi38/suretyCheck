import { useCallback, useEffect, useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import styles from "./styles.module.css"

export enum CopyFieldKind {
  Text = "text",
  Code = "code",
}

enum CopyState {
  Idle = "idle",
  Copied = "copied",
  Failed = "failed",
}

interface CopyFieldProps {
  label: string
  value: string
  kind?: CopyFieldKind
  href?: string
  hint?: string
}

const COPY_FEEDBACK_MS = 2000

const COPY_STATE_LABELS: Record<CopyState, string> = {
  [CopyState.Idle]: "Copy",
  [CopyState.Copied]: "Copied",
  [CopyState.Failed]: "Copy failed",
}

const CopyField = ({ label, value, kind = CopyFieldKind.Text, href, hint }: CopyFieldProps) => {
  const [copyState, setCopyState] = useState<CopyState>(CopyState.Idle)
  const resetTimeoutRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimeoutRef.current !== null) {
        window.clearTimeout(resetTimeoutRef.current)
      }
    }
  }, [])

  const scheduleReset = useCallback(() => {
    if (resetTimeoutRef.current !== null) {
      window.clearTimeout(resetTimeoutRef.current)
    }
    resetTimeoutRef.current = window.setTimeout(() => {
      setCopyState(CopyState.Idle)
    }, COPY_FEEDBACK_MS)
  }, [])

  const handleCopy = useCallback(() => {
    const clipboard = navigator.clipboard
    if (!clipboard) {
      setCopyState(CopyState.Failed)
      scheduleReset()
      return
    }

    clipboard
      .writeText(value)
      .then(() => {
        setCopyState(CopyState.Copied)
        scheduleReset()
      })
      .catch(() => {
        setCopyState(CopyState.Failed)
        scheduleReset()
      })
  }, [scheduleReset, value])

  const boxClassName = kind === CopyFieldKind.Code ? `${styles.box} ${styles.codeBox}` : styles.box
  const valueClassName = kind === CopyFieldKind.Code ? styles.codeValue : styles.textValue
  const CopyIcon = copyState === CopyState.Copied ? Check : Copy

  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <span className={styles.label}>{label}</span>
        {hint && <span className={styles.hint}>{hint}</span>}
      </div>

      <div className={boxClassName}>
        {href ? (
          <a className={valueClassName} href={href} target="_blank" rel="noreferrer">
            {value}
          </a>
        ) : (
          <span className={valueClassName}>{value}</span>
        )}

        <button className={styles.copyButton} type="button" onClick={handleCopy}>
          <CopyIcon className={styles.copyIcon} aria-hidden="true" />
          {COPY_STATE_LABELS[copyState]}
        </button>
      </div>
    </div>
  )
}

export default CopyField
