import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react"
import { Check, Search, X } from "lucide-react"
import type { LgaOption } from "~/types/geography"
import styles from "./styles.module.css"

interface LgaMultiSelectProps {
  id: string
  label: string
  value: LgaOption[]
  options: LgaOption[]
  onChange: (options: LgaOption[]) => void
  placeholder?: string
  hint?: string
  error?: string
  required?: boolean
  disabled?: boolean
  isLoading?: boolean
}

const DEFAULT_PLACEHOLDER = "Search Lagos LGAs…"

/**
 * Filters options by a case-insensitive label query.
 *
 * @param options - The full option list.
 * @param query - The search text.
 * @return Matching options, preserving the original order.
 */
function filterOptions(options: LgaOption[], query: string): LgaOption[] {
  const normalisedQuery = query.trim().toLowerCase()
  if (!normalisedQuery) {
    return options
  }
  return options.filter((option) => option.label.toLowerCase().includes(normalisedQuery))
}

const LgaMultiSelect = ({
  id,
  label,
  value,
  options,
  onChange,
  placeholder = DEFAULT_PLACEHOLDER,
  hint,
  error,
  required,
  disabled,
  isLoading = false,
}: LgaMultiSelectProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const selectedCodes = useMemo(() => new Set(value.map((option) => option.code)), [value])
  const filteredOptions = useMemo(() => filterOptions(options, query), [options, query])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const handleDocumentPointerDown = (event: PointerEvent) => {
      const container = containerRef.current
      if (container && !container.contains(event.target as Node)) {
        setIsOpen(false)
        setQuery("")
      }
    }

    document.addEventListener("pointerdown", handleDocumentPointerDown)

    return () => {
      document.removeEventListener("pointerdown", handleDocumentPointerDown)
    }
  }, [isOpen])

  const handleToggleOption = useCallback(
    (option: LgaOption) => {
      if (selectedCodes.has(option.code)) {
        onChange(value.filter((selected) => selected.code !== option.code))
        return
      }
      onChange([...value, option])
    },
    [onChange, selectedCodes, value],
  )

  const handleRemove = useCallback(
    (code: string) => {
      onChange(value.filter((selected) => selected.code !== code))
    },
    [onChange, value],
  )

  const handleInputFocus = useCallback(() => {
    if (disabled) {
      return
    }
    setIsOpen(true)
  }, [disabled])

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "ArrowDown") {
        event.preventDefault()
        setIsOpen(true)
        setActiveIndex((current) => Math.min(current + 1, filteredOptions.length - 1))
        return
      }

      if (event.key === "ArrowUp") {
        event.preventDefault()
        setActiveIndex((current) => Math.max(current - 1, 0))
        return
      }

      if (event.key === "Enter") {
        event.preventDefault()
        const option = filteredOptions[activeIndex]
        if (option) {
          handleToggleOption(option)
        }
        return
      }

      if (event.key === "Escape") {
        event.preventDefault()
        setIsOpen(false)
        setQuery("")
      }
    },
    [activeIndex, filteredOptions, handleToggleOption],
  )

  const selectedAreaClassName = error ? `${styles.area} ${styles.areaInvalid}` : styles.area
  const listboxId = `${id}-listbox`
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className={styles.field} ref={containerRef}>
      <span className={styles.label} id={`${id}-label`}>
        {label}
        {required && <span className={styles.required}>*</span>}
      </span>

      <div className={selectedAreaClassName} onClick={() => searchInputRef.current?.focus()}>
        {value.map((option) => (
          <span key={option.code} className={styles.chip}>
            {option.label}
            <button
              className={styles.chipRemove}
              type="button"
              aria-label={`Remove ${option.label}`}
              disabled={disabled}
              onClick={(event) => {
                event.stopPropagation()
                handleRemove(option.code)
              }}>
              <X className={styles.chipIcon} aria-hidden="true" />
            </button>
          </span>
        ))}

        <div className={styles.searchRow}>
          <Search className={styles.searchIcon} aria-hidden="true" />
          <input
            ref={searchInputRef}
            className={styles.searchInput}
            id={id}
            type="text"
            role="combobox"
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-labelledby={`${id}-label`}
            aria-describedby={messageId}
            aria-invalid={Boolean(error)}
            aria-activedescendant={
              filteredOptions[activeIndex] ? `${id}-option-${filteredOptions[activeIndex].code}` : undefined
            }
            placeholder={placeholder}
            value={query}
            disabled={disabled}
            onFocus={handleInputFocus}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
              setIsOpen(true)
            }}
            onKeyDown={handleSearchKeyDown}
          />
        </div>
      </div>

      {isOpen && (
        <ul className={styles.listbox} id={listboxId} role="listbox" aria-label="Lagos LGAs">
          {filteredOptions.map((option, index) => {
            const isSelected = selectedCodes.has(option.code)
            const isActive = index === activeIndex
            const optionClassName = isActive
              ? `${styles.option} ${styles.optionActive}`
              : styles.option
            return (
              <li key={option.code} id={`${id}-option-${option.code}`} role="none">
                <button
                  className={optionClassName}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => handleToggleOption(option)}>
                  <span>{option.label}</span>
                  {isSelected && <Check className={styles.checkIcon} aria-hidden="true" />}
                </button>
              </li>
            )
          })}

          {filteredOptions.length === 0 && (
            <li className={styles.emptyOption}>
              {isLoading ? "Loading LGAs…" : "No matching LGA."}
            </li>
          )}
        </ul>
      )}

      {hint && !error && (
        <p className={styles.hint} id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className={styles.error} id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

export default LgaMultiSelect
