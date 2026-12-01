import React, { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, FlatList,
  StyleSheet, StatusBar, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestQuestion from '../components/fulltest/TestQuestion';
import { updateReattemptAnswers } from '../utils/api';
import TermExplanationModal from '../components/Practice/TermExplanationModal';
import { useAiDictionaryTerms } from '../components/Practice/useAiDictionaryTerms';
import { useQuestionTranslation } from '../components/Practice/useQuestionTranslation';
import PremiumModal from '../components/PremiumModal';
import { useSubscription } from '../contexts/SubscriptionContext';

const PRIMARY = '#693f86';

export default function TestSeriesReattemptScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { testId, testName, wrongQuestions = [] } = route.params;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState({});  // answers chosen during this reattempt
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const navRef = useRef(null);

  const total = wrongQuestions.length;
  const answered = Object.keys(userAnswers).length;
  const currentQ = wrongQuestions[currentIndex];

  const { language, setLanguage, translation, loading: translationLoading } =
    useQuestionTranslation(currentQ?.id, "test-series", wrongQuestions.map((q) => q.id));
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

  const handleAnswer = (qId, letter) => {
    setUserAnswers(prev => ({ ...prev, [qId]: letter }));
  };

  const goTo = (idx) => {
    setCurrentIndex(idx);
    navRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.5 });
  };

  const handleSubmit = () => {
    if (answered < total) {
      Alert.alert(
        'Unanswered Questions',
        `You have answered ${answered} of ${total} questions. Submit anyway?`,
        [
          { text: 'Review', style: 'cancel' },
          { text: 'Submit', onPress: submitReattempt },
        ],
      );
    } else {
      submitReattempt();
    }
  };

  const submitReattempt = async () => {
    setSaving(true);
    try {
      await updateReattemptAnswers(testId, userAnswers);
      // Also update AsyncStorage so fallback stays in sync
      try {
        const raw = await AsyncStorage.getItem(`ts_result_${testId}`);
        if (raw) {
          const record = JSON.parse(raw);
          record.userAnswers = { ...record.userAnswers, ...userAnswers };
          await AsyncStorage.setItem(`ts_result_${testId}`, JSON.stringify(record));
        }
      } catch { /* ignore */ }
    } catch (err) {
      console.error('Failed to save reattempt:', err);
    } finally {
      setSaving(false);
      setSubmitted(true);
    }
  };

  // ── Results screen ───────────────────────────────────────────────────────
  if (submitted) {
    const correct = wrongQuestions.filter(q => userAnswers[q.id] === q.correctOption).length;
    const wrong = wrongQuestions.filter(q => userAnswers[q.id] && userAnswers[q.id] !== q.correctOption).length;
    const skipped = total - answered;
    const cleared = correct; // questions removed from error book

    return (
      <View style={[st.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <View style={st.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={st.backBtn}>
            <Icon name="arrow-back" size={22} color="#111827" />
          </TouchableOpacity>
          <Text style={st.headerTitle}>Reattempt Results</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 20 }}>
          {/* Banner */}
          <View style={[st.resultCard, { borderTopColor: correct > 0 ? '#16A34A' : '#DC2626' }]}>
            <Icon
              name={correct === total ? 'trophy-outline' : 'refresh-circle-outline'}
              size={48}
              color={correct === total ? '#F59E0B' : PRIMARY}
            />
            <Text style={st.resultTitle}>
              {correct === total ? 'Perfect! All cleared!' : `${cleared} question${cleared !== 1 ? 's' : ''} cleared`}
            </Text>
            <Text style={st.resultSub}>
              {cleared > 0
                ? `${cleared} question${cleared !== 1 ? 's' : ''} removed from Error Book`
                : 'Keep practicing — none cleared this time'}
            </Text>
          </View>

          {/* Stats */}
          <View style={st.statsRow}>
            <StatPill icon="checkmark-circle" color="#16A34A" label="Correct" value={correct} />
            <StatPill icon="close-circle"     color="#DC2626" label="Wrong"   value={wrong} />
            <StatPill icon="remove-circle"    color="#9CA3AF" label="Skipped" value={skipped} />
          </View>

          {/* Per-question summary */}
          <Text style={st.summaryLabel}>Question Summary</Text>
          {wrongQuestions.map((q, i) => {
            const ans = userAnswers[q.id];
            const isCorrect = ans === q.correctOption;
            const isWrong = ans && !isCorrect;
            const color = isCorrect ? '#16A34A' : isWrong ? '#DC2626' : '#9CA3AF';
            const icon = isCorrect ? 'checkmark-circle' : isWrong ? 'close-circle' : 'remove-circle';
            return (
              <View key={q.id} style={st.summaryRow}>
                <View style={[st.summaryNum, { backgroundColor: color + '20' }]}>
                  <Text style={[st.summaryNumText, { color }]}>Q{i + 1}</Text>
                </View>
                <Icon name={icon} size={18} color={color} />
                <Text style={[st.summaryStatus, { color }]}>
                  {isCorrect ? 'Cleared ✓' : isWrong ? `Wrong (you: ${ans}, correct: ${q.correctOption})` : 'Skipped'}
                </Text>
              </View>
            );
          })}

          <TouchableOpacity style={st.doneBtn} onPress={() => navigation.goBack()}>
            <Text style={st.doneBtnText}>Back to Error Book</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ── Reattempt test UI ────────────────────────────────────────────────────
  const dotColor = (q) => {
    const ans = userAnswers[q.id];
    if (!ans) return '#9CA3AF';
    return ans === q.correctOption ? '#16A34A' : '#DC2626';
  };

  return (
    <View style={[st.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Header */}
      <View style={st.header}>
        <TouchableOpacity
          onPress={() => Alert.alert('Exit Reattempt', 'Your progress will be lost.', [
            { text: 'Stay', style: 'cancel' },
            { text: 'Exit', style: 'destructive', onPress: () => navigation.goBack() },
          ])}
          style={st.backBtn}
        >
          <Icon name="arrow-back" size={22} color="#111827" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={st.headerTitle} numberOfLines={1}>{testName}</Text>
          <Text style={st.headerSub}>Error Book Reattempt · {answered}/{total} answered</Text>
        </View>
        <TouchableOpacity
          style={[st.submitBtn, saving && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={saving}
        >
          <Text style={st.submitBtnText}>{saving ? 'Saving…' : 'Submit'}</Text>
        </TouchableOpacity>
      </View>

      {/* Question navigation strip */}
      <View style={st.strip}>
        <FlatList
          ref={navRef}
          horizontal
          data={wrongQuestions}
          keyExtractor={(q, i) => String(q.id ?? i)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8 }}
          onScrollToIndexFailed={() => {}}
          renderItem={({ item: q, index }) => {
            const color = dotColor(q);
            const active = index === currentIndex;
            return (
              <TouchableOpacity
                onPress={() => goTo(index)}
                style={[st.dot, { backgroundColor: active ? color : color + '22', borderColor: color }]}
              >
                <Text style={[st.dotText, { color: active ? '#fff' : color }]}>{index + 1}</Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Question */}
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
        showsVerticalScrollIndicator={false}
      >
        <TestQuestion
          sourceType="test-series"
          key={currentQ.id}
          question={currentQ}
          userAnswers={userAnswers}
          handleAnswer={handleAnswer}
          currentIndex={currentIndex}
          filteredQuestions={wrongQuestions}
          viewAnswersMode={false}
          terms={aiTerms}
          onTermPress={handleTermPress}
          language={language}
          onToggleLanguage={() => setLanguage((l) => (l === "en" ? "hi" : "en"))}
          translation={translation}
          translationLoading={translationLoading}
        />
      </ScrollView>

      <TermExplanationModal
        visible={!!selectedTerm}
        term={selectedTerm}
        explanation={explanation}
        loading={loadingExplanation}
        onClose={closeTerm}
      />

      <PremiumModal visible={showTermPremiumModal} onClose={() => setShowTermPremiumModal(false)} />

      {/* Prev / Next footer */}
      <View style={[st.footer, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          onPress={() => goTo(currentIndex - 1)}
          disabled={currentIndex === 0}
          style={[st.navBtn, currentIndex === 0 && st.navBtnDisabled]}
        >
          <Icon name="chevron-back" size={18} color={currentIndex === 0 ? '#D1D5DB' : PRIMARY} />
          <Text style={[st.navBtnText, currentIndex === 0 && { color: '#D1D5DB' }]}>Prev</Text>
        </TouchableOpacity>

        <Text style={st.counter}>{currentIndex + 1} / {total}</Text>

        <TouchableOpacity
          onPress={() => currentIndex < total - 1 ? goTo(currentIndex + 1) : handleSubmit()}
          style={st.navBtn}
        >
          <Text style={st.navBtnText}>{currentIndex < total - 1 ? 'Next' : 'Submit'}</Text>
          <Icon name={currentIndex < total - 1 ? 'chevron-forward' : 'checkmark-circle-outline'} size={18} color={PRIMARY} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function StatPill({ icon, color, label, value }) {
  return (
    <View style={st.pill}>
      <Icon name={icon} size={20} color={color} />
      <Text style={[st.pillValue, { color }]}>{value}</Text>
      <Text style={st.pillLabel}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F5F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 12, gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6', elevation: 2,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontFamily: 'Poppins-Bold', color: '#111827' },
  headerSub:   { fontSize: 11, color: '#6B7280', marginTop: 1 },
  submitBtn: {
    backgroundColor: PRIMARY, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
  },
  submitBtnText: { color: '#fff', fontSize: 13, fontFamily: 'Poppins-Bold' },

  strip: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  dot: {
    minWidth: 34, height: 34, borderRadius: 17, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center', marginRight: 6, paddingHorizontal: 4,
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
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: '#F3F4F6',
  },
  navBtnDisabled: { opacity: 0.4 },
  navBtnText: { fontSize: 14, fontFamily: 'Poppins-SemiBold', color: PRIMARY },
  counter: { fontSize: 13, fontFamily: 'Poppins-Bold', color: '#6B7280' },

  // Results
  resultCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 24,
    alignItems: 'center', marginBottom: 16, borderTopWidth: 4, elevation: 2, gap: 8,
  },
  resultTitle: { fontSize: 20, fontFamily: 'Poppins-Bold', color: '#111827', textAlign: 'center' },
  resultSub:   { fontSize: 13, color: '#6B7280', textAlign: 'center' },

  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  pill: {
    flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12,
    alignItems: 'center', gap: 4, elevation: 1,
  },
  pillValue: { fontSize: 18, fontFamily: 'Poppins-ExtraBold' },
  pillLabel: { fontSize: 10, color: '#6B7280', textAlign: 'center' },

  summaryLabel: {
    fontSize: 12, fontFamily: 'Poppins-Bold', color: '#6B7280',
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10,
  },
  summaryRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1,
  },
  summaryNum: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  summaryNumText: { fontSize: 12, fontFamily: 'Poppins-ExtraBold' },
  summaryStatus: { flex: 1, fontSize: 13, fontFamily: 'Poppins-SemiBold' },

  doneBtn: {
    backgroundColor: PRIMARY, borderRadius: 12, padding: 14,
    alignItems: 'center', marginTop: 16,
  },
  doneBtnText: { color: '#fff', fontSize: 15, fontFamily: 'Poppins-Bold' },
});
