import { useCallback, useMemo, useState } from "react"
import { ChevronDownIcon } from "lucide-react"
import { format, isValid, parseISO } from "date-fns"
import { Button } from "~/shadcn/ui/button"
import { Calendar } from "~/shadcn/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "~/shadcn/ui/popover"
import { cn } from "~/lib/utils"
import styles from "./styles.module.css"

interface DatePickerProps {
  id: string
  value: string
  onChange: (value: string) => void
  label?: string
  placeholder?: string
  hint?: string
  error?: string
  required?: boolean
  disabled?: boolean
  className?: string
  ariaLabelledby?: string
  disabledDays?: (date: Date) => boolean
  defaultMonth?: string
}

function getSelectedDate(value: string): Date | undefined {
  if (!value) return undefined

  const parsedDate = parseISO(value)
  return isValid(parsedDate) ? parsedDate : undefined
}

export default function DatePicker({
  id,
  value,
  onChange,
  label,
  placeholder = "Select date",
  hint,
  error,
  required,
  disabled,
  className,
  ariaLabelledby,
  disabledDays,
  defaultMonth,
}: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const selectedDate = useMemo(() => getSelectedDate(value), [value])
  const initialMonth = useMemo(
    () => selectedDate ?? getSelectedDate(defaultMonth ?? ""),
    [selectedDate, defaultMonth],
  )
  const descriptionId = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  const handleDateSelect = useCallback(
    (nextDate: Date | undefined) => {
      onChange(nextDate ? format(nextDate, "yyyy-MM-dd") : "")

      // Keep the popover open when the user toggles off the selected day so
      // they can pick a replacement in the same gesture.
      if (nextDate) {
        setOpen(false)
      }
    },
    [onChange],
  )

  return (
    <div className={styles.field}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
          {required && <span className={styles.required}>*</span>}
        </label>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              id={id}
              type="button"
              disabled={disabled}
              aria-invalid={Boolean(error)}
              aria-required={required}
              aria-describedby={descriptionId}
              aria-labelledby={ariaLabelledby}
              className={cn(styles.trigger, className)}>
              {selectedDate ? format(selectedDate, "dd/MM/yyyy") : placeholder}
              <ChevronDownIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          }
        />
        <PopoverContent className={styles.popoverContent} align="start">
          <Calendar
            mode="single"
            selected={selectedDate}
            required={required}
            captionLayout="dropdown"
            defaultMonth={initialMonth}
            disabled={disabledDays}
            onSelect={handleDateSelect}
          />
        </PopoverContent>
      </Popover>

      {hint && !error && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  )
}

export type { DatePickerProps }
