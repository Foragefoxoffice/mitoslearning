import { buildPracticePayload } from '../src/components/analytics/subjectTabsHelpers';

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
