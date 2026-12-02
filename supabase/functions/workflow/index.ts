import {createCase, getCaseDetail, getDemoInboxCount, listCases, listInbox, removeNominator, resendAccess, saveNominatorDetails, unlockCase} from "./cases.ts";
import {
  confirmInPerson, decideSurety, findSuretyIdentity, handoffSurety, removeSurety,
  markBondSigned, nominateSurety, replaceSurety, retrySuretyReview,
} from "./sureties.ts";
import {type Account, type Database, connect, isInput, requireRegistrar, WorkflowError} from "./support.ts";

const operations = {
  registrarSession: (account: Account) => ({uid: account.uid, name: requireRegistrar(account), email: account.email}),
  createCase, getCaseDetail, getDemoInboxCount, listCases, listInbox, removeNominator, resendAccess, saveNominatorDetails, unlockCase,
  confirmInPerson, decideSurety, findSuretyIdentity, handoffSurety, removeSurety,
  markBondSigned, nominateSurety, replaceSurety, retrySuretyReview,
};

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "apikey, authorization, content-type, x-client-info",
};
const statusFor: Record<string, number> = {
  "unauthenticated": 401, "permission-denied": 403, "not-found": 404, "invalid-argument": 400,
  "failed-precondition": 409, "already-exists": 409, "resource-exhausted": 429, "unavailable": 503,
};

async function authenticate(request: Request, db: Database): Promise<Account> {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) throw new WorkflowError("unauthenticated", "Sign in first.");
  const response = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: {authorization, apikey: Deno.env.get("SUPABASE_ANON_KEY")!},
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new WorkflowError("unauthenticated", "Sign in first.");
  const user: {id: string; email?: string; is_anonymous?: boolean} = await response.json();
  const [registrar] = await db<{name: string}[]>`select name from suretycheck.registrars where user_id = ${user.id}`;
  return {uid: user.id, email: user.email, anonymous: user.is_anonymous === true, registrarName: registrar?.name, db};
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, {headers: cors});
  if (request.method !== "POST") return new Response(null, {status: 405, headers: cors});
  const db = connect();
  try {
    const account = await authenticate(request, db);
    const body: unknown = await request.json().catch(() => null);
    if (!isInput(body)) {
      throw new WorkflowError("invalid-argument", "Invalid request.");
    }
    const {operation} = body;
    if (typeof operation !== "string" || !Object.hasOwn(operations, operation)) {
      throw new WorkflowError("invalid-argument", "Unknown operation.");
    }
    const input = body.input ?? {};
    if (!isInput(input)) {
      throw new WorkflowError("invalid-argument", "Invalid request.");
    }
    const result = await operations[operation as keyof typeof operations](account, input);
    return Response.json({result}, {headers: cors});
  } catch (error) {
    if (error instanceof WorkflowError) {
      return Response.json({error: {code: error.code, message: error.message}}, {
        status: statusFor[error.code] ?? 400, headers: cors,
      });
    }
    const diagnostic = error instanceof Error ? error.name : "Unknown error";
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    console.error("Workflow request failed", diagnostic, code);
    return Response.json({error: {code: "internal", message: "The request could not be completed."}}, {status: 500, headers: cors});
  } finally {
    await db.end({timeout: 1});
  }
});
