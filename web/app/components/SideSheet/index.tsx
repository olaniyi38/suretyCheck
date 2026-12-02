import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { Sheet, SheetContent, SheetTitle } from "~/shadcn/ui/sheet"
import styles from "./styles.module.css"

interface SideSheetProps {
  open: boolean
  title: string
  header?: ReactNode
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
}

interface SideSheetContent {
  title: string
  header?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

const SideSheet = ({ open, title, header, children, footer, onClose }: SideSheetProps) => {
  // The parent clears its selected record as soon as a close is requested.
  // Keep the last rendered content long enough for Base UI to play the exit
  // transition, then clear it in `handleOpenChangeComplete` below.
  const [retainedContent, setRetainedContent] = useState<SideSheetContent | null>(null)
  const currentContent = useMemo(() => {
    return { title, header, children, footer }
  }, [children, footer, header, title])
  const displayedContent = open ? currentContent : retainedContent

  useEffect(() => {
    if (open) {
      setRetainedContent(currentContent)
    }
  }, [children, currentContent, footer, header, open, title])

  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        onClose()
      }
    },
    [onClose],
  )

  const handleOpenChangeComplete = useCallback((isOpen: boolean) => {
    if (!isOpen) {
      // Base UI has finished the close transition, so stale detail content can
      // safely be released before the next time this sheet is opened.
      setRetainedContent(null)
    }
  }, [])

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={handleOpenChangeComplete}>
      <SheetContent keepMounted side="right" className={styles.drawer}>
        {displayedContent && (
          <>
            <header className={styles.header}>
              {displayedContent.header ?? (
                <SheetTitle className={styles.title}>{displayedContent.title}</SheetTitle>
              )}
            </header>
            <div className={styles.content}>{displayedContent.children}</div>
            {displayedContent.footer && (
              <footer className={styles.footer}>{displayedContent.footer}</footer>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

export default SideSheet
export type { SideSheetProps }
