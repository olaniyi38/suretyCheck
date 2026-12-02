import { call, registrarAuth } from "~/lib/supabase"
import type { RegistrarSession } from "~/types/views"

/**
 * Reads the current registrar's server-authorized session.
 * @return The current session, if it has registrar access.
 */
export async function registrarSession(): Promise<RegistrarSession | null> {
  if (!registrarAuth) throw new Error("Supabase is not configured.")
  const { data } = await registrarAuth.getSession()
  if (!data.session) return null
  try {
    const account = await call<{ email?: string; name: string }>("registrarSession")
    return { email: account.email ?? "", name: account.name, role: "Court registrar" }
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === "permission-denied" || code === "unauthenticated") return null
    throw error
  }
}

/**
 * Signs in with email and checks registrar membership.
 * @param email Registrar's email.
 * @param password Registrar's password.
 * @return The authorized session.
 */
export async function registrarSignIn(email: string, password: string): Promise<RegistrarSession> {
  if (!registrarAuth) throw new Error("Supabase is not configured.")
  const { error } = await registrarAuth.signInWithPassword({ email, password })
  if (error) throw error
  const session = await registrarSession()
  if (!session) {
    await registrarAuth.signOut({ scope: "local" })
    throw new Error("Registrar access required.")
  }
  return session
}

/**
 * Clears the registrar session for this browser instance.
 * @return Nothing.
 */
export async function registrarLogout(): Promise<void> {
  await registrarAuth?.signOut({ scope: "local" })
}
