import { deserialiseLgaRefs } from "~/lib/lgaSerialisation"
import {
  CourtId,
  CreateCaseField,
  Relationship,
} from "~/types/enums"
import type {
  CreateCaseFieldErrors,
  CreateCaseFormValues,
} from "~/types/inputs"
import { toMillisFromDateInput } from "./dates"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const LAG_ID_PATTERN = /^LAG\d{6}$/
const PHONE_MIN_DIGITS = 10
const PHONE_MAX_DIGITS = 11
const MIN_SURETIES = 1
const MAX_SURETIES = 3

const COURT_IDS: string[] = Object.values(CourtId)
const RELATIONSHIP_IDS: string[] = Object.values(Relationship)

/**
 * Checks a free-text email address.
 *
 * @param value - The address to check.
 * @return True when the value looks like an email address.
 */
export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim())
}

/**
 * Reduces a Nigerian phone number to local digits.
 *
 * Spaces, dashes, brackets and a leading `+234` are removed so the length
 * check sees only the local number.
 *
 * @param value - The entered phone number.
 * @return Local digits, with `+234` rewritten to a leading `0`.
 */
export function normalisePhone(value: string): string {
  const digits = value.replace(/\D/g, "")
  if (digits.startsWith("234") && digits.length > PHONE_MAX_DIGITS) {
    return `0${digits.slice(3)}`
  }
  return digits
}

/**
 * Parses a positive whole-naira amount without losing integer precision.
 * @param value Unformatted decimal digits.
 * @return The amount, or null when invalid.
 */
export function parseBondAmount(value: string): number | null {
  if (!/^[0-9]+$/.test(value)) return null
  const amount = Number(value)
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null
}

/**
 * Validates the registrar's new-request form values.
 *
 * @param values - Raw string values from the form.
 * @param bondAmount - Parsed bond amount, when already available.
 * @return One message per invalid field; empty when the form is valid.
 */
export function validateCreateCase(
  values: CreateCaseFormValues,
  bondAmount: number | null = parseBondAmount(values.bondAmountNaira),
): CreateCaseFieldErrors {
  const errors: CreateCaseFieldErrors = {}
  const courtAreaLgas = deserialiseLgaRefs(values.courtAreaLgas)
  const suretiesRequired = Number(values.suretiesRequired)
  const phoneDigits = normalisePhone(values.nominatorPhone)
  const bailGrantedAt = toMillisFromDateInput(values.bailGrantedAt)

  if (!COURT_IDS.includes(values.court)) {
    errors[CreateCaseField.Court] = "Select the court."
  }

  if (courtAreaLgas.length === 0) {
    errors[CreateCaseField.CourtAreaLgas] = "Choose at least one LGA."
  }

  if (!values.chargeNo.trim()) {
    errors[CreateCaseField.ChargeNo] = "Enter the charge number."
  }

  if (bailGrantedAt === null) {
    errors[CreateCaseField.BailGrantedAt] = "Choose the bail date."
  }

  if (!values.bondAmountNaira.trim()) {
    errors[CreateCaseField.BondAmountNaira] = "Enter the bond amount."
  } else if (bondAmount === null) {
    errors[CreateCaseField.BondAmountNaira] = "Enter a whole amount greater than zero."
  }

  if (
    !Number.isInteger(suretiesRequired) ||
    suretiesRequired < MIN_SURETIES ||
    suretiesRequired > MAX_SURETIES
  ) {
    errors[CreateCaseField.SuretiesRequired] = "Choose how many sureties are required."
  }

  if (!values.defendantName.trim()) {
    errors[CreateCaseField.DefendantName] = "Enter the defendant's full name."
  }

  const hasNominatorDetails = Boolean(
    values.nominatorName.trim() || values.nominatorRelationship || values.nominatorPhone.trim() || values.nominatorEmail.trim(),
  )
  if (hasNominatorDetails) {
    if (!values.nominatorName.trim()) {
      errors[CreateCaseField.NominatorName] = "Enter the nominator's full name."
    }
    if (!RELATIONSHIP_IDS.includes(values.nominatorRelationship)) {
      errors[CreateCaseField.NominatorRelationship] = "Choose the relationship."
    }
    if (!phoneDigits) {
      errors[CreateCaseField.NominatorPhone] = "Enter the nominator's phone number."
    } else if (phoneDigits.length < PHONE_MIN_DIGITS || phoneDigits.length > PHONE_MAX_DIGITS) {
      errors[CreateCaseField.NominatorPhone] = "Enter a valid phone number."
    }
  }

  if (values.nominatorEmail.trim() && !isValidEmail(values.nominatorEmail)) {
    errors[CreateCaseField.NominatorEmail] = "Enter a valid email address."
  }

  return errors
}

/** Validates the details required to attribute public nominations.
 * @param details The submitted nominator contact fields.
 * @return Field-specific validation messages.
 */
export function validateNominatorDetails(details: {
  name: string
  relationship: string
  phone: string
  email: string
}): Record<string, string> {
  const errors: Record<string, string> = {}
  const phoneDigits = normalisePhone(details.phone)
  if (!details.name.trim() || details.name.trim().length > 180) errors.name = "Enter your full name."
  if (!RELATIONSHIP_IDS.includes(details.relationship)) errors.relationship = "Choose your relationship."
  if (phoneDigits.length < PHONE_MIN_DIGITS || phoneDigits.length > PHONE_MAX_DIGITS) errors.phone = "Enter a valid phone number."
  if (details.email.trim() && !isValidEmail(details.email)) errors.email = "Enter a valid email address."
  return errors
}

/**
 * Checks whether any field failed validation.
 *
 * @param errors - Field errors returned by a validator.
 * @return True when at least one message exists.
 */
export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean)
}

/**
 * Validates the surety's LAG ID.
 *
 * @param lagId - Raw identifier from the nomination form.
 * @return A validation message if the identifier is invalid.
 */
export function validateNominationLagId(lagId: string): string | undefined {
  const normalizedLagId = lagId.trim().toUpperCase()
  if (!normalizedLagId) {
    return "Enter the surety's LAG ID."
  }

  if (!LAG_ID_PATTERN.test(normalizedLagId)) {
    return "Enter a LAG ID like LAG100002."
  }

  return undefined
}

/**
 * Validates the contact details supplied for a surety.
 * @param contact - Name, phone and email entered by the nominator.
 * @return Field-specific messages for invalid values.
 */
export function validateSuretyContact(contact: { name: string; phone: string; email: string }): Record<string, string> {
  const errors: Record<string, string> = {}
  const phone = contact.phone.trim()
  const email = contact.email.trim()
  const digits = phone.replace(/\D/g, "")
  if (!contact.name.trim() || contact.name.trim().length > 180) {
    errors.name = "Enter your full name."
  }
  if (!phone && !email) {
    errors.phone = "Enter a phone number or email address."
  } else if (phone && (!/^\+?[\d ()-]+$/.test(phone) || digits.length < 10 || digits.length > 15)) {
    errors.phone = "Enter a valid phone number."
  }
  if (email && (email.length > 254 || !isValidEmail(email))) {
    errors.email = "Enter a valid email address."
  }
  return errors
}
