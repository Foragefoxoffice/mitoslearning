// Pure data-transformation helpers for SubjectTabsRN.jsx, kept dependency-free
// (no React/React Native imports) so they can be unit-tested without pulling
// in the RN component tree.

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

export function groupForRN(results) {
  const byMonth = new Map();

  results.forEach((t) => {
    if (!t?.createdAt) return;

    const monthKey = new Date(t.createdAt).toISOString().slice(0, 7);
    const monthLabel = new Date(t.createdAt).toLocaleString("en", { month: "long", year: "numeric" });

    if (!byMonth.has(monthKey))
      byMonth.set(monthKey, {
        monthKey,
        monthLabel,
        resultsByType: {},
        resultsByChapter: {},
        resultsByTopic: {},
        resultsBySubject: safeParse(t.resultsBySubject),
      });

    const bucket = byMonth.get(monthKey);
    const rbt = safeParse(t.resultsByType);
    const rbc = safeParse(t.resultsByChapter);

    // WRONG BY TYPE
    Object.entries(rbt).forEach(([typeId, d]) => {
      const typeName = d.typeName || `Type ${typeId}`;
      if (!bucket.resultsByType[typeName]) {
        bucket.resultsByType[typeName] = { typeId, attempted: 0, correct: 0, wrong: 0, subjects: {} };
      }
      bucket.resultsByType[typeName].attempted += d.attempted || 0;
      bucket.resultsByType[typeName].correct += d.correct || 0;
      bucket.resultsByType[typeName].wrong += d.wrong || 0;

      Object.entries(d.subjects || {}).forEach(([subj, sm]) => {
        if (!bucket.resultsByType[typeName].subjects[subj]) {
          bucket.resultsByType[typeName].subjects[subj] = { subjectId: sm.subjectId, attempted: 0, correct: 0, wrong: 0 };
        }
        bucket.resultsByType[typeName].subjects[subj].attempted += sm.attempted || 0;
        bucket.resultsByType[typeName].subjects[subj].correct += sm.correct || 0;
        bucket.resultsByType[typeName].subjects[subj].wrong += sm.wrong || 0;
      });
    });

    // WRONG BY CHAPTER
    Object.entries(rbc).forEach(([chapterId, d]) => {
      const chapterName = d.chapterName || chapterId;
      if (!bucket.resultsByChapter[chapterName]) {
        bucket.resultsByChapter[chapterName] = {
          chapterId,
          attempted: 0,
          correct: 0,
          wrong: 0,
          subjects: {},
        };
      }
      bucket.resultsByChapter[chapterName].attempted += d.attempted || 0;
      bucket.resultsByChapter[chapterName].correct += d.correct || 0;
      bucket.resultsByChapter[chapterName].wrong += d.wrong || 0;

      const subj = d.subject || "Unknown";
      if (!bucket.resultsByChapter[chapterName].subjects[subj]) {
        bucket.resultsByChapter[chapterName].subjects[subj] = {
          subjectId: d.subjectId,
          attempted: 0,
          correct: 0,
          wrong: 0,
        };
      }
      bucket.resultsByChapter[chapterName].subjects[subj].attempted += d.attempted || 0;
      bucket.resultsByChapter[chapterName].subjects[subj].correct += d.correct || 0;
      bucket.resultsByChapter[chapterName].subjects[subj].wrong += d.wrong || 0;
    });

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
  });

  // Return all data map to allow selection
  return byMonth;
}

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
