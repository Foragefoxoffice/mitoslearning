# Weak Topics tab for Mark Booster Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a third "Weak Topics" breakdown to the Mark Booster screen, alongside the existing "Weak Chapters" and "Weak Question Types" tabs.

**Architecture:** `SubjectTabsRN.jsx`'s `groupForRN()` derives `resultsByChapter`/`resultsByType` per test from pre-aggregated JSON fields. It gains a third grouping, `resultsByTopic`, derived instead from each test's raw `responses` array (already fetched, already carries `topicId`/`topic` per question — see `TestScreen.jsx:259-260`). The component gains a third `activeMode` value (`"topic"`) that plugs into the existing generic section/row rendering. No backend, schema, or migration changes.

**Tech Stack:** React Native, Jest + `react-test-renderer` (no `@testing-library/react-native` in this repo — pure-function unit tests only, no component rendering tests).

## Global Constraints

- Scope is limited to `src/components/analytics/SubjectTabsRN.jsx` and its tests — no changes to `TestScreen.jsx`, `testController.js`, or `schema.prisma` (per spec: `docs/superpowers/specs/2026-07-01-weak-topics-mark-booster-design.md`).
- Tab order: **Weak Chapters → Weak Question Types → Weak Topics**.
- Header title for topic mode: "Topics that Need Focus". Practice button label: "Improve this Topic".
- Practice navigation payload for topic mode: `{ chapterId: null, subjectId, topicIds: [topicId], selectedQuestionTypes: [], from: "analytics" }`.
- Only responses where `userOption != null` (i.e., actually attempted) count toward `resultsByTopic` — matches how `resultsByType`/`resultsByChapter` are computed upstream (`TestScreen.jsx` only iterates `userAnswers` entries).
- Do not push any commits to the git remote — commit locally only.

---

### Task 1: Add `resultsByTopic` aggregation to `groupForRN`

**Files:**
- Modify: `src/components/analytics/SubjectTabsRN.jsx:1-102` (add `safeParseArray` helper, export `groupForRN`, add topic aggregation block)
- Test: `__tests__/SubjectTabsRN.groupForRN.test.js` (new)

**Interfaces:**
- Produces: `export function groupForRN(results)` — same return shape as before (`Map<monthKey, { monthKey, monthLabel, resultsByType, resultsByChapter, resultsByTopic, resultsBySubject }>`), with the new `resultsByTopic` key shaped as `{ [topicName]: { topicId, attempted, correct, wrong, subjects: { [subjectName]: { subjectId, attempted, correct, wrong } } } }`.

- [ ] **Step 1: Write the failing tests**

Create `__tests__/SubjectTabsRN.groupForRN.test.js`:

```js
import { groupForRN } from '../src/components/analytics/SubjectTabsRN';

const baseResponse = (overrides) => ({
  id: 1,
  userOption: 'A',
  isCorrect: false,
  correctOption: 'B',
  topicId: 10,
  topic: 'Thermodynamics',
  chapterId: 1,
  chapter: 'Thermodynamics Chapter',
  subjectId: 2,
  rawSubject: '11th Chemistry',
  typeId: 5,
  type: 'MCQ',
  ...overrides,
});

const baseRow = (responses) => ({
  createdAt: '2026-03-05T10:00:00.000Z',
  resultsByType: '{}',
  resultsByChapter: '{}',
  resultsBySubject: '{}',
  responses: JSON.stringify(responses),
});

describe('groupForRN - resultsByTopic', () => {
  it('aggregates attempted/correct/wrong per topic from raw responses', () => {
    const results = [
      baseRow([
        baseResponse({ id: 1, isCorrect: false }),
        baseResponse({ id: 2, isCorrect: true }),
        baseResponse({ id: 3, topicId: 20, topic: 'Equilibrium', isCorrect: false }),
      ]),
    ];

    const month = groupForRN(results).get('2026-03');

    expect(month.resultsByTopic['Thermodynamics']).toEqual({
      topicId: 10,
      attempted: 2,
      correct: 1,
      wrong: 1,
      subjects: {
        '11th Chemistry': { subjectId: 2, attempted: 2, correct: 1, wrong: 1 },
      },
    });
    expect(month.resultsByTopic['Equilibrium'].attempted).toBe(1);
    expect(month.resultsByTopic['Equilibrium'].wrong).toBe(1);
  });

  it('ignores unanswered questions (userOption null) when aggregating by topic', () => {
    const results = [baseRow([baseResponse({ id: 1, userOption: null, isCorrect: null })])];

    const month = groupForRN(results).get('2026-03');
    expect(month.resultsByTopic).toEqual({});
  });

  it('falls back to "Unknown Topic" when topic name is missing', () => {
    const results = [baseRow([baseResponse({ id: 1, topic: null, topicId: null })])];

    const month = groupForRN(results).get('2026-03');
    expect(month.resultsByTopic['Unknown Topic']).toBeDefined();
    expect(month.resultsByTopic['Unknown Topic'].topicId).toBeNull();
  });

  it('returns an empty resultsByTopic when responses is missing or malformed', () => {
    const results = [
      { ...baseRow([]), responses: null },
      { ...baseRow([]), createdAt: '2026-03-06T10:00:00.000Z', responses: 'not-json' },
    ];

    const month = groupForRN(results).get('2026-03');
    expect(month.resultsByTopic).toEqual({});
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/SubjectTabsRN.groupForRN.test.js`
Expected: FAIL — `groupForRN` is not exported from the module (or `resultsByTopic` is undefined).

- [ ] **Step 3: Export `groupForRN` and add the topic aggregation**

In `src/components/analytics/SubjectTabsRN.jsx`, add a `safeParseArray` helper right after the existing `safeParse` (currently lines 18-24):

```js
const safeParse = (v) => {
  try {
    return v ? JSON.parse(v) : {};
  } catch {
    return {};
  }
};

const safeParseArray = (v) => {
  try {
    const parsed = v ? JSON.parse(v) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
```

Change `function groupForRN(results) {` to `export function groupForRN(results) {`.

In the bucket initializer (currently lines 34-42), add `resultsByTopic: {}`:

```js
    if (!byMonth.has(monthKey))
      byMonth.set(monthKey, {
        monthKey,
        monthLabel,
        resultsByType: {},
        resultsByChapter: {},
        resultsByTopic: {},
        resultsBySubject: safeParse(t.resultsBySubject),
      });
```

Immediately after the "WRONG BY CHAPTER" block (currently ends at line 96, right before the closing `});` of the `results.forEach` callback), add:

```js

    // WRONG BY TOPIC (derived from raw per-question responses — no pre-aggregated field exists for this)
    safeParseArray(t.responses).forEach((r) => {
      if (r.userOption == null) return; // only count attempted questions
      const topicName = r.topic || 'Unknown Topic';
      if (!bucket.resultsByTopic[topicName]) {
        bucket.resultsByTopic[topicName] = {
          topicId: r.topicId ?? null,
          attempted: 0,
          correct: 0,
          wrong: 0,
          subjects: {},
        };
      }
      bucket.resultsByTopic[topicName].attempted++;
      if (r.isCorrect) bucket.resultsByTopic[topicName].correct++;
      else bucket.resultsByTopic[topicName].wrong++;

      const subj = r.rawSubject || 'Unknown';
      if (!bucket.resultsByTopic[topicName].subjects[subj]) {
        bucket.resultsByTopic[topicName].subjects[subj] = {
          subjectId: r.subjectId ?? null,
          attempted: 0,
          correct: 0,
          wrong: 0,
        };
      }
      bucket.resultsByTopic[topicName].subjects[subj].attempted++;
      if (r.isCorrect) bucket.resultsByTopic[topicName].subjects[subj].correct++;
      else bucket.resultsByTopic[topicName].subjects[subj].wrong++;
    });
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/SubjectTabsRN.groupForRN.test.js`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
cd /Users/arundurai/mitos/mitoslearning
git add src/components/analytics/SubjectTabsRN.jsx __tests__/SubjectTabsRN.groupForRN.test.js
git commit -m "feat: derive resultsByTopic in groupForRN for Mark Booster"
```

---

### Task 2: Extract and test `buildPracticePayload`

**Files:**
- Modify: `src/components/analytics/SubjectTabsRN.jsx:162-186` (extract `practice()` body into a pure exported helper)
- Test: `__tests__/SubjectTabsRN.practicePayload.test.js` (new)

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces: `export function buildPracticePayload(activeMode, row, activeSubjectKey)` returning `{ chapterId, subjectId, topicIds, selectedQuestionTypes, from }`, where `row.metrics` has `chapterId`, `typeId`, `topicId`, and `subjects: { [subjectName]: { subjectId, ... } }`. `activeMode` is one of `"chapter" | "type" | "topic"`.

- [ ] **Step 1: Write the failing tests**

Create `__tests__/SubjectTabsRN.practicePayload.test.js`:

```js
import { buildPracticePayload } from '../src/components/analytics/SubjectTabsRN';

const row = {
  metrics: {
    chapterId: 7,
    typeId: 9,
    topicId: 10,
    subjects: {
      '11th Chemistry': { subjectId: 2, attempted: 1, correct: 0, wrong: 1 },
    },
  },
};

describe('buildPracticePayload', () => {
  it('builds a chapter-scoped payload for "chapter" mode', () => {
    expect(buildPracticePayload('chapter', row, '11th Chemistry')).toEqual({
      chapterId: 7,
      subjectId: 2,
      topicIds: null,
      selectedQuestionTypes: [],
      from: 'analytics',
    });
  });

  it('builds a type-scoped payload for "type" mode', () => {
    expect(buildPracticePayload('type', row, '11th Chemistry')).toEqual({
      chapterId: null,
      subjectId: 2,
      topicIds: null,
      selectedQuestionTypes: [9],
      from: 'analytics',
    });
  });

  it('builds a topic-scoped payload for "topic" mode', () => {
    expect(buildPracticePayload('topic', row, '11th Chemistry')).toEqual({
      chapterId: null,
      subjectId: 2,
      topicIds: [10],
      selectedQuestionTypes: [],
      from: 'analytics',
    });
  });

  it('falls back to null subjectId when the active subject key has no match', () => {
    expect(buildPracticePayload('topic', row, 'Unknown Subject')).toEqual({
      chapterId: null,
      subjectId: null,
      topicIds: [10],
      selectedQuestionTypes: [],
      from: 'analytics',
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/SubjectTabsRN.practicePayload.test.js`
Expected: FAIL — `buildPracticePayload` is not exported from the module.

- [ ] **Step 3: Extract the helper and use it in `practice()`**

In `src/components/analytics/SubjectTabsRN.jsx`, replace the current `practice` function (currently lines 162-186):

```js
  const practice = (row) => {
    if (isLocked) {
      navigation.navigate("Subscription");
      return;
    }

    if (activeMode === "chapter") {
      updatePracticeData({
        chapterId: row.metrics.chapterId,
        subjectId: row.metrics.subjects?.[activeSubjectKey]?.subjectId || null,
        topicIds: null,
        selectedQuestionTypes: [],
        from: "analytics",
      });
    } else {
      updatePracticeData({
        chapterId: null,
        subjectId: row.metrics.subjects?.[activeSubjectKey]?.subjectId || null,
        topicIds: null,
        selectedQuestionTypes: [row.metrics.typeId],
        from: "analytics",
      });
    }
    navigation.navigate("Practice");
  };
```

with:

```js
  const practice = (row) => {
    if (isLocked) {
      navigation.navigate("Subscription");
      return;
    }

    updatePracticeData(buildPracticePayload(activeMode, row, activeSubjectKey));
    navigation.navigate("Practice");
  };
```

Add the exported helper above the `SubjectTabsRN` component definition (right after the `groupForRN` function, before `export default function SubjectTabsRN`):

```js
export function buildPracticePayload(activeMode, row, activeSubjectKey) {
  const subjectId = row.metrics.subjects?.[activeSubjectKey]?.subjectId || null;

  if (activeMode === "chapter") {
    return { chapterId: row.metrics.chapterId, subjectId, topicIds: null, selectedQuestionTypes: [], from: "analytics" };
  }
  if (activeMode === "topic") {
    return { chapterId: null, subjectId, topicIds: [row.metrics.topicId], selectedQuestionTypes: [], from: "analytics" };
  }
  return { chapterId: null, subjectId, topicIds: null, selectedQuestionTypes: [row.metrics.typeId], from: "analytics" };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/SubjectTabsRN.practicePayload.test.js __tests__/SubjectTabsRN.groupForRN.test.js`
Expected: PASS (8 tests total)

- [ ] **Step 5: Commit**

```bash
cd /Users/arundurai/mitos/mitoslearning
git add src/components/analytics/SubjectTabsRN.jsx __tests__/SubjectTabsRN.practicePayload.test.js
git commit -m "refactor: extract buildPracticePayload helper from practice()"
```

---

### Task 3: Wire up the "Weak Topics" UI tab

**Files:**
- Modify: `src/components/analytics/SubjectTabsRN.jsx:133-134` (section selection), `:192-216` (switch row), `:240-244` (header title), `:285-287` (practice button text), `:366-369` (switchTxt font size)

**Interfaces:**
- Consumes: `resultsByTopic` from Task 1, `buildPracticePayload` already wired via `practice()` from Task 2.
- Produces: no new exports — this task only changes rendered UI, not testable via the existing pure-function test setup (this repo has no `@testing-library/react-native` or provider-mocking infra — see Global Constraints). Verified manually in Step 3.

- [ ] **Step 1: Add the third `activeMode` branch to section selection**

Replace (currently lines 133-134):

```js
  const section =
    activeMode === "chapter" ? data.resultsByChapter : data.resultsByType;
```

with:

```js
  const section =
    activeMode === "chapter" ? data.resultsByChapter :
    activeMode === "type" ? data.resultsByType :
    data.resultsByTopic;
```

- [ ] **Step 2: Add the third switch button, update header/button copy, and shrink switch text**

Replace the switch row block (currently lines 192-216):

```js
      {/* MODE SWITCH */}
      <View style={styles.switchRow}>
        <TouchableOpacity
          onPress={() => {
            setActiveMode("chapter");
            setVisibleCount(5);
          }}
          style={[styles.switchBtn, activeMode === "chapter" && styles.switchBtnActive]}
        >
          <Text style={[styles.switchTxt, activeMode === "chapter" && styles.switchTxtActive]}>
            Weak Chapters
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setActiveMode("type");
            setVisibleCount(5);
          }}
          style={[styles.switchBtn, activeMode === "type" && styles.switchBtnActive]}
        >
          <Text style={[styles.switchTxt, activeMode === "type" && styles.switchTxtActive]}>
            Weak Question Types
          </Text>
        </TouchableOpacity>
      </View>
```

with:

```js
      {/* MODE SWITCH */}
      <View style={styles.switchRow}>
        <TouchableOpacity
          onPress={() => {
            setActiveMode("chapter");
            setVisibleCount(5);
          }}
          style={[styles.switchBtn, activeMode === "chapter" && styles.switchBtnActive]}
        >
          <Text style={[styles.switchTxt, activeMode === "chapter" && styles.switchTxtActive]}>
            Weak Chapters
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setActiveMode("type");
            setVisibleCount(5);
          }}
          style={[styles.switchBtn, activeMode === "type" && styles.switchBtnActive]}
        >
          <Text style={[styles.switchTxt, activeMode === "type" && styles.switchTxtActive]}>
            Weak Question Types
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setActiveMode("topic");
            setVisibleCount(5);
          }}
          style={[styles.switchBtn, activeMode === "topic" && styles.switchBtnActive]}
        >
          <Text style={[styles.switchTxt, activeMode === "topic" && styles.switchTxtActive]}>
            Weak Topics
          </Text>
        </TouchableOpacity>
      </View>
```

Replace the header title (currently lines 240-244):

```js
      <View style={styles.headerCard}>
        <Text style={styles.headerTitle}>
          {activeMode === "chapter" ? "Chapters that Need Focus" : "Question Types that Need Focus"}
        </Text>
      </View>
```

with:

```js
      <View style={styles.headerCard}>
        <Text style={styles.headerTitle}>
          {activeMode === "chapter" ? "Chapters that Need Focus" :
            activeMode === "type" ? "Question Types that Need Focus" :
            "Topics that Need Focus"}
        </Text>
      </View>
```

Replace the practice button text (currently lines 285-287):

```js
            <Text style={styles.practiceButtonText}>
              {activeMode === "chapter" ? "Improve this Chapter" : "Improve this Question Type"}
            </Text>
```

with:

```js
            <Text style={styles.practiceButtonText}>
              {activeMode === "chapter" ? "Improve this Chapter" :
                activeMode === "type" ? "Improve this Question Type" :
                "Improve this Topic"}
            </Text>
```

Replace `switchTxt` in the styles block (currently lines 366-369):

```js
  switchTxt: {
    color: COLORS.title,
    fontFamily: 'Poppins-Bold',
  },
```

with:

```js
  switchTxt: {
    color: COLORS.title,
    fontFamily: 'Poppins-Bold',
    fontSize: 13,
    textAlign: 'center',
  },
```

- [ ] **Step 3: Manually verify on a device/simulator**

This screen has no automated rendering tests in this repo (no `@testing-library/react-native`), so verify by hand:

1. Ensure the backend is running and reachable at the URL configured in `src/config.js`.
2. From `mitoslearning/`, run `npx react-native start` in one terminal, then `npx react-native run-android` (or `run-ios`) in another, with a device/emulator attached.
3. Log in as a user with existing test history, navigate to the Booster tab (bottom nav) — this is `UserAnalyticsScreen`.
4. Confirm three buttons now show: "Weak Chapters", "Weak Question Types", "Weak Topics", all on one line without wrapping/clipping.
5. Tap "Weak Topics" — confirm the header reads "Topics that Need Focus", rows show real topic names (not blank/"Unknown Topic" for real data) with Attempted/Correct/Wrong/%, and the button reads "Improve this Topic".
6. Tap "Improve this Topic" on a row — confirm it navigates to Practice with that topic pre-selected (matches existing behavior for "Improve this Chapter"/"Improve this Question Type").
7. Switch between all three tabs a few times to confirm no crashes and the subject chips filter correctly in each mode.

- [ ] **Step 4: Run the full test suite**

Run: `cd /Users/arundurai/mitos/mitoslearning && npx jest`
Expected: PASS (all tests, including the two new files from Tasks 1-2)

- [ ] **Step 5: Commit**

```bash
cd /Users/arundurai/mitos/mitoslearning
git add src/components/analytics/SubjectTabsRN.jsx
git commit -m "feat: add Weak Topics tab to Mark Booster"
```

**Do not run `git push`** — commits stay local per project convention.
