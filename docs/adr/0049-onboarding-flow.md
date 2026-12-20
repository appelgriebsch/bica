# 0049. Onboarding flow: 3-step first-run experience with persona selector (#328)

- **Status**: Accepted
- **Date**: 2026-12-05
- **Deciders**: Andreas Gerlach with the user
- **Supersedes**: none
- **Related issues**: #328, #85 (placement check, ADR 0023), #311 (push notifications, ADR 0047)

## Context

The first-run experience was a utilitarian level picker on Today. There was no welcome flow, no persona selection, and no reminder setup. First impression drives retention. The product strategy 2025 identifies this as a Release-Now item (RICE 1333).

Forces in play: no accounts and no database (#33) — progress is device-only (zustand persist, localStorage). The placement check already exists (ADR 0023). The reminder infrastructure already exists (ADR 0047). GLOSSARY.md already names the Personas (Resident, Traveller, Social learner) but they were not a screen.

## Decision

- **New route** `src/routes/onboarding.tsx`: a 3-step flow using `AppShell hideNav` (no bottom nav during onboarding).
  - **Step 1 — Level.** "How much Portuguese do you know?" offers the existing Placement check (`/placement`, ADR 0023) or the existing `StartLevelPicker` for manual selection.
  - **Step 2 — Persona.** "What brings you to Portugal?" shows three persona cards (Resident / Traveller / Social learner) mapped to GLOSSARY.md Personas. Selecting a card stores the choice locally; Continue is disabled until a persona is picked.
  - **Step 3 — Reminder.** "Set your daily reminder" offers a time picker that writes to the existing reminder prefs (`src/lib/reminder.ts`, ADR 0047). Skippable.
  - **Skippable at any step.** A "Skip onboarding" ghost button on every step calls `setOnboarded()` and navigates to Today.
- **Progress store** (`src/lib/progress-store.ts`): new `onboarded: boolean` (default `false`) and `persona: Persona | null` (default `null`) fields, with `setOnboarded()` and `setPersona()` actions. `Persona = "resident" | "traveller" | "social"`. Both fields are in `snapshot()`, `partialize`, and `mergeProgress` (onboarded is one-way: once true on either device it stays true; persona: local wins when set, otherwise remote is adopted).
- **Transfer schema** (`src/lib/transfer-schema.ts`): `onboarded: z.boolean().optional()` and `persona: z.enum(["resident", "traveller", "social"]).nullable().optional()`. Old snapshots without these fields still parse.
- **Today redirect** (`src/routes/index.tsx`): when `hydrated && !onboarded`, the user is navigated to `/onboarding`. Returning users never see onboarding again.
- **Today personalization** (`src/routes/index.tsx`): when `persona` is set, a "Picked for you" card surfaces the next relevant scene — Resident sees Service Scenes, Traveller sees Travel Scenes, Social learner sees Social Scenes.
- **GLOSSARY.md**: new "Onboarding" term; "Personas" entry updated to reference the onboarding screen.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| 3-step flow with persona selector (chosen) | Matches product strategy; reuses existing placement + reminder infrastructure; device-only | New route and store fields |
| Single-page setup sheet | Fewer clicks | Overwhelming; no progressive disclosure |
| Server-side onboarding state | Cross-device sync | Violates #33 (no accounts, device-only progress) |
| Persona as a separate settings screen only | Simpler | Misses the first-run moment; low discovery |
| No persona personalization on Today | Less code | Persona selection would be meaningless |

## Consequences

- New files: `src/routes/onboarding.tsx`, `scripts/onboarding.test.mjs`, `docs/adr/0049-onboarding-flow.md`.
- Edited: `src/lib/progress-store.ts`, `src/lib/transfer-schema.ts`, `src/routes/index.tsx`, `GLOSSARY.md`, `scripts/no-auth.test.mjs` (key list), `scripts/progress-by-level.test.mjs` (key list).
- `routeTree.gen.ts` regenerates via the TanStack Start plugin.
- Quality gates: `bun run test`, `BICA_BUILT=1 bun run test`, typecheck, lint, build, plus a Playwright render check at ~390px.
- No server, database, secret, or dependency change. Works offline (all steps are local).
- Revisit when: additional personas are needed, onboarding analytics are requested (would add a persisted field), or the flow needs A/B testing.
