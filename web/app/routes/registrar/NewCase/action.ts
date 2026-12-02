import { replace, type ActionFunctionArgs } from "react-router"
import { toCreatedCase } from "~/lib/caseViews"
import { toMillisFromDateInput } from "~/lib/dates"
import { deserialiseLgaRefs } from "~/lib/lgaSerialisation"
import { hasErrors, normalisePhone, parseBondAmount, validateCreateCase } from "~/lib/validation"
import { requireRegistrar } from "~/services/auth"
import { repository } from "~/services/repository"
import { CourtId, CreateCaseField, Relationship } from "~/types/enums"
import type { CreateCaseFieldErrors, CreateCaseInput } from "~/types/inputs"
import { saveCaseReceipt } from "../CaseCreated/receipt"
import { parseCreateCaseFormData } from "./form"

export interface NewCaseActionData {
  fieldErrors: CreateCaseFieldErrors
}

/**
 * Validates the new request and stores the case.
 *
 * @param args - Router action arguments carrying the submitted form.
 * @return Field errors, or the one-time created-case details.
 */
export function newCaseAction({
  request,
}: ActionFunctionArgs): Promise<NewCaseActionData | Response> {
  return requireRegistrar()
    .then(() => request.formData())
    .then((formData) => {
      const values = parseCreateCaseFormData(formData)
      const bondAmountNaira = parseBondAmount(values.bondAmountNaira)
      const fieldErrors = validateCreateCase(values, bondAmountNaira)

      if (hasErrors(fieldErrors) || bondAmountNaira === null) {
        return { fieldErrors }
      }

      const bailGrantedAt = toMillisFromDateInput(values.bailGrantedAt)
      if (bailGrantedAt === null) {
        return {
          fieldErrors: {
            [CreateCaseField.BailGrantedAt]: "Choose the bail date.",
          },
        }
      }

      const nominatorIsProvided = Boolean(
        values.nominatorName.trim() || values.nominatorRelationship || values.nominatorPhone.trim() || values.nominatorEmail.trim(),
      )
      const input: CreateCaseInput = {
        court: values.court as CourtId,
        courtAreaLgas: deserialiseLgaRefs(values.courtAreaLgas),
        chargeNo: values.chargeNo.trim(),
        bailGrantedAt,
        bondAmountNaira,
        suretiesRequired: Number(values.suretiesRequired),
        defendant: {
          fullName: values.defendantName.trim(),
          custodyFacility: values.custodyFacility.trim() || undefined,
        },
        ...(nominatorIsProvided ? {nominator: {
          name: values.nominatorName.trim(),
          relationship: values.nominatorRelationship as Relationship,
          phone: normalisePhone(values.nominatorPhone),
          email: values.nominatorEmail.trim() || undefined,
        }} : {}),
      }

      return repository.createCase(input).then((record) => {
        const origin = new URL(request.url).origin
        const created = toCreatedCase(
          record.caseDocument,
          record.token,
          record.accessCode,
          origin,
        )
        saveCaseReceipt(created)
        return replace(`/app/cases/${created.caseId}/created`)
      })
    })
}
