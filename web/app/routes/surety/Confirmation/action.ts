import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router"
import { review } from "~/services/repository"

import { ConfirmationResponse } from "~/types/enums"

export function confirmationLoader({ params }: LoaderFunctionArgs) {
  return review
    .getConfirmation(params.token ?? "")
    .then((summary) => ({ summary: summary }))
    .catch((error) => ({
      error:
        error.code === "not-found" ||
        error.code === "failed-precondition"
          ? "This link has expired or has already been used."
          : "Unable to load this link. Please try again.",
    }))
}
export function confirmationAction({ request, params }: ActionFunctionArgs) {
  return request.formData().then((form) => {
    const response = String(form.get("response"))
    if (response !== ConfirmationResponse.Agree && response !== ConfirmationResponse.Decline)
      return { error: "Choose agree or decline." }
    return review
      .respondToConfirmation(params.token ?? "", response)
      .then(() => ({ response }))
      .catch((error) => ({
        error:
          error.code === "not-found" ||
          error.code === "failed-precondition"
            ? "This link has expired or has already been used."
            : "Unable to submit your response. Please try again.",
      }))
  })
}
