import { useCallback, useState } from "react"
import Spinner from "~/components/Spinner"
import Button from "~/components/Button"
import CopyField, { CopyFieldKind } from "~/components/CopyField"
import Modal from "~/components/Modal"
import { review } from "~/services/repository"
import { DialogDescription, DialogTitle } from "~/shadcn/ui/dialog"
import styles from "./styles.module.css"

interface Props {
  caseId: string
  hasNominator: boolean
  onChanged: () => void
}

export default function ReissueAccess({ caseId, hasNominator, onChanged }: Props) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [receipt, setReceipt] = useState<{ link: string; accessCode: string }>()

  const handleOpen = useCallback(() => setOpen(true), [])
  const handleDismiss = useCallback(() => {
    if (busy) return
    setOpen(false)
    setReceipt(undefined)
    setError("")
  }, [busy])
  const handleReissue = useCallback(() => {
    if (busy || receipt) return
    setBusy(true)
    setError("")
    const request = review.reissueAccess(caseId)
    request.then(({ token, accessCode }) => {
      const link = new URL(`/n/${token}`, window.location.origin).href
      setReceipt({ link, accessCode })
      onChanged()
    }).catch((error: unknown) => {
      setError(error instanceof Error ? error.message : "Could not reissue access. Try again.")
    }).finally(() => setBusy(false))
  }, [busy, caseId, onChanged, receipt])

  return (
    <>
      <Button variant="outline" onClick={handleOpen}>Reissue access</Button>
      {open && (
        <Modal open onDismiss={handleDismiss} contentClassName={styles.dialog} showCloseButton={!busy}>
          <div className={styles.dialogForm}>
            <DialogTitle>{receipt ? "New nominator access" : "Reissue nominator access?"}</DialogTitle>
            <DialogDescription>
              {receipt
                ? hasNominator
                  ? "Share the new link and code with the nominator."
                  : "Share the new link and code with anyone who needs access."
                : "This replaces the old link and code and ends any unlocked nominator sessions."}
            </DialogDescription>
            {receipt && (
              <>
                <CopyField label="Nominator link" value={receipt.link} href={receipt.link} />
                <CopyField label="Six-digit access code" value={receipt.accessCode} kind={CopyFieldKind.Code} />
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <div className={styles.actions}>
              <Button variant="outline" onClick={handleDismiss} disabled={busy}>
                {receipt ? "Done" : "Cancel"}
              </Button>
              {!receipt && (
                <Button variant="brand" onClick={handleReissue} disabled={busy}>
                  {busy && <Spinner size={18} inverse />}
                  {busy ? "Reissuing…" : "Reissue access"}
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
