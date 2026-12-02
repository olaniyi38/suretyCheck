import {WorkflowError} from "./support.ts";

const endpoint = "https://hackathon-api.dev.identikosharedsolutions.com";
const timeoutMs = 8000;

export interface Identity {
  fullName: string;
  phone: string;
  email: string;
  verified: boolean;
  address: string;
  photoUrl: string;
  registeredYear: string;
}

/**
 * Normalizes a sandbox identifier before lookup.
 * @param value Raw identifier.
 * @return Normalized LAG ID.
 */
export function parseLagId(value: unknown): string {
  const id = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!/^LAG\d{6}$/.test(id)) {
    throw new WorkflowError(
      "invalid-argument",
      "Enter a LAG ID like LAG100002.",
    );
  }
  return id;
}

/**
 * Keeps only the phone suffix in the identity preview.
 * @param phone Registered phone.
 * @return Masked phone.
 */
export function maskPhone(phone: string): string {
  return phone ? `••••${phone.replace(/\D/g, "").slice(-4)}` : "";
}

/**
 * Fetches a single identity without returning the raw payload.
 * @param id Validated LAG ID.
 * @return Normalized identity, or null for an unknown ID.
 */
export async function lookupIdentity(id: string): Promise<Identity | null> {
  const key = Deno.env.get("LAGID_API_KEY");
  if (!key) throw new WorkflowError("unavailable", "LAG ID lookup is unavailable. Try again.");
  try {
    const response = await fetch(`${endpoint}/api/v1/identity/lag/${id}`, {
      headers: {"X-API-Key": key},
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("Identity provider rejected request.");
    const {status, data} = await response.json();
    if (status !== true || data?.lag_id !== id) {
      throw new Error("Unexpected identity response.");
    }

    const fullName = [data.first_name, data.middle_name, data.last_name]
      .filter(
        (part): part is string => typeof part === "string" && !!part.trim(),
      )
      .map((part) => part.trim())
      .join(" ");
    if (!fullName) throw new Error("Identity response omitted the name.");
    return {
      fullName,
      phone: typeof data.phone_number === "string" ? data.phone_number : "",
      email: typeof data.email === "string" ? data.email : "",
      verified: data.verification_status === true,
      address: typeof data.address === "string" ? data.address : "",
      photoUrl:
        typeof data.image_url === "string" &&
        /^https:\/\//.test(data.image_url) ?
          data.image_url :
          "",
      registeredYear:
        typeof data.date_of_registration === "string" ?
          (/^\d{4}/.exec(data.date_of_registration)?.[0] ?? "") :
          "",
    };
  } catch {
    throw new WorkflowError(
      "unavailable",
      "LAG ID lookup is unavailable. Try again.",
    );
  }
}
