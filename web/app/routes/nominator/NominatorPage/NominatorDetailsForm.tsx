import { useState } from "react"
import { Form, useNavigation } from "react-router"
import Button from "~/components/Button"
import FormField from "~/components/FormField"
import InlineAlert from "~/components/InlineAlert"
import SelectField from "~/components/SelectField"
import { AlertTone, NominatorIntent, Relationship } from "~/types/enums"
import styles from "./styles.module.css"

interface Props {
  errors?: Record<string, string>
}

const RELATIONSHIPS = [
  { value: Relationship.Counsel, label: "Counsel" },
  { value: Relationship.Parent, label: "Parent" },
  { value: Relationship.Sibling, label: "Sibling" },
  { value: Relationship.Other, label: "Other" },
]

export default function NominatorDetailsForm({ errors }: Props) {
  const navigation = useNavigation()
  const [relationship, setRelationship] = useState("")
  const isSubmitting = navigation.state === "submitting"

  return (
    <section className={styles.detailsCard} aria-labelledby="nominator-details-title">
      <h2 id="nominator-details-title" className={styles.slotsTitle}>Your details</h2>
      <p className={styles.followNote}>
        Add your details once before nominating a surety. Your name will be saved with each public nomination.
      </p>
      <Form method="post" className={styles.detailsForm} noValidate>
        <input type="hidden" name="intent" value={NominatorIntent.SaveDetails} />
        <FormField id="nominator-details-name" name="name" label="Your full name" required error={errors?.name} />
        <SelectField
          id="nominator-details-relationship"
          label="Relationship to defendant"
          required
          options={RELATIONSHIPS}
          value={relationship}
          onChange={setRelationship}
          error={errors?.relationship}
        />
        <input type="hidden" name="relationship" value={relationship} />
        <FormField id="nominator-details-phone" name="phone" label="Phone number" type="tel" required error={errors?.phone} />
        <FormField id="nominator-details-email" name="email" label="Email address (optional)" type="email" error={errors?.email} />
        {errors?.general && <InlineAlert tone={AlertTone.Danger}>{errors.general}</InlineAlert>}
        <Button variant="brand" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving details…" : "Save details"}
        </Button>
      </Form>
    </section>
  )
}
