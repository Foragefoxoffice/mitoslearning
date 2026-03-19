import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, ActivityIndicator, FlatList, Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('ts_results');
        const all = raw ? JSON.parse(raw) : {};
        setResult(all[String(testId)] ?? null);
      } catch { /* ignore */ }
      finally { setLoading(false); }
    })();
  }, [testId]);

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
          <Text style={s.headerSub}>Completed · {new Date(result.date).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })}</Text>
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
      {activeTab === 'answers'   && <AnswersTab   result={result} filterWrong={false} />}
      {activeTab === 'errors'    && <AnswersTab   result={result} filterWrong={true} />}
    </View>
  );
}

/* ─── Analytics tab ────────────────────────────────────────────────────────── */
function AnalyticsTab({ result }) {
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
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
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
function AnswersTab({ result, filterWrong }) {
  const { questions = [], userAnswers = {} } = result;

  const filtered = filterWrong
    ? questions.filter(q => userAnswers[q.id] && userAnswers[q.id] !== q.correctOption)
    : questions;

  if (filtered.length === 0) {
    return (
      <View style={[s.center, { flex: 1 }]}>
        <Icon name={filterWrong ? 'checkmark-circle-outline' : 'document-outline'} size={56} color="#D1D5DB" />
        <Text style={s.emptyTitle}>{filterWrong ? 'No wrong answers!' : 'No questions'}</Text>
        <Text style={s.emptyText}>{filterWrong ? 'Great job — you got everything right or skipped.' : 'Nothing to show.'}</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={filtered}
      keyExtractor={(q, i) => String(q.id ?? i)}
      contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
      showsVerticalScrollIndicator={false}
      renderItem={({ item: q, index }) => {
        const userAns  = userAnswers[q.id];
        const isCorrect = userAns === q.correctOption;
        const isWrong   = userAns && !isCorrect;
        const skipped   = !userAns;

        const statusColor = isCorrect ? '#16A34A' : isWrong ? '#DC2626' : '#9CA3AF';
        const statusIcon  = isCorrect ? 'checkmark-circle' : isWrong ? 'close-circle' : 'remove-circle';
        const statusLabel = isCorrect ? 'Correct' : isWrong ? 'Wrong' : 'Skipped';

        const OPTS = ['A', 'B', 'C', 'D'];

        return (
          <View style={qa.card}>
            {/* Question header */}
            <View style={qa.qHeader}>
              <View style={[qa.qNum, { backgroundColor: statusColor + '20' }]}>
                <Text style={[qa.qNumText, { color: statusColor }]}>Q{index + 1}</Text>
              </View>
              <View style={[qa.statusBadge, { backgroundColor: statusColor + '15' }]}>
                <Icon name={statusIcon} size={13} color={statusColor} />
                <Text style={[qa.statusText, { color: statusColor }]}>{statusLabel}</Text>
              </View>
              {q.subject && <Text style={qa.subjectTag}>{q.subject}</Text>}
            </View>

            {/* Question text */}
            <Text style={qa.qText}>{q.question}</Text>

            {/* Options */}
            <View style={qa.optionsWrap}>
              {(q.options ?? []).map((opt, i) => {
                const letter = OPTS[i];
                const isUserPick  = userAns === letter;
                const isCorrectOpt = q.correctOption === letter;
                let bg = '#F9FAFB', border = '#E5E7EB', txtColor = '#374151';
                if (isCorrectOpt)          { bg = '#DCFCE7'; border = '#86EFAC'; txtColor = '#15803D'; }
                else if (isUserPick && isWrong) { bg = '#FEE2E2'; border = '#FCA5A5'; txtColor = '#DC2626'; }

                return (
                  <View key={letter} style={[qa.option, { backgroundColor: bg, borderColor: border }]}>
                    <View style={[qa.optLetter, { borderColor: border }]}>
                      <Text style={[qa.optLetterText, { color: txtColor }]}>{letter}</Text>
                    </View>
                    <Text style={[qa.optText, { color: txtColor }]} numberOfLines={3}>{opt}</Text>
                    {isCorrectOpt && <Icon name="checkmark-circle" size={16} color="#16A34A" style={{ marginLeft: 'auto' }} />}
                    {isUserPick && isWrong && <Icon name="close-circle" size={16} color="#DC2626" style={{ marginLeft: 'auto' }} />}
                  </View>
                );
              })}
            </View>

            {/* Explanation */}
            {q.hint ? (
              <View style={qa.hintBox}>
                <Icon name="bulb-outline" size={14} color="#D97706" />
                <Text style={qa.hintText}>{q.hint}</Text>
              </View>
            ) : null}

            {/* Video Explanation */}
            {q.videoUrl ? (
              <TouchableOpacity
                style={qa.videoBtn}
                onPress={() => Linking.openURL(q.videoUrl)}
              >
                <Icon name="logo-youtube" size={16} color="#fff" />
                <Text style={qa.videoBtnText}>Watch Video Explanation</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        );
      }}
    />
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
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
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
  tabText:   { fontSize: 12, fontWeight: '600', color: '#9CA3AF' },
  tabTextActive: { color: PRIMARY },

  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#374151', marginTop: 16 },
  emptyText:  { fontSize: 13, color: '#9CA3AF', textAlign: 'center', marginTop: 6, lineHeight: 20 },
  backBtn2: {
    marginTop: 20, backgroundColor: PRIMARY, paddingHorizontal: 28, paddingVertical: 10, borderRadius: 20,
  },
  backBtn2Text: { color: '#fff', fontWeight: '700', fontSize: 14 },
});

const a = StyleSheet.create({
  scoreCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 24,
    alignItems: 'center', marginBottom: 16,
    borderTopWidth: 4,
    elevation: 2,
  },
  scoreLabel: { fontSize: 12, color: '#6B7280', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  scoreValue: { fontSize: 52, fontWeight: '900', lineHeight: 60 },
  scoreDenom: { fontSize: 14, color: '#9CA3AF', fontWeight: '600', marginBottom: 10 },
  pctBadge: {
    backgroundColor: '#F3F4F6', paddingHorizontal: 16, paddingVertical: 4, borderRadius: 20,
  },
  pctText: { fontSize: 16, fontWeight: '800' },

  statsRow: {
    flexDirection: 'row', gap: 8, marginBottom: 16,
  },
  statBox: {
    flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12,
    alignItems: 'center', gap: 4, elevation: 1,
  },
  statValue: { fontSize: 16, fontWeight: '800' },
  statLabel: { fontSize: 10, color: '#6B7280', textAlign: 'center' },

  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 13, fontWeight: '700', color: '#374151',
    marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5,
  },

  accuracyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barBg: { flex: 1, height: 8, backgroundColor: '#E5E7EB', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  accuracyPct: { fontSize: 13, fontWeight: '700', color: '#374151', width: 36, textAlign: 'right' },

  subjectCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, elevation: 1,
  },
  subjectHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  subjectDot:    { width: 10, height: 10, borderRadius: 5 },
  subjectName:   { flex: 1, fontSize: 14, fontWeight: '700', color: '#111827' },
  subjectPct:    { fontSize: 14, fontWeight: '800' },
  subjectMeta:   { flexDirection: 'row', gap: 14, marginTop: 8 },
  subjectMetaTxt:{ fontSize: 12, color: '#374151', fontWeight: '600' },
});

const qa = StyleSheet.create({
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 14,
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4,
  },
  qHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  qNum: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  qNumText: { fontSize: 12, fontWeight: '800' },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  subjectTag: {
    marginLeft: 'auto', fontSize: 11, color: PRIMARY,
    backgroundColor: '#EDE9FE', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, fontWeight: '600',
  },
  qText: { fontSize: 14, color: '#111827', lineHeight: 21, marginBottom: 12, fontWeight: '500' },
  optionsWrap: { gap: 8 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1.5, borderRadius: 10, padding: 10,
  },
  optLetter: {
    width: 26, height: 26, borderRadius: 13, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
  optLetterText: { fontSize: 12, fontWeight: '800' },
  optText: { flex: 1, fontSize: 13, lineHeight: 18 },
  hintBox: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    backgroundColor: '#FFFBEB', borderRadius: 8, padding: 10, marginTop: 10,
    borderLeftWidth: 3, borderLeftColor: '#F59E0B',
  },
  hintText: { flex: 1, fontSize: 13, color: '#92400E', lineHeight: 18 },
  videoBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#FF0000', borderRadius: 8, padding: 10, marginTop: 10,
  },
  videoBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
