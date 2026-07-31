import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Modal,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Dimensions,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_HEIGHT } from '../constants/theme';
import { TestContext } from '../contexts/TestContext';
import { getUserTests, fetchQuestionsByIds } from '../utils/api';

const { width } = Dimensions.get('window');

const TEST_LABELS = {
  'full-portion': 'NEET Full Test',
  'portion-full-test': 'Portion Test',
  'custom-test': 'Custom Test',
  'error-practice': 'Error Practice',
};

const TEST_COLORS = {
  'full-portion': '#00A86B',
  'portion-full-test': '#2563EB',
  'custom-test': '#B57170',
};

const isTestSeries = test => String(test.testName || '').startsWith('[Test Series]');

const getTestLabel = test => {
  if (isTestSeries(test)) return String(test.testName).replace('[Test Series] ', '');
  const base = TEST_LABELS[test.testName] || 'Test';
  if (test.portionName && test.portionName !== 'Unknown Portion' && test.testName !== 'full-portion') {
    return `${test.portionName} — ${base}`;
  }
  return base;
};

const getTestColor = test => {
  if (isTestSeries(test)) return '#7C3AED';
  return TEST_COLORS[test.testName] || '#2563EB';
};

function normalizeToNEET(raw = '') {
  const s = String(raw).toLowerCase();
  if (s.includes('phys')) return 'Physics';
  if (s.includes('chem')) return 'Chemistry';
  if (s.includes('bio') || s.includes('bot') || s.includes('zoo')) return 'Biology';
  return null;
}

// ── Analytics Popup ─────────────────────────────────────────────────────────
function AnalyticsModal({ test, onClose }) {
  const insets = useSafeAreaInsets();
  const subjects = ['Physics', 'Chemistry', 'Biology'];
  const subjectColors = {
    Physics: '#818CF8',
    Chemistry: '#FBBF24',
    Biology: '#34D399',
  };

  const agg = { Physics: { c: 0, w: 0 }, Chemistry: { c: 0, w: 0 }, Biology: { c: 0, w: 0 } };
  Object.values(test.resultsBySubject || {}).forEach(r => {
    const key = normalizeToNEET(r?.subjectName || r?.name);
    if (key) {
      agg[key].c += Number(r?.correct || 0);
      agg[key].w += Number(r?.wrong || 0);
    }
  });

  const processedSubjects = subjects.map(name => ({
    name,
    marks: agg[name].c * 4 - agg[name].w,
  }));

  return (
    <Modal visible animationType="slide" transparent>
      <View style={analyticsStyles.overlay}>
        <View style={[analyticsStyles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          {/* Handle */}
          <View style={analyticsStyles.handle} />

          <Text style={analyticsStyles.title}>Score Analytics</Text>
          <Text style={analyticsStyles.date}>
            {new Date(test.date).toLocaleDateString('en-IN', {
              day: '2-digit', month: 'short', year: 'numeric',
              hour: '2-digit', minute: '2-digit',
            })}
          </Text>

          {/* Score + Time */}
          <View style={analyticsStyles.statsRow}>
            <View style={analyticsStyles.statCard}>
              <Icon name="trophy" size={22} color="#4F46E5" />
              <Text style={analyticsStyles.statLabel}>Score</Text>
              <Text style={analyticsStyles.statValue}>
                {test.score}
                <Text style={analyticsStyles.statSub}> / {test.totalMarks}</Text>
              </Text>
            </View>
            <View style={analyticsStyles.statCard}>
              <Icon name="time" size={22} color="#EF4444" />
              <Text style={analyticsStyles.statLabel}>Time Taken</Text>
              <Text style={[analyticsStyles.statValue, { color: '#EF4444' }]}>{test.timeTaken}</Text>
            </View>
          </View>

          {/* Subject marks */}
          <Text style={analyticsStyles.sectionTitle}>Subject Wise Score</Text>
          <View style={analyticsStyles.subjectRow}>
            {processedSubjects.map(({ name, marks }) => (
              <View key={name} style={[analyticsStyles.subjectCard, { backgroundColor: subjectColors[name] }]}>
                <Text style={analyticsStyles.subjectName}>{name}</Text>
                <Text style={analyticsStyles.subjectMarks}>{marks}</Text>
                <Text style={analyticsStyles.subjectLabel}>Marks</Text>
              </View>
            ))}
          </View>

          {/* Stats grid */}
          <View style={analyticsStyles.grid}>
            {[
              { label: 'Correct', value: test.correct, color: '#10B981' },
              { label: 'Wrong', value: test.wrong, color: '#EF4444' },
              { label: 'Skipped', value: test.unanswered, color: '#F59E0B' },
              { label: 'Accuracy', value: `${test.accuracy}%`, color: '#6366F1' },
            ].map(item => (
              <View key={item.label} style={analyticsStyles.gridItem}>
                <Text style={[analyticsStyles.gridValue]}>{item.value}</Text>
                <Text style={[analyticsStyles.gridLabel, { color: item.color }]}>{item.label}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity style={analyticsStyles.closeBtn} onPress={onClose}>
            <Text style={analyticsStyles.closeBtnText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ── Action Modal ─────────────────────────────────────────────────────────────
function ActionModal({ test, onReattempt, onViewAnswers, onAnalytics, onClose }) {
  const insets = useSafeAreaInsets();
  const color = getTestColor(test);
  const [chaptersOpen, setChaptersOpen] = useState(false);

  const chapters = test.allChapters && Object.keys(test.allChapters).length > 0
    ? Object.values(test.allChapters).filter(ch => ch.chapterName)
    : test.resultsByChapter
      ? Object.values(test.resultsByChapter).filter(ch => ch.chapterName)
      : [];

  return (
    <Modal visible animationType="slide" transparent>
      <TouchableOpacity style={actionStyles.overlay} activeOpacity={1} onPress={onClose} />
      <View style={[actionStyles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={actionStyles.handle} />

        <Text style={actionStyles.label}>{getTestLabel(test)}</Text>
        <Text style={actionStyles.meta}>
          Score: {test.score}/{test.totalMarks}  •  {new Date(test.date).toLocaleDateString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
          })}
        </Text>

        {chapters.length > 0 && (
          <View style={actionStyles.accordion}>
            <TouchableOpacity
              style={actionStyles.accordionHeader}
              onPress={() => setChaptersOpen(o => !o)}
              activeOpacity={0.75}
            >
              <Icon name="library-outline" size={15} color="#5B21B6" />
              <Text style={actionStyles.accordionTitle}>Chapters ({chapters.length})</Text>
              <Icon name={chaptersOpen ? 'chevron-up' : 'chevron-down'} size={15} color="#7C3AED" />
            </TouchableOpacity>
            {chaptersOpen && (
              <ScrollView style={actionStyles.accordionBody} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                {chapters.map((ch, i) => (
                  <View key={i} style={actionStyles.chapterRow}>
                    <View style={actionStyles.chapterDot} />
                    <Text style={actionStyles.chapterName}>{ch.chapterName}</Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        )}

        <TouchableOpacity style={[actionStyles.btn, { backgroundColor: '#2563EB' }]} onPress={onReattempt}>
          <Icon name="refresh-circle" size={22} color="#fff" />
          <Text style={actionStyles.btnText}>Re-attempt Test</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[actionStyles.btn, { backgroundColor: '#10B981' }]} onPress={onViewAnswers}>
          <Icon name="eye" size={22} color="#fff" />
          <Text style={actionStyles.btnText}>View Answers</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[actionStyles.btn, { backgroundColor: '#6366F1' }]} onPress={onAnalytics}>
          <Icon name="bar-chart" size={22} color="#fff" />
          <Text style={actionStyles.btnText}>Score Analytics</Text>
        </TouchableOpacity>

        <TouchableOpacity style={actionStyles.cancelBtn} onPress={onClose}>
          <Text style={actionStyles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function MyTestsScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { setSavedTestData } = useContext(TestContext);

  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTest, setSelectedTest] = useState(null);
  const [showAction, setShowAction] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);

  // Reload tests every time the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        try {
          // Load local storage first for instant display
          let localTests = [];
          try {
            const raw = await AsyncStorage.getItem('myTests');
            localTests = raw ? JSON.parse(raw) : [];
          } catch {
            // Old data too large (had full question arrays) — clear it
            await AsyncStorage.removeItem('myTests').catch(() => {});
          }
          setTests(localTests);

          // Fetch from backend and merge
          const dbTests = await getUserTests();
          if (dbTests.length > 0) {
            // Build a lookup of DB tests by id and by dedup key
            const dbById = new Map();
            const dbByDedupKey = new Map();
            for (const t of dbTests) {
              dbById.set(String(t.id), t);
              const dateStr = (t.createdAt || '').slice(0, 16);
              dbByDedupKey.set(`${dateStr}_${t.score}_${t.testName || ''}`, t);
            }

            const parseDbChapters = (t) => {
              if (t.resultsByChapter && typeof t.resultsByChapter === 'string') {
                try { t.resultsByChapter = JSON.parse(t.resultsByChapter); } catch { /* ignore */ }
              }
              return t;
            };

            // Enrich existing local tests with chapter data from DB if missing
            const enriched = localTests.map(local => {
              const dbMatch = dbById.get(String(local.id)) ||
                dbByDedupKey.get(`${(local.date || local.createdAt || '').slice(0, 16)}_${local.score}_${local.testName || ''}`);
              if (!dbMatch) return local;
              const updates = {};
              if (!local.resultsByChapter || !Object.keys(local.resultsByChapter).length) {
                parseDbChapters(dbMatch);
                updates.resultsByChapter = dbMatch.resultsByChapter;
              }
              if (!local.allChapters || !Object.keys(local.allChapters).length) {
                if (dbMatch.allChapters && typeof dbMatch.allChapters === 'string') {
                  try { dbMatch.allChapters = JSON.parse(dbMatch.allChapters); } catch { /* ignore */ }
                }
                updates.allChapters = dbMatch.allChapters;
              }
              return Object.keys(updates).length ? { ...local, ...updates } : local;
            });

            // Dedup key: prefer id match, fallback to createdAt+score+testName for old local records
            const localDedupKeys = new Set(enriched.map(t => {
              const dateStr = (t.date || t.createdAt || '').slice(0, 16);
              return `${dateStr}_${t.score}_${t.testName || ''}`;
            }));
            const merged = [...enriched];
            const seen = new Set(enriched.map(t => String(t.id)));

            for (const t of dbTests) {
              const dbDateStr = (t.createdAt || '').slice(0, 16);
              const dbDedupKey = `${dbDateStr}_${t.score}_${t.testName || ''}`;
              if (!seen.has(String(t.id)) && !localDedupKeys.has(dbDedupKey)) {
                // ✅ If from DB, parse detailed responses into questions/answers
                t.date = t.createdAt; // Unified field name

                try {
                  if (t.responses) {
                    const parsedResps = typeof t.responses === 'string' ? JSON.parse(t.responses) : t.responses;
                    t.questions = parsedResps;
                    t.userAnswers = {};
                    parsedResps.forEach(r => {
                      if (r.id) t.userAnswers[r.id] = r.userOption;
                    });
                  }

                  if (t.resultsBySubject && typeof t.resultsBySubject === 'string') {
                    t.resultsBySubject = JSON.parse(t.resultsBySubject);
                  }
                  if (t.resultsByType && typeof t.resultsByType === 'string') {
                    t.resultsByType = JSON.parse(t.resultsByType);
                  }
                  parseDbChapters(t);
                  if (t.allChapters && typeof t.allChapters === 'string') {
                    try { t.allChapters = JSON.parse(t.allChapters); } catch { /* ignore */ }
                  }
                } catch (e) {
                  console.log('Error parsing DB data for test:', t.id);
                }
                
                merged.push(t);
                seen.add(String(t.id));
              }
            }

            // Sort newest first
            merged.sort((a, b) => new Date(b.date) - new Date(a.date));
            // Strip large fields before saving to avoid CursorWindow overflow
            // Strip large fields; slim down responses to just {id, userOption, isCorrect}
            const slim = merged.slice(0, 50).map(({ questions, userAnswers, responses, ...rest }) => {
              let slimResponses = responses;
              if (Array.isArray(responses) && responses.length > 0 && responses[0]?.questionText !== undefined) {
                // Full question objects — slim to IDs only
                slimResponses = responses.map(r => ({ id: r.id, userOption: r.userOption, isCorrect: r.isCorrect }));
              } else if (typeof responses === 'string') {
                try {
                  const parsed = JSON.parse(responses);
                  if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.questionText !== undefined) {
                    slimResponses = parsed.map(r => ({ id: r.id, userOption: r.userOption, isCorrect: r.isCorrect }));
                  }
                } catch { /* keep as-is */ }
              }
              return { ...rest, responses: slimResponses };
            });
            await AsyncStorage.setItem('myTests', JSON.stringify(slim));
            setTests(merged); // keep full data in memory for this session
          }
        } catch (e) {
          console.error('Failed to load myTests:', e);
        } finally {
          setLoading(false);
        }
      };
      load();
    }, [])
  );

  const openAction = test => {
    setSelectedTest(test);
    setShowAction(true);
  };

  // Shared: fetch + format questions from responses (for reattempt & view answers)
  const fetchFormattedQuestions = async (test) => {
    // Already formatted in memory
    if (test.questions && test.questions.length > 0 && test.questions[0]?.options) {
      return test.questions;
    }
    const rawResponses = test.responses
      ? (typeof test.responses === 'string' ? JSON.parse(test.responses) : test.responses)
      : [];
    if (!rawResponses || rawResponses.length === 0) return null;

    // Full question objects already in responses
    if (rawResponses[0]?.questionText !== undefined) {
      return rawResponses; // already full objects (legacy DB format)
    }

    const questionIds = rawResponses.map(r => r.id || r.questionId).filter(Boolean);
    if (questionIds.length === 0) return null;

    const rawFetched = await fetchQuestionsByIds(questionIds);
    const idToQ = {};
    rawFetched.forEach(q => { idToQ[q.id] = q; });
    return questionIds.map(id => idToQ[id]).filter(Boolean).map((q, idx) => {
      const rawSub = q.subject?.name ?? 'Unknown Subject';
      const cleanSub = rawSub.replace(/^\d+(?:st|nd|rd|th)?\s*/i, '');
      return {
        id: q.id ?? `q-${idx}`,
        question: q.question ?? '',
        options: [q.optionA, q.optionB, q.optionC, q.optionD].filter(Boolean),
        correctOption: q.correctOption ?? null,
        hint: q.hint ?? null,
        image: q.image ?? null,
        hintImage: q.hintImage ?? null,
        rawSubject: rawSub,
        subject: cleanSub,
        portionId: q.portionId ?? null,
        portionName: q.portion?.name ?? 'Unknown Portion',
        subjectId: q.subjectId ?? null,
        chapterId: q.chapterId ?? null,
        chapter: q.chapter?.name ?? 'Unknown Chapter',
        topicId: q.topicId ?? null,
        topic: q.topic?.name ?? 'Unknown Topic',
        typeId: q.questionTypeId ?? null,
        type: q.questionType?.name ?? 'General',
      };
    });
  };

  const handleReattempt = async () => {
    setShowAction(false);
    if (isTestSeries(selectedTest)) {
      navigation.navigate('TestSeriesTest', {
        testId: selectedTest.testId,
        testName: String(selectedTest.testName).replace('[Test Series] ', ''),
        packageTitle: selectedTest.packageTitle || '',
      });
      return;
    }
    try {
      const questions = await fetchFormattedQuestions(selectedTest);
      if (!questions) { Alert.alert('No Data', 'Question data is not available for this test.'); return; }
      setSavedTestData({ mode: 'reattempt', questions, testName: selectedTest.testName });
      navigation.navigate('TestScreen');
    } catch (e) {
      Alert.alert('Error', 'Failed to load question data.');
    }
  };

  const handleViewAnswers = async () => {
    setShowAction(false);
    if (isTestSeries(selectedTest)) {
      navigation.navigate('TestSeriesResultDetail', {
        testId: selectedTest.testId,
        testName: String(selectedTest.testName).replace('[Test Series] ', ''),
        tab: 'answers',
      });
      return;
    }
    try {
      const questions = await fetchFormattedQuestions(selectedTest);
      if (!questions) { Alert.alert('No Data', 'Question data is not available for this test.'); return; }

      // Build userAnswers from responses
      const rawResponses = selectedTest.responses
        ? (typeof selectedTest.responses === 'string' ? JSON.parse(selectedTest.responses) : selectedTest.responses)
        : [];
      const userAnswers = selectedTest.userAnswers || {};
      if (Object.keys(userAnswers).length === 0) {
        rawResponses.forEach(r => {
          const qid = r.id || r.questionId;
          if (qid) userAnswers[qid] = r.userOption;
        });
      }

      setSavedTestData({
        mode: 'view-answers',
        questions,
        userAnswers,
        testName: selectedTest.testName,
        resultsBySubject: selectedTest.resultsBySubject,
        resultsByType: selectedTest.resultsByType,
        score: selectedTest.score,
        totalMarks: selectedTest.totalMarks,
        timeTaken: selectedTest.timeTaken,
      });
      navigation.navigate('TestScreen');
    } catch (e) {
      Alert.alert('Error', 'Failed to load question data.');
    }
  };

  const handleAnalytics = () => {
    setShowAction(false);
    if (isTestSeries(selectedTest)) {
      navigation.navigate('TestSeriesResultDetail', {
        testId: selectedTest.testId,
        testName: String(selectedTest.testName).replace('[Test Series] ', ''),
        tab: 'analytics',
      });
      return;
    }
    setShowAnalytics(true);
  };

  const renderEmpty = () => (
    <View style={styles.empty}>
      <Icon name="document-text-outline" size={56} color="#D1D5DB" />
      <Text style={styles.emptyTitle}>No tests yet</Text>
      <Text style={styles.emptySub}>Complete a test to see it here.</Text>
      <TouchableOpacity
        style={styles.startBtn}
        onPress={() => navigation.navigate('Home')}
      >
        <Text style={styles.startBtnText}>Go to Home</Text>
      </TouchableOpacity>
    </View>
  );

  const renderCard = ({ item: test }) => {
    const color = getTestColor(test);
    return (
      <TouchableOpacity style={styles.card} onPress={() => openAction(test)} activeOpacity={0.85}>
        {/* Top row */}
        <View style={styles.cardTop}>
          <View style={[styles.badge, { backgroundColor: color + '20' }]}>
            <Text style={[styles.badgeText, { color }]}>{getTestLabel(test)}</Text>
          </View>
          <View style={styles.scoreBox}>
            <Text style={[styles.scoreNum, { color }]}>{test.score}</Text>
            <Text style={styles.scoreDenom}>/{test.totalMarks}</Text>
          </View>
        </View>

        <Text style={styles.dateText}>
          {new Date(test.date).toLocaleDateString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
          })}
        </Text>

        {/* Stats row */}
        <View style={styles.statsRow}>
          {[
            { label: 'Correct', value: test.correct, color: '#10B981' },
            { label: 'Wrong', value: test.wrong, color: '#EF4444' },
            { label: 'Skipped', value: test.unanswered, color: '#F59E0B' },
            { label: 'Accuracy', value: `${test.accuracy}%`, color: '#6366F1' },
          ].map(s => (
            <View key={s.label} style={styles.statBox}>
              <Text style={[styles.statVal, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLbl}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Footer */}
        <View style={styles.cardFooter}>
          <Icon name="time-outline" size={13} color="#9CA3AF" />
          <Text style={styles.footerText}>{test.timeTaken} min</Text>
          <Text style={styles.dot}>•</Text>
          <Text style={styles.footerText}>{test.questions?.length || 0} Questions</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={22} color="#111827" />
        </TouchableOpacity>
        <Icon name="clipboard" size={22} color="#2563EB" />
        <Text style={styles.headerTitle}>My Tests</Text>
        <View style={{ flex: 1 }} />
      </View>

      {loading ? null : (
        <FlatList
          data={tests}
          keyExtractor={item => String(item.id)}
          renderItem={renderCard}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: TAB_BAR_HEIGHT + insets.bottom },
            tests.length === 0 && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Action Modal */}
      {showAction && selectedTest && (
        <ActionModal
          test={selectedTest}
          onReattempt={handleReattempt}
          onViewAnswers={handleViewAnswers}
          onAnalytics={handleAnalytics}
          onClose={() => setShowAction(false)}
        />
      )}

      {/* Analytics Modal */}
      {showAnalytics && selectedTest && (
        <AnalyticsModal
          test={selectedTest}
          onClose={() => setShowAnalytics(false)}
        />
      )}
    </SafeAreaView>
  );
}

/* ── Styles ───────────────────────────────────────────────────────────────── */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backBtn: { padding: 4, marginRight: 4 },
  headerTitle: { fontSize: 20, fontFamily: 'Poppins-ExtraBold', color: '#111827' },
  listContent: { padding: 16 },
  listContentEmpty: { flex: 1 },

  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontFamily: 'Poppins-Bold' },
  scoreBox: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  scoreNum: { fontSize: 22, fontFamily: 'Poppins-ExtraBold' },
  scoreDenom: { fontSize: 13, color: '#9CA3AF', fontFamily: 'Poppins-SemiBold' },
  dateText: { fontSize: 12, color: '#9CA3AF', marginBottom: 12 },

  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  statBox: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 17, fontFamily: 'Poppins-ExtraBold' },
  statLbl: { fontSize: 10, color: '#6B7280', fontFamily: 'Poppins-SemiBold', marginTop: 2 },

  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerText: { fontSize: 12, color: '#9CA3AF' },
  dot: { color: '#9CA3AF', fontSize: 12 },

  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  emptyTitle: { fontSize: 18, fontFamily: 'Poppins-Bold', color: '#374151', marginTop: 16 },
  emptySub: { fontSize: 14, color: '#9CA3AF', marginTop: 6, textAlign: 'center' },
  startBtn: {
    marginTop: 24,
    backgroundColor: '#2563EB',
    paddingVertical: 12, paddingHorizontal: 28,
    borderRadius: 12,
  },
  startBtnText: { color: '#fff', fontFamily: 'Poppins-Bold', fontSize: 15 },
});

const actionStyles = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20,
  },
  handle: {
    width: 40, height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  label: { fontSize: 18, fontFamily: 'Poppins-Bold', color: '#111827', marginBottom: 4 },
  meta: { fontSize: 13, color: '#6B7280', marginBottom: 10 },
  accordion: {
    borderWidth: 1, borderColor: '#EDE9FE', borderRadius: 12,
    overflow: 'hidden', marginBottom: 16,
  },
  accordionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#F5F3FF', paddingHorizontal: 14, paddingVertical: 10,
  },
  accordionTitle: { flex: 1, fontSize: 13, fontFamily: 'Poppins-SemiBold', color: '#5B21B6' },
  accordionBody: { backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 8, maxHeight: 200 },
  chapterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  chapterDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#7C3AED' },
  chapterName: { flex: 1, fontSize: 13, color: '#374151', fontFamily: 'Poppins-Medium' },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    marginBottom: 10,
  },
  btnText: { color: '#fff', fontFamily: 'Poppins-Bold', fontSize: 15 },
  cancelBtn: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  cancelText: { color: '#6B7280', fontFamily: 'Poppins-SemiBold', fontSize: 15 },
});

const analyticsStyles = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#F9FAFB',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  handle: {
    width: 40, height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 20, fontFamily: 'Poppins-ExtraBold', color: '#111827', textAlign: 'center', marginBottom: 4 },
  date: { fontSize: 12, color: '#9CA3AF', textAlign: 'center', marginBottom: 20 },

  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  statCard: {
    flex: 1, backgroundColor: '#fff',
    borderRadius: 14, padding: 14,
    alignItems: 'center', elevation: 2,
  },
  statLabel: { fontSize: 11, color: '#6B7280', fontFamily: 'Poppins-SemiBold', marginTop: 6 },
  statValue: { fontSize: 20, fontFamily: 'Poppins-ExtraBold', color: '#111827' },
  statSub: { fontSize: 13, color: '#9CA3AF' },

  sectionTitle: { fontSize: 14, fontFamily: 'Poppins-Bold', color: '#374151', marginBottom: 10 },
  subjectRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  subjectCard: {
    flex: 1, borderRadius: 14,
    padding: 12, alignItems: 'center',
  },
  subjectName: { color: '#fff', fontFamily: 'Poppins-SemiBold', fontSize: 12 },
  subjectMarks: { color: '#fff', fontSize: 22, fontFamily: 'Poppins-ExtraBold' },
  subjectLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  gridItem: {
    width: '47%', backgroundColor: '#fff',
    borderRadius: 12, padding: 14,
    elevation: 1,
  },
  gridValue: { fontSize: 22, fontFamily: 'Poppins-ExtraBold', color: '#111827' },
  gridLabel: { fontSize: 12, fontFamily: 'Poppins-SemiBold', marginTop: 2 },

  closeBtn: {
    backgroundColor: '#EF4444', borderRadius: 12,
    paddingVertical: 14, alignItems: 'center',
  },
  closeBtnText: { color: '#fff', fontFamily: 'Poppins-Bold', fontSize: 16 },
});
