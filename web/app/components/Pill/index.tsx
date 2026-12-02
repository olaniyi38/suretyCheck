import { cn } from "~/lib/utils"
import styles from "./styles.module.css"

interface PillProps {
  text: string
  textColor: string
  backgroundColor: string
  borderColor?: string
  containerStyle?: string
}

const Pill = ({ text, textColor, backgroundColor, borderColor, containerStyle }: PillProps) => {
  return (
    <span
      className={cn(styles.pill, containerStyle)}
      style={{
        color: textColor,
        backgroundColor,
        border: borderColor ? "1px solid" : undefined,
        borderColor,
      }}>
      {text}
    </span>
  )
}

export default Pill
export type { PillProps }
