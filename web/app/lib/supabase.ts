import { createClient } from "@supabase/supabase-js"

export const isLocalSupabase = import.meta.env.DEV && !!import.meta.env.VITE_SUPABASE_LOCAL_API_URL
const url = isLocalSupabase
  ? `${window.location.origin}/supabase-local`
  : import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const supabaseConfigurationError = !url || !key
  ? "Set the Supabase project URL and publishable key in web/.env.local."
  : null

function client(storageKey: string) {
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { storageKey, persistSession: false, detectSessionInUrl: false },
    global: { headers: { "X-Client-Info": "suretycheck-web" } },
  })
}

const registrar = client("suretycheck-registrar")
const publicClient = client("suretycheck-public")
export const registrarAuth = registrar?.auth
let anonymousSignIn: Promise<void> | undefined

/**
 * Invokes a workflow operation with the caller's Supabase session.
 * @param operation Backend operation name.
 * @param input Operation fields.
 * @param publicContext Whether to use the separate public session.
 * @return The operation result.
 */
export async function call<T>(operation: string, input: object = {}, publicContext = false): Promise<T> {
  const activeClient = publicContext ? publicClient : registrar
  if (!activeClient) throw new Error("Supabase is not configured.")
  const { data: { session } } = await activeClient.auth.getSession()
  if (publicContext && !session) {
    anonymousSignIn ??= activeClient.auth.signInAnonymously().then(({ error }) => {
      if (error) throw error
    }).finally(() => { anonymousSignIn = undefined })
    await anonymousSignIn
  }
  const { data: { session: authenticated } } = await activeClient.auth.getSession()
  if (!authenticated) throw new Error("Sign in first.")
  const response = await fetch(`${url}/functions/v1/workflow`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authenticated.access_token}`,
      apikey: key,
    },
    body: JSON.stringify({ operation, input }),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !body || !("result" in body)) {
    throw Object.assign(new Error(body?.error?.message ?? "The request could not be completed."), {
      code: body?.error?.code ?? (response.status === 401 ? "unauthenticated" : "internal"),
    })
  }
  return body.result as T
}
