# Surety confirmation code

**Status:** plan only — no code written. This is the design for adding a code to the surety
confirmation link, so holding the link is no longer enough to agree or decline.

Related: [web/AGENTS.md](../../web/AGENTS.md), the surety flow in
`supabase/functions/workflow/sureties.ts`, and `web/app/routes/surety/Confirmation/`.

## Goal

A surety who opens `/s/<token>` must enter a six-digit code delivered to their registered phone
before they can see the case or record a response. Someone who only has the link — a forwarded SMS, a
screenshot, browser history — can no longer accept or decline.

This does not attempt to prove the phone's owner is the person tapping. It raises the bar from
"possession of a URL" to "possession of the URL and the phone". A forwarded message that includes both
still works; that gap is called out under Risks.

## Decisions

| # | Decision | Why | Source |
|---|---|---|---|
| 1 | Keep the link as the locator; add a 6-digit code as a second factor | The user's ask: link-holders must not be able to respond | Agreed |
| 2 | Deliver the code to the surety's registered phone as a second simulated SMS | `identity.phone` is the only surety contact in the LASRRA record; the demo has no real SMS provider | Assumed |
| 3 | Require the code before showing the defendant, court and bond | Mirrors the nominator flow, which gates the summary behind its code; a bare link should not reveal case details | Assumed |
| 4 | Five wrong attempts lock the link permanently | Same limit and behaviour as the nominator code (`accessAttemptsLimit`) | Assumed |
| 5 | Store only an HMAC of the code, keyed by the token, and compare in constant time | Reuses `codeHash` / `verifyCode`; a database leak does not reveal codes | Assumed, existing pattern |
| 6 | Code shares the link's 72-hour lifetime | One expiry to explain; both are reissued together | Assumed |
| 7 | Leave the registrar's "Confirm in person" path unchanged | It already requires a registrar session plus an explicit presence flag | Agreed |
| 8 | Count attempts on `confirmation_credentials` and increment inside the same transaction as the check | Prevents parallel guesses from exceeding the limit | Assumed |

Decisions 2–6 and 8 are the ones worth confirming before implementation.

## What exists vs what's new

**Reused**

- Link issuing and hashing: `issueToken`, `digest` in `supabase/functions/workflow/support.ts`.
- Code hashing and constant-time compare: `codeHash`, `verifyCode`, `accessAttemptsLimit` in the same file.
- Attempt/lock shape: `unlockCase` in `supabase/functions/workflow/cases.ts` already returns
  `code_required` / `wrong_code` / `locked` and increments attempts in a transaction.
- Single-use credential deletion: `confirm()` and the decline branch of `respondToConfirmation`.
- Demo message queue: `queueMessage` and `demo_inbox` (no schema change; the record is `jsonb`).
- The web code entry UI: `AccessCodeInput`, `Button`, `InlineAlert`.
- Anonymous public session: `call(..., true)` in `web/app/lib/supabase.ts`.

**New**

- Two columns on `suretycheck.confirmation_credentials`: `code_hash`, `attempts`.
- A `surety_code` demo message kind.
- A confirmation gate enum shared by the Edge Function and the web app.
- A gate-aware response shape for `getConfirmation` and `respondToConfirmation`.
- A code form on the confirmation page.

## Flow

```mermaid
sequenceDiagram
  participant R as Registrar / nominator
  participant F as workflow function
  participant I as Demo inbox
  participant S as Surety

  R->>F: nominateSurety / replaceSurety
  F->>F: issue token + 6-digit code, store SHA-256(token) and HMAC(token, code)
  F->>I: SMS "review your nomination at /s/<token>"
  F->>I: SMS "your confirmation code is 123456"
  S->>F: getConfirmation(token)
  F-->>S: code_required
  S->>F: getConfirmation(token, code)
  alt code matches
    F-->>S: unlocked + summary
    S->>F: respondToConfirmation(token, response, code)
    F-->>S: recorded
  else code is wrong
    F->>F: attempts = attempts + 1
    F-->>S: wrong_code (or locked on the fifth)
  end
```

1. Nomination generates the token and code together, stores both hashes, and queues two messages.
2. Opening the link shows only a code form — no case details yet.
3. A correct code returns the summary and reveals Agree / Decline.
4. Submitting a response re-sends the code and is verified again before anything is written.
5. A wrong code consumes an attempt; the fifth locks the link.
6. The registrar sees the masked phone on both messages and can replace the surety to reissue.

## Worked example

Adaeze nominates `LAG100001` for `QA/001` slot 1 at 10:00. The function stores
`token_hash = sha256(t)` and `code_hash = hmac_sha256(key = t, "418302")`, then queues two SMS
records to `0803•••0000`: the link `/s/…` and the code `418302`.

The surety taps the link at 10:05 and sees "Enter the six-digit code sent to your phone." She types
`418302`. The server finds the credential by token hash, confirms the surety is still
`awaiting_surety`, compares the code in constant time, and returns the summary. She taps **I agree**;
the page posts the same code, the server verifies it again, writes `awaiting_review`, records
`confirmedVia: "registered_phone"`, and deletes the credential.

Edge case: she mistypes five times. The first four return `wrong_code` with 3, 2, 1, 0 attempts left;
the fifth returns `locked`. The link now always returns `locked`, even with the right code. The
registrar replaces the surety, which issues a fresh token and code and resets attempts to zero.

## Data

**`suretycheck.confirmation_credentials`** (existing table)

| Column | Meaning |
|---|---|
| `code_hash text` | `HMAC-SHA256(token, code)`. Null on rows created before this change; those are treated as expired. |
| `attempts integer not null default 0` | Wrong codes so far, checked `between 0 and 5`. Reset when a nomination is replaced. |

Unchanged: `case_id`, `slot`, `token_hash`, `expires_at`, primary key `(case_id, slot)`.

**`demo_inbox.record`** — new `kind: "surety_code"`, same `suretyId` as the link message, `toMasked`
phone, body `Your SuretyCheck confirmation code is 123456.`, no `path`.

**Workflow responses**

- `getConfirmation { token, code? }` → `{ kind: "code_required", attemptsLeft }` |
  `{ kind: "wrong_code", attemptsLeft }` | `{ kind: "locked" }` |
  `{ kind: "unlocked", summary: { defendantName, court, bondAmountNaira } }`
- `respondToConfirmation { token, response, code }` → `{ kind: "recorded", response }` or the same
  gate states.

## Steps

1. **Migration** — add `code_hash` and `attempts` to `confirmation_credentials`, with the 0–5 check.
2. **States** — one enum for the gate: `code_required`, `wrong_code`, `locked`, `unlocked`, `recorded`.
3. **Support** — export `codeHash`; add `surety_code` to the demo message kind union.
4. **Sureties** — issue the code at nomination, queue both messages, gate `getConfirmation`, verify
   the code in `respondToConfirmation`, delete both messages on decline.
5. **Web types** — mirror the enum; add `ConfirmationSession` and `ConfirmationRecord`; extend the
   repository interface.
6. **Web parsers** — validate the new response shapes in `workflowResponses.ts`.
7. **Confirmation page** — code form first, then summary and buttons; carry the verified code in the
   submitted form and keep the page from revalidating away the unlocked state.
8. **Tests** — extend `supabase/tests/workflow.mjs`; add parser tests next to the existing web tests.
9. **Docs** — update the QA test guide so each surety step includes entering the code.

## Tests

- `workflow.mjs`: opening the link returns `code_required`; a wrong code returns `wrong_code` with
  attempts left; four wrong then a fifth returns `locked`; the correct code after one wrong returns
  `unlocked`; responding without a code does nothing; the expired-link test still returns 404;
  declining removes both inbox messages and frees the slot.
- Web unit tests: parsers reject malformed gate responses and accept each valid state.
- Manual: QA/001–004, now with a code step; QA/004 still covers the nominator lock, which is a
  different credential.

## Out of scope

- A real SMS provider or delivery receipts.
- Resending the surety code without replacing the nomination.
- Email delivery for sureties (the LASRRA record has no email).
- Per-IP rate limiting or fraud scoring.
- Auditing which device opened the link.
- Changing the nominator code, its lifetime, or its lock behaviour.

## Risks to watch

- **The demo cannot prove the separation.** Both the link and the code land in the same registrar-only
  inbox, so a registrar can still complete the flow. The guarantee only becomes real with an actual
  SMS channel; the demo should be described as showing the shape, not the proof.
- **Legacy links break.** Any credential created before the migration has a null `code_hash` and will
  be treated as expired. In a live environment, in-flight nominations need replacing.
- **Forwarded SMS still works.** Anyone who receives both messages can respond. This change stops
  link-only holders, not a person the surety forwards everything to.
- **Two-step form state.** The verified code has to travel from the verify step to the response
  submit. If the credential is replaced in between, the second check fails as expired — correct, but
  the message should say the link changed, not "invalid code".
- **Lockout is permanent per link.** A surety who fat-fingers five times needs the registrar to
  replace the nomination. That matches the nominator flow but is worth stating in the UI copy.
