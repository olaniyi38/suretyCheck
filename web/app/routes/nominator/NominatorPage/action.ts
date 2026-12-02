import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router"
import { hasErrors, normalisePhone, validateNominationLagId, validateNominatorDetails } from "~/lib/validation"
import { repository } from "~/services/repository"
import { NominationResultKind, NominatorIntent, NominatorSessionKind, Relationship } from "~/types/enums"
import type { NominationResult, NominatorSession, UnlockResult } from "~/types/views"

export interface NominatorPageData {
  session?: NominatorSession
  loadError?: string
}

const NOMINATOR_LOAD_ERROR = "We couldn’t load this surety request. Try again."

export interface NominatorActionData {
  intent: NominatorIntent
  slot?: number
  unlockResult?: UnlockResult
  nominationResult?: NominationResult
  lagIdError?: string
  contactErrors?: Record<string, string>
  nominatorDetailsErrors?: Record<string, string>
}

/**
 * Resolves the nominator session for the token in the URL.
 *
 * @param args - Router loader arguments.
 * @return The session state the page should render.
 */
export function nominatorLoader({ params }: LoaderFunctionArgs): Promise<NominatorPageData> {
  const token = params.token ?? ""
  return repository.getNominatorSession(token).then(
    (session) => ({ session }),
    (error: unknown) => {
      if (error && typeof error === "object" && "code" in error && error.code === "not-found") {
        return { session: { kind: NominatorSessionKind.Invalid } }
      }
      return { loadError: NOMINATOR_LOAD_ERROR }
    },
  )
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

      if (!Number.isInteger(slot) || slot < 1) {
        return {
          intent: NominatorIntent.Nominate,
          nominationResult: {
            kind: NominationResultKind.Failed,
            message: "Could not nominate. Try again.",
          },
        }
      }

      if (lagIdError) {
        return { intent: NominatorIntent.Nominate, slot, lagIdError }
      }

      return repository
        .nominateSurety(token, { slot, lagId, replace: formData.get("replace") === "true" })
        .then((nominationResult) => ({
          intent: NominatorIntent.Nominate,
          slot,
          nominationResult,
        }))
    }

    if (intent === NominatorIntent.SaveDetails) {
      const nominator = {
        name: String(formData.get("name") ?? "").trim(),
        relationship: String(formData.get("relationship") ?? ""),
        phone: String(formData.get("phone") ?? "").trim(),
        email: String(formData.get("email") ?? "").trim(),
      }
      const nominatorDetailsErrors = validateNominatorDetails(nominator)
      if (hasErrors(nominatorDetailsErrors)) {
        return { intent: NominatorIntent.SaveDetails, nominatorDetailsErrors }
      }
      return repository.saveNominatorDetails(token, {
        ...nominator,
        relationship: nominator.relationship as Relationship,
        phone: normalisePhone(nominator.phone),
        email: nominator.email || undefined,
      }).then(
        () => ({ intent: NominatorIntent.SaveDetails }),
        (error: unknown) => ({
          intent: NominatorIntent.SaveDetails,
          nominatorDetailsErrors: {
            general: error instanceof Error ? error.message : "Could not save your details. Try again.",
          },
        }),
      )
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
