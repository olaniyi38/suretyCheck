import { useCallback, useEffect, useRef, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from "react"
import styles from "./styles.module.css"

interface AccessCodeInputProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  invalid?: boolean
  autoFocus?: boolean
  ariaDescribedBy?: string
}

const CODE_LENGTH = 6

/**
 * Keeps only digit characters from a raw input value.
 *
 * @param rawValue - The raw input value.
 * @return Digits only.
 */
function extractDigits(rawValue: string): string {
  return rawValue.replace(/\D/g, "")
}

/**
 * Splits a code into six editable character slots.
 *
 * @param value - The current code value.
 * @return Six characters, padded with empty strings.
 */
function splitCode(value: string): string[] {
  const characters = extractDigits(value).slice(0, CODE_LENGTH).split("")
  while (characters.length < CODE_LENGTH) {
    characters.push("")
  }
  return characters
}

/**
 * Writes digits into the code at a start position.
 *
 * @param value - The current code value.
 * @param startIndex - The slot the first digit belongs to.
 * @param digits - Digits to place.
 * @return The updated code.
 */
function applyDigits(value: string, startIndex: number, digits: string): string {
  const characters = splitCode(value)
  const availableDigits = digits.slice(0, CODE_LENGTH - startIndex).split("")

  availableDigits.forEach((digit, offset) => {
    characters[startIndex + offset] = digit
  })

  return characters.join("")
}

/**
 * Clears one slot of the code.
 *
 * @param value - The current code value.
 * @param index - The slot to clear.
 * @return The updated code.
 */
function clearDigit(value: string, index: number): string {
  const characters = splitCode(value)
  characters[index] = ""
  return characters.join("")
}

const AccessCodeInput = ({
  value,
  onChange,
  disabled,
  invalid,
  autoFocus,
  ariaDescribedBy,
}: AccessCodeInputProps) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])
  const characters = splitCode(value)

  const focusInput = useCallback((index: number) => {
    const boundedIndex = Math.min(Math.max(index, 0), CODE_LENGTH - 1)
    inputRefs.current[boundedIndex]?.focus()
  }, [])

  useEffect(() => {
    if (autoFocus) {
      focusInput(0)
    }
  }, [autoFocus, focusInput])

  const handleChange = useCallback(
    (index: number, event: ChangeEvent<HTMLInputElement>) => {
      const digits = extractDigits(event.target.value)
      if (!digits) {
        onChange(clearDigit(value, index))
        return
      }

      const nextValue = applyDigits(value, index, digits)
      onChange(nextValue)
      focusInput(index + digits.length)
    },
    [focusInput, onChange, value],
  )

  const handleKeyDown = useCallback(
    (index: number, event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Backspace" && characters[index] === "") {
        event.preventDefault()
        onChange(clearDigit(value, index - 1))
        focusInput(index - 1)
        return
      }

      if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault()
        focusInput(index - 1)
        return
      }

      if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
        event.preventDefault()
        focusInput(index + 1)
      }
    },
    [characters, focusInput, onChange, value],
  )

  const handlePaste = useCallback(
    (index: number, event: ClipboardEvent<HTMLInputElement>) => {
      const pastedDigits = extractDigits(event.clipboardData.getData("text"))
      if (!pastedDigits) {
        return
      }

      event.preventDefault()
      const nextValue = applyDigits(value, index, pastedDigits)
      onChange(nextValue)
      focusInput(index + pastedDigits.length)
    },
    [focusInput, onChange, value],
  )

  return (
    <div className={styles.code} role="group" aria-label="Six-digit access code">
      {characters.map((character, index) => {
        const slotClassName = invalid ? `${styles.slot} ${styles.invalid}` : styles.slot
        return (
          <input
            key={index}
            ref={(element) => {
              inputRefs.current[index] = element
            }}
            className={slotClassName}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`Access code digit ${index + 1}`}
            aria-invalid={invalid}
            aria-describedby={ariaDescribedBy}
            maxLength={1}
            value={character}
            disabled={disabled}
            onChange={(event) => handleChange(index, event)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={(event) => handlePaste(index, event)}
          />
        )
      })}
    </div>
  )
}

export default AccessCodeInput
