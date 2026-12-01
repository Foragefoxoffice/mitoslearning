import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  FlatList,
  ActivityIndicator,
  Modal,
  Alert,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { Dropdown } from 'react-native-element-dropdown';
import { useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import TestHeader from '../components/fulltest/TestHeader';
import TestQuestion from '../components/fulltest/TestQuestion';
import TestNavigation from '../components/fulltest/TestNavigation';
import TestTimer from '../components/fulltest/TestTimer';
import TestResults from '../components/fulltest/TestResults';

import { fetchTestSeriesPlay, saveTestResult, checkTsFavoriteStatus, addFavoriteTsQuestion, removeFavoriteTsQuestion, reportWrongQuestion } from '../utils/api';
import ReportModal from '../components/fulltest/ReportModal';
import TermExplanationModal from '../components/Practice/TermExplanationModal';
import { useAiDictionaryTerms } from '../components/Practice/useAiDictionaryTerms';
import { useQuestionTranslation } from '../components/Practice/useQuestionTranslation';
import PremiumModal from '../components/PremiumModal';
import { useSubscription } from '../contexts/SubscriptionContext';

const PRIMARY = '#693f86';

export default function TestSeriesTestScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { testId, testName, packageTitle } = route.params;

  const bottomSpacing = insets.bottom > 0 ? insets.bottom + 5 : 25;

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState([]);
  const [testDuration, setTestDuration] = useState(0);
  // Solution video for the result screen: from the test list's params, or
  // from the play API (newer backend) when opened from elsewhere.
  const [solutionVideoUrl, setSolutionVideoUrl] = useState(route.params?.videoUrl || null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [subjects, setSubjects] = useState([]);
  const [activeSubject, setActiveSubject] = useState(null);

  const [userAnswers, setUserAnswers] = useState({});
  const [visited, setVisited] = useState({});
  const [marked, setMarked] = useState({});

  const [showNavigationModal, setShowNavigationModal] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [viewAnswersMode, setViewAnswersMode] = useState(false);

  const [userId, setUserId] = useState(null);
  const [favoriteQuestions, setFavoriteQuestions] = useState({});
  const [showReportModal, setShowReportModal] = useState(false);

  const [finalResults, setFinalResults] = useState({
    resultsBySubject: {},
    resultsByChapter: {},
    resultsByType: {},
  });

  const [timeLeft, setTimeLeft] = useState(0);
  const timerRef = useRef(null);
  const scrollViewRef = useRef(null);
  const questionStartTimeRef = useRef(Date.now());
  const subjectTimingRef = useRef({});

  /* --------------------------- BACK GUARD --------------------------- */
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (viewAnswersMode || showResults) return;
      e.preventDefault();
      Alert.alert(
        'Leave Test?',
        'Your progress will be lost. Are you sure?',
        [
          { text: 'Stay', style: 'cancel' },
          { text: 'Leave', style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
        ],
      );
    });
    return unsubscribe;
  }, [navigation, viewAnswersMode, showResults]);

  /* --------------------------- LOAD QUESTIONS --------------------------- */
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);

        const uid = await AsyncStorage.getItem("userId");
        if (uid) setUserId(uid);

        if (uid) {
          try {
            const fav = await checkTsFavoriteStatus(uid);
            const favMap = {};
            if (Array.isArray(fav)) {
              fav.forEach(f => { favMap[f.questionId] = true; });
            }
            setFavoriteQuestions(favMap);
          } catch (favErr) {
            console.log('⚠ Favorite load failed:', favErr?.response?.data);
          }
        }

        const data = await fetchTestSeriesPlay(testId);
        const { duration, questions: rawQs } = data;
        if (data?.videoUrl) setSolutionVideoUrl(data.videoUrl);

        const formatted = rawQs.map((q, idx) => {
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
            videoUrl: q.videoUrl ?? null,
            rawSubject: rawSub,
            subject: cleanSub,
            subjectId: q.subjectId ?? q.subject?.id ?? null,
            chapterId: q.chapterId ?? q.chapter?.id ?? null,
            chapter: q.chapter?.name ?? 'Unknown Chapter',
            topicId: q.topicId ?? q.topic?.id ?? null,
            topic: q.topic?.name ?? 'Unknown Topic',
            typeId: q.questionTypeId ?? q.questionType?.id ?? null,
            type: q.questionType?.name ?? 'General',
          };
        });

        setQuestions(formatted);
        setTestDuration(duration * 60);
        setTimeLeft(duration * 60);

        const subjectList = [...new Set(formatted.map(q => q.subject))].sort((a, b) => {
          const order = ['Physics', 'Chemistry', 'Biology'];
          const ia = order.indexOf(a), ib = order.indexOf(b);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return a.localeCompare(b);
        });
        setSubjects(subjectList);
        setActiveSubject(null);

        if (formatted.length > 0) {
          setVisited({ [formatted[0].id]: true });
        }
        questionStartTimeRef.current = Date.now();
        subjectTimingRef.current = {};
      } catch (err) {
        console.error('Failed to load test series test:', err);
        Alert.alert('Error', 'Failed to load test. Please try again.');
        navigation.goBack();
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [testId]);

  /* --------------------------- FILTER --------------------------- */
  const filteredQuestions = React.useMemo(() => {
    return !activeSubject
      ? questions
      : questions.filter(q => q.subject === activeSubject);
  }, [questions, activeSubject]);

  const current = filteredQuestions[currentIndex];

  const { language, setLanguage, translation, loading: translationLoading } =
    useQuestionTranslation(current?.id, "test-series", questions.map((q) => q.id));
  // Hindi keywords only while the Hindi text is actually shown (as Practice).
  const { terms: aiTerms, selectedTerm, explanation, loadingExplanation, openTerm, closeTerm } =
    useAiDictionaryTerms(current?.id, "test-series", language === "hi" && translation ? "hi" : "en");
  const { isPremium } = useSubscription();
  const [showTermPremiumModal, setShowTermPremiumModal] = useState(false);
  const handleTermPress = (term) => {
    if (!isPremium) {
      setShowTermPremiumModal(true);
      return;
    }
    openTerm(term);
  };

  /* --------------------------- TIMER --------------------------- */
  useEffect(() => {
    // Always clear any existing timer before starting a new one
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (!filteredQuestions.length || showResults || viewAnswersMode) return;

    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          handleFinish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [filteredQuestions, showResults, viewAnswersMode]);

  useEffect(() => {
    if (viewAnswersMode && timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [viewAnswersMode]);

  const formatTime = s =>
    `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  /* --------------------------- ANSWERS --------------------------- */
  const handleAnswer = (qid, optionLabel) => {
    setUserAnswers(prev => ({ ...prev, [qid]: optionLabel }));
    setVisited(prev => ({ ...prev, [qid]: true }));
  };

  const toggleFavorite = async (questionId) => {
    if (!userId) return;
    try {
      const isFav = favoriteQuestions[questionId];
      // Optimistic update
      setFavoriteQuestions(prev => ({ ...prev, [questionId]: !isFav }));
      if (isFav) {
         await removeFavoriteTsQuestion(userId, questionId);
      } else {
         await addFavoriteTsQuestion(userId, questionId);
      }
    } catch (err) {
      // Revert on error
      setFavoriteQuestions(prev => ({ ...prev, [questionId]: !prev[questionId] }));
      console.log("Error toggling favorite:", err);
    }
  };

  const handleReportSubmit = async (data) => {
    try {
      const combinedReason = data.reasons.join(", ") + (data.message ? " | " + data.message : "");
      await reportWrongQuestion(data.questionId, combinedReason, "test-series");
      Alert.alert("Reported", "Thank you for your feedback!");
    } catch (err) {
      Alert.alert("Error", "Failed to submit report. Try again.");
    } finally {
      setShowReportModal(false);
    }
  };

  /* --------------------------- NAVIGATION --------------------------- */
  const handleNext = () => {
    recordCurrentQuestionTime();
    if (currentIndex < filteredQuestions.length - 1) {
      const next = currentIndex + 1;
      setCurrentIndex(next);
      setVisited(prev => ({ ...prev, [filteredQuestions[next].id]: true }));
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    if (activeSubject && subjects.length > 0) {
      const curSubIdx = subjects.indexOf(activeSubject);
      if (curSubIdx === subjects.length - 1) {
        Alert.alert(
          'Subject Complete',
          "You've completed all questions in this subject. Switch to All Subjects view?",
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Yes', onPress: () => { setActiveSubject(null); setCurrentIndex(0); questionStartTimeRef.current = Date.now(); } },
          ],
        );
        return;
      }
      if (curSubIdx !== -1) {
        const nextSubject = subjects[curSubIdx + 1];
        Alert.alert(
          'Next Subject',
          `Do you want to move to ${nextSubject}?`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Yes', onPress: () => { setActiveSubject(nextSubject); setCurrentIndex(0); questionStartTimeRef.current = Date.now(); } },
          ],
        );
      }
    }
  };

  const handlePrevious = () => {
    recordCurrentQuestionTime();
    if (currentIndex > 0) {
      const prev = currentIndex - 1;
      setCurrentIndex(prev);
      setVisited(p => ({ ...p, [filteredQuestions[prev].id]: true }));
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const handleJumpTo = index => {
    recordCurrentQuestionTime();
    if (index >= 0 && index < filteredQuestions.length) {
      setCurrentIndex(index);
      setVisited(p => ({ ...p, [filteredQuestions[index].id]: true }));
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
    setShowNavigationModal(false);
  };

  const toggleMark = qid => {
    setMarked(prev => ({ ...prev, [qid]: !prev[qid] }));
    setVisited(prev => ({ ...prev, [qid]: true }));
  };

  const hasNextSubject = () => {
    if (!activeSubject || subjects.length === 0) return false;
    return true;
  };

  const recordCurrentQuestionTime = () => {
    const q = filteredQuestions[currentIndex];
    if (!q?.subjectId) return;
    const elapsed = Math.round((Date.now() - questionStartTimeRef.current) / 1000);
    subjectTimingRef.current[q.subjectId] = (subjectTimingRef.current[q.subjectId] || 0) + elapsed;
    questionStartTimeRef.current = Date.now();
  };

  const formatSeconds = (s) => {
    if (!s || s < 60) return '< 1m';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    if (m >= 60) {
      const h = Math.floor(m / 60);
      const mins = m % 60;
      return mins > 0 ? `${h}h ${mins}m` : `${h}h`;
    }
    return sec > 0 ? `${m}m ${sec}s` : `${m}m`;
  };

  /* --------------------------- FINISH TEST --------------------------- */
  const handleFinish = async () => {
    try {
      clearInterval(timerRef.current);
      if (!filteredQuestions.length) return;

      const calculateScore = () =>
        filteredQuestions.reduce(
          (acc, q) =>
            acc + (userAnswers[q.id]
              ? userAnswers[q.id] === q.correctOption ? 4 : -1
              : 0),
          0,
        );

      const calculateCorrect = () =>
        filteredQuestions.filter(q => userAnswers[q.id] === q.correctOption).length;

      const calculateWrong = () =>
        filteredQuestions.filter(
          q => userAnswers[q.id] && userAnswers[q.id] !== q.correctOption,
        ).length;

      const calculateAccuracy = () => {
        const attempted = Object.keys(userAnswers).length;
        const correct = calculateCorrect();
        return attempted === 0 ? 0 : Math.round((correct / attempted) * 100);
      };

      const resultsBySubject = {};
      const resultsByChapter = {};
      const resultsByType = {};

      Object.entries(userAnswers).forEach(([qid, ans]) => {
        const q = filteredQuestions.find(item => String(item.id) === String(qid));
        if (!q) return;

        // By Subject
        const sKey = q.subjectId;
        if (sKey) {
          if (!resultsBySubject[sKey]) {
            resultsBySubject[sKey] = { subjectName: q.rawSubject, attempted: 0, correct: 0, wrong: 0 };
          }
          resultsBySubject[sKey].attempted++;
          if (ans === q.correctOption) resultsBySubject[sKey].correct++;
          else resultsBySubject[sKey].wrong++;
        }

        // By Chapter
        const cKey = q.chapterId;
        if (cKey) {
          if (!resultsByChapter[cKey]) {
            resultsByChapter[cKey] = { chapterName: q.chapter, subjectId: q.subjectId, subject: q.rawSubject, attempted: 0, correct: 0, wrong: 0 };
          }
          resultsByChapter[cKey].attempted++;
          if (ans === q.correctOption) resultsByChapter[cKey].correct++;
          else resultsByChapter[cKey].wrong++;
        }

        // By Type
        const tKey = q.typeId;
        const subjectName = q.rawSubject || 'Unknown Subject';
        if (tKey) {
          if (!resultsByType[tKey]) {
            resultsByType[tKey] = { typeId: tKey, typeName: q.type || 'Unknown Type', attempted: 0, correct: 0, wrong: 0, subjects: {} };
          }
          if (!resultsByType[tKey].subjects[subjectName]) {
            resultsByType[tKey].subjects[subjectName] = { subjectId: q.subjectId, attempted: 0, correct: 0, wrong: 0 };
          }
          resultsByType[tKey].attempted++;
          resultsByType[tKey].subjects[subjectName].attempted++;
          if (ans === q.correctOption) {
            resultsByType[tKey].correct++;
            resultsByType[tKey].subjects[subjectName].correct++;
          } else {
            resultsByType[tKey].wrong++;
            resultsByType[tKey].subjects[subjectName].wrong++;
          }
        }
      });

      // Merge subject timing into resultsBySubject
      recordCurrentQuestionTime();
      Object.entries(subjectTimingRef.current).forEach(([sid, secs]) => {
        const sidNum = Number(sid);
        if (resultsBySubject[sidNum]) {
          resultsBySubject[sidNum].timeSpent = secs;
        } else {
          const q = filteredQuestions.find(item => item.subjectId === sidNum);
          if (q) {
            resultsBySubject[sidNum] = { subjectName: q.rawSubject, attempted: 0, correct: 0, wrong: 0, timeSpent: secs };
          }
        }
      });

      // Save to AsyncStorage
      const score = calculateScore();
      const totalMarks = filteredQuestions.length * 4;
      const correct = calculateCorrect();
      const wrong = calculateWrong();
      const unanswered = filteredQuestions.length - Object.keys(userAnswers).length;
      const accuracy = calculateAccuracy();
      const timeTaken = formatTime(testDuration - timeLeft);

      // myTests summary (no questions/userAnswers to keep size small)
      const testRecord = {
        id: Date.now(),
        testId,
        packageTitle: packageTitle || '',
        date: new Date().toISOString(),
        testName: `[Test Series] ${testName}`,
        score,
        totalMarks,
        correct,
        wrong,
        unanswered,
        accuracy,
        timeTaken,
        resultsBySubject,
        resultsByType,
      };

      try {
        let tests = [];
        try {
          const existing = await AsyncStorage.getItem('myTests');
          tests = existing ? JSON.parse(existing) : [];
        } catch {
          // Existing data too large (old records had full question arrays) — clear and start fresh
          await AsyncStorage.removeItem('myTests').catch(() => {});
        }
        tests.unshift(testRecord);
        await AsyncStorage.setItem('myTests', JSON.stringify(tests.slice(0, 20)));
      } catch (storageErr) {
        console.error('Failed to save test history:', storageErr);
      }

      // Save per-test result in its own key (includes questions+answers for Error Book / View Answers)
      const tsRecord = {
        ...testRecord,
        questions: filteredQuestions,
        userAnswers,
      };
      try {
        await AsyncStorage.setItem(`ts_result_${testId}`, JSON.stringify(tsRecord));
      } catch (storageErr) {
        console.error('Failed to save ts result:', storageErr);
      }

      // Save to DB (analytics, error book, view answers accessible from web too)
      try {
        await saveTestResult({
          testId,
          score,
          totalMarks,
          correct,
          wrong,
          unanswered,
          accuracy,
          timeTaken,
          userAnswers,
          resultsBySubject,
          resultsByType,
        });
      } catch (dbErr) {
        console.error('Failed to save result to DB:', dbErr);
      }

      setFinalResults({ resultsBySubject, resultsByChapter, resultsByType });
      setViewAnswersMode(true);
      setShowResults(true);
    } catch (error) {
      console.error('Finish error:', error);
      Alert.alert('Error', 'Failed to submit test.');
    }
  };

  /* --------------------------- LOADING / EMPTY --------------------------- */
  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={PRIMARY} />
        <Text style={{ color: '#6B7280', marginTop: 12 }}>Loading test...</Text>
      </SafeAreaView>
    );
  }

  if (!filteredQuestions.length) {
    return (
      <SafeAreaView style={styles.center}>
        <Icon name="document-text-outline" size={56} color="#D1D5DB" />
        <Text style={{ color: '#374151', fontSize: 16, marginTop: 16, fontFamily: 'Poppins-Bold' }}>
          No questions found
        </Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 12 }}>
          <Text style={{ color: PRIMARY }}>← Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  /* --------------------------- RESULTS --------------------------- */
  if (showResults) {
    return (
      <View style={{ flex: 1 }}>
        <TestResults
          calculateScore={() =>
            filteredQuestions.reduce(
              (acc, q) =>
                acc + (userAnswers[q.id]
                  ? userAnswers[q.id] === q.correctOption ? 4 : -1
                  : 0),
              0,
            )
          }
          totalMarks={filteredQuestions.length * 4}
          totalTime={testDuration}
          timeLeft={timeLeft}
          formatTime={formatTime}
          userAnswers={userAnswers}
          questions={filteredQuestions}
          calculateCorrectAnswers={() =>
            filteredQuestions.filter(q => userAnswers[q.id] === q.correctOption).length
          }
          calculateWrongAnswers={() =>
            filteredQuestions.filter(
              q => userAnswers[q.id] && userAnswers[q.id] !== q.correctOption,
            ).length
          }
          calculateAccuracy={() => {
            const attempted = Object.keys(userAnswers).length;
            const correct = filteredQuestions.filter(q => userAnswers[q.id] === q.correctOption).length;
            return attempted === 0 ? 0 : Math.round((correct / attempted) * 100);
          }}
          resultsBySubject={finalResults.resultsBySubject}
          resultsByType={finalResults.resultsByType}
          resultsByChapter={finalResults.resultsByChapter || {}}
          isTestSeries={true}
          testId={testId}
          testName={testName}
          solutionVideoUrl={solutionVideoUrl}
          onShowAnswers={() => {
            setShowResults(false);
            setViewAnswersMode(true);
            setCurrentIndex(0);
          }}
          onGoBack={() => navigation.goBack()}
        />
      </View>
    );
  }

  /* --------------------------- MAIN TEST SCREEN --------------------------- */
  return (
    <View style={styles.container}>
      <TestHeader
        title={current?.rawSubject || testName}
        subtitle={current?.chapter || packageTitle}
        questions={filteredQuestions}
        currentIndex={currentIndex}
        onJump={handleJumpTo}
        userAnswers={userAnswers}
        marked={marked}
        visited={visited}
        onFinish={() => !viewAnswersMode && setShowFinishConfirm(true)}
        onOpenPopup={() => setShowNavigationModal(true)}
        onBack={() => navigation.goBack()}
        viewAnswersMode={viewAnswersMode}
        showResults={() => setShowResults(true)}
      />

      <View style={styles.actionRow}>
        <View style={styles.dropdownContainer}>
          <Dropdown
            style={styles.dropdown}
            containerStyle={styles.dropdownContainerBox}
            placeholderStyle={styles.placeholderStyle}
            selectedTextStyle={styles.selectedTextStyle}
            itemTextStyle={styles.itemTextStyle}
            data={[
              { label: 'All Subjects', value: null },
              ...subjects.map(s => ({ label: s, value: s })),
            ]}
            labelField="label"
            valueField="value"
            value={activeSubject}
            placeholder="All Subjects"
            onChange={item => {
              recordCurrentQuestionTime();
              setActiveSubject(item.value);
              setCurrentIndex(0);
              questionStartTimeRef.current = Date.now();
            }}
          />
        </View>

        <View style={styles.timerContainer}>
          <TestTimer
            totalTime={testDuration}
            timeLeft={timeLeft}
            formatTime={formatTime}
          />
        </View>
      </View>

      <ScrollView ref={scrollViewRef} contentContainerStyle={styles.content}>
        <TestQuestion
          sourceType="test-series"
          question={current}
          userAnswers={userAnswers}
          handleAnswer={handleAnswer}
          currentIndex={currentIndex}
          filteredQuestions={filteredQuestions}
          viewAnswersMode={viewAnswersMode}
          isFavorite={current ? !!favoriteQuestions[current.id] : false}
          onToggleFavorite={() => current && toggleFavorite(current.id)}
          onReport={() => current && setShowReportModal(true)}
          terms={aiTerms}
          onTermPress={handleTermPress}
          language={language}
          onToggleLanguage={() => setLanguage((l) => (l === "en" ? "hi" : "en"))}
          translation={translation}
          translationLoading={translationLoading}
        />
      </ScrollView>

      <View style={[styles.nav_con, styles.nav_con_bg, { paddingBottom: bottomSpacing }]}>
        <View style={styles.nav_con_bar}>
          <TestNavigation
            currentQuestionIndex={currentIndex}
            filteredQuestions={filteredQuestions}
            handlePrevious={handlePrevious}
            handleNext={handleNext}
            toggleMarkAsReview={toggleMark}
            markedQuestions={marked}
            question={current}
            viewAnswersMode={viewAnswersMode}
            hasNextSubject={hasNextSubject()}
            onFinish={() => !viewAnswersMode && setShowFinishConfirm(true)}
            isFinish={!activeSubject && currentIndex === filteredQuestions.length - 1}
          />
        </View>
      </View>

      {/* Question Palette Modal */}
      <Modal visible={showNavigationModal} transparent animationType="fade">
        <View style={[styles.modalOverlay, { paddingHorizontal: 12, height: '60%' }]}>
          <View style={[styles.modalBox, { alignItems: 'center' }]}>
            <Text style={styles.modalTitle}>Navigate to Question</Text>

            <View style={styles.legendContainer}>
              {viewAnswersMode ? (
                <>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendCircle, { backgroundColor: '#22C55E' }]} />
                    <Text style={styles.legendText}>Correct</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendCircle, { backgroundColor: '#EF4444' }]} />
                    <Text style={styles.legendText}>Wrong</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendCircle, { backgroundColor: '#eceaeaff' }]} />
                    <Text style={styles.legendText}>Unanswered</Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendCircle, { backgroundColor: '#FBBF24' }]} />
                    <Text style={styles.legendText}>Current</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendCircle, { backgroundColor: '#35095e' }]} />
                    <Text style={styles.legendText}>Answered</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendCircle, { backgroundColor: '#EF4444' }]} />
                    <Text style={styles.legendText}>Unanswered</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendCircle, { backgroundColor: '#8e0068' }]} />
                    <Text style={styles.legendText}>Marked</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendCircle, { backgroundColor: '#DBEAFE' }]} />
                    <Text style={styles.legendText}>Not Visited</Text>
                  </View>
                </>
              )}
            </View>

            <FlatList
              data={filteredQuestions}
              keyExtractor={(_, index) => `nav-${index}`}
              numColumns={5}
              showsVerticalScrollIndicator
              style={{ width: '100%', maxHeight: '85%' }}
              contentContainerStyle={{ paddingBottom: 20 }}
              columnWrapperStyle={{ justifyContent: 'space-around', marginBottom: 10 }}
              renderItem={({ item: q, index }) => {
                const userAns = userAnswers[q.id];
                const isCurrent = index === currentIndex;

                let bg = '#DBEAFE';
                if (viewAnswersMode) {
                  if (userAns) bg = userAns === q.correctOption ? '#22C55E' : '#EF4444';
                  else bg = '#eceaeaff';
                } else {
                  if (isCurrent) bg = '#FBBF24';
                  else if (userAns) bg = '#35095e';
                  else if (marked[q.id]) bg = '#8e0068';
                  else if (visited[q.id]) bg = '#EF4444';
                }

                return (
                  <TouchableOpacity
                    style={[styles.navCircle, { backgroundColor: bg }]}
                    onPress={() => handleJumpTo(index)}
                  >
                    <Text style={[styles.navCircleText, { color: bg === '#DBEAFE' || bg === '#eceaeaff' ? 'black' : 'white' }]}>
                      {index + 1}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />

            <View style={{ width: '100%', alignItems: 'center', marginVertical: 12 }}>
              <TouchableOpacity
                onPress={() => setShowNavigationModal(false)}
                style={{ backgroundColor: PRIMARY, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8 }}
              >
                <Text style={{ color: '#fff', fontFamily: 'Poppins-Bold' }}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Submit Confirm Modal */}
      <Modal visible={showFinishConfirm && !viewAnswersMode} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { width: '85%', maxHeight: undefined, padding: 24, paddingBottom: 24 }]}>
            <Text style={{ fontSize: 20, fontFamily: 'Poppins-Bold', textAlign: 'center', marginBottom: 12, color: '#000' }}>
              Submit Test
            </Text>
            <Text style={{ textAlign: 'center', marginBottom: 24, fontSize: 15, color: '#4B5563', lineHeight: 22 }}>
              Are you sure you want to submit the test?
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                onPress={() => setShowFinishConfirm(false)}
                style={{ flex: 1, backgroundColor: '#E5E7EB', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
              >
                <Text style={{ fontFamily: 'Poppins-Bold', color: '#374151', fontSize: 16 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => { setShowFinishConfirm(false); handleFinish(); }}
                style={{ flex: 1, backgroundColor: '#22C55E', paddingVertical: 14, borderRadius: 12, alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontFamily: 'Poppins-Bold', fontSize: 16 }}>Submit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Report Modal */}
      {showReportModal && current && (
        <ReportModal 
           questionId={current.id}
           onClose={() => setShowReportModal(false)}
           onSubmit={handleReportSubmit}
        />
      )}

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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  dropdownContainer: { width: '40%' },
  dropdown: {
    borderWidth: 1, borderColor: '#ccc', borderRadius: 10,
    paddingHorizontal: 12, height: 40, backgroundColor: '#fff',
  },
  dropdownContainerBox: { borderRadius: 10, borderWidth: 1, borderColor: '#ccc' },
  placeholderStyle: { fontSize: 14, color: '#000', fontFamily: 'Poppins-SemiBold' },
  selectedTextStyle: { fontSize: 14, color: '#000', fontFamily: 'Poppins-SemiBold' },
  itemTextStyle: { fontSize: 14, color: '#000' },

  actionRow: {
    width: '100%', flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 12, gap: 8, marginTop: 10,
  },
  timerContainer: {
    width: '60%', flexDirection: 'row', alignItems: 'center',
    justifyContent: 'flex-end', gap: 8,
  },

  content: { padding: 12, paddingBottom: 120 },

  nav_con: { position: 'absolute', bottom: 0, width: '100%' },
  nav_con_bg: { backgroundColor: PRIMARY },
  nav_con_bar: { backgroundColor: PRIMARY },

  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center',
    padding: 20, paddingBottom: 0,
  },
  modalBox: {
    width: '100%', maxHeight: '90%',
    backgroundColor: '#fff', borderRadius: 12,
    padding: 12, paddingBottom: 0,
  },
  modalTitle: { fontSize: 18, fontFamily: 'Poppins-Bold', marginBottom: 12, textAlign: 'center', color: '#000' },

  legendContainer: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center',
    gap: 12, marginBottom: 16, paddingHorizontal: 8,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendCircle: { width: 20, height: 20, borderRadius: 10 },
  legendText: { fontSize: 12, color: '#374151', fontFamily: 'Poppins-SemiBold' },

  navCircle: {
    width: 40, height: 40, borderRadius: 27,
    justifyContent: 'center', alignItems: 'center', margin: 6,
  },
  navCircleText: { fontSize: 16, color: '#fff', fontFamily: 'Poppins-Bold' },
});
