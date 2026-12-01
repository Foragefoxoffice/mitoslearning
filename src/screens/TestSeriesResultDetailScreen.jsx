import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, ActivityIndicator, FlatList, Linking,
} from 'react-native';
import TestQuestion from '../components/fulltest/TestQuestion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTestResult, saveTestResult } from '../utils/api';
import TermExplanationModal from '../components/Practice/TermExplanationModal';
import { useAiDictionaryTerms } from '../components/Practice/useAiDictionaryTerms';
import { useQuestionTranslation } from '../components/Practice/useQuestionTranslation';
import PremiumModal from '../components/PremiumModal';
import { useSubscription } from '../contexts/SubscriptionContext';

const PRIMARY = '#693f86';
const TABS = [
  { key: 'analytics', label: 'Analytics',    icon: 'bar-chart-outline' },
  { key: 'answers',   label: 'View Answers', icon: 'eye-outline' },
  { key: 'errors',    label: 'Error Book',   icon: 'close-circle-outline' },
];

export default function TestSeriesResultDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { testId, testName, tab: initialTab = 'analytics' } = route.params;

  const [activeTab, setActiveTab] = useState(initialTab);
  // Current question per tab, owned here (not inside AnswersTab) and mirrored
  // into route params, so coming back from Ask AI / any pushed screen keeps
  // the student on the same question even if the tab content re-mounts.
  const [qIndexByTab, setQIndexByTab] = useState(route.params?.qIndexByTab ?? {});
  const setQIndexFor = (tabKey) => (idx) => {
    setQIndexByTab((prev) => {
      const next = { ...prev, [tabKey]: idx };
      navigation.setParams({ qIndexByTab: next });
      return next;
    });
  };
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchResult = async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      // Try DB first (supports web access and cross-device sync)
      const data = await getTestResult(testId);
      setResult(data);
    } catch {
      // Fallback to local AsyncStorage
      try {
        const raw = await AsyncStorage.getItem(`ts_result_${testId}`);
        const local = raw ? JSON.parse(raw) : null;
        setResult(local);
        // Sync to DB so reattempt and web access work going forward
        if (local) {
          saveTestResult({
            testId,
            score: local.score,
            totalMarks: local.totalMarks,
            correct: local.correct,
            wrong: local.wrong,
            unanswered: local.unanswered,
            accuracy: local.accuracy,
            timeTaken: local.timeTaken,
            userAnswers: local.userAnswers,
            resultsBySubject: local.resultsBySubject ?? {},
            resultsByType: local.resultsByType ?? {},
          }).catch(() => {});
        }
      } catch { /* ignore */ }
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => { fetchResult(true); }, [testId]);

  // Re-fetch when screen comes back into focus (e.g. after reattempt)
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => fetchResult(false));
    return unsub;
  }, [navigation, testId]);

  if (loading) {
    return (
      <View style={[s.container, { paddingTop: insets.top }, s.center]}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  if (!result) {
    return (
      <View style={[s.container, { paddingTop: insets.top }, s.center]}>
        <Icon name="document-text-outline" size={60} color="#D1D5DB" />
        <Text style={s.emptyTitle}>No result found</Text>
        <Text style={s.emptyText}>Take the test first to see analytics here.</Text>
        <TouchableOpacity style={s.backBtn2} onPress={() => navigation.goBack()}>
          <Text style={s.backBtn2Text}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Icon name="arrow-back" size={22} color="#111827" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle} numberOfLines={1}>{testName}</Text>
          <Text style={s.headerSub}>Completed · {new Date(result.attemptedAt ?? result.date).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })}</Text>
        </View>
      </View>

      {/* Tab bar */}
      <View style={s.tabBar}>
        {TABS.map(t => (
          <TouchableOpacity
            key={t.key}
            style={[s.tab, activeTab === t.key && s.tabActive]}
            onPress={() => setActiveTab(t.key)}
          >
            <Icon name={t.icon} size={16} color={activeTab === t.key ? PRIMARY : '#9CA3AF'} />
            <Text style={[s.tabText, activeTab === t.key && s.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      {activeTab === 'analytics' && <AnalyticsTab result={result} />}
      {activeTab === 'answers'   && (
        <AnswersTab result={result} filterWrong={false}
          currentIndex={qIndexByTab.answers ?? 0} setCurrentIndex={setQIndexFor('answers')} />
      )}
      {activeTab === 'errors'    && (
        <AnswersTab result={result} filterWrong={true} testId={testId}
          currentIndex={qIndexByTab.errors ?? 0} setCurrentIndex={setQIndexFor('errors')} />
      )}
    </View>
  );
}

/* ─── Analytics tab ────────────────────────────────────────────────────────── */
function AnalyticsTab({ result }) {
  const insets = useSafeAreaInsets();
  const { score, totalMarks, correct, wrong, unanswered, accuracy, timeTaken, resultsBySubject } = result;
  const pct = totalMarks > 0 ? Math.max(0, Math.round((score / totalMarks) * 100)) : 0;

  const SUBJECTS = ['Physics', 'Chemistry', 'Biology'];
  const normalize = (raw = '') => {
    const s = raw.toLowerCase();
    if (s.includes('phys')) return 'Physics';
    if (s.includes('chem')) return 'Chemistry';
    if (s.includes('bio') || s.includes('bot') || s.includes('zoo')) return 'Biology';
    return raw;
  };

  // Aggregate per subject
  const agg = { Physics: { correct: 0, wrong: 0, total: 0 }, Chemistry: { correct: 0, wrong: 0, total: 0 }, Biology: { correct: 0, wrong: 0, total: 0 } };
  Object.values(resultsBySubject ?? {}).forEach(v => {
    const key = normalize(v.subjectName);
    if (agg[key]) {
      agg[key].correct += v.correct;
      agg[key].wrong   += v.wrong;
      agg[key].total   += v.attempted;
    }
  });

  const scoreColor = pct >= 60 ? '#16A34A' : pct >= 40 ? '#D97706' : '#DC2626';

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 20 }} showsVerticalScrollIndicator={false}>
      {/* Score card */}
      <View style={[a.scoreCard, { borderTopColor: scoreColor }]}>
        <Text style={a.scoreLabel}>Your Score</Text>
        <Text style={[a.scoreValue, { color: scoreColor }]}>{score}</Text>
        <Text style={a.scoreDenom}>/ {totalMarks}</Text>
        <View style={a.pctBadge}>
          <Text style={[a.pctText, { color: scoreColor }]}>{pct}%</Text>
        </View>
      </View>

      {/* Quick stats */}
      <View style={a.statsRow}>
        <StatBox icon="checkmark-circle" color="#16A34A" label="Correct"    value={correct} />
        <StatBox icon="close-circle"     color="#DC2626" label="Wrong"      value={wrong} />
        <StatBox icon="remove-circle"    color="#9CA3AF" label="Skipped"    value={unanswered} />
        <StatBox icon="time-outline"     color={PRIMARY} label="Time Taken" value={timeTaken} />
      </View>

      {/* Accuracy bar */}
      <View style={a.section}>
        <Text style={a.sectionTitle}>Accuracy</Text>
        <View style={a.accuracyRow}>
          <View style={a.barBg}>
            <View style={[a.barFill, { width: `${accuracy}%`, backgroundColor: accuracy >= 60 ? '#16A34A' : '#D97706' }]} />
          </View>
          <Text style={a.accuracyPct}>{accuracy}%</Text>
        </View>
      </View>

      {/* Subject breakdown */}
      <View style={a.section}>
        <Text style={a.sectionTitle}>Subject-wise Performance</Text>
        {SUBJECTS.map(sub => {
          const d = agg[sub];
          if (!d.total) return null;
          const subPct = d.total > 0 ? Math.round((d.correct / d.total) * 100) : 0;
          const subColor = subPct >= 60 ? '#16A34A' : subPct >= 40 ? '#D97706' : '#DC2626';
          const SUBJECT_COLORS = { Physics: '#2563EB', Chemistry: '#059669', Biology: '#D97706' };
          const dotColor = SUBJECT_COLORS[sub] || PRIMARY;
          return (
            <View key={sub} style={a.subjectCard}>
              <View style={a.subjectHeader}>
                <View style={[a.subjectDot, { backgroundColor: dotColor }]} />
                <Text style={a.subjectName}>{sub}</Text>
                <Text style={[a.subjectPct, { color: subColor }]}>{subPct}%</Text>
              </View>
              <View style={a.barBg}>
                <View style={[a.barFill, { width: `${subPct}%`, backgroundColor: subColor }]} />
              </View>
              <View style={a.subjectMeta}>
                <Text style={a.subjectMetaTxt}>✓ {d.correct} correct</Text>
                <Text style={[a.subjectMetaTxt, { color: '#DC2626' }]}>✗ {d.wrong} wrong</Text>
                <Text style={[a.subjectMetaTxt, { color: '#6B7280' }]}>— {d.total - d.correct - d.wrong} skipped</Text>
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

function StatBox({ icon, color, label, value }) {
  return (
    <View style={a.statBox}>
      <Icon name={icon} size={22} color={color} />
      <Text style={[a.statValue, { color }]}>{value}</Text>
      <Text style={a.statLabel}>{label}</Text>
    </View>
  );
}

/* ─── View Answers / Error Book tab ───────────────────────────────────────── */
function AnswersTab({ result, filterWrong, testId, currentIndex, setCurrentIndex }) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { questions = [] } = result;
  const navRef = useRef(null);
  const [localAnswers, setLocalAnswers] = useState(result.userAnswers ?? {});

  // Refresh local answers when the ATTEMPT changes (after a reattempt
  // navigates back). The parent re-fetches on every focus — e.g. coming back
  // from Ask AI — which gives a new `result` object with identical content;
  // keying on content (not object identity) keeps the student on the
  // question they were viewing instead of jumping back to Q1.
  // Only a genuinely different attempt (answers changed) goes back to Q1 —
  // NOT the first run after a (re)mount, which would undo the kept position.
  const attemptKey = `${result.attemptedAt ?? result.date ?? ''}|${JSON.stringify(result.userAnswers ?? {})}`;
  const lastAttemptKeyRef = useRef(attemptKey);
  useEffect(() => {
    setLocalAnswers(result.userAnswers ?? {});
    if (lastAttemptKeyRef.current !== attemptKey) {
      lastAttemptKeyRef.current = attemptKey;
      setCurrentIndex(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on attempt content on purpose
  }, [attemptKey]);

  // Bring the number strip back to the kept question after a re-mount.
  useEffect(() => {
    if (currentIndex > 0) {
      const t = setTimeout(() => {
        try { navRef.current?.scrollToIndex({ index: currentIndex, animated: false, viewPosition: 0.5 }); } catch { /* not laid out yet */ }
      }, 300);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only
  }, []);

  const filtered = filterWrong
    ? questions.filter(q => localAnswers[q.id] && localAnswers[q.id] !== q.correctOption)
    : questions;

  const safeIndex = Math.min(currentIndex, Math.max(0, filtered.length - 1));
  const currentQ = filtered[safeIndex];

  const { language, setLanguage, translation, loading: translationLoading } =
    useQuestionTranslation(currentQ?.id, "test-series", filtered.map((q) => q.id));
  // Hindi keywords only while the Hindi text is actually shown (as Practice).
  const { terms: aiTerms, selectedTerm, explanation, loadingExplanation, openTerm, closeTerm } =
    useAiDictionaryTerms(currentQ?.id, "test-series", language === "hi" && translation ? "hi" : "en");
  const { isPremium } = useSubscription();
  const [showTermPremiumModal, setShowTermPremiumModal] = useState(false);
  const handleTermPress = (term) => {
    if (!isPremium) {
      setShowTermPremiumModal(true);
      return;
    }
    openTerm(term);
  };

  if (filtered.length === 0) {
    return (
      <View style={[s.center, { flex: 1 }]}>
        <Icon name={filterWrong ? 'checkmark-circle-outline' : 'document-outline'} size={56} color="#D1D5DB" />
        <Text style={s.emptyTitle}>{filterWrong ? 'No wrong answers!' : 'No questions'}</Text>
        <Text style={s.emptyText}>{filterWrong ? 'Great job — you got everything right!' : 'Nothing to show.'}</Text>
      </View>
    );
  }

  const goTo = (idx) => {
    setCurrentIndex(idx);
    navRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.5 });
  };

  const statusDotColor = (q) => {
    const ans = localAnswers[q.id];
    if (!ans) return '#9CA3AF';
    return ans === q.correctOption ? '#16A34A' : '#DC2626';
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Question number navigation strip + Reattempt All button */}
      <View style={nav.strip}>
        <FlatList
          ref={navRef}
          horizontal
          data={filtered}
          keyExtractor={(q, i) => String(q.id ?? i)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8 }}
          onScrollToIndexFailed={() => {}}
          ListHeaderComponent={
            filterWrong ? (
              <TouchableOpacity
                style={nav.reattemptAllBtn}
                onPress={() => navigation.navigate('TestSeriesReattempt', {
                  testId,
                  testName: result.testName ?? 'Error Book',
                  wrongQuestions: filtered,
                })}
              >
                <Icon name="refresh-outline" size={14} color="#fff" />
                <Text style={nav.reattemptAllText}>Reattempt All</Text>
              </TouchableOpacity>
            ) : null
          }
          renderItem={({ item: q, index }) => {
            const color = statusDotColor(q);
            const active = index === safeIndex;
            return (
              <TouchableOpacity
                onPress={() => goTo(index)}
                style={[nav.dot, { backgroundColor: active ? color : color + '22', borderColor: color }]}
              >
                <Text style={[nav.dotText, { color: active ? '#fff' : color }]}>{index + 1}</Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Single question */}
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
        showsVerticalScrollIndicator={false}
      >
        <TestQuestion
          sourceType="test-series"
          key={currentQ.id}
          question={currentQ}
          userAnswers={localAnswers}
          handleAnswer={() => {}}
          currentIndex={safeIndex}
          filteredQuestions={filtered}
          viewAnswersMode={true}
          terms={aiTerms}
          onTermPress={handleTermPress}
          language={language}
          onToggleLanguage={() => setLanguage((l) => (l === "en" ? "hi" : "en"))}
          translation={translation}
          translationLoading={translationLoading}
        />

        {/* Video explanation */}
        {currentQ.videoUrl ? (
          <TouchableOpacity
            style={[qa.videoBtn, { marginTop: 8 }]}
            onPress={() => Linking.openURL(currentQ.videoUrl)}
          >
            <Icon name="logo-youtube" size={16} color="#fff" />
            <Text style={qa.videoBtnText}>Watch Video Explanation</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>

      {/* Prev / Next footer */}
      <View style={[nav.footer, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          onPress={() => goTo(safeIndex - 1)}
          disabled={safeIndex === 0}
          style={[nav.navBtn, safeIndex === 0 && nav.navBtnDisabled]}
        >
          <Icon name="chevron-back" size={18} color={safeIndex === 0 ? '#D1D5DB' : PRIMARY} />
          <Text style={[nav.navBtnText, safeIndex === 0 && { color: '#D1D5DB' }]}>Prev</Text>
        </TouchableOpacity>

        <Text style={nav.counter}>{safeIndex + 1} / {filtered.length}</Text>

        <TouchableOpacity
          onPress={() => goTo(safeIndex + 1)}
          disabled={safeIndex === filtered.length - 1}
          style={[nav.navBtn, safeIndex === filtered.length - 1 && nav.navBtnDisabled]}
        >
          <Text style={[nav.navBtnText, safeIndex === filtered.length - 1 && { color: '#D1D5DB' }]}>Next</Text>
          <Icon name="chevron-forward" size={18} color={safeIndex === filtered.length - 1 ? '#D1D5DB' : PRIMARY} />
        </TouchableOpacity>
      </View>

      <TermExplanationModal
        visible={!!selectedTerm}
        term={selectedTerm}
        explanation={explanation}
        loading={loadingExplanation}
        onClose={closeTerm}
      />

      <PremiumModal visible={showTermPremiumModal} onClose={() => setShowTermPremiumModal(false)} />
    </View>
  );
}

/* ─── Styles ────────────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F5F7' },
  center:    { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  header: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 12, gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6', elevation: 2,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontFamily: 'Poppins-Bold', color: '#111827' },
  headerSub:   { fontSize: 11, color: '#6B7280', marginTop: 1 },

  tabBar: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 5, paddingVertical: 12,
    borderBottomWidth: 2.5, borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: PRIMARY },
  tabText:   { fontSize: 12, fontFamily: 'Poppins-SemiBold', color: '#9CA3AF' },
  tabTextActive: { color: PRIMARY },

  emptyTitle: { fontSize: 17, fontFamily: 'Poppins-Bold', color: '#374151', marginTop: 16 },
  emptyText:  { fontSize: 13, color: '#9CA3AF', textAlign: 'center', marginTop: 6, lineHeight: 20 },
  backBtn2: {
    marginTop: 20, backgroundColor: PRIMARY, paddingHorizontal: 28, paddingVertical: 10, borderRadius: 20,
  },
  backBtn2Text: { color: '#fff', fontFamily: 'Poppins-Bold', fontSize: 14 },
});

const a = StyleSheet.create({
  scoreCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 24,
    alignItems: 'center', marginBottom: 16,
    borderTopWidth: 4,
    elevation: 2,
  },
  scoreLabel: { fontSize: 12, color: '#6B7280', fontFamily: 'Poppins-SemiBold', textTransform: 'uppercase', letterSpacing: 0.5 },
  scoreValue: { fontSize: 52, fontFamily: 'Poppins-ExtraBold', lineHeight: 60 },
  scoreDenom: { fontSize: 14, color: '#9CA3AF', fontFamily: 'Poppins-SemiBold', marginBottom: 10 },
  pctBadge: {
    backgroundColor: '#F3F4F6', paddingHorizontal: 16, paddingVertical: 4, borderRadius: 20,
  },
  pctText: { fontSize: 16, fontFamily: 'Poppins-ExtraBold' },

  statsRow: {
    flexDirection: 'row', gap: 8, marginBottom: 16,
  },
  statBox: {
    flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12,
    alignItems: 'center', gap: 4, elevation: 1,
  },
  statValue: { fontSize: 16, fontFamily: 'Poppins-ExtraBold' },
  statLabel: { fontSize: 10, color: '#6B7280', textAlign: 'center' },

  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 13, fontFamily: 'Poppins-Bold', color: '#374151',
    marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5,
  },

  accuracyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barBg: { flex: 1, height: 8, backgroundColor: '#E5E7EB', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  accuracyPct: { fontSize: 13, fontFamily: 'Poppins-Bold', color: '#374151', width: 36, textAlign: 'right' },

  subjectCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, elevation: 1,
  },
  subjectHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  subjectDot:    { width: 10, height: 10, borderRadius: 5 },
  subjectName:   { flex: 1, fontSize: 14, fontFamily: 'Poppins-Bold', color: '#111827' },
  subjectPct:    { fontSize: 14, fontFamily: 'Poppins-ExtraBold' },
  subjectMeta:   { flexDirection: 'row', gap: 14, marginTop: 8 },
  subjectMetaTxt:{ fontSize: 12, color: '#374151', fontFamily: 'Poppins-SemiBold' },
});

const qa = StyleSheet.create({
  videoBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#FF0000', borderRadius: 8, padding: 10, marginTop: 4,
  },
  videoBtnText: { color: '#fff', fontSize: 13, fontFamily: 'Poppins-Bold' },
});

const nav = StyleSheet.create({
  strip: {
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  dot: {
    minWidth: 34, height: 34, borderRadius: 17, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
    marginRight: 6, paddingHorizontal: 4,
  },
  dotText: { fontSize: 11, fontFamily: 'Poppins-Bold' },
  footer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#F3F4F6',
    paddingHorizontal: 20, paddingTop: 12,
    position: 'absolute', bottom: 0, left: 0, right: 0,
  },
  navBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 10, backgroundColor: '#F3F4F6',
  },
  navBtnDisabled: { opacity: 0.4 },
  navBtnText: { fontSize: 14, fontFamily: 'Poppins-SemiBold', color: PRIMARY },
  counter: { fontSize: 13, fontFamily: 'Poppins-Bold', color: '#6B7280' },

  reattemptAllBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#7C3AED', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
    marginRight: 8, alignSelf: 'center',
  },
  reattemptAllText: { color: '#fff', fontSize: 11, fontFamily: 'Poppins-Bold' },
});
