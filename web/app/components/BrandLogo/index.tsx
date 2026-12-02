import styles from "./styles.module.css"

export enum BrandLogoSize {
  Sm = "sm",
  Md = "md",
}

interface BrandLogoProps {
  size?: BrandLogoSize
  withWordmark?: boolean
}

const MARK_CLASS_NAMES: Record<BrandLogoSize, string> = {
  [BrandLogoSize.Sm]: styles.markSmall,
  [BrandLogoSize.Md]: styles.markMedium,
}

const BrandLogo = ({ size = BrandLogoSize.Md, withWordmark = true }: BrandLogoProps) => {
  const markClassName = MARK_CLASS_NAMES[size]

  return (
    <span className={styles.brand}>
      <svg
        className={`${styles.mark} ${markClassName}`}
        viewBox="0 0 32 32"
        role="img"
        aria-label="SuretyCheck"
        focusable="false">
        <rect className={styles.markBackground} width="32" height="32" rx="9" />
        <path
          className={styles.markOutline}
          d="M10 7.5h10.4a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4h-6.1L10.5 23v-2.5h-.5a4 4 0 0 1-4-4v-5a4 4 0 0 1 4-4z"
        />
        <path className={styles.markCheck} d="M11.8 14.1l2.4 2.4 5-5" />
        <circle className={styles.markDot} cx="24.8" cy="7.4" r="1.7" />
      </svg>
      {withWordmark && <span className={styles.wordmark}>SuretyCheck</span>}
    </span>
  )
}

export default BrandLogo
