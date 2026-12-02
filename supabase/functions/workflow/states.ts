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
  Accepted = "accepted",
  Declined = "declined",
  Rejected = "rejected",
  HandedOff = "handed_off",
}

export enum UnlockResultKind {
  Closed = "closed",
  Locked = "locked",
  CodeRequired = "code_required",
  WrongCode = "wrong_code",
  Unlocked = "unlocked",
}

export enum NominationResultKind {
  Confirmed = "confirmed",
  NotConfirmed = "not_confirmed",
}

export enum ConfirmationResponse {
  Agree = "agree",
  Decline = "decline",
}

export enum ReviewDecision {
  Accept = "accept",
  Reject = "reject",
}

export enum RejectReason {
  FaceMismatch = "face_mismatch",
  DeclinedAtCounter = "declined_at_counter",
  Other = "other",
}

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

export enum IdentityLookupKind {
  Found = "found",
  NotConfirmed = "not_confirmed",
}

export enum ConditionCode {
  ResidentInCourtArea = "resident_in_court_area",
}
