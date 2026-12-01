# 0033. Progress by Level on You is derived from stored completions

- **Status**: Accepted (2026-12-01; Proposed in #263, accepted when #229 shipped)
- **Date**: 2026-12-01
- **Deciders**: repository owner
- **Supersedes**: none
- **Related issues**: #229. Builds on ADR 0005 (QR transfer and its strict bounded schema), ADR 0011 (route views only, no custom events)

## Context

Issue #229: a learner cannot see which part of the course lags. You shows Streak, XP and the working Level, and Path marks a Level "Concluído" when its Lessons are finished. Nothing shows the split between Lessons, Gramática, Rádio and Uma página for each Level.

Every one of those four items already leaves a record when its Quiz is finished. The players call `persistCompletion(id, …)`, which writes `completed[id]` in the progress store (`src/lib/progress-store.ts`). Each catalogue item (`Lesson`, `GrammarDrill`, `RadioBulletin`, `ReadingPiece` in `src/data/types.ts`) has a `level`. `completed` already travels with Send progress, and `mergeProgress` keeps the union of ids from both phones (ADR 0005). Practice and You already count finished items in the same way for their own totals.

Conversas stores no completion record: a Scene saves no progress, and only saved words are stored. Counting it would need new stored data, which the issue forbids.

## Decision

- Derive the counts at render time from `completed` and the static catalogue. Store nothing new: no new key, no new field in the snapshot, the persisted state, the transfer envelope or its schema, and no change to the merge rule.
- Count four areas: Lessons, Gramática, Rádio and Uma página. Conversas is excluded because it has no completion record. Verbos is excluded because the issue does not list it.
- "Finished" means the id is stored in `completed`. There is no pass mark: any quiz score counts, and a replay counts once. This is the meaning Path, Practice and `isLevelComplete` already use.
- Count by looking each completed id up in the curriculum arrays, never by id prefix. Ids that are not in the catalogue are ignored and are not deleted. The totals come from the static arrays and are not hard-coded, so `2/2` can become `2/3` when content is added.
- One pure helper, `progressByLevel`, in `src/data/curriculum.ts`, shared by the You section and the Today "Levels" line. The Today UI does not change.
- You shows the result as one table of five Levels by four areas, shown once the stored progress is read (`useStoreReady`). The UI uses existing tokens only and adds no dependency.

## Options Considered

| Option | Pros | Cons |
| --- | --- | --- |
| Derive at render from `completed` and the catalogue (chosen) | No new stored data, no migration, no schema or merge change; correct after a merge because the merged map is a union | Totals change when content changes |
| Store per-Level counters in the progress store | Cheap to read | Breaks the "no new stored data" criterion; needs merge rules and schema growth; counters can drift from `completed` |
| Cache derived counts in a separate storage key | Fast reads | Goes stale after a merge or a content update; one more key to keep in step |
| Aggregate on a server | Cross-device view | Needs accounts and a database; removed by #33 |
| Add Conversas as a fifth area | Matches the roadmap text | Needs a new completion record, a merge rule and a schema change |

## Consequences

- Counts are always consistent with the stored progress. After Receive, they show the union of both phones. They never go down on a merge.
- Totals grow with the catalogue. A finished area can show `2/3` after an update, and the UI shows no "complete" state that cannot revert.
- Conversas and Verbos are not counted. Verbos can be added later as one more entry in the area list.
- Transfer size does not change: the feature adds no bytes. The max-profile fixture in `scripts/transfer.test.mjs` fills `completed` with Lessons only, while a real maximal user also stores drill, bulletin, piece and Verbos rows. The implementation PR widens the fixture to every id that can appear in `completed`. A simulation estimated about three more frames than the old fixture; that is an estimate, not a measurement. The test must show the real frame count stays within `MAX_PARTS` (24). If it does not, the cap is re-decided in an ADR 0005 addendum, not raised silently.
- The Receive review labels "Lessons added" and "N lessons" count every finished item, not only Lessons. This is out of scope here and is left for a follow-up.
- Revisit when Conversas gains a completion record, or when Verbos should be shown.
