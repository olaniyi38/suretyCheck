import { redirect, type ActionFunctionArgs } from "react-router"
import { redirectIfSignedIn, signIn } from "~/services/auth"

export interface LoginActionData {
  error: string
}

const MISSING_FIELDS_MESSAGE = "Enter your email and password."
const INVALID_CREDENTIALS_MESSAGE = "Email or password is not correct."

/**
 * Sends a signed-in registrar straight to the requests list.
 *
 * @return Nothing.
 */
export function loginLoader(): Promise<void> {
  return redirectIfSignedIn()
}

/**
 * Validates the sign-in form and writes the demo session.
 *
 * @param args - Router action arguments carrying the submitted form.
 * @return The redirect on success or an error message.
 */
export function loginAction({ request }: ActionFunctionArgs): Promise<LoginActionData | Response> {
  return request.formData().then((formData) => {
    const email = String(formData.get("email") ?? "")
    const password = String(formData.get("password") ?? "")

    if (!email.trim() || !password) {
      return { error: MISSING_FIELDS_MESSAGE }
    }

    return signIn(email, password)
      .then(() => redirect("/app/cases"))
      .catch(() => ({ error: INVALID_CREDENTIALS_MESSAGE }))
  })
}
