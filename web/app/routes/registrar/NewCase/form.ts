import { toDateInputValue, nowMillis } from "~/lib/dates"
import { CourtId } from "~/types/enums"
import type { CreateCaseFormValues } from "~/types/inputs"

export { serialiseLgaRefs, deserialiseLgaRefs } from "~/lib/lgaSerialisation"

/** Builds the starting values for a new request. */
export function createCreateCaseDefaults(): CreateCaseFormValues {
  return {
    court: CourtId.Ikeja,
    courtAreaLgas: "",
    chargeNo: "",
    bailGrantedAt: toDateInputValue(nowMillis()),
    bondAmountNaira: "",
    suretiesRequired: "2",
    defendantName: "",
    custodyFacility: "",
    nominatorName: "",
    nominatorRelationship: "",
    nominatorPhone: "",
    nominatorEmail: "",
  }
}

/**
 * Reads the submitted form into raw string values.
 *
 * @param formData - The submitted form data.
 * @return Every field as a string, with missing fields empty.
 */
export function parseCreateCaseFormData(formData: FormData): CreateCaseFormValues {
  return {
    court: String(formData.get("court") ?? ""),
    courtAreaLgas: String(formData.get("courtAreaLgas") ?? ""),
    chargeNo: String(formData.get("chargeNo") ?? ""),
    bailGrantedAt: String(formData.get("bailGrantedAt") ?? ""),
    bondAmountNaira: String(formData.get("bondAmountNaira") ?? ""),
    suretiesRequired: String(formData.get("suretiesRequired") ?? ""),
    defendantName: String(formData.get("defendantName") ?? ""),
    custodyFacility: String(formData.get("custodyFacility") ?? ""),
    nominatorName: String(formData.get("nominatorName") ?? ""),
    nominatorRelationship: String(formData.get("nominatorRelationship") ?? ""),
    nominatorPhone: String(formData.get("nominatorPhone") ?? ""),
    nominatorEmail: String(formData.get("nominatorEmail") ?? ""),
  }
}
