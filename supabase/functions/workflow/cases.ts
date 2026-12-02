import {rejectionLabel, requiresHandoff} from "./review.ts";
import {maskPhone} from "./identity.ts";
import {CaseStatus, ConditionCode, CourtId, Relationship, SuretyStatus, UnlockResultKind} from "./states.ts";
import {
  type Account, type CaseRecord, type DemoInboxMessage, type Input, type Surety, type SuretyRow, type Transaction,
  accessAttemptsLimit, caseId, digest, ensureCaseAccess, ensureOpen, expiredLink,
  isInput, issueAccess, loadCase, queueMessage, requireRegistrar, saveCase, saveSurety, text, tokenValue,
  transact, verifyCode, WorkflowError,
} from "./support.ts";

async function sendAccess(tx: Transaction, record: CaseRecord, credentials: ReturnType<typeof issueAccess>) {
  if (!record.nominator) return;
  const path = `/n/${credentials.token}`;
  await queueMessage(tx, record.id, {
    channel: "sms", kind: "nominator_link", toMasked: maskPhone(record.nominator.phone),
    body: `Open ${path}`, path,
  });
  if (record.nominator.email) {
    await queueMessage(tx, record.id, {
      channel: "email", kind: "access_code",
      toMasked: record.nominator.email.replace(/^[^@]+/, "•••"),
      body: `Your SuretyCheck access code is ${credentials.accessCode}.`,
    });
  }
}

/**
 * Validates case fields before the creation transaction.
 * @param input Unparsed operation fields.
 * @return The normalized case details.
 */
export function parseCreateCase(input: Input) {
  const {court, bondAmountNaira, bailGrantedAt, suretiesRequired} = input;
  if (
    (court !== CourtId.Ikeja && court !== CourtId.Yaba) ||
    typeof bondAmountNaira !== "number" ||
    !Number.isSafeInteger(bondAmountNaira) ||
    bondAmountNaira <= 0 ||
    typeof bailGrantedAt !== "number" ||
    !Number.isSafeInteger(bailGrantedAt) ||
    bailGrantedAt <= 0 ||
    (suretiesRequired !== 1 && suretiesRequired !== 2 && suretiesRequired !== 3) ||
    !Array.isArray(input.courtAreaLgas) ||
    input.courtAreaLgas.length < 1 ||
    input.courtAreaLgas.length > 20
  ) {
    throw new WorkflowError("invalid-argument", "Invalid court or bail terms.");
  }
  const courtAreaLgas = input.courtAreaLgas.map((lga: unknown) => {
    const fields = isInput(lga) ? lga : {};
    return {
      code: text(fields.code, "LGA code", 32),
      name: text(fields.name, "LGA name", 60),
    };
  });
  const defendantFields = isInput(input.defendant) ? input.defendant : {};
  const custodyFacility = defendantFields.custodyFacility;
  const defendant = {
    fullName: text(defendantFields.fullName, "defendant name"),
    ...(custodyFacility ?
      {custodyFacility: text(custodyFacility, "custody facility")} :
      {}),
  };
  const nominator = input.nominator === undefined ? undefined : parseNominator(input.nominator);
  const chargeNo = text(input.chargeNo, "charge number");
  return {court, courtAreaLgas, chargeNo, defendant, ...(nominator ? {nominator} : {}), bondAmountNaira, bailGrantedAt, suretiesRequired};
}

function parseNominator(value: unknown) {
  if (!isInput(value)) throw new WorkflowError("invalid-argument", "Invalid nominator contact details.");
  const {relationship} = value;
  const phone = text(value.phone, "phone number", 24);
  const email = value.email ? text(value.email, "email address", 254) : "";
  if ((relationship !== Relationship.Counsel && relationship !== Relationship.Parent &&
      relationship !== Relationship.Sibling && relationship !== Relationship.Other) ||
    !/^\+?[\d ()-]{10,24}$/.test(phone) ||
    (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new WorkflowError("invalid-argument", "Invalid nominator contact details.");
  }
  return {name: text(value.name, "nominator name"), relationship, phone, ...(email ? {email} : {})};
}

/**
 * Creates the case and issues the receipt in the same operation.
 * @param account Authenticated registrar.
 * @param input Unparsed case fields.
 * @return The committed case and its issued credentials.
 */
export async function createCase(account: Account, input: Input) {
  requireRegistrar(account);
  const details = parseCreateCase(input);
  const id = crypto.randomUUID();
  const credentials = issueAccess();
  const now = Date.now();
  const record: CaseRecord = {
    id, ...details, createdBy: account.uid, conditions: [ConditionCode.ResidentInCourtArea],
    status: CaseStatus.AwaitingSureties, acceptedCount: 0, createdAt: now, updatedAt: now,
  };
  await transact(account.db, async (tx) => {
    await tx`insert into suretycheck.cases (id, record) values (${id}, ${tx.json(record)})`;
    await tx`insert into suretycheck.case_access (case_id, token_hash, code_hash)
      values (${id}, ${credentials.tokenHash}, ${credentials.codeHash})`;
    for (let slot = 1; slot <= details.suretiesRequired; slot++) {
      const surety = {id: `${id}-s${slot}`, caseId: id, slot, status: SuretyStatus.AwaitingNomination, updatedAt: now};
      await tx`insert into suretycheck.sureties (case_id, slot, record)
        values (${id}, ${slot}, ${tx.json(surety)})`;
    }
    await sendAccess(tx, record, credentials);
  });
  return {caseId: id, caseDocument: record, token: credentials.token, accessCode: credentials.accessCode};
}

export async function resendAccess(account: Account, input: Input) {
  requireRegistrar(account);
  const id = caseId(input.caseId);
  const credentials = issueAccess();
  await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    await tx`update suretycheck.case_access set token_hash = ${credentials.tokenHash},
      code_hash = ${credentials.codeHash}, attempts = 0 where case_id = ${id}`;
    await tx`delete from suretycheck.nominator_grants where case_id = ${id}`;
    await sendAccess(tx, record, credentials);
  });
  return {token: credentials.token, accessCode: credentials.accessCode};
}

export async function unlockCase(account: Account, input: Input) {
  if (!account.anonymous) throw new WorkflowError("unauthenticated", "Start an anonymous session first.");
  const token = tokenValue(input.token);
  const code: unknown = input.code;
  const hash = digest(token);
  return await transact(account.db, async (tx) => {
    const [match] = await tx<{case_id: string}[]>`
      select case_id from suretycheck.case_access where token_hash = ${hash}
    `;
    if (!match) throw expiredLink();
    const record = await loadCase(tx, match.case_id);
    const [access] = await tx<{attempts: number; code_hash: string}[]>`
      select attempts, code_hash from suretycheck.case_access
      where case_id = ${record.id} and token_hash = ${hash}
    `;
    if (!access) throw expiredLink();
    if (record.status === CaseStatus.BondSigned) return {kind: UnlockResultKind.Closed};
    if (access.attempts >= accessAttemptsLimit) return {kind: UnlockResultKind.Locked};
    const [grant] = await tx`select 1 from suretycheck.nominator_grants
      where case_id = ${record.id} and user_id = ${account.uid}`;
    if (!grant) {
      if (code == null || code === "") return {kind: UnlockResultKind.CodeRequired, attemptsLeft: accessAttemptsLimit - access.attempts};
      if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
        throw new WorkflowError("invalid-argument", "Enter a six-digit code.");
      }
      if (!verifyCode(token, code, access.code_hash)) {
        const attempts = access.attempts + 1;
        await tx`update suretycheck.case_access set attempts = ${attempts} where case_id = ${record.id}`;
        const attemptsLeft = accessAttemptsLimit - attempts;
        return {kind: attemptsLeft ? UnlockResultKind.WrongCode : UnlockResultKind.Locked, attemptsLeft};
      }
      await tx`insert into suretycheck.nominator_grants (case_id, user_id) values (${record.id}, ${account.uid})`;
      await tx`update suretycheck.case_access set attempts = 0 where case_id = ${record.id}`;
    }
    const summary = {
      court: record.court, chargeNo: record.chargeNo, defendantName: record.defendant.fullName,
      bondAmountNaira: record.bondAmountNaira, suretiesRequired: record.suretiesRequired,
      courtAreaLgas: record.courtAreaLgas,
    };
    const sureties = await listSuretyRows(tx, record.id);
    const slots = sureties.map(({record: surety, replaceable}) => ({
      ...publicSlot(surety), canReplace: replaceable === true,
    }));
    return {kind: UnlockResultKind.Unlocked, caseId: record.id, nominatorRequired: !record.nominator, summary, projection: {
      caseId: record.id, caseStatus: record.status, suretiesRequired: record.suretiesRequired,
      acceptedCount: record.acceptedCount, slots, updatedAt: record.updatedAt,
    }};
  });
}

function publicSlot(surety: Surety) {
  const {slot, status, checks, decision} = surety;
  const name = surety.suretyName ? {suretyName: surety.suretyName} : {};
  if (status === SuretyStatus.AgreementRecorded) return {slot, ...name, state: "agreement_recorded"};
  if (status === SuretyStatus.AwaitingReview) {
    if (requiresHandoff(surety)) return {slot, ...name, state: "handoff_required"};
    return {slot, ...name, state: checks?.inCourtArea ? "awaiting_face_check" : "check_needed"};
  }
  if (status === SuretyStatus.HandedOff) {
    return {slot, ...name, state: status, reason: "The registry referred this surety to the court’s existing process."};
  }
  if (status === SuretyStatus.Rejected) return {slot, ...name, state: status, reason: decision?.explanation ?? rejectionLabel(decision?.reason ?? "")};
  return {slot, ...name, state: status};
}

export async function saveNominatorDetails(account: Account, input: Input) {
  if (!account.anonymous) throw new WorkflowError("permission-denied", "Public access required.");
  const id = caseId(input.caseId);
  const nominator = parseNominator(input.nominator);
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    await ensureCaseAccess(tx, account, id);
    if (record.nominator) return {nominatorRequired: false};
    await saveCase(tx, {...record, nominator, updatedAt: Date.now()});
    return {nominatorRequired: false};
  });
}

export async function removeNominator(account: Account, input: Input) {
  requireRegistrar(account);
  const id = caseId(input.caseId);
  const credentials = issueAccess();
  const expectedCaseUpdatedAt = input.expectedCaseUpdatedAt;
  const expectedRows = input.expectedPublicNominations;
  if (typeof expectedCaseUpdatedAt !== "number" || !Number.isSafeInteger(expectedCaseUpdatedAt) || !Array.isArray(expectedRows)) {
    throw new WorkflowError("invalid-argument", "Refresh the case before removing the nominator.");
  }
  const expectedBySlot = new Map<number, number>();
  for (const value of expectedRows) {
    if (!isInput(value) || !Number.isSafeInteger(value.slot) || !Number.isSafeInteger(value.updatedAt)) {
      throw new WorkflowError("invalid-argument", "Refresh the case before removing the nominator.");
    }
    expectedBySlot.set(value.slot as number, value.updatedAt as number);
  }
  return await transact(account.db, async (tx) => {
    const record = await loadCase(tx, id);
    ensureOpen(record);
    if (!record.nominator) throw new WorkflowError("failed-precondition", "This case has no nominator.");
    if (record.updatedAt !== expectedCaseUpdatedAt) {
      throw new WorkflowError("failed-precondition", "The case changed. Review the updated case before removing the nominator.");
    }
    const rows = await listSuretyRows(tx, id);
    const attached = rows.filter(({record: surety}) => surety.nominatedBy === "nominator" && surety.status !== SuretyStatus.AwaitingNomination);
    if (attached.length !== expectedBySlot.size || attached.some(({record: surety}) => expectedBySlot.get(surety.slot) !== surety.updatedAt)) {
      throw new WorkflowError("failed-precondition", "Nominations changed. Review the updated case before removing the nominator.");
    }
    const now = Math.max(Date.now(), record.updatedAt + 1, ...rows.map(({record: surety}) => surety.updatedAt + 1));
    for (const {record: surety} of rows) {
      if (surety.nominatedBy !== "nominator" || surety.status === SuretyStatus.AwaitingNomination) continue;
      const history = {
        suretyName: surety.suretyName, nominatedAt: surety.nominatedAt,
        nominatedBy: surety.nominatedBy, nominationActor: surety.nominationActor,
        status: surety.status,
        reason: surety.handoff?.reason ?? surety.decision?.explanation,
        rejectionReason: surety.decision?.reason,
        resolvedBy: surety.handoff?.byName ?? surety.decision?.decidedByName,
        resolvedAt: surety.updatedAt,
        decision: surety.decision,
        handoff: surety.handoff,
      };
      await tx`insert into suretycheck.nomination_history (case_id, slot, record)
        values (${id}, ${surety.slot}, ${tx.json(history)})`;
      await saveSurety(tx, {
        id: surety.id, caseId: id, slot: surety.slot,
        status: SuretyStatus.AwaitingNomination, updatedAt: now,
      });
    }
    const removedSlots = new Set(attached.map(({record: surety}) => surety.slot));
    const acceptedCount = rows.filter(({record: surety}) =>
      surety.status === SuretyStatus.Accepted && !removedSlots.has(surety.slot),
    ).length;
    const caseStatus = acceptedCount >= record.suretiesRequired ? CaseStatus.SuretiesVerified : CaseStatus.AwaitingSureties;
    const {nominator: _nominator, ...caseWithoutNominator} = record;
    await saveCase(tx, {...caseWithoutNominator, acceptedCount, status: caseStatus, updatedAt: now});
    await tx`update suretycheck.case_access set token_hash = ${credentials.tokenHash},
      code_hash = ${credentials.codeHash}, attempts = 0 where case_id = ${id}`;
    await tx`delete from suretycheck.nominator_grants where case_id = ${id}`;
    return {token: credentials.token, accessCode: credentials.accessCode};
  });
}

/**
 * Reads the records and replacement eligibility for a case in slot order.
 * @param tx The active case transaction.
 * @param id The case ID.
 * @return The surety rows for the case.
 */
async function listSuretyRows(tx: Transaction, id: string): Promise<SuretyRow[]> {
  return await tx<SuretyRow[]>`
    select record, replaceable from suretycheck.sureties where case_id = ${id} order by slot
  `;
}

export async function listCases(account: Account) {
  requireRegistrar(account);
  const rows: {record: CaseRecord}[] = await account.db<{record: CaseRecord}[]>`
    select record from suretycheck.cases
  `;
  return rows.map(({record}) => record);
}

export async function getCaseDetail(account: Account, input: Input) {
  requireRegistrar(account);
  const id = caseId(input.caseId);
  return await transact(account.db, async (tx) => {
    const caseDocument = await loadCase(tx, id);
    const rows = await listSuretyRows(tx, id);
    const sureties = rows.map(({record, replaceable}) => ({
      ...record,
      canReplace: replaceable === true,
      handoffRequired: record.status === SuretyStatus.AwaitingReview && requiresHandoff(record),
    }));
    const historyRows = await tx<{id: number; slot: number; record: Record<string, unknown>}[]>`
      select id, slot, record from suretycheck.nomination_history where case_id = ${id} order by id desc
    `;
    const nominationHistory = historyRows.map(({id, slot, record}) => ({...record, id, slot}));
    return {caseDocument, sureties, nominationHistory};
  });
}

const inboxPageSize = 20;

export async function getDemoInboxCount(account: Account) {
  requireRegistrar(account);
  const [row] = await account.db<{count: number}[]>`select count(*)::integer as count from suretycheck.demo_inbox`;
  return row.count;
}

export async function listInbox(account: Account, input: Input) {
  requireRegistrar(account);
  const page = input.page ?? 1;
  if (typeof page !== "number" || !Number.isSafeInteger(page) || page < 1 || page > 1_000_000) {
    throw new WorkflowError("invalid-argument", "Invalid inbox page.");
  }
  const offset = (page - 1) * inboxPageSize;
  const rows: {record: DemoInboxMessage}[] = await account.db<{record: DemoInboxMessage}[]>`
    select record from suretycheck.demo_inbox order by created_at desc, id
    limit ${inboxPageSize + 1} offset ${offset}
  `;
  const messages = rows.slice(0, inboxPageSize).map(({record}) => record);
  return {messages, hasNext: rows.length > inboxPageSize};
}
