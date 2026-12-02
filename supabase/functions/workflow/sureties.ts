import {type Identity, lookupIdentity, maskPhone, parseLagId} from "./identity.ts";
import {addressLga, addressStreet, normalisePlace, requiresHandoff} from "./review.ts";
import {CaseStatus, ConfirmationResponse, IdentityLookupKind, NominationResultKind, RejectReason, ReviewDecision, SuretyStatus} from "./states.ts";
import {
  type Account, type CaseRecord, type Input, type Surety, type SuretyRow, type Transaction,
  caseId, confirmationTtlMs, digest, ensureCaseAccess, ensureOpen, expiredLink,
  isInput, issueToken, loadCase, loadSurety, queueMessage, requireRegistrar,
  saveCase, saveSurety, slotNumber, text, tokenValue, transact, WorkflowError,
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
    return current?.record;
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

function nominationActor(account: Account, input: Input) {
  if (account.registrarName && !account.anonymous) {
    return {uid: account.uid, name: account.registrarName, email: account.email};
  }
  const fields = isInput(input.nominator) ? input.nominator : {};
  const name = text(fields.name, "nominator name");
  const phone = typeof fields.phone === "string" ? fields.phone.trim() : "";
  const email = typeof fields.email === "string" ? fields.email.trim() : "";
  const digits = phone.replace(/\D/g, "");
  if ((!phone && !email) ||
    (phone && (!/^\+?[\d ()-]+$/.test(phone) || phone.length > 32 || digits.length < 10 || digits.length > 15)) ||
    (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) {
    throw new WorkflowError("invalid-argument", "Enter a valid phone or email.");
  }
  return {uid: account.uid, name, ...(phone ? {phone} : {}), ...(email ? {email} : {})};
}

async function nominate(account: Account, input: Input, replace: boolean) {
  const id = caseId(input.caseId);
  const slot = slotNumber(input.slot);
  const lagId = parseLagId(input.lagId);
  const actor = nominationActor(account, input);
  const original = await reserveLookup(account, id, slot, replace);
  const identity = await lookupIdentity(lagId);
  const token = issueToken();
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    await ensureCaseAccess(tx, account, id);
    const slotRow = await loadSurety(tx, id, slot);
    const current = checkNominationSlot(slotRow, replace);
    if (current.updatedAt !== original?.updatedAt) {
      throw new WorkflowError("failed-precondition", "This slot can no longer be changed.");
    }
    if (!identity) return {kind: NominationResultKind.NotConfirmed};
    const [duplicate] = await tx`
      select 1 from suretycheck.sureties where case_id = ${id} and slot <> ${slot}
      and record->>'lagId' = ${lagId} and not replaceable
    `;
    if (duplicate) throw new WorkflowError("already-exists", "This surety is already nominated for this case.");
    const now = Date.now();
    await saveSurety(tx, {
      id: current.id, caseId: id, slot, lagId, nominationActor: actor,
      suretyName: identity.fullName, nominatedBy: account.registrarName ? "registrar" : "nominator",
      status: SuretyStatus.AwaitingSurety, nominationCheck: {found: true}, nominatedAt: now, updatedAt: now,
    });
    await tx`insert into suretycheck.confirmation_credentials (case_id, slot, token_hash, expires_at)
      values (${id}, ${slot}, ${digest(token)}, ${new Date(now + confirmationTtlMs)})
      on conflict (case_id, slot) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at`;
    await saveCase(tx, {...record, updatedAt: now});
    if (identity.phone) {
      const path = `/s/${token}`;
      await queueMessage(tx, id, {
        suretyId: current.id, channel: "sms", kind: "surety_confirmation",
        toMasked: maskPhone(identity.phone), body: `SuretyCheck: review your nomination at ${path}`, path,
      }, current.id);
    } else {
      await tx`delete from suretycheck.demo_inbox where id = ${current.id}`;
    }
    return {kind: NominationResultKind.Confirmed};
  });
}

export const nominateSurety = (account: Account, input: Input) => nominate(account, input, false);
export const replaceSurety = (account: Account, input: Input) => nominate(account, input, true);

type Confirmation = {case_id: string; slot: number; token_hash: string; expires_at: Date};

async function findConfirmation(account: Account, token: unknown) {
  const hash = digest(tokenValue(token));
  const [credential] = await account.db<Confirmation[]>`
    select case_id, slot, token_hash, expires_at from suretycheck.confirmation_credentials where token_hash = ${hash}
  `;
  if (!credential) throw expiredLink();
  return credential;
}

// Mutations for a case always acquire its row lock before reading or updating a slot.
async function pending(tx: Transaction, id: string, slot: number, link?: Confirmation) {
  const record = await loadCase(tx, id);
  const surety = (await loadSurety(tx, id, slot))?.record;
  const [credential] = await tx<Confirmation[]>`
    select case_id, slot, token_hash, expires_at from suretycheck.confirmation_credentials
    where case_id = ${id} and slot = ${slot}
  `;
  if (record.status === CaseStatus.BondSigned || !surety || surety.status !== SuretyStatus.AwaitingSurety ||
    !surety.lagId || !credential ||
    (link && (credential.token_hash !== link.token_hash || credential.expires_at.getTime() <= Date.now()))) {
    throw expiredLink();
  }
  return {record, surety: {...surety, lagId: surety.lagId}, credential};
}

export async function getConfirmation(account: Account, input: Input) {
  const link = await findConfirmation(account, input.token);
  return await transact(account.db, async (tx) => {
    const {record} = await pending(tx, link.case_id, link.slot, link);
    return {defendantName: record.defendant.fullName, court: record.court, bondAmountNaira: record.bondAmountNaira};
  });
}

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
      addressLga: lga, street: addressStreet(identity.address, lga),
      ...(identity.photoUrl ? {photoUrl: identity.photoUrl} : {}),
    } : undefined,
  };
}

async function confirm(account: Account, id: string, slot: number, via: string, link?: Confirmation, expectedUpdatedAt?: number) {
  const original = await transact(account.db, (tx) => pending(tx, id, slot, link));
  if (expectedUpdatedAt !== undefined && expectedUpdatedAt !== original.surety.updatedAt) {
    throw new WorkflowError("failed-precondition", "This nomination has changed.");
  }
  const identity = await lookupIdentity(original.surety.lagId);
  return await transact(account.db, async (tx) => {
    const {record, surety, credential} = await pending(tx, id, slot, link);
    if (credential.token_hash !== original.credential.token_hash) throw expiredLink();
    const now = Date.now();
    const reference = issueToken().slice(0, 12);
    await saveSurety(tx, {...surety, ...reviewEvidence(record, identity, now), status: SuretyStatus.AwaitingReview,
      confirmedVia: via, confirmedAt: now, reference, updatedAt: now});
    await saveCase(tx, {...record, updatedAt: now});
    await tx`delete from suretycheck.confirmation_credentials where case_id = ${id} and slot = ${slot}`;
    return {kind: "agreed", reference};
  });
}

export async function respondToConfirmation(account: Account, input: Input) {
  if (input.response !== ConfirmationResponse.Agree && input.response !== ConfirmationResponse.Decline) {
    throw new WorkflowError("invalid-argument", "Choose agree or decline.");
  }
  const link = await findConfirmation(account, input.token);
  const {case_id: id, slot} = link;
  if (input.response === ConfirmationResponse.Agree) return await confirm(account, id, slot, "registered_phone", link);
  return await transact(account.db, async (tx) => {
    const {record, surety} = await pending(tx, id, slot, link);
    const now = Date.now();
    await saveSurety(tx, {...surety, status: SuretyStatus.Declined, updatedAt: now});
    await saveCase(tx, {...record, updatedAt: now});
    await tx`delete from suretycheck.confirmation_credentials where case_id = ${id} and slot = ${slot}`;
    await tx`delete from suretycheck.demo_inbox where id = ${surety.id}`;
    return {kind: "declined"};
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
  if (updatedAt !== undefined && (typeof updatedAt !== "number" || !Number.isSafeInteger(updatedAt))) {
    throw new WorkflowError("invalid-argument", "Invalid nomination update time.");
  }
  return await confirm(account, id, slot, "in_person", undefined, updatedAt);
}

export async function decideSurety(account: Account, input: Input) {
  const name = requireRegistrar(account);
  const id = caseId(input.caseId);
  const slot = slotNumber(input.slot);
  const {decision, reason, note, explanation, faceChecked, reference} = input;
  if (decision !== ReviewDecision.Accept && decision !== ReviewDecision.Reject) {
    throw new WorkflowError("invalid-argument", "Choose accept or reject.");
  }
  if (reference !== undefined && typeof reference !== "string") {
    throw new WorkflowError("invalid-argument", "Invalid review reference.");
  }
  const accepted = decision === ReviewDecision.Accept;
  let details;
  if (accepted) {
    if (faceChecked !== true) {
      throw new WorkflowError("invalid-argument", "Confirm the physical check.");
    }
    details = {
      faceChecked: true, note: text(note, "physical check note", 1000),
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
    if (surety?.status !== SuretyStatus.AwaitingReview || (reference && reference !== surety.reference)) {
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
  if (reference !== undefined && typeof reference !== "string") {
    throw new WorkflowError("invalid-argument", "Invalid review reference.");
  }
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    const surety = (await loadSurety(tx, id, slot))?.record;
    if (surety?.status !== SuretyStatus.AwaitingReview ||
      (reference && reference !== surety.reference) ||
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
    await tx`delete from suretycheck.confirmation_credentials where case_id = ${id}`;
    await tx`update suretycheck.sureties set record = record #- '{display,photoUrl}' where case_id = ${id}`;
    return {status: CaseStatus.BondSigned};
  });
}
