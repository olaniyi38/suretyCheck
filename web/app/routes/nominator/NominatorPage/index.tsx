import { Fragment, useCallback, useEffect, useState } from "react"
import { useActionData, useLoaderData, useParams } from "react-router"
import { Lock } from "lucide-react"
import CaseSummaryCard from "~/components/CaseSummaryCard"
import DemoModeNote from "~/components/DemoModeNote"
import SuretySlotCard from "~/components/SuretySlotCard"
import { useWorkflowRefresh } from "~/hooks/useWorkflowRefresh"
import { getSlotActionLabel } from "~/lib/status"
import {
  NominationResultKind,
  NominatorIntent,
  NominatorSessionKind,
  SlotAction,
  UnlockResultKind,
} from "~/types/enums"
import type { NominatorActionData, NominatorPageData } from "./action"
import AccessForm from "./AccessForm"
import NominationForm from "./NominationForm"
import NominatorDetailsForm from "./NominatorDetailsForm"
import LoadFailure from "./LoadFailure"
import styles from "./styles.module.css"

const NominatorPage = () => {
  const { session, loadError } = useLoaderData<NominatorPageData>()
  const actionData = useActionData<NominatorActionData>()
  const { token = "" } = useParams()
  const [openSlot, setOpenSlot] = useState<number | null>(null)

  useWorkflowRefresh(session?.kind === NominatorSessionKind.Unlocked)

  const handleOpenSlot = useCallback((slot: number) => {
    setOpenSlot(slot)
  }, [])

  const handleCloseSlot = useCallback(() => {
    setOpenSlot(null)
  }, [])

  useEffect(() => {
    if (actionData?.intent !== NominatorIntent.Nominate) {
      return
    }
    if (actionData.nominationResult?.kind === NominationResultKind.Confirmed) {
      setOpenSlot(null)
    }
  }, [actionData])

  if (!session) {
    return <LoadFailure message={loadError} />
  }

  if (session.kind === NominatorSessionKind.Invalid) {
    return (
      <div className={styles.statusPage}>
        <section className={styles.statusCard}>
          <span className={styles.statusMark} aria-hidden="true">
            <Lock className={styles.statusIcon} />
          </span>
          <h1 className={styles.statusTitle}>This link has expired</h1>
          <p className={styles.statusText}>Contact the registry.</p>
        </section>
        <DemoModeNote />
      </div>
    )
  }

  if (session.kind === NominatorSessionKind.Locked) {
    return (
      <div className={styles.statusPage}>
        <section className={styles.statusCard}>
          <span className={styles.statusMark} aria-hidden="true">
            <Lock className={styles.statusIcon} />
          </span>
          <h1 className={styles.statusTitle}>Too many attempts</h1>
          <p className={styles.statusText}>Ask the registry for new access.</p>
        </section>
        <DemoModeNote />
      </div>
    )
  }

  if (session.kind === NominatorSessionKind.CodeRequired) {
    const unlockResult =
      actionData?.intent === NominatorIntent.Unlock ? actionData.unlockResult : undefined
    const wrongCodeResult =
      unlockResult?.kind === UnlockResultKind.WrongCode ? unlockResult : undefined

    return <AccessForm attemptsLeft={session.attemptsLeft} unlockResult={wrongCodeResult} />
  }

  if (session.kind === NominatorSessionKind.Closed) {
    return (
      <div className={styles.page}>
        <p className={styles.eyebrow}>Surety request</p>
        <section className={styles.closedCard}>
          <h1 className={styles.closedTitle}>This case is closed</h1>
          <p className={styles.closedText}>
            The bond has been signed. This link no longer works.
          </p>
        </section>
        <div className={styles.demoNote}>
          <DemoModeNote />
        </div>
      </div>
    )
  }

  const { caseView } = session

  if (caseView.nominatorRequired) {
    const errors = actionData?.intent === NominatorIntent.SaveDetails
      ? actionData.nominatorDetailsErrors
      : undefined
    return (
      <div className={styles.page}>
        <p className={styles.eyebrow}>Surety request</p>
        <div className={styles.layout}>
          <div className={styles.summaryColumn}>
            <CaseSummaryCard summary={caseView.summary} />
          </div>
          <div className={styles.slotsColumn}>
            <NominatorDetailsForm errors={errors} />
            <div className={styles.demoNote}><DemoModeNote /></div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <p className={styles.eyebrow}>Surety request</p>

      <div className={styles.layout}>
        <div className={styles.summaryColumn}>
          <CaseSummaryCard summary={caseView.summary} />
        </div>

        <div className={styles.slotsColumn}>
          <h1 className={styles.slotsTitle}>Sureties</h1>

          <div className={styles.slotsList}>
            {caseView.slots.map((slot) => {
              const isOpen = openSlot === slot.slot
              const slotActionData =
                actionData?.intent === NominatorIntent.Nominate && actionData.slot === slot.slot
                  ? actionData
                  : undefined
              const formTitle =
                slot.action === SlotAction.Replace
                  ? "Nominate a replacement"
                  : "Nominate a surety"

              return (
                <Fragment key={slot.slot}>
                  <SuretySlotCard
                    slotNumber={slot.slot}
                    statusLabel={slot.statusLabel}
                    suretyName={slot.suretyName}
                    tone={slot.tone}
                    note={slot.note}
                    actionLabel={getSlotActionLabel(slot.action)}
                    onAction={
                      slot.action !== SlotAction.None
                        ? () => handleOpenSlot(slot.slot)
                        : undefined
                    }
                  />

                  {isOpen && (
                    <NominationForm
                      key={token}
                      token={token}
                      slotNumber={slot.slot}
                      title={formTitle}
                      replace={slot.action === SlotAction.Replace}
                      lagIdError={slotActionData?.lagIdError}
                      nominationResult={slotActionData?.nominationResult}
                      onCancel={handleCloseSlot}
                    />
                  )}
                </Fragment>
              )
            })}
          </div>

          <p className={styles.followNote}>
            You can follow progress here. The court registry makes the final decision.
          </p>

          <div className={styles.demoNote}>
            <DemoModeNote />
          </div>
        </div>
      </div>
    </div>
  )
}

export default NominatorPage
