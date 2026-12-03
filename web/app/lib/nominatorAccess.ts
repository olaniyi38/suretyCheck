import type { CaseNominator } from "~/types/documents"

/**
 * Describes the simulated delivery channels used to share nominator access.
 * @param nominator The case contact at the time the credentials were issued.
 * @return The receipt text for the channels used.
 */
export function getNominatorAccessMessage(nominator?: CaseNominator): string {
  if (!nominator) {
    return "Copy the link and access code to share access."
  }
  if (nominator.email) {
    return "The link was sent to the nominator by simulated SMS and the access code by simulated email."
  }
  return "The link was sent to the nominator by simulated SMS. Share the access code separately."
}
