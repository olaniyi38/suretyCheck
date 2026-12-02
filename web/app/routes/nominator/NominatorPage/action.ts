import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router"
import { hasErrors, validateNominationLagId, validateSuretyContact } from "~/lib/validation"
import { repository } from "~/services/repository"
import { NominationResultKind, NominatorIntent } from "~/types/enums"
import type { NominationResult, NominatorSession, UnlockResult } from "~/types/views"

export interface NominatorPageData {
  session: NominatorSession
}

export interface NominatorActionData {
  intent: NominatorIntent
  slot?: number
  unlockResult?: UnlockResult
  nominationResult?: NominationResult
  lagIdError?: string
  contactErrors?: Record<string, string>
}

/**
 * Resolves the nominator session for the token in the URL.
 *
 * @param args - Router loader arguments.
 * @return The session state the page should render.
 */
export function nominatorLoader({ params }: LoaderFunctionArgs): Promise<NominatorPageData> {
  const token = params.token ?? ""
  return repository.getNominatorSession(token).then((session) => ({ session }))
}

/**
 * Handles an access-code attempt or a surety nomination.
 *
 * @param args - Router action arguments.
 * @return The outcome the page renders.
 */
export function nominatorAction({
  request,
  params,
}: ActionFunctionArgs): Promise<NominatorActionData> {
  const token = params.token ?? ""

  return request.formData().then((formData) => {
    const intent = String(formData.get("intent") ?? "")

    if (intent === NominatorIntent.Unlock) {
      const code = String(formData.get("code") ?? "")
      return repository
        .unlockNominatorCase(token, code)
        .then((unlockResult) => ({ intent: NominatorIntent.Unlock, unlockResult }))
    }

    if (intent === NominatorIntent.Nominate) {
      const slot = Number(formData.get("slot"))
      const lagId = String(formData.get("lagId") ?? "").trim().toUpperCase()
      const lagIdError = validateNominationLagId(lagId)
      const contact = {
        name: String(formData.get("name") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim(),
        email: String(formData.get("email") ?? "").trim(),
      }
      const contactErrors = validateSuretyContact(contact)

      if (!Number.isInteger(slot) || slot < 1) {
        return {
          intent: NominatorIntent.Nominate,
          nominationResult: {
            kind: NominationResultKind.Failed,
            message: "Could not nominate. Try again.",
          },
        }
      }

      if (lagIdError || hasErrors(contactErrors)) {
        return { intent: NominatorIntent.Nominate, slot, lagIdError, contactErrors }
      }

      return repository
        .nominateSurety(token, { slot, lagId, replace: formData.get("replace") === "true", ...contact })
        .then((nominationResult) => ({
          intent: NominatorIntent.Nominate,
          slot,
          nominationResult,
        }))
    }

    return {
      intent: NominatorIntent.Nominate,
      nominationResult: {
        kind: NominationResultKind.Failed,
        message: "Could not nominate. Try again.",
      },
    }
  })
}
