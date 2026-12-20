# 0050. Unified immersive detail-screen chrome (#352)

- **Status**: Accepted
- **Date**: 2026-12-20
- **Deciders**: Andreas Gerlach with the user (plan produced via the solution-engineer skill; pressure-tested via the domain-expert Consultant mode — web-frontend, ui-ux-design, language-tutoring, lexicography-linguistics lenses; UI reviewed via the ui-ux-expert skill)
- **Supersedes**: none
- **Related issues**: #352 (EPIC), #353–#359 (sub-tickets)

## Context

A staging UI/UX review (commit 52c7809; 69 screen captures across mobile/desktop, light/dark) found that content detail screens used three different chrome patterns:

- Five player screens (lesson, listen, read, grammar, verbs) render an immersive custom sticky header: back arrow + eyebrow + title + meta, no logo header, no bottom nav (`z-20`, `max-w-2xl` inner).
- Scene, speak, placement, the CIPLE/DEPLE sets, and progress transfer stack the AppShell logo header above an inline back row; /scene, /placement, and the CIPLE pages also show the bottom tab bar.
- Onboarding uses AppShell `hideNav` with its own step-progress UI.

The offline chip and streak indicator appear on some detail screens but not others. On /ciple pages no bottom-nav tab ever activated (the Practice match in `app-shell.tsx` does not cover `/ciple`). Three patterns for one class of screen reads as unpredictability, not variety.

Forces in play: mobile-first (vertical space on content screens is precious; a stacked double header wastes it); the app is offline-first, so the offline chip has real signal value; back navigation must remain a real anchor (SSR, works without JS); GLOSSARY.md naming stays untouched; no accounts, device-only progress (#33).

## Decision

One shared sticky header (`DetailHeader`) and page scaffold (`DetailScreen`) in `src/components/detail-header.tsx` on every detail screen, onboarding included. Detail screens drop the AppShell logo header and the bottom tab bar; back links remain real anchors with accessible names. The immersive pattern wins: it is the majority pattern, purpose-built for content consumption, and replaces today's stacked double header with a single bar. `DetailHeader` props: `back?: { to, label }`, `eyebrow?: ReactNode`, `title?: ReactNode`, `meta?: ReactNode`; all styling from existing tokens.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Immersive sticky header everywhere (chosen) | One header; most vertical space for content; matches the five player screens; back links always available | Offline chip and streak no longer visible on detail screens |
| Immersive + offline chip in the shared header | Keeps the offline-first signal on every screen | More component work; header crowding on narrow screens |
| AppShell (`hideNav`) everywhere | Brand header, offline chip, and streak stay visible | Two stacked headers on mobile; less content space |
| Minimal fix (`hideNav` on /scene only) | One-line change | Keeps two header styles; the inconsistency remains |

## Consequences

- New file: `src/components/detail-header.tsx`; migrated routes no longer import AppShell. Main tabs (Today, Path, Practice, You, Review, About) keep AppShell unchanged.
- **Accepted risk:** offline status and streak are not visible on detail screens; they remain visible on all main tabs. Revisit if learners ask for offline status inside lessons.
- The /ciple tab-highlight gap is resolved by this decision (no /ciple screen renders the bottom nav); no nav-match change in `app-shell.tsx` is needed.
- Markup-pinning source tests (`a11y.test.mjs`, `issue-158.test.mjs`, `placement-focus.test.mjs`, `onboarding.test.mjs`) update in the same change as each migration; heading hierarchy and focus refs are preserved per screen.
- Onboarding keeps its step-progress UI in the content flow; only the scaffold changes.
- No server, database, secret, or dependency change. Works offline (all chrome is local).
- Revisit when: the shared header needs new slots (e.g. the offline chip), or the main tabs themselves are redesigned.
