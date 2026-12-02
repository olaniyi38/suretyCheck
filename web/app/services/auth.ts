import { registrarSession, registrarSignIn, registrarLogout } from "./supabase/auth"
import { redirect } from "react-router"
import type { RegistrarSession } from "~/types/views"

export const DEMO_REGISTRAR = { email: "registrar@suretycheck.ng", password: "suretycheck" }

export const signIn = registrarSignIn
export const signOut = registrarLogout

/**
 * Guards registrar loaders, redirecting to the sign-in page.
 *
 * @return The current session.
 */
export async function requireRegistrar(): Promise<RegistrarSession> {
  const session = await registrarSession()
  if (!session) {
    throw redirect("/login")
  }
  return session
}

/**
 * Sends an already signed-in registrar to the requests list.
 *
 * @return Nothing.
 */
export async function redirectIfSignedIn(): Promise<void> {
  if (await registrarSession()) {
    throw redirect("/app/cases")
  }
}
