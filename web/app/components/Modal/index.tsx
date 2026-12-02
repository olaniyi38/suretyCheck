import { useCallback, type ReactNode } from "react"
import { Dialog, DialogContent } from "~/shadcn/ui/dialog"
import styles from "./styles.module.css"

interface ModalProps {
  open: boolean
  onDismiss: () => void
  children: ReactNode
  contentClassName?: string
  overlayClassName?: string
  showCloseButton?: boolean
}

const Modal = ({
  open,
  onDismiss,
  children,
  contentClassName,
  overlayClassName,
  showCloseButton = true,
}: ModalProps) => {
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        onDismiss()
      }
    },
    [onDismiss],
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={`${styles.content} ${contentClassName ?? ""}`}
        overlayClassName={overlayClassName}
        showCloseButton={showCloseButton}>
        {children}
      </DialogContent>
    </Dialog>
  )
}

export default Modal
export type { ModalProps }
