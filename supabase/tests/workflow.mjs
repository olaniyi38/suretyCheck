import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"

const {
  SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, REGISTRAR_EMAIL: email, REGISTRAR_PASSWORD: password,
  TEST_INSIDE_LAG_ID = "LAG100001", TEST_OUTSIDE_LAG_ID = "LAG100002",
  TEST_UNKNOWN_LGA_ID = "LAG100003", TEST_UNVERIFIED_LAG_ID = "LAG100005",
} = process.env
assert(url && key && email && password, "Set Supabase URL, publishable key and registrar credentials.")

async function post(path, body, token) {
  const response = await fetch(url + path, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  })
  return { status: response.status, body: await response.json() }
}

async function session(path, input) {
  const { status, body } = await post("/auth/v1/" + path, input)
  assert.equal(status, 200, body.error_code)
  assert(body.access_token)
  return body.access_token
}

async function call(token, operation, input, expected = 200) {
  const response = await post("/functions/v1/workflow", { operation, input }, token)
  assert.equal(response.status, expected, `${operation}: ${response.body.error?.message ?? response.status}`)
  return response.body.result ?? response.body.error
}

const registrar = await session("token?grant_type=password", { email, password })
const nominator = await session("signup", {})
const stranger = await session("signup", {})
await call(undefined, "listCases", {}, 401)
await call(stranger, "listCases", {}, 403)
await call(stranger, "listInbox", {}, 403)
await call(stranger, "getDemoInboxCount", {}, 403)
assert(Number.isSafeInteger(await call(registrar, "getDemoInboxCount")))
await call(registrar, "listInbox", { page: 0 }, 400)
const runId = Date.now().toString(36)
console.log("Test run:", runId)

function create(test, suretiesRequired = 1) {
  return call(registrar, "createCase", {
    court: "ikeja", courtAreaLgas: [{ code: "ikeja", name: "Ikeja" }], chargeNo: `SC-TEST-${runId}-${test}`,
    defendant: { fullName: "Demo Defendant" }, nominator: { name: "Demo Nominator", relationship: "parent", phone: "08030000000" },
    bondAmountNaira: 500000, bailGrantedAt: Date.now(), suretiesRequired,
  })
}
function unlock(account, request, code) {
  return call(account, "unlockCase", { token: request.token, code })
}
function input(request, slot, extra = {}) {
  return { caseId: request.caseId, slot, ...extra }
}
function nominate(account, request, slot, lagId, operation = "nominateSurety", expected = 200) {
  return call(account, operation, input(request, slot, { lagId, nominator: { name: "Test Nominator", email: "qa@example.test" } }), expected)
}
const consent = (request, slot) => call(registrar, "confirmInPerson", input(request, slot, { suretyPresentAndAgreed: true }))
const accept = (request, slot, expected = 200) => call(registrar, "decideSurety", input(request, slot, {
  decision: "accept", faceChecked: true, note: "Paper affidavit and identity checked for QA.",
}), expected)
async function confirmationToken(request, slot) {
  for (let page = 1; ; page++) {
    const { messages, hasNext } = await call(registrar, "listInbox", { page })
    assert(messages.length <= 20)
    const message = messages.find(({ suretyId }) => suretyId === `${request.caseId}-s${slot}`)
    if (message) {
      assert.match(message.path, /^\/s\/[A-Za-z0-9_-]{43}$/)
      return message.path.slice(3)
    }
    assert(hasNext, "Expected a surety confirmation message in the inbox.")
  }
}

const full = await create("full", 2)
assert.equal(full.caseDocument.id, full.caseId)
assert.equal(full.caseDocument.defendant.fullName, "Demo Defendant")
assert.equal(full.caseDocument.suretiesRequired, 2)
assert.match(full.token, /^[A-Za-z0-9_-]{43}$/)
assert.match(full.accessCode, /^\d{6}$/)
assert.equal((await unlock(nominator, full)).kind, "code_required")
const wrongCode = full.accessCode === "000000" ? "000001" : "000000"
assert.equal((await unlock(nominator, full, wrongCode)).kind, "wrong_code")
const firstUnlock = await unlock(nominator, full, full.accessCode)
assert.equal(firstUnlock.projection.slots.length, 2)
assert(firstUnlock.projection.slots.every(({ canReplace }) => canReplace === false))
assert(!JSON.stringify(firstUnlock).includes("tokenHash"))
await call(stranger, "findSuretyIdentity", input(full, 1, { lagId: TEST_INSIDE_LAG_ID }), 403)
await call(nominator, "getCaseDetail", input(full, 1), 403)
const preview = await call(nominator, "findSuretyIdentity", input(full, 1, { lagId: TEST_INSIDE_LAG_ID }))
assert.deepEqual(Object.keys(preview.identity).sort(), ["fullName", "lagId", "maskedPhone"])
assert.equal((await nominate(nominator, full, 1, TEST_INSIDE_LAG_ID)).kind, "confirmed")
await nominate(registrar, full, 2, TEST_INSIDE_LAG_ID, "nominateSurety", 409)
assert.equal((await nominate(registrar, full, 2, TEST_OUTSIDE_LAG_ID)).kind, "confirmed")
const token = await confirmationToken(full, 1)
assert.equal((await call(stranger, "getConfirmation", { token })).defendantName, "Demo Defendant")
assert.equal((await call(stranger, "respondToConfirmation", { token, response: "agree" })).kind, "agreed")
await call(stranger, "getConfirmation", { token }, 404)
await consent(full, 2)
const reviewed = await call(registrar, "getCaseDetail", { caseId: full.caseId })
assert.deepEqual(reviewed.sureties.map(({ checks }) => checks.inCourtArea), [true, false])
assert(reviewed.sureties.every(({ handoffRequired, canReplace }) => !handoffRequired && !canReplace))
assert.deepEqual(reviewed.sureties.map(({ confirmedVia }) => confirmedVia), ["registered_phone", "in_person"])
assert.equal(reviewed.sureties[0].nominationActor.email, "qa@example.test")
assert.equal(reviewed.sureties[1].nominatedBy, "registrar")
await call(registrar, "decideSurety", input(full, 1, {
  decision: "accept", faceChecked: true, note: "Stale review.", reference: "previous-nomination",
}), 409)
await call(registrar, "decideSurety", input(full, 1, { decision: "accept" }), 400)
await call(registrar, "decideSurety", input(full, 1, { decision: "accept", faceChecked: true }), 400)
const parallel = await Promise.all([1, 2].map(() => post("/functions/v1/workflow", {
  operation: "decideSurety",
  input: input(full, 1, {
    decision: "accept", faceChecked: true, note: "Physical checks complete.", photoUnavailable: true,
  }),
}, registrar)))
assert.deepEqual(parallel.map(({ status }) => status).sort(), [200, 409])
assert.equal((await unlock(nominator, full)).projection.acceptedCount, 1)
assert.equal((await accept(full, 2)).acceptedCount, 2)
assert.equal((await call(registrar, "markBondSigned", { caseId: full.caseId })).status, "bond_signed")
assert.equal((await unlock(nominator, full)).kind, "closed")
const closed = await call(registrar, "getCaseDetail", { caseId: full.caseId })
assert(closed.sureties.every(({ display }) => !display.photoUrl))
assert.equal(closed.sureties[0].decision.photoUnavailable, true)
console.log("Passed creation, access isolation, both consent paths, concurrent acceptance and bond closure.")

const replacement = await create("replace")
await unlock(nominator, replacement, replacement.accessCode)
await call(nominator, "nominateSurety", input(replacement, 1, { lagId: TEST_INSIDE_LAG_ID, nominator: { name: "No contact" } }), 400)
assert.equal((await call(nominator, "findSuretyIdentity", input(replacement, 1, { lagId: "LAG999999" }))).kind, "not_confirmed")
await nominate(nominator, replacement, 1, TEST_INSIDE_LAG_ID)
const declineToken = await confirmationToken(replacement, 1)
await call(stranger, "respondToConfirmation", { token: declineToken, response: "decline" })
const declined = await unlock(nominator, replacement)
assert.equal(declined.projection.slots[0].state, "declined")
assert.equal(declined.projection.slots[0].canReplace, true)
const declinedDetail = await call(registrar, "getCaseDetail", { caseId: replacement.caseId })
assert.equal(declinedDetail.sureties[0].nominationActor.email, "qa@example.test")
await nominate(nominator, replacement, 1, TEST_OUTSIDE_LAG_ID, "replaceSurety")
await consent(replacement, 1)
await call(registrar, "decideSurety", input(replacement, 1, { decision: "reject", reason: "other" }), 400)
await call(registrar, "decideSurety", input(replacement, 1, { decision: "reject", reason: "other", explanation: "Test explanation" }))
assert.equal((await unlock(nominator, replacement)).projection.slots[0].reason, "Test explanation")
await nominate(nominator, replacement, 1, TEST_INSIDE_LAG_ID, "replaceSurety")
const replacedDetail = await call(registrar, "getCaseDetail", { caseId: replacement.caseId })
assert.deepEqual(replacedDetail.nominationHistory.map(({ status }) => status), ["rejected", "declined"])
assert.equal(replacedDetail.nominationHistory[0].reason, "Test explanation")
assert(replacedDetail.nominationHistory.every(({ nominationActor }) => nominationActor.email === "qa@example.test"))
assert(!JSON.stringify(replacedDetail.nominationHistory).includes("photoUrl"))
console.log("Passed lookup and contact validation, decline, rejection feedback, and replacement.")

const handoff = await create("handoff", 2)
await unlock(nominator, handoff, handoff.accessCode)
await nominate(registrar, handoff, 1, TEST_UNKNOWN_LGA_ID)
await nominate(registrar, handoff, 2, TEST_UNVERIFIED_LAG_ID)
for (const slot of [1, 2]) {
  await consent(handoff, slot)
  const detail = await call(registrar, "getCaseDetail", { caseId: handoff.caseId })
  assert.equal(detail.sureties[slot - 1].handoffRequired, true)
  assert.equal(detail.sureties[slot - 1].canReplace, false)
  await accept(handoff, slot, 409)
  await call(registrar, "handoffSurety", input(handoff, slot, { reason: "Private handoff note." }))
}
const handoffSummary = await unlock(nominator, handoff)
assert(handoffSummary.projection.slots.every(({ state, canReplace }) => state === "handed_off" && canReplace))
assert(!JSON.stringify(handoffSummary).includes("Private handoff note"))
await nominate(nominator, handoff, 1, TEST_INSIDE_LAG_ID, "replaceSurety")
const archivedHandoff = await call(registrar, "getCaseDetail", { caseId: handoff.caseId })
assert.equal(archivedHandoff.nominationHistory[0].reason, "Private handoff note.")
assert(!JSON.stringify(await unlock(nominator, handoff)).includes("nominationHistory"))
console.log("Passed unknown LGA, unverified record, registrar handoff and replacement.")

const lock = await create("lock")
await unlock(nominator, lock, lock.accessCode)
const wrong = lock.accessCode === "000000" ? "000001" : "000000"
for (let attempt = 1; attempt <= 5; attempt++) {
  assert.equal((await unlock(stranger, lock, wrong)).kind, attempt === 5 ? "locked" : "wrong_code")
}
assert.equal((await unlock(nominator, lock)).kind, "locked")
const reissued = await call(registrar, "resendAccess", { caseId: lock.caseId })
await call(nominator, "unlockCase", { token: lock.token }, 404)
assert.equal((await unlock(nominator, reissued)).kind, "code_required")
assert.equal((await unlock(nominator, reissued, reissued.accessCode)).kind, "unlocked")
console.log("Passed five-attempt lock, revoked grants, and access reissue.")

const race = await create("race", 2)
const competing = await Promise.all([1, 2].map((slot) => post("/functions/v1/workflow", {
  operation: "nominateSurety", input: input(race, slot, { lagId: TEST_INSIDE_LAG_ID }),
}, registrar)))
assert.deepEqual(competing.map(({ status }) => status).sort(), [200, 409])
const raceDetail = await call(registrar, "getCaseDetail", { caseId: race.caseId })
assert.equal(raceDetail.sureties.filter(({ lagId }) => lagId === TEST_INSIDE_LAG_ID).length, 1)
console.log("Passed competing nominations and stale review protection.")

if (process.env.SUPABASE_DB_URL && new URL(process.env.SUPABASE_DB_URL).hostname === "127.0.0.1") {
  const expired = await create("expired")
  await nominate(registrar, expired, 1, TEST_INSIDE_LAG_ID)
  const expiredToken = await confirmationToken(expired, 1)
  assert.match(expired.caseId, /^[a-f0-9-]{36}$/)
  const changed = spawnSync("psql", ["-X", "-v", "ON_ERROR_STOP=1", "-c",
    `update suretycheck.confirmation_credentials set expires_at = now() - interval '1 second' where case_id = '${expired.caseId}'`,
  ], { env: { ...process.env, PGDATABASE: "postgres",
    PGHOST: "127.0.0.1", PGPORT: new URL(process.env.SUPABASE_DB_URL).port,
    PGUSER: "postgres", PGPASSWORD: new URL(process.env.SUPABASE_DB_URL).password,
  }, encoding: "utf8" })
  assert.equal(changed.status, 0, changed.stderr)
  await call(stranger, "getConfirmation", { token: expiredToken }, 404)
  await call(stranger, "respondToConfirmation", { token: expiredToken, response: "agree" }, 404)
  assert.equal((await consent(expired, 1)).kind, "agreed")
  console.log("Passed expired-link rejection and in-person consent after link expiry.")
}
