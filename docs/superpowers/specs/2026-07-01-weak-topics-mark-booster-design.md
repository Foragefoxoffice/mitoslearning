# Weak Topics tab for Mark Booster

Date: 2026-07-01
Status: Approved

## Problem

The Mark Booster screen (`UserAnalyticsScreen.jsx` → `SubjectTabsRN.jsx`) shows two weakness breakdowns: "Weak Chapters" and "Weak Question Types". There is no "Weak Topics" breakdown, even though topic is a real, tracked entity (`topic` model in `schema.prisma`, `topicId`/`topic` present on every graded question).

## Scope

Only the regular Test flow that feeds `UserAnalyticsScreen` (`TestScreen.jsx` → `POST /tests` → `testresult` table → `GET /tests/:userId` → `SubjectTabsRN.jsx`). Test Series results are stored in a separate table/flow and are not part of this screen today — out of scope.

## Data approach

No backend, schema, or migration changes.

Every `testresult` row already stores a full `responses` array (fetched by `getTestResultsByUser`, `testController.js:127`), and each response is a full question object including `topicId` and `topic` (name) — set in `TestScreen.jsx:259-260` when responses are built for submission. This is already true for historical test data, not just future submissions.

`SubjectTabsRN.jsx`'s `groupForRN()` currently derives `resultsByChapter`/`resultsByType` groupings from the pre-aggregated `resultsByChapter`/`resultsByType` fields on each test row. We add a third grouping, `resultsByTopic`, computed by iterating each test's `responses` array (mirroring the existing chapter aggregation logic) and bucketing by `topicId`:

```js
resultsByTopic: {
  [topicName]: {
    topicId,
    attempted, correct, wrong,
    subjects: {
      [subjectName]: { subjectId, attempted, correct, wrong }
    }
  }
}
```

This is derived per test row inside the existing `groupForRN` reduce, alongside the existing chapter/type parsing, so it benefits from the same `useMemo` over `results`.

## UI changes (`SubjectTabsRN.jsx`)

- `activeMode` state gains a third value: `"topic"` (existing: `"chapter"`, `"type"`).
- `switchRow` becomes three equal-width buttons, in this order: **Weak Chapters → Weak Question Types → Weak Topics**.
  - `switchTxt` font size drops slightly (e.g. 13px) so all three labels fit on one line at normal screen widths. No `numberOfLines`/ellipsis is used here (unlike the earlier plan-name bug), so worst case on a very narrow screen is a graceful two-line wrap, not silent truncation.
- Header card title: `"chapter"` → "Chapters that Need Focus", `"type"` → "Question Types that Need Focus", `"topic"` → "Topics that Need Focus".
- Practice button label: `"topic"` → "Improve this Topic".
- Row rendering (attempted/correct/wrong/%/practice button) is generic and already works for any mode — no changes needed there beyond wiring `activeMode === "topic"` into the `section` selection (`data.resultsByTopic`).

## Practice navigation

`practice(row)` gains a `topic` branch calling `updatePracticeData` with:
```js
{ chapterId: null, subjectId: <from row>, topicIds: [row.metrics.topicId], selectedQuestionTypes: [], from: "analytics" }
```
`topicIds` is already a fully-wired practice filter used elsewhere (`PracticeTopics.jsx`, `PracticeContext.jsx`), so no new plumbing is needed downstream.

## Consistency

Premium lock (`isLocked` → redirect to Subscription), subject-chip filtering, and "View More/Show Less" pagination are all generic over `section`/`rows` already and require no per-mode changes.

## Out of scope

- Test Series results (separate data flow).
- Backfilling a stored `resultsByTopic` column (not needed — derived live from `responses`).
- Any change to `TestScreen.jsx`, `testController.js`, or `schema.prisma`.
