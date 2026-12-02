import { useEffect } from "react"
import { useRevalidator } from "react-router"

const refreshIntervalMs = 5_000

/**
 * Refreshes the active loaders while the workflow screen is visible.
 * @param enabled Whether this screen has data that can change elsewhere.
 * @return Nothing.
 */
export function useWorkflowRefresh(enabled = true): void {
  const { state, revalidate } = useRevalidator()

  useEffect(() => {
    if (!enabled || state !== "idle") return
    const refresh = () => {
      if (document.visibilityState === "visible") void revalidate()
    }
    const timer = window.setInterval(refresh, refreshIntervalMs)
    window.addEventListener("focus", refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener("focus", refresh)
    }
  }, [enabled, revalidate, state])
}
