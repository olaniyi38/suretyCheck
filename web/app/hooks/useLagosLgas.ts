import { useCallback, useEffect, useRef, useState } from "react"
import { listLagosLgas } from "~/services/geography"
import type { LgaOption } from "~/types/geography"

const EMPTY_OPTIONS: LgaOption[] = []

interface UseLagosLgasResult {
  options: LgaOption[]
  isLoading: boolean
  error: string | null
}

/**
 * Loads the Lagos LGA catalogue for a form, cancelling on unmount.
 *
 * @return The catalogue options, loading flag and any non-abort failure.
 */
export function useLagosLgas(): UseLagosLgasResult {
  const [options, setOptions] = useState<LgaOption[]>(EMPTY_OPTIONS)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const isMountedRef = useRef(true)

  const loadOptions = useCallback(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setError(null)

    listLagosLgas(controller.signal)
      .then((loadedOptions) => {
        if (!isMountedRef.current || controller.signal.aborted) {
          return
        }
        setOptions(loadedOptions)
        setError(null)
        setIsLoading(false)
      })
      .catch(() => {
        if (!isMountedRef.current || controller.signal.aborted) {
          return
        }
        setError("Could not load the LGA list. Try again.")
        setIsLoading(false)
      })

    return controller
  }, [])

  useEffect(() => {
    isMountedRef.current = true
    const controller = loadOptions()

    return () => {
      isMountedRef.current = false
      controller.abort()
    }
  }, [loadOptions])

  return { options, isLoading, error }
}
