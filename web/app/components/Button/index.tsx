import type { ComponentProps } from "react"
import { Button as ShadcnButton } from "~/shadcn/ui/button"
import { cn } from "~/lib/utils"
import styles from "./styles.module.css"

type ButtonProps = ComponentProps<typeof ShadcnButton>

const Button = ({ className, ...props }: ButtonProps) => {
  return <ShadcnButton className={cn(styles.button, className)} {...props} />
}

export default Button
export type { ButtonProps }
