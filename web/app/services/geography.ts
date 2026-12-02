import type { LgaOption } from "~/types/geography"

const NIGERIA_GEOGRAPHY_API_BASE_URL = "https://api.openadmindata.org/api/v1/ng/lga.json"
const LAGOS_LGA_CACHE_TTL_MS = 24 * 60 * 60 * 1000
const LAGOS_STATE_NAME = "Lagos"
const REQUEST_TIMEOUT_MS = 8000

/**
 * Bundled copy of the 20 Lagos LGAs, using the same codes as the remote
 * catalogue. It keeps both forms usable when the third-party API is down.
 */
const LAGOS_LGA_FALLBACK: LgaOption[] = [
  { code: "NG025001", label: "Agege" },
  { code: "NG025002", label: "Ajeromi-Ifelodun" },
  { code: "NG025003", label: "Alimosho" },
  { code: "NG025004", label: "Amuwo-Odofin" },
  { code: "NG025005", label: "Apapa" },
  { code: "NG025006", label: "Badagry" },
  { code: "NG025007", label: "Epe" },
  { code: "NG025008", label: "Eti-Osa" },
  { code: "NG025009", label: "Ibeju/Lekki" },
  { code: "NG025010", label: "Ifako-Ijaye" },
  { code: "NG025011", label: "Ikeja" },
  { code: "NG025012", label: "Ikorodu" },
  { code: "NG025013", label: "Kosofe" },
  { code: "NG025014", label: "Lagos Island" },
  { code: "NG025015", label: "Lagos Mainland" },
  { code: "NG025016", label: "Mushin" },
  { code: "NG025017", label: "Ojo" },
  { code: "NG025018", label: "Oshodi-Isolo" },
  { code: "NG025019", label: "Shomolu" },
  { code: "NG025020", label: "Surulere" },
]

interface CachedLagosLgas {
  savedAt: number
  options: LgaOption[]
}

interface GeographyEntity {
  id: string
  name_en: string
  parent_name_en: string
}

let inFlightRequest: Promise<LgaOption[]> | null = null

/**
 * Reads the cached Lagos catalogue when it is still fresh.
 *
 * @return The cached options, or null when missing, stale or malformed.
 */
let cachedLgas: CachedLagosLgas | null = null
function readCachedLagosLgas(): LgaOption[] | null {
  return cachedLgas && Date.now() - cachedLgas.savedAt < LAGOS_LGA_CACHE_TTL_MS ? cachedLgas.options : null
}
function writeCachedLagosLgas(options: LgaOption[]): void {
  cachedLgas = { savedAt: Date.now(), options }
}

/**
 * Checks whether a value is a plain object.
 *
 * @param value - Value under test.
 * @return True when the value can carry named properties.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

/**
 * Checks that a payload entry carries the fields the catalogue needs.
 *
 * @param value - Entry from the remote `entities` array.
 * @return True when the entry can be mapped to an option.
 */
function isGeographyEntity(value: unknown): value is GeographyEntity {
  if (!isRecord(value)) {
    return false
  }
  return (
    typeof value.id === "string" &&
    typeof value.name_en === "string" &&
    typeof value.parent_name_en === "string"
  )
}

/**
 * Filters a remote payload down to Lagos LGAs, sorted by name.
 *
 * @param payload - Parsed remote response.
 * @return The Lagos options, or null when the payload is unusable.
 */
function parseLagosLgas(payload: unknown): LgaOption[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.entities)) {
    return null
  }

  const lagosEntities = payload.entities.filter(isGeographyEntity).filter((entity) => {
    return entity.parent_name_en === LAGOS_STATE_NAME
  })

  if (lagosEntities.length === 0) {
    return null
  }

  return lagosEntities
    .map((entity) => ({ code: entity.id, label: entity.name_en }))
    .sort((left, right) => left.label.localeCompare(right.label))
}

/**
 * Requests and validates the remote Lagos catalogue.
 *
 * An eight-second timeout protects the form. The request is shared, so a
 * caller's abort never cancels the fetch another component is awaiting.
 *
 * @return A promise of the parsed Lagos options.
 */
function requestLagosLgas(): Promise<LgaOption[]> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => {
    controller.abort()
  }, REQUEST_TIMEOUT_MS)

  return fetch(NIGERIA_GEOGRAPHY_API_BASE_URL, { signal: controller.signal })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`LGA catalogue responded with ${response.status}.`)
      }
      return response.json()
    })
    .then((payload: unknown) => {
      const options = parseLagosLgas(payload)
      if (!options) {
        throw new Error("LGA catalogue payload did not contain Lagos LGAs.")
      }
      return options
    })
    .finally(() => {
      window.clearTimeout(timeoutId)
    })
}

/**
 * Loads the Lagos LGA catalogue, caching it for a day.
 *
 * Concurrent callers share one request. Any validation, timeout or network
 * failure resolves the bundled fallback list; only a caller abort rejects.
 *
 * @param signal - Optional caller abort signal.
 * @return A promise of 20 Lagos options.
 */
export function listLagosLgas(signal?: AbortSignal): Promise<LgaOption[]> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"))
  }

  const cachedOptions = readCachedLagosLgas()
  const baseRequest = cachedOptions ? Promise.resolve(cachedOptions) : loadLagosLgas()

  if (!signal) {
    return baseRequest
  }

  // Abort only this caller's wait; the shared catalogue request carries on so
  // a remount never cancels the fetch a later mount depends on.
  return baseRequest.then((options) => {
    if (signal.aborted) {
      throw new DOMException("Aborted", "AbortError")
    }
    return options
  })
}

/**
 * Starts or joins the shared catalogue request.
 *
 * @return A promise of the Lagos options.
 */
function loadLagosLgas(): Promise<LgaOption[]> {
  if (inFlightRequest) {
    return inFlightRequest
  }

  inFlightRequest = requestLagosLgas()
    .then((options) => {
      writeCachedLagosLgas(options)
      return options
    })
    .catch((error: unknown) => {
      console.warn("Falling back to the bundled Lagos LGA list.", error)
      return LAGOS_LGA_FALLBACK.slice()
    })
    .finally(() => {
      inFlightRequest = null
    })

  return inFlightRequest
}
