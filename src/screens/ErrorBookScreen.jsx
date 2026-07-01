import React, { useState, useCallback, useContext } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TestContext } from '../contexts/TestContext';
import { fetchErrorBook, rebuildErrorBook } from '../utils/api';
import { TAB_BAR_HEIGHT } from '../constants/theme';

const SUBJECTS = ['Physics', 'Chemistry', 'Biology'];
const SUBJECT_COLORS = {
  Physics: '#818CF8',
  Chemistry: '#FBBF24',
  Biology: '#34D399',
};

const SUBJECT_BG = {
  Physics: '#EEF2FF',
  Chemistry: '#FFFBEB',
  Biology: '#ECFDF5',
};

// Darker shade of each subject color, used only where white text sits on a
// solid badge — the base SUBJECT_COLORS are too light for white text to
// meet contrast guidelines there.
const SUBJECT_BADGE = {
  Physics: '#4F46E5',
  Chemistry: '#B45309',
  Biology: '#047857',
};

function normalizeSubject(raw = '') {
  const s = String(raw).toLowerCase();
  if (s.includes('phys')) return 'Physics';
  if (s.includes('chem')) return 'Chemistry';
  if (s.includes('bio') || s.includes('bot') || s.includes('zoo')) return 'Biology';
  return null;
}

/**
 * Build error book data from DB + local test series results.
 */
async function buildErrorBook() {
  const book = { Physics: {}, Chemistry: {}, Biology: {} };
  const seenIds = new Set();

  const addQuestion = (q) => {
    const subjectKey = normalizeSubject(q.subject || q.rawSubject || '');
    if (!subjectKey) return;
    const chapter = q.chapterName || q.chapter || 'Unknown Chapter';
    const topic = q.topicName || q.topic || 'Unknown Topic';
    if (!book[subjectKey][chapter]) book[subjectKey][chapter] = {};
    if (!book[subjectKey][chapter][topic]) book[subjectKey][chapter][topic] = [];
    book[subjectKey][chapter][topic].push({
      ...q,
      options: q.options?.length ? q.options : [q.optionA, q.optionB, q.optionC, q.optionD].filter(Boolean),
      chapter,
      topic,
    });
  };

  // 1. Main question bank from backend API
  try {
    const questions = await fetchErrorBook();
    for (const q of (questions || [])) {
      const key = String(q.id);
      if (seenIds.has(key)) continue;
      seenIds.add(key);
      addQuestion(q);
    }
  } catch (err) {
    console.error('Error fetching error book from API:', err);
  }

  // 2. Test series wrong answers from local AsyncStorage (per-test keys)
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const tsKeys = allKeys.filter(k => k.startsWith('ts_result_'));
    if (tsKeys.length > 0) {
      const pairs = await AsyncStorage.multiGet(tsKeys);
      for (const [, val] of pairs) {
        if (!val) continue;
        const result = JSON.parse(val);
        const { questions = [], userAnswers = {} } = result;
        for (const q of questions) {
          const ans = userAnswers[String(q.id)];
          // Only wrong answers (answered but incorrect)
          if (!ans || ans === q.correctOption) continue;
          const key = `ts_${q.id}`;
          if (seenIds.has(key)) continue;
          seenIds.add(key);
          addQuestion({ ...q, _isTS: true });
        }
      }
    }
  } catch (err) {
    console.error('Error loading ts_results for error book:', err);
  }

  return book;
}

// ── Chapter Accordion Row ────────────────────────────────────────────────────
function ChapterRow({ chapterName, topicMap, subjectColor, badgeColor, onPracticeChapter, onPracticeTopic }) {
  const [expanded, setExpanded] = useState(false);

  const totalCount = Object.values(topicMap).reduce((s, qs) => s + qs.length, 0);
  const topics = Object.entries(topicMap);

  return (
    <View style={styles.chapterCard}>
      {/* Chapter header */}
      <TouchableOpacity
        style={styles.chapterHeader}
        onPress={() => setExpanded(v => !v)}
        activeOpacity={0.8}
      >
        <View style={styles.chapterLeft}>
          <View style={[styles.chapterDot, { backgroundColor: subjectColor }]} />
          <Text style={styles.chapterName} numberOfLines={2}>{chapterName}</Text>
        </View>
        <View style={styles.chapterRight}>
          <View style={[styles.countBadge, { backgroundColor: badgeColor }]}>
            <Text style={styles.countBadgeText}>{totalCount}</Text>
          </View>
          <TouchableOpacity
            onPress={() => onPracticeChapter(chapterName, topicMap)}
            style={[styles.practiceBtn, { borderColor: subjectColor }]}
          >
            <Text style={[styles.practiceBtnText, { color: subjectColor }]}>Practice</Text>
          </TouchableOpacity>
          <Icon
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color="#9CA3AF"
          />
        </View>
      </TouchableOpacity>

      {/* Topic rows */}
      {expanded && (
        <View style={styles.topicsContainer}>
          {topics.map(([topicName, questions]) => (
            <View key={topicName} style={styles.topicRow}>
              <View style={styles.topicLeft}>
                <Icon name="ellipse" size={7} color={subjectColor} style={{ marginTop: 2 }} />
                <Text style={styles.topicName} numberOfLines={2}>{topicName}</Text>
              </View>
              <View style={styles.topicRight}>
                <Text style={[styles.topicCount, { color: subjectColor }]}>
                  {questions.length} wrong
                </Text>
                <TouchableOpacity
                  onPress={() => onPracticeTopic(topicName, questions)}
                  style={[styles.practiceBtnSmall, { borderColor: subjectColor }]}
                >
                  <Text style={[styles.practiceBtnSmallText, { color: subjectColor }]}>Practice</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// ── Main Screen ──────────────────────────────────────────────────────────────
export default function ErrorBookScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { setSavedTestData } = useContext(TestContext);

  const [loading, setLoading] = useState(true);
  const [errorBook, setErrorBook] = useState({});
  const [activeSubject, setActiveSubject] = useState('Physics');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      (async () => {
        // One-time cleanup: remove unanswered questions from error book
        const cleaned = await AsyncStorage.getItem('errorBookCleaned_v2');
        if (!cleaned) {
          await rebuildErrorBook();
          await AsyncStorage.setItem('errorBookCleaned_v2', '1');
        }
        const book = await buildErrorBook();
        if (active) {
          setErrorBook(book);
          setLoading(false);
        }
      })();
      return () => { active = false; };
    }, [])
  );

  const totalErrors = SUBJECTS.reduce((sum, s) => {
    const chapters = errorBook[s] || {};
    return sum + Object.values(chapters).reduce((cs, topics) =>
      cs + Object.values(topics).reduce((ts, qs) => ts + qs.length, 0), 0);
  }, 0);

  const subjectChapters = errorBook[activeSubject] || {};
  const subjectTotal = Object.values(subjectChapters).reduce((s, topics) =>
    s + Object.values(topics).reduce((t, qs) => t + qs.length, 0), 0);

  const startPractice = (questions, label) => {
    if (!questions.length) return;
    setSavedTestData({
      mode: 'reattempt',
      questions,
      testName: 'error-practice',
      label,
    });
    navigation.navigate('TestScreen');
  };

  const handlePracticeChapter = (chapterName, topicMap) => {
    const allQs = Object.values(topicMap).flat();
    startPractice(allQs, `${chapterName} — Error Practice`);
  };

  const handlePracticeTopic = (topicName, questions) => {
    startPractice(questions, `${topicName} — Error Practice`);
  };

  const color = SUBJECT_COLORS[activeSubject];
  const bgColor = SUBJECT_BG[activeSubject];
  const badgeColor = SUBJECT_BADGE[activeSubject];

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={22} color="#1E3A8A" />
        </TouchableOpacity>
        <Icon name="alert-circle" size={26} color="#EF4444" />
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Error Book</Text>
          <Text style={styles.headerSub}>
            {totalErrors > 0 ? `${totalErrors} questions to review` : 'All caught up!'}
          </Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Loading errors…</Text>
        </View>
      ) : totalErrors === 0 ? (
        <View style={styles.center}>
          <Icon name="checkmark-circle" size={72} color="#34D399" />
          <Text style={styles.emptyTitle}>No Errors Found!</Text>
          <Text style={styles.emptyDesc}>
            Complete some tests to track your wrong answers here.
          </Text>
          <TouchableOpacity style={styles.goHomeBtn} onPress={() => navigation.navigate('Home')}>
            <Text style={styles.goHomeBtnText}>Go to Home</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* Subject Tabs */}
          <View style={styles.tabRow}>
            {SUBJECTS.map(sub => {
              const subChapters = errorBook[sub] || {};
              const count = Object.values(subChapters).reduce((s, topics) =>
                s + Object.values(topics).reduce((t, qs) => t + qs.length, 0), 0);
              const isActive = sub === activeSubject;
              const tabColor = SUBJECT_COLORS[sub];
              const tabBadgeColor = SUBJECT_BADGE[sub];
              return (
                <TouchableOpacity
                  key={sub}
                  style={[
                    styles.tab,
                    isActive && { borderBottomColor: tabColor, borderBottomWidth: 3 },
                  ]}
                  onPress={() => setActiveSubject(sub)}
                >
                  <Text style={[styles.tabLabel, isActive && { color: tabColor, fontFamily: 'Poppins-Bold' }]}>
                    {sub}
                  </Text>
                  {count > 0 && (
                    <View style={[styles.tabBadge, { backgroundColor: isActive ? tabBadgeColor : '#6B7280' }]}>
                      <Text style={styles.tabBadgeText}>{count}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Subject summary */}
          <View style={[styles.summaryBanner, { backgroundColor: bgColor }]}>
            <Icon name="alert-circle" size={18} color={color} />
            <Text style={[styles.summaryText, { color }]}>
              {subjectTotal > 0
                ? `${subjectTotal} wrong question${subjectTotal > 1 ? 's' : ''} across ${Object.keys(subjectChapters).length} chapter${Object.keys(subjectChapters).length > 1 ? 's' : ''}`
                : `No errors in ${activeSubject} — great work!`}
            </Text>
          </View>

          {/* Chapter list */}
          {Object.keys(subjectChapters).length === 0 ? (
            <View style={styles.center}>
              <Icon name="checkmark-circle-outline" size={56} color={color} />
              <Text style={[styles.emptyTitle, { color }]}>No {activeSubject} Errors</Text>
            </View>
          ) : (
            <FlatList
              data={Object.entries(subjectChapters)}
              keyExtractor={([ch]) => ch}
              contentContainerStyle={[styles.listContent, { paddingBottom: TAB_BAR_HEIGHT + insets.bottom }]}
              renderItem={({ item: [chapterName, topicMap] }) => (
                <ChapterRow
                  chapterName={chapterName}
                  topicMap={topicMap}
                  subjectColor={color}
                  badgeColor={badgeColor}
                  onPracticeChapter={handlePracticeChapter}
                  onPracticeTopic={handlePracticeTopic}
                />
              )}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F1F8FF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    gap: 12,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-Bold',
    color: '#1E3A8A',
  },
  headerSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    marginTop: 12,
    color: '#6B7280',
    fontSize: 14,
  },
  emptyTitle: {
    fontSize: 22,
    fontFamily: 'Poppins-Bold',
    color: '#1E3A8A',
    marginTop: 16,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
  goHomeBtn: {
    marginTop: 24,
    backgroundColor: '#2563EB',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 25,
  },
  goHomeBtnText: {
    color: '#fff',
    fontFamily: 'Poppins-Bold',
    fontSize: 15,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 6,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontFamily: 'Poppins-Medium',
  },
  tabBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  tabBadgeText: {
    fontSize: 11,
    fontFamily: 'Poppins-Bold',
    color: '#fff',
  },
  summaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 12,
    marginBottom: 4,
    padding: 12,
    borderRadius: 10,
  },
  summaryText: {
    fontSize: 13,
    fontFamily: 'Poppins-SemiBold',
    flex: 1,
  },
  listContent: {
    padding: 12,
  },
  chapterCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  chapterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 8,
  },
  chapterLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chapterDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  chapterName: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Poppins-SemiBold',
    color: '#1F2937',
  },
  chapterRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countBadgeText: {
    fontSize: 12,
    fontFamily: 'Poppins-Bold',
    color: '#fff',
  },
  practiceBtn: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  practiceBtnText: {
    fontSize: 12,
    fontFamily: 'Poppins-Bold',
  },
  topicsContainer: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingHorizontal: 14,
    paddingBottom: 10,
    paddingTop: 6,
    gap: 0,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F9FAFB',
  },
  topicLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 4,
  },
  topicName: {
    flex: 1,
    fontSize: 13,
    color: '#374151',
  },
  topicRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topicCount: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
  },
  practiceBtnSmall: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  practiceBtnSmallText: {
    fontSize: 11,
    fontFamily: 'Poppins-Bold',
  },
});
