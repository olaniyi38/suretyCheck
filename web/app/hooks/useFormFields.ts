import { useCallback, useState, type ChangeEvent } from "react"

interface UseFormFieldsResult<T extends object> {
  values: T
  handleChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void
  setFieldValue: (name: keyof T & string, value: string) => void
  resetFields: (nextValues: T) => void
}

/**
 * Keeps string-valued form state for a named field set.
 *
 * A single `handleChange` reads the input `name`, so forms never need to build
 * per-field closures.
 *
 * @param initialValues - The starting field values.
 * @return Current values plus the change handlers.
 */
export function useFormFields<T extends object>(initialValues: T): UseFormFieldsResult<T> {
  const [values, setValues] = useState<T>(initialValues)

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const fieldName = event.target.name
      const fieldValue = event.target.value
      setValues((previousValues) => ({ ...previousValues, [fieldName]: fieldValue }) as T)
    },
    [],
  )

  const setFieldValue = useCallback((name: keyof T & string, value: string) => {
    setValues((previousValues) => ({ ...previousValues, [name]: value }) as T)
  }, [])

  const resetFields = useCallback((nextValues: T) => {
    setValues(nextValues)
  }, [])

  return { values, handleChange, setFieldValue, resetFields }
}
