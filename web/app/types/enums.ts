/**
 * Stored and displayed enums for the SuretyCheck domain.
 *
 * Every finite set of named values lives here so fixtures, lookups and view
 * models share one source of truth instead of drifting string literals.
 */

export enum CourtId {
  Ikeja = "ikeja",
  Yaba = "yaba",
}

export enum Relationship {
  Counsel = "counsel",
  Parent = "parent",
  Sibling = "sibling",
  Other = "other",
}

export enum CaseStatus {
  AwaitingSureties = "awaiting_sureties",
  SuretiesVerified = "sureties_verified",
  BondSigned = "bond_signed",
}

export enum SuretyStatus {
  AwaitingNomination = "awaiting_nomination",
  AwaitingSurety = "awaiting_surety",
  AgreementRecorded = "agreement_recorded",
  AwaitingReview = "awaiting_review",
  Declined = "declined",
  Accepted = "accepted",
  Rejected = "rejected",
  Replaced = "replaced",
  HandedOff = "handed_off",
}

export enum Outcome {
  Corroborated = "corroborated",
  CheckNeeded = "check_needed",
}

export enum ConfirmedVia {
  RegisteredPhone = "registered_phone",
  InPerson = "in_person",
}

export enum NominatorSource {
  Nominator = "nominator",
  Registrar = "registrar",
}

export enum RejectReason {
  FaceMismatch = "face_mismatch",
  DeclinedAtCounter = "declined_at_counter",
  Other = "other",
}

export enum ConditionCode {
  ResidentInCourtArea = "resident_in_court_area",
}

export enum DemoChannel {
  Sms = "sms",
  Email = "email",
}

export enum DemoMessageKind {
  NominatorLink = "nominator_link",
  AccessCode = "access_code",
  SuretyConfirmation = "surety_confirmation",
}

/** The words a nominator sees for a slot, derived from the stored status. */
export enum SlotUiState {
  AwaitingNomination = "awaiting_nomination",
  AwaitingSurety = "awaiting_surety",
  AgreementRecorded = "agreement_recorded",
  AwaitingFaceCheck = "awaiting_face_check",
  CheckNeeded = "check_needed",
  HandoffRequired = "handoff_required",
  NeedsAttention = "needs_attention",
  Accepted = "accepted",
  Rejected = "rejected",
  Declined = "declined",
  Replaced = "replaced",
  HandedOff = "handed_off",
}

export enum SlotRole {
  Registrar = "registrar",
  Nominator = "nominator",
  Surety = "surety",
}

export enum SlotAction {
  None = "none",
  Nominate = "nominate",
  Replace = "replace",
}

export enum StatusTone {
  Neutral = "neutral",
  Brand = "brand",
  Success = "success",
  Attention = "attention",
  Danger = "danger",
}

export enum AlertTone {
  Attention = "attention",
  Danger = "danger",
  Info = "info",
}

export enum NominatorSessionKind {
  Invalid = "invalid",
  Locked = "locked",
  CodeRequired = "code_required",
  Closed = "closed",
  Unlocked = "unlocked",
}

export enum UnlockResultKind {
  Closed = "closed",
  CodeRequired = "code_required",
  Unlocked = "unlocked",
  WrongCode = "wrong_code",
  Locked = "locked",
}

export enum ReviewDecision {
  Accept = "accept",
  Reject = "reject",
}

export enum ConfirmationResponse {
  Agree = "agree",
  Decline = "decline",
}

export enum IdentityLookupKind {
  Found = "found",
  NotConfirmed = "not_confirmed",
}

export enum NominationResultKind {
  Confirmed = "confirmed",
  NotConfirmed = "not_confirmed",
  Failed = "failed",
}

export enum NominatorIntent {
  Unlock = "unlock",
  SaveDetails = "save_details",
  Nominate = "nominate",
}

export enum CreateCaseField {
  Court = "court",
  CourtAreaLgas = "courtAreaLgas",
  ChargeNo = "chargeNo",
  BailGrantedAt = "bailGrantedAt",
  BondAmountNaira = "bondAmountNaira",
  SuretiesRequired = "suretiesRequired",
  DefendantName = "defendantName",
  CustodyFacility = "custodyFacility",
  NominatorName = "nominatorName",
  NominatorRelationship = "nominatorRelationship",
  NominatorPhone = "nominatorPhone",
  NominatorEmail = "nominatorEmail",
}
