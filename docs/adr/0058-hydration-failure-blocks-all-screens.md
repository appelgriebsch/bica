# 0058. Hydration failure blocks all screens and writes

- **Status**: Accepted (2027-01-01; proposed in #430)
- **Date**: 2027-01-01
- **Deciders**: repository owner
- **Supersedes**: none; extends the `hydrationFailed` handling introduced for the You screen
- **Related issues**: #430, #432

## Context

Progress is device-only (`src/lib/progress-store.ts`, zustand persist, localStorage key `bica.progress.v1`). When the stored blob fails `JSON.parse`, the store sets `hydrationFailed` and leaves `hydrated` false. The You screen (`src/routes/me.tsx`) shows a recovery line via `HYDRATION_FAILED` / `useStoreReady` (`src/lib/transfer-merge.ts`).

The code review (main @ c6edce9, Critical #2) found that Today, Path, Practice, and Palavras do not check `hydrationFailed`. They paint a new-device empty state. If the learner then opens or finishes a Lesson, `completeLesson` persists the empty in-memory state over the unread blob — but only when the blob failed `JSON.parse` while storage is still writable. The learner's actual progress is silently destroyed.

A related finding (Warning #46) is that a parseable but schema-invalid blob (for example `completed: null`) can make Today throw, because restore does not validate against the Send progress schema.

## Decision

When `hydrationFailed` is set, all screens show the same recovery copy that You already uses. All progress writes are refused until a reload succeeds. The raw localStorage blob is preserved untouched. Restored snapshots are validated against the same zod schema used by Send progress transfer; a schema violation sets `hydrationFailed` instead of crashing.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Block all screens + refuse writes (chosen) | Data integrity guaranteed; learner cannot destroy progress by accident | Learner is locked out of learning screens until reload; visible UX disruption |
| Block writes only, render empty state | Less disruptive; screens still render | Learner sees wrong data (zero progress) and may be confused; silent failure mode |
| Auto-recover on navigation | Least disruptive | Race between retry and write can still destroy the blob; complex to reason about |

## Consequences

- A learner with a corrupted localStorage blob sees a recovery screen on every screen, not just You. They must reload (which retries hydration) or clear site data.
- No progress write succeeds while `hydrationFailed` is set. `setLastActive`, `completeLesson`, `gradeVocab`, `saveToPalabras`, `saveChatWord`, and `touchStudy` all become no-ops.
- The raw blob is never overwritten by an empty in-memory state. It survives until a successful reload or explicit user action.
- Schema validation on restore means a parseable but invalid blob triggers the recovery path instead of a render crash.
- The SSR hydration mismatch (Warning #21) is fixed in the same change: screens render the server snapshot until after mount, using the existing `useStoreReady` pattern.
- Revisit if the recovery copy needs localization or if a self-service "export my raw blob" escape hatch is wanted before clearing site data.

## References

- ADR 0005: Cross-device QR transfer (defines the Send progress schema reused for validation)
- ADR 0036: Device-only progress
- Code review c6edce9, Critical #2, Warnings #21 and #46
