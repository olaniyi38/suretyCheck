import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react"
import { Form, Link, useActionData, useNavigation } from "react-router"
import { ChevronRight } from "lucide-react"
import Spinner from "~/components/Spinner"
import Button from "~/components/Button"
import DatePicker from "~/components/DatePicker"
import FormField from "~/components/FormField"
import FormSection from "~/components/FormSection"
import LgaMultiSelect from "~/components/LgaMultiSelect"
import PageHeader from "~/components/PageHeader"
import SelectField from "~/components/SelectField"
import { useFormFields } from "~/hooks/useFormFields"
import { useLagosLgas } from "~/hooks/useLagosLgas"
import { deserialiseLgaRefs, serialiseLgaRefs } from "~/lib/lgaSerialisation"
import { hasErrors, validateCreateCase } from "~/lib/validation"
import { CourtId, CreateCaseField, Relationship } from "~/types/enums"
import type { LgaOption } from "~/types/geography"
import type { CreateCaseFieldErrors } from "~/types/inputs"
import type { NewCaseActionData } from "./action"
import { createCreateCaseDefaults } from "./form"
import BondAmountField from "./BondAmountField"
import styles from "./styles.module.css"

const COURT_OPTIONS = [
  { value: CourtId.Ikeja, label: "Ikeja Magistrate Court" },
  { value: CourtId.Yaba, label: "Yaba Magistrate Court" },
]

const SURETY_OPTIONS = [
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
]

const RELATIONSHIP_OPTIONS = [
  { value: Relationship.Counsel, label: "Counsel" },
  { value: Relationship.Parent, label: "Parent" },
  { value: Relationship.Sibling, label: "Sibling" },
  { value: Relationship.Other, label: "Other" },
]

const NewCase = () => {
  const actionData = useActionData<NewCaseActionData>()
  const navigation = useNavigation()
  const initialValues = useMemo(createCreateCaseDefaults, [])
  const { values, handleChange, setFieldValue } = useFormFields(initialValues)
  const { options: lgaOptions, isLoading: isLgaLoading, error: lgaError } = useLagosLgas()
  const [clientErrors, setClientErrors] = useState<CreateCaseFieldErrors>({})
  const [nominatorExpanded, setNominatorExpanded] = useState(false)
  useEffect(() => {
    const errors = actionData?.fieldErrors
    if (errors?.[CreateCaseField.NominatorName] || errors?.[CreateCaseField.NominatorRelationship] ||
        errors?.[CreateCaseField.NominatorPhone] || errors?.[CreateCaseField.NominatorEmail]) {
      setNominatorExpanded(true)
    }
  }, [actionData])
  const handleBondChange = useCallback((value: string) => {
    setFieldValue(CreateCaseField.BondAmountNaira, value)
    setClientErrors({})
  }, [setFieldValue])

  const isSubmitting = navigation.state === "submitting"
  const selectedLgas = useMemo(() => deserialiseLgaRefs(values.courtAreaLgas), [values.courtAreaLgas])
  const selectedLgaOptions = useMemo(
    () => selectedLgas.map((lga) => ({ code: lga.code, label: lga.name })),
    [selectedLgas],
  )
  const fieldErrors: CreateCaseFieldErrors = { ...actionData?.fieldErrors, ...clientErrors }

  const handleFieldChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      handleChange(event)
      setClientErrors({})
    },
    [handleChange],
  )

  const handleCourtChange = useCallback(
    (value: string) => {
      setFieldValue(CreateCaseField.Court, value)
      setClientErrors({})
    },
    [setFieldValue],
  )

  const handleLgaChange = useCallback(
    (options: LgaOption[]) => {
      const lgaRefs = options.map((option) => ({ code: option.code, name: option.label }))
      setFieldValue(CreateCaseField.CourtAreaLgas, serialiseLgaRefs(lgaRefs))
      setClientErrors({})
    },
    [setFieldValue],
  )

  const handleSuretiesChange = useCallback(
    (value: string) => {
      setFieldValue(CreateCaseField.SuretiesRequired, value)
      setClientErrors({})
    },
    [setFieldValue],
  )

  const handleBailDateChange = useCallback(
    (value: string) => {
      setFieldValue(CreateCaseField.BailGrantedAt, value)
      setClientErrors({})
    },
    [setFieldValue],
  )

  const handleRelationshipChange = useCallback(
    (value: string) => {
      setFieldValue(CreateCaseField.NominatorRelationship, value)
      setClientErrors({})
    },
    [setFieldValue],
  )

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      const nextErrors = validateCreateCase(values)
      if (hasErrors(nextErrors)) {
        event.preventDefault()
        setClientErrors(nextErrors)
        if (nextErrors[CreateCaseField.NominatorName] || nextErrors[CreateCaseField.NominatorRelationship] ||
            nextErrors[CreateCaseField.NominatorPhone] || nextErrors[CreateCaseField.NominatorEmail]) {
          setNominatorExpanded(true)
        }
        return
      }

      setClientErrors({})
    },
    [values],
  )

  return (
    <div className={styles.page}>
      <PageHeader
        backLink={{ to: "/app/cases", label: "Back to requests" }}
        title="New surety request"
        description="Enter the case details and the person arranging the sureties."
      />

      <Form className={styles.form} method="post" onSubmit={handleSubmit} noValidate>
        <input type="hidden" name={CreateCaseField.Court} value={values.court} />
        <input
          type="hidden"
          name={CreateCaseField.CourtAreaLgas}
          value={values.courtAreaLgas}
        />
        <input
          type="hidden"
          name={CreateCaseField.BailGrantedAt}
          value={values.bailGrantedAt}
        />
        <input
          type="hidden"
          name={CreateCaseField.SuretiesRequired}
          value={values.suretiesRequired}
        />
        <input
          type="hidden"
          name={CreateCaseField.NominatorRelationship}
          value={values.nominatorRelationship}
        />

        <FormSection
          step={1}
          title="Case information"
          description="Set the bail terms and required residency area.">
          <div className={styles.grid}>
            <SelectField
              id="new-case-court"
              label="Court"
              required
              options={COURT_OPTIONS}
              value={values.court}
              error={fieldErrors[CreateCaseField.Court]}
              onChange={handleCourtChange}
            />

            <LgaMultiSelect
              id="new-case-court-area"
              label="Court area"
              required
              value={selectedLgaOptions}
              options={lgaOptions}
              isLoading={isLgaLoading}
              error={fieldErrors[CreateCaseField.CourtAreaLgas] ?? lgaError ?? undefined}
              hint="The area where sureties are required to reside."
              onChange={handleLgaChange}
            />

            <FormField
              id="new-case-charge-number"
              name={CreateCaseField.ChargeNo}
              label="Charge number"
              required
              placeholder="IKJ/2026/085"
              value={values.chargeNo}
              error={fieldErrors[CreateCaseField.ChargeNo]}
              onChange={handleFieldChange}
            />

            <DatePicker
              id="new-case-bail-date"
              label="Bail granted"
              required
              value={values.bailGrantedAt}
              error={fieldErrors[CreateCaseField.BailGrantedAt]}
              onChange={handleBailDateChange}
            />

            <BondAmountField
              value={values.bondAmountNaira}
              error={fieldErrors[CreateCaseField.BondAmountNaira]}
              onChange={handleBondChange}
            />

            <SelectField
              id="new-case-sureties-required"
              label="Sureties required"
              required
              options={SURETY_OPTIONS}
              value={values.suretiesRequired}
              error={fieldErrors[CreateCaseField.SuretiesRequired]}
              onChange={handleSuretiesChange}
            />
          </div>
        </FormSection>

        <FormSection
          step={2}
          title="Defendant information"
          description="Enter the defendant's details as recorded by the court.">
          <div className={styles.grid}>
            <FormField
              id="new-case-defendant-name"
              name={CreateCaseField.DefendantName}
              label="Defendant's full name"
              required
              value={values.defendantName}
              error={fieldErrors[CreateCaseField.DefendantName]}
              onChange={handleFieldChange}
            />

            <FormField
              id="new-case-custody-facility"
              name={CreateCaseField.CustodyFacility}
              label="Custody facility"
              value={values.custodyFacility}
              onChange={handleFieldChange}
            />
          </div>
        </FormSection>

        <FormSection
          step={3}
          title="Nominator information"
          description="Optional. Add the person arranging the sureties, if known."
          expanded={nominatorExpanded}
          onExpandedChange={setNominatorExpanded}>
          <div className={styles.grid}>
            <FormField
              id="new-case-nominator-name"
              name={CreateCaseField.NominatorName}
              label="Nominator's full name"
              hint="Leave all nominator fields blank for a walk-in surety."
              value={values.nominatorName}
              error={fieldErrors[CreateCaseField.NominatorName]}
              onChange={handleFieldChange}
            />

            <SelectField
              id="new-case-relationship"
              label="Relationship to defendant"
              options={RELATIONSHIP_OPTIONS}
              value={values.nominatorRelationship}
              error={fieldErrors[CreateCaseField.NominatorRelationship]}
              onChange={handleRelationshipChange}
            />

            <FormField
              id="new-case-nominator-phone"
              name={CreateCaseField.NominatorPhone}
              label="Phone number"
              type="tel"
              placeholder="0803 123 4567"
              value={values.nominatorPhone}
              error={fieldErrors[CreateCaseField.NominatorPhone]}
              onChange={handleFieldChange}
            />

            <FormField
              id="new-case-nominator-email"
              name={CreateCaseField.NominatorEmail}
              label="Email address (optional)"
              type="email"
              placeholder="name@example.com"
              value={values.nominatorEmail}
              error={fieldErrors[CreateCaseField.NominatorEmail]}
              onChange={handleFieldChange}
            />
          </div>
        </FormSection>

        <div className={styles.actions}>
          <Button variant="outline" nativeButton={false} render={<Link to="/app/cases" />}>
            Cancel
          </Button>
          <Button variant="brand" type="submit" disabled={isSubmitting}>
            {isSubmitting && <Spinner size={18} inverse />}
            {isSubmitting ? "Creating…" : "Create surety request"}
            <ChevronRight className={styles.submitIcon} aria-hidden="true" />
          </Button>
        </div>
      </Form>
    </div>
  )
}

export default NewCase
