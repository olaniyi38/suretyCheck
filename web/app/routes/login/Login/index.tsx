import { useCallback, useState, type FormEvent } from "react"
import { Form, useActionData, useNavigation } from "react-router"
import Spinner from "~/components/Spinner"
import BrandLogo from "~/components/BrandLogo"
import Button from "~/components/Button"
import FormField from "~/components/FormField"
import InlineAlert from "~/components/InlineAlert"
import { useFormFields } from "~/hooks/useFormFields"
import { isLocalSupabase } from "~/lib/supabase"
import { DEMO_REGISTRAR } from "~/services/auth"
import { AlertTone } from "~/types/enums"
import type { LoginActionData } from "./action"
import styles from "./styles.module.css"

const INITIAL_VALUES = {
  email: isLocalSupabase ? DEMO_REGISTRAR.email : "",
  password: isLocalSupabase ? DEMO_REGISTRAR.password : "",
}

const MISSING_FIELDS_MESSAGE = "Enter your email and password."

const Login = () => {
  const navigation = useNavigation()
  const isSubmitting = navigation.state !== "idle" && navigation.formMethod === "POST"
  const actionData = useActionData<LoginActionData>()
  const { values, handleChange } = useFormFields(INITIAL_VALUES)
  const [formError, setFormError] = useState("")

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      if (!values.email.trim() || !values.password) {
        event.preventDefault()
        setFormError(MISSING_FIELDS_MESSAGE)
        return
      }

      setFormError("")
    },
    [values.email, values.password],
  )

  const errorMessage = formError || actionData?.error

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <BrandLogo />
        </div>

        <h1 className={styles.title}>Sign in to the registry</h1>
        <p className={styles.subtitle}>
          Manage bail surety requests and follow residency verification.
        </p>

        {errorMessage && (
          <div className={styles.alert}>
            <InlineAlert tone={AlertTone.Danger}>{errorMessage}</InlineAlert>
          </div>
        )}

        <Form className={styles.form} method="post" onSubmit={handleSubmit}>
          <FormField
            id="login-email"
            name="email"
            label="Email address"
            type="email"
            autoComplete="username"
            required
            value={values.email}
            onChange={handleChange}
          />

          <FormField
            id="login-password"
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={values.password}
            onChange={handleChange}
          />

          <Button className={styles.submit} type="submit" variant="brand" disabled={isSubmitting}>
            {isSubmitting && <Spinner size={18} inverse />}
            {isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </Form>

        {isLocalSupabase && <p className={styles.demoHint}>
          Demo: {DEMO_REGISTRAR.email} / {DEMO_REGISTRAR.password}
        </p>}
      </div>
    </main>
  )
}

export default Login
