const lagosLgas = [
  "agege",
  "ajeromi ifelodun",
  "alimosho",
  "amuwo odofin",
  "apapa",
  "badagry",
  "epe",
  "eti osa",
  "ibeju lekki",
  "ifako ijaiye",
  "ifako ijaye",
  "ikeja",
  "ikorodu",
  "kosofe",
  "lagos island",
  "lagos mainland",
  "mushin",
  "ojo",
  "oshodi isolo",
  "shomolu",
  "surulere",
];

/**
 * Normalizes punctuation and case for LGA comparisons.
 * @param value Place name.
 * @return Normalized place name.
 */
export function normalisePlace(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z\d]+/g, " ")
    .trim()
    .replace(/ lga$/, "");
}

/**
 * Recognizes explicit Lagos LGA names in address components.
 * @param address Registry address.
 * @return Matching LGA, or null for unrecognized addresses.
 */
export function addressLga(address: string): string | null {
  const parts = address.split(",").map(normalisePlace).reverse();
  return parts.find((part) => lagosLgas.includes(part)) ?? null;
}

/**
 * Extracts a street label from the segment immediately before the registry LGA.
 * @param address Registry address.
 * @param lga Normalized registry LGA, if recognized.
 * @return Minimized street label.
 */
export function addressStreet(address: string, lga: string | null): string {
  const parts = address.split(",").map((part) => part.trim());
  const index = parts.map(normalisePlace).lastIndexOf(lga ?? "");
  const candidate =
    index > 0 ? parts[index - 1].replace(/^\d+[a-z]?\s*[, -]*\s*/i, "") : "";
  const streetType =
    /\b(street|road|avenue|close|lane|drive|way|crescent)\b/i;
  return streetType.test(candidate) ? candidate : "Unavailable";
}

/**
 * Gets the consistent label used in the rejection decision and projection.
 * @param reason Validated rejection code.
 * @return Public rejection label.
 */
export function rejectionLabel(reason: string): string {
  if (reason === "face_mismatch") return "Face doesn’t match";
  if (reason === "declined_at_counter") return "Declined at the counter";
  return "Other";
}

/**
 * Decides whether the saved evidence is sufficient for digital review.
 * @param surety Current surety record.
 * @return Whether the registrar must hand off this nomination.
 */
export function requiresHandoff(surety: {
  checks?: {found?: boolean; verified?: boolean; addressLga?: string | null;
    photoAvailable?: boolean};
  reviewBlockers?: string[];
}): boolean {
  const checks = surety.checks;
  return !checks?.found || !checks.verified || !checks.addressLga ||
    !checks.photoAvailable || Boolean(surety.reviewBlockers?.length);
}
