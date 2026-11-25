# Rodwork UAT Checklist (Evidence Gates)

Use this checklist before release. Tick each gate only after reproducing the flow on a real device or staging build and capturing evidence (screenshot, screen recording, or log excerpt).

## Gates

- [ ] **G1: Provider can onboard and go live.**
  - New provider starts onboarding, completes required steps, sets coverage, and reaches a discoverable / available state.
  - Evidence: onboarding state transitions + provider appears in discovery for a nearby search.

- [ ] **G2: Customer can search, call, and review.**
  - Customer searches (text or category), opens a provider, completes call authorize → handoff, then leaves a review from Recent Contacts.
  - Evidence: discovery results, successful call path, review visible on provider profile.

- [ ] **G3: Admin can suspend a provider and they disappear.**
  - Staff suspends a discoverable provider from Admin → Providers (or Moderation report resolve → suspend).
  - Evidence: provider onboarding_state / account suspended; customer discovery no longer returns that provider.

- [ ] **G4: Voice search (English & Pidgin) returns correct results.**
  - Voice transcript (or typed voice-preview) for English and Pidgin intents resolves to the expected service / area and provider list.
  - Evidence: parsed query + matching discovery results for both language samples.

- [ ] **G5: Provider coverage and GPS freshness work accurately.**
  - Provider coverage rules match declared areas; mobile GPS freshness updates “Live now” only when observation is fresh.
  - Evidence: inside/outside coverage cases; stale vs fresh GPS behaviour.

- [ ] **G6: Privacy (No raw phone numbers or tokens leaked).**
  - Customer-facing UI, API JSON for deny/discovery paths, client logs, and admin list views do not expose raw provider/customer phone numbers or auth/handoff tokens except where intentionally required (e.g. authenticated dialler handoff / explicit fallback dial UI).
  - Evidence: sample responses + client log scrub check.

## Notes

- Record build/commit hashes tested and environment (device OS, API base URL).
- Prefer staging with seeded taxonomy/providers that match the scenarios above.
