import { useCallback, useState } from "react"
import Spinner from "~/components/Spinner"
import Button from "~/components/Button"
import CopyField, { CopyFieldKind } from "~/components/CopyField"
import Modal from "~/components/Modal"
import { review } from "~/services/repository"
import { DialogDescription, DialogTitle } from "~/shadcn/ui/dialog"
import { SuretyStatus } from "~/types/enums"
import type { CaseNominator, SuretyDocument } from "~/types/documents"
import styles from "./styles.module.css"

interface Props {
  caseId: string
  caseUpdatedAt: number
  nominator?: CaseNominator
  sureties: SuretyDocument[]
  onChanged: () => Promise<unknown>
}

export default function RemoveNominator({ caseId, caseUpdatedAt, nominator, sureties, onChanged }: Props) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [receipt, setReceipt] = useState<{ link: string; accessCode: string }>()
  const affected = sureties.filter((surety) => surety.nominatedBy === "nominator" && surety.status !== SuretyStatus.AwaitingNomination)

  const handleDismiss = useCallback(() => {
    if (busy) return
    setOpen(false)
    setReceipt(undefined)
    setError("")
  }, [busy])

  const handleRemove = useCallback(() => {
    if (busy || receipt || !nominator) return
    setBusy(true)
    setError("")
    review.removeNominator({
      caseId,
      expectedCaseUpdatedAt: caseUpdatedAt,
      expectedPublicNominations: affected.map(({ slot, updatedAt }) => ({ slot, updatedAt })),
    }).then(({ token, accessCode }) => {
      const link = new URL(`/n/${token}`, window.location.origin).href
      setReceipt({ link, accessCode })
      return onChanged()
    }).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not remove the nominator. Refresh and try again.")
      return onChanged()
    }).finally(() => setBusy(false))
  }, [affected, busy, caseId, caseUpdatedAt, nominator, onChanged, receipt])

  return (
    <>
      {nominator && <Button variant="outline" onClick={() => setOpen(true)}>Remove nominator</Button>}
      {open && (
        <Modal open onDismiss={handleDismiss} contentClassName={styles.dialog} showCloseButton={!busy}>
          <div className={styles.dialogForm}>
            <DialogTitle>{receipt ? "New nominator access" : "Remove nominator?"}</DialogTitle>
            <DialogDescription>
              {receipt
                ? "The previous link and code have been revoked. Share these new credentials if access is still needed."
                : `${nominator?.name ?? "The nominator"} will be removed from this case. Public nominations attached to this nominator will be archived and their slots reopened.`}
            </DialogDescription>
            {!receipt && affected.length > 0 && (
              <div>
                <p>These sureties will be removed:</p>
                <ul>
                  {affected.map((surety) => (
                    <li key={surety.slot}>
                      Surety {surety.slot}: {surety.suretyName ?? "Unnamed surety"} ({surety.status.replaceAll("_", " ")})
                    </li>
                  ))}
                </ul>
                {affected.some((surety) => surety.status === SuretyStatus.Accepted) && (
                  <p>Accepted counts may decrease when accepted public nominations are removed.</p>
                )}
              </div>
            )}
            {receipt && <>
              <CopyField label="Nominator link" value={receipt.link} href={receipt.link} />
              <CopyField label="Six-digit access code" value={receipt.accessCode} kind={CopyFieldKind.Code} />
            </>}
            {error && <p role="alert">{error}</p>}
            <div className={styles.actions}>
              <Button variant="outline" onClick={handleDismiss} disabled={busy}>{receipt ? "Done" : "Cancel"}</Button>
              {!receipt && <Button variant="brand" onClick={handleRemove} disabled={busy}>
                {busy && <Spinner size={18} inverse />}
                {busy ? "Removing…" : "Remove nominator"}
              </Button>}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
