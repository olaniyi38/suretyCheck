import { redirect } from "react-router"
import { signOut } from "~/services/auth"

/**
 * Clears the demo session and returns to the sign-in page.
 *
 * @return A redirect response.
 */
export function logoutAction(): Promise<Response> {
  return signOut().then(() => redirect("/login"))
}
