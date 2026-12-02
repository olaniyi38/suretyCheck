# Surety nomination and in-person review

This is a high-level plan. No implementation has been written for this change. It supersedes the earlier [surety confirmation code plan](surety-confirmation-code.md).

## Goal

A nominator or registrar can nominate a surety using their LAG ID. When the surety arrives, the registrar records their presence and agreement, checks the identity evidence, and makes a decision.

## Decisions

| # | Decision | Why | Source |
|---|---|---|---|
| 1 | Remove the surety's remote response and its confirmation link. | The nominator normally discusses the nomination with the surety. The registry makes its decision in person. | Agreed |
| 2 | Remove the surety notification and the additional surety phone and email fields. | The nominator has already contacted the surety. | Agreed |
| 3 | Retain the nominator's identifying contact details. | The current public form records who made the nomination. | Agreed |
| 4 | The registrar records the surety's presence and agreement before the detailed evidence lookup. The registrar then reviews and decides during the same visit. | The existing in-person confirmation triggers the evidence lookup. Agreement should be recorded before that detailed review. | Agreed |
| 5 | Retain the initial LAG ID name preview and existing evidence, handoff, rejection, replacement and bond-signing rules. | These support identifying the nominee and completing the review. | Agreed |
| 6 | Retire the OTP proposal and use no new surety confirmation code. | A surety response is no longer part of this flow. | Agreed |

## What exists vs what's new

**Reused**

- The public nomination form collects the nominator's name and contact details, then sends a nomination through its route action. [Nomination form](../../web/app/routes/nominator/NominatorPage/NominationForm/index.tsx) and [action](../../web/app/routes/nominator/NominatorPage/action.ts).
- The registrar has a separate LAG ID lookup and nomination form. [Nomination panel](../../web/app/routes/registrar/CaseDetail/NominationPanel.tsx).
- The workflow checks case access and slot state, looks up the identity, stores the nomination and queues a simulated message in a transaction. [Nomination](../../supabase/functions/workflow/sureties.ts).
- The in-person operation checks registrar access and explicit agreement, then obtains evidence before the registrar's decision. [Surety workflow](../../supabase/functions/workflow/sureties.ts).
- The database records replaced nominations in history. [History migration](../../supabase/migrations/20261202000002_nomination_history.sql).

**New**

- An in-person agreement state that permits the detailed identity lookup to be retried if the provider is unavailable.

## Flow

```mermaid
sequenceDiagram
  participant N as Nominator or registrar
  participant W as Workflow
  participant S as Surety
  participant R as Registrar
  N->>W: Find surety by LAG ID
  W-->>N: Matched name and masked registered phone
  N->>W: Nominate surety
  W-->>N: Nomination saved
  S->>R: Attend registry
  R->>W: Record presence and agreement
  W->>W: Fetch and save detailed review evidence
  W-->>R: Show evidence or handoff requirement
  R->>W: Accept, reject or hand off
  W-->>N: Updated case status
```

1. The nominator or registrar finds the surety by LAG ID and reviews the returned name and masked phone. The public form also retains the nominator's identifying contact fields.
2. The actor submits the nomination. The workflow validates case access and the slot before recording it.
3. The registrar opens the case when the surety arrives and records that the person is present and agrees. The in-person path obtains the detailed LASRRA evidence and presents it for review.
4. The registrar performs the face check and accepts, rejects, or records a handoff as appropriate. A rejected or handed-off slot can be replaced through the existing flow.

## Worked example

Ada nominates Bisi, LAG100002, for case IKJ/2026/085. Ada enters her own name and phone. After the name preview, Ada submits the nomination. The case records Ada as the nominator and Bisi as the surety.

Bisi arrives at the registry. The registrar records presence and agreement, views the returned evidence, compares Bisi with the photo and accepts the surety. The case and slot show the updated decision.

If a registrar opens the confirmation dialog while another registrar changes the slot, the saved nomination version must be checked again. The stale action is rejected and the case is refreshed, preserving the current protection in the in-person confirmation path.

## Data

- **Surety record** in suretycheck.sureties retains the nominator actor, LAG ID, status, timestamps and review evidence. Registrar case detail can read the record. Public callers continue to receive the limited slot projection from unlockCase.
- **In-person agreement** records the registrar's confirmation and its time before the detailed lookup begins. If the provider is unavailable, the agreement stays recorded and the registrar can retry the lookup without recording agreement again.
- **Confirmation credentials** are no longer issued for surety nominations. Retire the surety response operations and links.
- **Nomination history** records future replacements under the new flow. Update the history trigger and replacement eligibility for its statuses.

## Steps

1. **Workflow and data** — update nomination and the in-person path in [sureties.ts](../../supabase/functions/workflow/sureties.ts) and [support.ts](../../supabase/functions/workflow/support.ts). Remove the surety notice and add a migration for the new flow and its history changes.
2. **Nomination forms** — update the public and registrar forms and repository types for the simplified nomination flow while retaining the nominator's details.
3. **Counter review and status** — adjust the slot wording and in-person interaction in [CaseDetail](../../web/app/routes/registrar/CaseDetail/index.tsx), its review card and the public status projection in [cases.ts](../../supabase/functions/workflow/cases.ts).
4. **Remove the response journey** — retire the surety route, response operations and confirmation credentials. Update the demo inbox message display and response parsers.
5. **Verify and update guidance** — exercise the affected nomination, in-person review and replacement paths, and update the existing user-facing test guidance to reflect the new flow.

## Tests

- Unit tests for new status mapping and any new response parsing.
- Integration tests for both nomination paths, in-person agreement, acceptance, rejection and handoff.
- Regression tests for stale actions and replacement history in the new flow.
- Manual checks of the public and registrar forms and case status.

## Out of scope

- Surety notifications and collection of surety contact details.
- A remote surety response or confirmation code.
- Compatibility handling for older pending nominations and existing history.

## Risks to watch

- **Lookup and decision timing** matters. The initial lookup is a limited preview. Detailed evidence remains behind recorded in-person agreement, and acceptance still requires the physical face check.
- **Provider failure** must leave the slot in a retryable state after agreement, without marking the identity review complete or allowing acceptance prematurely.
