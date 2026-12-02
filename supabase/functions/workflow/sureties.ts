import {type Identity, lookupIdentity, maskPhone, parseLagId} from "./identity.ts";
import {addressLga, addressStreet, normalisePlace, requiresHandoff} from "./review.ts";
import {CaseStatus, IdentityLookupKind, NominationResultKind, RejectReason, ReviewDecision, SuretyStatus} from "./states.ts";
import {
  type Account, type CaseRecord, type Input, type Surety, type SuretyRow,
  caseId, ensureCaseAccess, ensureOpen,
  issueToken, loadCase, loadSurety, requireRegistrar,
  saveCase, saveSurety, slotNumber, text, transact, WorkflowError,
} from "./support.ts";

const maxLookupsPerMinute = 12;
const minuteMs = 60_000;

async function reserveLookup(account: Account, id: string, slot?: number, replace = false) {
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    await ensureCaseAccess(tx, account, id);
    const current = slot === undefined ? undefined : await loadSurety(tx, id, slot);
    if (slot !== undefined) checkNominationSlot(current, replace);
    const minute = Math.floor(Date.now() / minuteMs);
    const [budget] = await tx<{count: number}[]>`
      insert into suretycheck.identity_lookup_budget as budget (case_id, minute, count)
      values (${id}, ${minute}, 1)
      on conflict (case_id) do update set minute = excluded.minute,
        count = case when budget.minute = excluded.minute then budget.count + 1 else 1 end
      where budget.minute <> excluded.minute or budget.count < ${maxLookupsPerMinute}
      returning count
    `;
    if (!budget) throw new WorkflowError("resource-exhausted", "Wait a minute and try again.");
    return {surety: current?.record, nominator: record.nominator};
  });
}

export async function findSuretyIdentity(account: Account, input: Input) {
  const id = caseId(input.caseId);
  const lagId = parseLagId(input.lagId);
  await reserveLookup(account, id);
  const identity = await lookupIdentity(lagId);
  await transact(account.db, async (tx) => {
    ensureOpen(await loadCase(tx, id));
    await ensureCaseAccess(tx, account, id);
  });
  if (!identity) return {kind: IdentityLookupKind.NotConfirmed};
  if (account.registrarName && !account.anonymous) {
    requireRegistrar(account);
    return {kind: IdentityLookupKind.Found, identity: {
      lagId, fullName: identity.fullName, phone: identity.phone,
      email: identity.email, address: identity.address, photoUrl: identity.photoUrl,
    }};
  }
  return {kind: IdentityLookupKind.Found, identity: {lagId, fullName: identity.fullName, maskedPhone: maskPhone(identity.phone)}};
}

/**
 * Verifies that a slot still allows the requested nomination operation.
 * @param current The saved slot and its database-derived replacement eligibility.
 * @param replace Whether this is a replacement.
 * @return The eligible surety record.
 */
function checkNominationSlot(current: SuretyRow | undefined, replace: boolean): Surety {
  const eligible = replace ? current?.replaceable === true : current?.record.status === SuretyStatus.AwaitingNomination;
  if (!current || !eligible) {
    throw new WorkflowError("failed-precondition", "This slot can no longer be changed.");
  }
  return current.record;
}

function nominationActor(account: Account, record: CaseRecord) {
  if (account.registrarName && !account.anonymous) {
    return {uid: account.uid, name: account.registrarName, email: account.email};
  }
  if (!record.nominator) throw new WorkflowError("failed-precondition", "Save nominator details before nominating a surety.");
  return {
    uid: account.uid,
    name: record.nominator.name,
    phone: record.nominator.phone,
    ...(record.nominator.email ? {email: record.nominator.email} : {}),
  };
}

async function nominate(account: Account, input: Input, replace: boolean) {
  const id = caseId(input.caseId);
  const slot = slotNumber(input.slot);
  const lagId = parseLagId(input.lagId);
  const original = await reserveLookup(account, id, slot, replace);
  const identity = await lookupIdentity(lagId);
  const result = await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    await ensureCaseAccess(tx, account, id);
    if (JSON.stringify(record.nominator ?? null) !== JSON.stringify(original.nominator ?? null)) {
      throw new WorkflowError("failed-precondition", "The nominator details changed during lookup. Try again.");
    }
    const actor = nominationActor(account, record);
    const slotRow = await loadSurety(tx, id, slot);
    const current = checkNominationSlot(slotRow, replace);
    if (current.updatedAt !== original.surety?.updatedAt) {
      throw new WorkflowError("failed-precondition", "This slot can no longer be changed.");
    }
    if (!identity) return {result: {kind: NominationResultKind.NotConfirmed}};
    const [duplicate] = await tx`
      select 1 from suretycheck.sureties where case_id = ${id} and slot <> ${slot}
      and record->>'lagId' = ${lagId} and not replaceable
    `;
    if (duplicate) throw new WorkflowError("already-exists", "This surety is already nominated for this case.");
    const now = Date.now();
    await saveSurety(tx, {
      id: current.id, caseId: id, slot, lagId, nominationActor: actor,
      suretyName: identity.fullName, nominatedBy: account.registrarName ? "registrar" : "nominator",
      // Keep the nomination retryable if the automatic evidence request fails.
      status: SuretyStatus.AgreementRecorded, nominationCheck: {found: true}, nominatedAt: now, updatedAt: now,
    });
    await saveCase(tx, {...record, updatedAt: now});
    return {
      result: {kind: NominationResultKind.Confirmed},
      expected: {id: current.id, updatedAt: now, lagId},
    };
  });
  if (result.result.kind !== NominationResultKind.Confirmed) return result.result;
  try {
    await fetchReview(account, id, slot, result.expected);
    return result.result;
  } catch {
    return {...result.result, info: "Nomination saved. Identity review is pending and can be retried by the registrar."};
  }
}

export const nominateSurety = (account: Account, input: Input) => nominate(account, input, false);
export const replaceSurety = (account: Account, input: Input) => nominate(account, input, true);

function reviewEvidence(record: CaseRecord, identity: Identity | null, now: number) {
  const lga = identity ? addressLga(identity.address) : null;
  const inCourtArea = !!lga && record.courtAreaLgas.some(({name}) => normalisePlace(name) === lga);
  const blockers: string[] = [];
  if (!identity) blockers.push("LASRRA record was not found.");
  if (identity && !identity.verified) blockers.push("LASRRA record is not verified.");
  if (identity && !lga) blockers.push("LASRRA address LGA is unavailable.");
  if (identity && !identity.photoUrl) blockers.push("LASRRA photo is unavailable.");
  return {
    outcome: inCourtArea && !blockers.length ? "corroborated" : "check_needed",
    reviewBlockers: blockers,
    checks: {found: !!identity, verified: identity?.verified ?? false, addressLga: lga,
      inCourtArea, photoAvailable: !!identity?.photoUrl, checkedAt: now},
    display: identity ? {
      fullName: identity.fullName, maskedPhone: maskPhone(identity.phone), registeredYear: identity.registeredYear,
      addressLga: lga, street: addressStreet(identity.address, lga), fullAddress: identity.address,
      ...(identity.photoUrl ? {photoUrl: identity.photoUrl} : {}),
    } : undefined,
  };
}

/** Fetches evidence for an agreed nomination with a locked recheck.
 * @param account Registrar account.
 * @param id Case ID.
 * @param slot Surety slot.
 * @return The review reference.
 */
async function fetchReview(
  account: Account,
  id: string,
  slot: number,
  expected?: {id: string; updatedAt: number; lagId: string},
) {
  const original = await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    await ensureCaseAccess(tx, account, id);
    const surety = (await loadSurety(tx, id, slot))?.record;
    if ((surety?.status !== SuretyStatus.AgreementRecorded && surety?.status !== SuretyStatus.AwaitingSurety) || !surety.lagId) {
      throw new WorkflowError("failed-precondition", "This nomination is no longer awaiting a check.");
    }
    if (expected && (surety.id !== expected.id || surety.updatedAt !== expected.updatedAt || surety.lagId !== expected.lagId)) {
      throw new WorkflowError("failed-precondition", "This nomination has changed.");
    }
    return {...surety, lagId: surety.lagId};
  });
  const identity = await lookupIdentity(original.lagId);
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    await ensureCaseAccess(tx, account, id);
    const surety = (await loadSurety(tx, id, slot))?.record;
    if ((surety?.status !== SuretyStatus.AgreementRecorded && surety?.status !== SuretyStatus.AwaitingSurety) ||
        surety.id !== original.id || surety.updatedAt !== original.updatedAt ||
        surety.lagId !== original.lagId) {
      throw new WorkflowError("failed-precondition", "This nomination has changed.");
    }
    const now = Date.now();
    const reference = issueToken().slice(0, 12);
    await saveSurety(tx, {...surety, ...reviewEvidence(record, identity, now),
      status: SuretyStatus.AwaitingReview, reference, updatedAt: now});
    await saveCase(tx, {...record, updatedAt: now});
    return {kind: "agreed", reference};
  });
}

export async function confirmInPerson(account: Account, input: Input) {
  requireRegistrar(account);
  if (input.suretyPresentAndAgreed !== true) {
    throw new WorkflowError("invalid-argument", "Record the surety’s consent first.");
  }
  const id = caseId(input.caseId);
  const slot = slotNumber(input.slot);
  const {updatedAt} = input;
  if (typeof updatedAt !== "number" || !Number.isSafeInteger(updatedAt)) {
    throw new WorkflowError("invalid-argument", "Invalid nomination update time.");
  }
  await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    const surety = (await loadSurety(tx, id, slot))?.record;
    if (surety?.status !== SuretyStatus.AwaitingSurety || surety.updatedAt !== updatedAt) {
      throw new WorkflowError("failed-precondition", "This nomination has changed.");
    }
    const now = Date.now();
    await saveSurety(tx, {...surety, status: SuretyStatus.AgreementRecorded,
      confirmedVia: "in_person", confirmedAt: now, confirmedBy: account.uid, updatedAt: now});
    await saveCase(tx, {...record, updatedAt: now});
  });
  return await fetchReview(account, id, slot);
}

export async function retrySuretyReview(account: Account, input: Input) {
  requireRegistrar(account);
  return await fetchReview(account, caseId(input.caseId), slotNumber(input.slot));
}

export async function decideSurety(account: Account, input: Input) {
  const name = requireRegistrar(account);
  const id = caseId(input.caseId);
  const slot = slotNumber(input.slot);
  const {decision, reason, note, explanation, faceChecked, reference} = input;
  if (decision !== ReviewDecision.Accept && decision !== ReviewDecision.Reject) {
    throw new WorkflowError("invalid-argument", "Choose accept or reject.");
  }
  if (typeof reference !== "string" || !reference) {
    throw new WorkflowError("invalid-argument", "Invalid review reference.");
  }
  const accepted = decision === ReviewDecision.Accept;
  let details;
  if (accepted) {
    if (faceChecked !== true) {
      throw new WorkflowError("invalid-argument", "Confirm the physical check.");
    }
    details = {
      faceChecked: true,
      identityMethod: input.photoUnavailable === true ? "presented_identification" as const : "lasrra_photo" as const,
      note: text(note, "physical check note", 1000),
      ...(input.photoUnavailable === true ? {photoUnavailable: true} : {}),
    };
  } else {
    if (reason !== RejectReason.FaceMismatch && reason !== RejectReason.DeclinedAtCounter && reason !== RejectReason.Other) {
      throw new WorkflowError("invalid-argument", "Choose a rejection reason.");
    }
    details = reason === RejectReason.Other
      ? {reason, explanation: text(explanation, "explanation", 1000)}
      : {reason};
  }
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    const surety = (await loadSurety(tx, id, slot))?.record;
    if (surety?.status !== SuretyStatus.AwaitingReview || reference !== surety.reference) {
      throw new WorkflowError("failed-precondition", "This surety is not awaiting review.");
    }
    if (requiresHandoff(surety)) throw new WorkflowError("failed-precondition", "This surety requires handoff.");
    const now = Date.now();
    const status = accepted ? SuretyStatus.Accepted : SuretyStatus.Rejected;
    const acceptedCount = record.acceptedCount + Number(accepted);
    const caseStatus = acceptedCount >= record.suretiesRequired ? CaseStatus.SuretiesVerified : CaseStatus.AwaitingSureties;
    await saveSurety(tx, {...surety, status, updatedAt: now,
      decision: {...details, decidedBy: account.uid, decidedByName: name, decidedAt: now}});
    await saveCase(tx, {...record, status: caseStatus, acceptedCount, updatedAt: now});
    return {status, acceptedCount};
  });
}

export async function handoffSurety(account: Account, input: Input) {
  const name = requireRegistrar(account);
  const id = caseId(input.caseId);
  const slot = slotNumber(input.slot);
  const reason = text(input.reason, "handoff reason", 1000);
  const photoUnavailable = input.photoUnavailable === true;
  const {reference} = input;
  if (typeof reference !== "string" || !reference) {
    throw new WorkflowError("invalid-argument", "Invalid review reference.");
  }
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    const surety = (await loadSurety(tx, id, slot))?.record;
    if (surety?.status !== SuretyStatus.AwaitingReview ||
      reference !== surety.reference ||
      !(requiresHandoff(surety) || (photoUnavailable && surety.checks?.photoAvailable))) {
      throw new WorkflowError("failed-precondition", "This surety cannot be handed off.");
    }
    const now = Date.now();
    await saveSurety(tx, {...surety, status: SuretyStatus.HandedOff, updatedAt: now, handoff: {
      reason, by: account.uid, byName: name, at: now, ...(photoUnavailable ? {photoUnavailable} : {}),
    }});
    await saveCase(tx, {...record, updatedAt: now});
    return {status: SuretyStatus.HandedOff};
  });
}

/** Removes the current surety nomination from an open case.
 * @param account Registrar account.
 * @param input Case, slot, current version and removal reason.
 * @return Updated case acceptance summary.
 */
export async function removeSurety(account: Account, input: Input) {
  const name = requireRegistrar(account);
  const id = caseId(input.caseId);
  const slot = slotNumber(input.slot);
  const expectedUpdatedAt = input.updatedAt;
  const reason = text(input.reason, "removal reason", 1000);
  if (typeof expectedUpdatedAt !== "number" || !Number.isSafeInteger(expectedUpdatedAt)) {
    throw new WorkflowError("invalid-argument", "Refresh the case before removing this surety.");
  }
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    const current = (await loadSurety(tx, id, slot))?.record;
    if (!current || current.status === SuretyStatus.AwaitingNomination || current.updatedAt !== expectedUpdatedAt) {
      throw new WorkflowError("failed-precondition", "This nomination has changed. Refresh the case.");
    }
    const now = Math.max(Date.now(), current.updatedAt + 1);
    await tx`insert into suretycheck.nomination_history (case_id, slot, record)
      values (${id}, ${slot}, ${tx.json({
        ...current,
        reason, resolvedBy: name, resolvedAt: now, removedBy: account.uid, removedAt: now,
      })})`;
    await saveSurety(tx, {id: current.id, caseId: id, slot, status: SuretyStatus.AwaitingNomination, updatedAt: now});
    const [countRow] = await tx<{count: number}[]>`
      select count(*)::integer as count from suretycheck.sureties
      where case_id = ${id} and record->>'status' = ${SuretyStatus.Accepted}
    `;
    const acceptedCount = countRow.count;
    const status = acceptedCount >= record.suretiesRequired ? CaseStatus.SuretiesVerified : CaseStatus.AwaitingSureties;
    await saveCase(tx, {...record, acceptedCount, status, updatedAt: now});
    return {acceptedCount, status};
  });
}

export async function markBondSigned(account: Account, input: Input) {
  requireRegistrar(account);
  const id = caseId(input.caseId);
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    if (record.status !== CaseStatus.SuretiesVerified) {
      throw new WorkflowError("failed-precondition", "Review all required sureties first.");
    }
    const now = Date.now();
    await saveCase(tx, {...record, status: CaseStatus.BondSigned, bondSignedAt: now, updatedAt: now});
    await tx`delete from suretycheck.nominator_grants where case_id = ${id}`;
    await tx`update suretycheck.sureties set record = record #- '{display,photoUrl}' where case_id = ${id}`;
    return {status: CaseStatus.BondSigned};
  });
}
