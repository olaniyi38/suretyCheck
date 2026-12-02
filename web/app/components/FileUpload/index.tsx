import { useRef, useState, useCallback } from "react"
import { Upload } from "lucide-react"
import { cn } from "~/lib/utils"

interface FileUploadProps {
  label: string
  id: string
  accept?: string
  hint?: string
  error?: string
  required?: boolean
  onFileChange: (file: File | null) => void
  className?: string
  disabled?: boolean
}

const FileUpload = ({
  label,
  id,
  accept,
  hint,
  error,
  required,
  onFileChange,
  className,
  disabled = false,
}: FileUploadProps) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleFile = useCallback(
    (file: File | null) => {
      if (disabled) return
      setSelectedFile(file)
      onFileChange(file)
    },
    [disabled, onFileChange],
  )

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      handleFile(e.target.files?.[0] ?? null)
    },
    [handleFile],
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      if (disabled) return
      e.preventDefault()
      setIsDragging(true)
    },
    [disabled],
  )

  const handleDragLeave = useCallback(() => {
    if (disabled) return
    setIsDragging(false)
  }, [disabled])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      if (disabled) return
      e.preventDefault()
      setIsDragging(false)
      handleFile(e.dataTransfer.files?.[0] ?? null)
    },
    [disabled, handleFile],
  )

  const handleClick = useCallback(() => {
    if (!disabled) inputRef.current?.click()
  }, [disabled])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        if (!disabled) inputRef.current?.click()
      }
    },
    [disabled],
  )

  return (
    <div className="flex flex-col gap-1.5">
      {/* htmlFor links the visible label to the hidden input so clicking it
          also opens the file picker, matching standard form accessibility. */}
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </label>

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={`Upload ${label}`}
        aria-disabled={disabled}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "flex min-h-[130px] cursor-pointer flex-col items-center justify-center gap-2",
          "rounded-lg border border-dashed border-border bg-background",
          "transition-colors hover:bg-muted/50",
          isDragging && "border-ring bg-muted/50",
          error && "border-destructive",
          disabled && "cursor-not-allowed opacity-60",
          className,
        )}>
        <Upload className="size-6 text-muted-foreground" aria-hidden />

        {selectedFile ? (
          <p className="text-sm text-foreground font-medium">{selectedFile.name}</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            <span className="text-primary underline">Click to upload</span> or drag and drop
          </p>
        )}

        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        required={required}
        className="sr-only"
        onChange={handleInputChange}
        disabled={disabled}
      />

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

export default FileUpload
export type { FileUploadProps }
