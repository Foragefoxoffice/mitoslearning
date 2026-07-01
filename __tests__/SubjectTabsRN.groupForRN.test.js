import { groupForRN } from '../src/components/analytics/subjectTabsHelpers';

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
