import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react"
import { Check, ChevronDown, Search } from "lucide-react"
import type { LgaOption } from "~/types/geography"
import styles from "./styles.module.css"

interface LgaComboboxProps {
  id: string
  label: string
  value: string
  options: LgaOption[]
  onChange: (code: string) => void
  placeholder?: string
  hint?: string
  error?: string
  required?: boolean
  disabled?: boolean
  isLoading?: boolean
}

const DEFAULT_PLACEHOLDER = "Search or select an LGA"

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

const LgaCombobox = ({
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
}: LgaComboboxProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const selectedOption = useMemo(
    () => options.find((option) => option.code === value),
    [options, value],
  )
  const filteredOptions = useMemo(() => filterOptions(options, query), [options, query])

  const closePopover = useCallback(() => {
    setIsOpen(false)
    setQuery("")
    setActiveIndex(0)
  }, [])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const handleDocumentPointerDown = (event: PointerEvent) => {
      const container = containerRef.current
      if (container && !container.contains(event.target as Node)) {
        closePopover()
      }
    }

    document.addEventListener("pointerdown", handleDocumentPointerDown)
    searchInputRef.current?.focus()

    return () => {
      document.removeEventListener("pointerdown", handleDocumentPointerDown)
    }
  }, [closePopover, isOpen])

  const handleToggle = useCallback(() => {
    if (disabled) {
      return
    }
    if (isOpen) {
      closePopover()
      return
    }
    setIsOpen(true)
  }, [closePopover, disabled, isOpen])

  const handleSelect = useCallback(
    (option: LgaOption) => {
      onChange(option.code)
      closePopover()
    },
    [closePopover, onChange],
  )

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "ArrowDown") {
        event.preventDefault()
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
          handleSelect(option)
        }
        return
      }

      if (event.key === "Escape") {
        event.preventDefault()
        closePopover()
      }
    },
    [activeIndex, closePopover, filteredOptions, handleSelect],
  )

  const triggerClassName = error ? `${styles.trigger} ${styles.triggerInvalid}` : styles.trigger
  const listboxId = `${id}-listbox`
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className={styles.field} ref={containerRef}>
      <label className={styles.label} htmlFor={`${id}-trigger`}>
        {label}
        {required && <span className={styles.required}>*</span>}
      </label>

      <button
        className={triggerClassName}
        id={`${id}-trigger`}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-invalid={Boolean(error)}
        aria-describedby={messageId}
        disabled={disabled}
        onClick={handleToggle}>
        <span className={selectedOption ? styles.value : styles.placeholder}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className={styles.chevron} aria-hidden="true" />
      </button>

      {isOpen && (
        <div className={styles.popover}>
          <div className={styles.searchRow}>
            <Search className={styles.searchIcon} aria-hidden="true" />
            <input
              ref={searchInputRef}
              className={styles.searchInput}
              type="text"
              value={query}
              placeholder="Search Lagos LGAs…"
              aria-label="Search Lagos LGAs"
              aria-controls={listboxId}
              aria-activedescendant={
                filteredOptions[activeIndex] ? `${id}-option-${filteredOptions[activeIndex].code}` : undefined
              }
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={handleSearchKeyDown}
            />
          </div>

          <ul className={styles.listbox} id={listboxId} role="listbox" aria-label="Lagos LGAs">
            {filteredOptions.map((option, index) => {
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
                    aria-selected={option.code === value}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => handleSelect(option)}>
                    <span>{option.label}</span>
                    {option.code === value && <Check className={styles.checkIcon} aria-hidden="true" />}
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
        </div>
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

export default LgaCombobox
