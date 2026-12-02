import { useCallback, useLayoutEffect, useRef, type ChangeEvent, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react"
import FormField from "~/components/FormField"
import { CreateCaseField } from "~/types/enums"

interface BondAmountFieldProps {
  value: string
  error?: string
  onChange: (value: string) => void
}

export default function BondAmountField({ value, error, onChange }: BondAmountFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const formatted = value.replace(/\B(?=(\d{3})+(?!\d))/g, ",")

  useLayoutEffect(() => {
    if (caret.current === null || !inputRef.current) return
    const digitsBeforeCaret = caret.current
    let position = 0
    let digits = 0
    while (position < formatted.length && digits < digitsBeforeCaret) {
      if (formatted[position] !== ",") digits += 1
      position += 1
    }
    inputRef.current.setSelectionRange(position, position)
    caret.current = null
  })

  const handleBeforeInput = useCallback((event: FormEvent<HTMLInputElement>) => {
    const inputEvent = event.nativeEvent as InputEvent
    if (typeof inputEvent.data === "string" && inputEvent.data && !/^[0-9]+$/.test(inputEvent.data)) {
      event.preventDefault()
    }
  }, [])

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const nativeEvent = event.nativeEvent as InputEvent
    if (nativeEvent.data && !/^[0-9]+$/.test(nativeEvent.data)) {
      event.target.value = formatted
      return
    }
    const display = event.target.value
    if (!/^[0-9,]*$/.test(display)) {
      event.target.value = formatted
      return
    }
    const position = event.target.selectionStart ?? display.length
    caret.current = display.slice(0, position).replace(/,/g, "").length
    onChange(display.replace(/,/g, ""))
  }, [formatted, onChange])

  const handlePaste = useCallback((event: ClipboardEvent<HTMLInputElement>) => {
    if (!/^[0-9]+$/.test(event.clipboardData.getData("text"))) event.preventDefault()
  }, [])

  const handleKeyDown = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const start = input.selectionStart
    const end = input.selectionEnd
    if (start === null || end === null || start !== end) return
    const deletingLeftComma = event.key === "Backspace" && formatted[start - 1] === ","
    const deletingRightComma = event.key === "Delete" && formatted[start] === ","
    if (!deletingLeftComma && !deletingRightComma) return
    event.preventDefault()
    const digitPosition = formatted.slice(0, start).replace(/,/g, "").length
    const removeAt = deletingLeftComma ? digitPosition - 1 : digitPosition
    caret.current = deletingLeftComma ? digitPosition - 1 : digitPosition
    onChange(value.slice(0, removeAt) + value.slice(removeAt + 1))
  }, [formatted, onChange, value])

  return (
    <>
      <FormField
        id="new-case-bond-amount"
        ref={inputRef}
        label="Bond amount (₦)"
        type="text"
        inputMode="numeric"
        required
        value={formatted}
        hint="Amount in naira"
        error={error}
        onChange={handleChange}
        onBeforeInput={handleBeforeInput}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
      />
      <input type="hidden" name={CreateCaseField.BondAmountNaira} value={value} />
    </>
  )
}
