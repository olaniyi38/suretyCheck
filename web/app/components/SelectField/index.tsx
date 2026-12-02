import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/shadcn/ui/select"
import { cn } from "~/lib/utils"

interface SelectOption {
  label: string
  value: string
}

interface SelectFieldProps {
  label: string
  id: string
  options: SelectOption[]
  value: string
  placeholder?: string
  hint?: string
  error?: string
  required?: boolean
  disabled?: boolean
  onChange: (value: string) => void
  className?: string
  labelClassName?: string
}

const SelectField = ({
  label,
  id,
  options,
  value,
  placeholder = "Select an option",
  hint,
  error,
  required,
  disabled,
  onChange,
  className,
  labelClassName,
}: SelectFieldProps) => {
  const selectedLabel = options.find((option) => option.value === value)?.label

  return (
    <div className="flex flex-col gap-1.5">
      {/* The shadcn Select uses a custom trigger, not a native <select>, so we
          use a <label> as a visual heading and wire the id to the trigger for
          accessible labelling via aria-labelledby on the trigger. */}
      <label
        id={`${id}-label`}
        className={cn("text-sm font-medium text-foreground", labelClassName)}>
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </label>

      {/* Base UI's onValueChange passes `string | null`; we guard null before
          forwarding to the caller so our public API stays `string`-only. */}
      <Select
        value={value || null}
        disabled={disabled}
        onValueChange={(val) => {
          if (val !== null) onChange(val)
        }}>
        <SelectTrigger
          id={id}
          aria-labelledby={`${id}-label`}
          aria-invalid={!!error}
          aria-required={required}
          disabled={disabled}
          className={cn(
            "h-11 w-full rounded-lg border border-border px-3.5 text-sm",
            "focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30",
            !value && "text-muted-foreground",
            error && "border-destructive",
            className,
          )}>
          <SelectValue placeholder={placeholder}>{selectedLabel}</SelectValue>
        </SelectTrigger>

        <SelectContent>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export default SelectField
export type { SelectFieldProps, SelectOption }
