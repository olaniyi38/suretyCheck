import type { ComponentProps } from "react"
import { Input } from "~/shadcn/ui/input"
import { cn } from "~/lib/utils"

interface FormFieldProps extends ComponentProps<"input"> {
  label?: string
  hint?: string
  error?: string
  id: string
}

const FormField = ({
  label,
  hint,
  error,
  id,
  className,
  required,
  ...inputProps
}: FormFieldProps) => {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
          {required && <span className="text-destructive ml-0.5">*</span>}
        </label>
      )}

      <Input
        id={id}
        required={required}
        aria-invalid={!!error}
        className={cn(
          "h-11 rounded-lg border border-border bg-background px-3.5 text-sm placeholder:text-muted-foreground",
          "focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30",
          error && "border-destructive",
          className,
        )}
        {...inputProps}
      />

      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

export default FormField
export type { FormFieldProps }
