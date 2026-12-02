import {Buffer} from "node:buffer";
import {createHash, createHmac, randomBytes, randomInt, timingSafeEqual} from "node:crypto";
import postgres from "postgres";
import {CaseStatus, type ConditionCode, type CourtId, type Relationship, type SuretyStatus} from "./states.ts";

export function connect() {
  return postgres(Deno.env.get("SUPABASE_DB_URL")!, {
    prepare: false, max: 1, connect_timeout: 5,
  });
}
export type Database = ReturnType<typeof connect>;
// postgres.js omits the callable signature from its TransactionSql declaration.
interface Transaction extends postgres.TransactionSql {
  <T extends readonly (object | undefined)[] = postgres.Row[]>(
    template: TemplateStringsArray,
    ...parameters: readonly postgres.ParameterOrFragment<never>[]
  ): postgres.PendingQuery<T>;
}
export type {Transaction};

export function transact<T>(db: Database, callback: (tx: Transaction) => Promise<T>) {
  return db.begin((tx) => callback(tx as Transaction));
}
export type Account = {uid: string; email?: string; anonymous: boolean; registrarName?: string; db: Database};
export type Input = Record<string, unknown>;

/**
 * Narrows JSON objects before reading named request fields.
 * @param value Unparsed JSON value.
 * @return Whether it is a non-null, non-array object.
 */
export function isInput(value: unknown): value is Input {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export type CaseRecord = {
  id: string;
  status: CaseStatus;
  acceptedCount: number;
  suretiesRequired: number;
  court: CourtId;
  chargeNo: string;
  courtAreaLgas: {name: string; code: string}[];
  defendant: {fullName: string; custodyFacility?: string};
  nominator?: {name: string; relationship: Relationship; phone: string; email?: string};
  bondAmountNaira: number;
  bailGrantedAt: number;
  conditions: ConditionCode[];
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  bondSignedAt?: number;
};
export type Surety = {
  id: string;
  caseId: string;
  slot: number;
  status: SuretyStatus;
  updatedAt: number;
  lagId?: string;
  suretyName?: string;
  nominatedBy?: string;
  nominatedAt?: number;
  nominationActor?: {uid: string; name: string; phone?: string; email?: string};
  nominationCheck?: {found: boolean};
  confirmedVia?: string;
  confirmedAt?: number;
  confirmedBy?: string;
  reference?: string;
  outcome?: string;
  reviewBlockers?: string[];
  checks?: {found: boolean; verified: boolean; addressLga: string | null; inCourtArea: boolean; photoAvailable: boolean; checkedAt: number};
  display?: {fullName: string; maskedPhone: string; registeredYear: string; addressLga: string | null; street: string; fullAddress?: string; photoUrl?: string};
  decision?: {decidedBy: string; decidedByName: string; decidedAt: number; faceChecked?: boolean;
    identityMethod?: "lasrra_photo" | "presented_identification";
    note?: string; reason?: string; explanation?: string; photoUnavailable?: boolean};
  handoff?: {reason: string; by: string; byName: string; at: number; photoUnavailable?: boolean};
};

export type SuretyRow = {record: Surety; replaceable: boolean | null};

export class WorkflowError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

export const accessAttemptsLimit = 5;
export const confirmationTtlMs = 72 * 60 * 60 * 1000;
export const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export const issueToken = () => randomBytes(32).toString("base64url");
const codeHash = (token: string, code: string) => createHmac("sha256", token).update(code).digest("hex");
export const verifyCode = (token: string, code: string, stored: string) =>
  timingSafeEqual(Buffer.from(codeHash(token, code)), Buffer.from(stored));

export function issueAccess() {
  const token = issueToken();
  const accessCode = String(randomInt(1_000_000)).padStart(6, "0");
  return {token, accessCode, tokenHash: digest(token), codeHash: codeHash(token, accessCode)};
}

export function text(value: unknown, label: string, limit = 180): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit) {
    throw new WorkflowError("invalid-argument", `Enter a valid ${label}.`);
  }
  return value.trim();
}

export function caseId(value: unknown): string {
  const id = text(value, "case ID");
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)) {
    throw new WorkflowError("invalid-argument", "Invalid case ID.");
  }
  return id;
}

export function slotNumber(value: unknown): number {
  if (value !== 1 && value !== 2 && value !== 3) {
    throw new WorkflowError("invalid-argument", "Select a valid surety slot.");
  }
  return value;
}

export function expiredLink() {
  return new WorkflowError("not-found", "This link has expired. Contact the registry.");
}

export function tokenValue(value: unknown) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(value)) throw expiredLink();
  return value;
}

export function requireRegistrar(account: Account): string {
  if (!account.registrarName || account.anonymous) {
    throw new WorkflowError("permission-denied", "Registrar access required.");
  }
  return account.registrarName;
}

export async function loadCase(tx: Transaction, id: string, lock = true): Promise<CaseRecord> {
  const [row] = await tx<{record: CaseRecord}[]>`
    select record from suretycheck.cases where id = ${id} ${lock ? tx`for update` : tx``}
  `;
  if (!row) throw new WorkflowError("not-found", "Case not found.");
  return row.record;
}

export function ensureOpen(record: CaseRecord) {
  if (record.status === CaseStatus.BondSigned) {
    throw new WorkflowError("failed-precondition", "This case is closed.");
  }
}

export async function ensureCaseAccess(tx: Transaction, account: Account, id: string) {
  if (account.registrarName && !account.anonymous) return;
  const [grant] = await tx`
    select 1 from suretycheck.nominator_grants
    join suretycheck.case_access using (case_id)
    where case_id = ${id} and user_id = ${account.uid} and attempts < ${accessAttemptsLimit}
  `;
  if (!account.anonymous || !grant) {
    throw new WorkflowError("permission-denied", "Unlock this case first.");
  }
}

export async function loadSurety(tx: Transaction, id: string, slot: number) {
  const [row] = await tx<SuretyRow[]>`
    select record, replaceable from suretycheck.sureties where case_id = ${id} and slot = ${slot}
  `;
  return row ?? undefined;
}

export async function saveSurety(tx: Transaction, surety: Surety) {
  await tx`update suretycheck.sureties set record = ${tx.json(surety)}
    where case_id = ${surety.caseId} and slot = ${surety.slot}`;
}

export async function saveCase(tx: Transaction, record: CaseRecord) {
  await tx`update suretycheck.cases set record = ${tx.json(record)} where id = ${record.id}`;
}

export type DemoInboxMessage = {
  id: string;
  caseId: string;
  createdAt: number;
  channel: "sms" | "email";
  kind: "nominator_link" | "access_code" | "surety_confirmation";
  toMasked: string;
  body: string;
  path?: string;
  suretyId?: string;
};

export async function queueMessage(
  tx: Transaction,
  caseId: string,
  message: Omit<DemoInboxMessage, "id" | "caseId" | "createdAt">,
  id: string = crypto.randomUUID(),
) {
  const record = {id, caseId, ...message, createdAt: Date.now()};
  await tx`
    insert into suretycheck.demo_inbox (id, case_id, record) values (${id}, ${caseId}, ${tx.json(record)})
    on conflict (id) do update set record = excluded.record, created_at = excluded.created_at
  `;
}
