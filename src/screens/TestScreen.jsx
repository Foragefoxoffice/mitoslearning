// ✅ FULL UPDATED TestScreen.js — Dropdown Subject Filter + Raw Subject Everywhere

import React, { useEffect, useState, useRef, useContext } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import { TestContext } from '../contexts/TestContext';
import RunningLoader from '../components/RunningLoader';
// Components
import TestHeader from '../components/fulltest/TestHeader';
import TestQuestion from '../components/fulltest/TestQuestion';
import TestNavigation from '../components/fulltest/TestNavigation';
import TestTimer from '../components/fulltest/TestTimer';
import TestResults from '../components/fulltest/TestResults';
import ReportModal from '../components/fulltest/ReportModal';
import TermExplanationModal from '../components/Practice/TermExplanationModal';
import { useAiDictionaryTerms } from '../components/Practice/useAiDictionaryTerms';
import { useQuestionTranslation } from '../components/Practice/useQuestionTranslation';
import PremiumModal from '../components/PremiumModal';
import { useSubscription } from '../contexts/SubscriptionContext';

// API
import {
  fetchFullTestQuestion,
  fetchFullTestByPortion,
  fetchCustomTestQuestions,
  reportWrongQuestion,
  submitTestResult,
  checkFavoriteStatus,
  addFavoriteQuestion,
  removeFavoriteQuestion,
  removeFromErrorBook,
} from '../utils/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function TestScreen() {
  const navigation = useNavigation();
  const { testData, savedTestData, setSavedTestData } = useContext(TestContext);
  const insets = useSafeAreaInsets();
  const [testNameForSave, setTestNameForSave] = useState(null);

  // Adaptive bottom spacing for navigation bar
  const bottomSpacing = insets.bottom > 0 ? insets.bottom + 5 : 25;

  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [subjects, setSubjects] = useState([]);
  const [activeSubject, setActiveSubject] = useState(null);

  const [userAnswers, setUserAnswers] = useState({});
  const [visited, setVisited] = useState({});
  const [marked, setMarked] = useState({});

  const [showNavigationModal, setShowNavigationModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportQuestionId, setReportQuestionId] = useState(null);
  const [showResults, setShowResults] = useState(false);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [viewAnswersMode, setViewAnswersMode] = useState(false);

  const [favoriteQuestions, setFavoriteQuestions] = useState({});
  const [userId, setUserId] = useState(null);

  const [finalResults, setFinalResults] = useState({
    resultsBySubject: {},
    resultsByChapter: {},
    resultsByType: {},
  });

  const [timeLeft, setTimeLeft] = useState(0);
  const timerRef = useRef(null);
  const [isErrorPractice, setIsErrorPractice] = useState(false);
  const loadedFromSavedRef = useRef(false);
  const scrollViewRef = useRef(null); // ✅ Ref for ScrollView
  const questionStartTimeRef = useRef(Date.now());
  const subjectTimingRef = useRef({});

  // ✅ Load logged-in user ID
  useEffect(() => {
    const loadUser = async () => {
      const uid = await AsyncStorage.getItem('userId');
      setUserId(uid);
    };
    loadUser();
  }, []);

  /* --------------------------- FETCH QUESTIONS --------------------------- */
  // ✅ Software Back Button (Header) - Intercept navigation
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {

      // ✅ Allow free exit after submission, or when there's nothing to lose
      // yet (still loading, or the load never succeeded — e.g. a network
      // error) — nothing has actually started, so no need to confirm.
      if (viewAnswersMode || showResults || loading || loadFailed || questions.length === 0) {
        return;
      }

      e.preventDefault();

      Alert.alert(
        'Leave Page?',
        'Are you sure you want to leave this page?',
        [
          { text: "Stay", style: 'cancel' },
          {
            text: 'Leave',
            style: 'destructive',
            onPress: () => navigation.dispatch(e.data.action),
          },
        ]
      );
    });

    return unsubscribe;
  }, [navigation, viewAnswersMode, showResults, loading, loadFailed, questions.length]);


  useEffect(() => {
    const loadQuestions = async () => {
      try {
        setLoading(true);
        setLoadFailed(false);

        // ── Already loaded from savedTestData on a previous run — skip ──────
        if (loadedFromSavedRef.current) return;

        // ── Replay / View-Answers mode (from My Tests) ──────────────────────
        if (savedTestData?.questions?.length > 0) {
          const {
            questions: savedQs,
            mode,
            userAnswers: savedAnswers,
            testName,
            resultsBySubject,
            resultsByType,
          } = savedTestData;
          setSavedTestData(null); // clear context immediately
          loadedFromSavedRef.current = true;

          setTestNameForSave(testName || 'custom-test');
          setQuestions(savedQs);

          const subjectList = [...new Set(savedQs.map(q => q.subject))].sort((a, b) => {
            const order = ['Physics', 'Chemistry', 'Biology'];
            const ia = order.indexOf(a), ib = order.indexOf(b);
            if (ia !== -1 && ib !== -1) return ia - ib;
            if (ia !== -1) return -1;
            if (ib !== -1) return 1;
            return a.localeCompare(b);
          });
          setSubjects(subjectList);
          setActiveSubject(null);
          setTimeLeft(savedQs.length * 60);

          const parseTimeToSeconds = (str) => {
            if (!str) return 0;
            const parts = str.split(':').map(Number);
            if (parts.length === 2) return parts[0] * 60 + parts[1];
            return 0;
          };

          if (testName === 'error-practice' && mode === 'reattempt') {
            setIsErrorPractice(true);
          }

          if (mode === 'view-answers') {
            setUserAnswers(savedAnswers || {});
            setViewAnswersMode(true);
            setFinalResults({
              resultsBySubject: resultsBySubject || {},
              resultsByType: resultsByType || {},
              resultsByChapter: {},
            });
            const visitedMap = {};
            savedQs.forEach(q => { visitedMap[q.id] = true; });
            setVisited(visitedMap);
            
            const totalSec = savedQs.length * 60;
            const takenSec = parseTimeToSeconds(savedTestData.timeTaken);
            setTimeLeft(Math.max(0, totalSec - takenSec));
          } else {
            // reattempt — fresh start with same questions
            if (savedQs[0]?.id) setVisited({ [savedQs[0].id]: true });
            setTimeLeft(savedQs.length * 60);
          }

          setLoading(false);
          return;
        }
        // ────────────────────────────────────────────────────────────────────

        if (!testData) {
          Alert.alert('Error', 'Test configuration missing.');
          return;
        }

        setTestNameForSave(testData.testname);

        let res;
        switch (testData.testname) {
          case 'full-portion':
            res = await fetchFullTestQuestion();
            console.log('🔵 Full Test Questions:', res);
            break;
          case 'portion-full-test':
            res = await fetchFullTestByPortion(testData.portionId);
            console.log('🔵 Portion Full Test Questions:', res);
            break;
          case 'custom-test':
            res = await fetchCustomTestQuestions(
              testData.portionId,
              testData.chapterIds,
              testData.questionLimit,
            );
            console.log('🔵 Custom Test Questions:', res);
            break;
          default:
            res = [];
        }

        // Handle both cached (direct data) and non-cached (res.data) responses
        const data = Array.isArray(res)
          ? res
          : Array.isArray(res?.data)
            ? res.data
            : [];

        /* ✅ FORMAT QUESTIONS with rawSubject + cleanSubject */
        const formatted = data.map((q, idx) => {
          const rawSub = q.subject?.name ?? 'Unknown Subject';
          const cleanSub = rawSub.replace(/^\d+(?:st|nd|rd|th)?\s*/i, '');

          return {
            id: q.id ?? `q-${idx}`,
            question: q.question ?? '',
            options: [q.optionA, q.optionB, q.optionC, q.optionD].filter(
              Boolean,
            ),
            correctOption: q.correctOption ?? null,
            hint: q.hint ?? null,
            image: q.image ?? null,
            hintImage: q.hintImage ?? null,
            rawSubject: rawSub, // ✅ Always original subject
            subject: cleanSub, // ✅ Cleaned for filter only

            portionId: q.portionId ?? q.portion?.id ?? null,
            portionName: q.portion?.name ?? 'Unknown Portion',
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

        /* ✅ Build clean subject dropdown list */
        const subjectList = [...new Set(formatted.map(q => q.subject))].sort((a, b) => {
          const order = ["Physics", "Chemistry", "Biology"];
          const indexA = order.indexOf(a);
          const indexB = order.indexOf(b);
          if (indexA !== -1 && indexB !== -1) return indexA - indexB;
          if (indexA !== -1) return -1;
          if (indexB !== -1) return 1;
          return a.localeCompare(b);
        });
        setSubjects(subjectList);

        // User has not selected subject yet → show ALL questions
        setActiveSubject(null);

        /* ✅ Load favorites */
        if (!userId) {
          console.log('⏭ Skipping favorites: userId not loaded yet.');
        } else if (formatted.length > 0) {
          try {
            const fav = await checkFavoriteStatus(userId);

            const favMap = {};
            formatted.forEach(q => {
              favMap[q.id] = fav?.some(f => f.questionId === q.id);
            });

            setFavoriteQuestions(favMap);
          } catch (favErr) {
            console.log(
              '⚠ Favorite API failed (not critical):',
              favErr?.response?.data,
            );
          }
        }
        setTimeLeft(formatted.length * 60);
        setVisited({ [formatted[0].id]: true });
        questionStartTimeRef.current = Date.now();
        subjectTimingRef.current = {};
      } catch (err) {
        console.error('❌ Load error:', err);
        // Genuine network errors are already handled globally (the axios
        // interceptor redirects to NoApiScreen) — showing this alert too
        // stacks a redundant blocking dialog on top of that screen.
        const handledGlobally = !err.response && (err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED');
        if (handledGlobally) {
          setLoadFailed(true);
        } else {
          Alert.alert('Error', 'Failed to load questions.');
        }
      } finally {
        setLoading(false);
      }
    };

    loadQuestions();
  }, [testData, userId, retryCount]);

  /* ✅ FILTER — if no subject selected → show ALL questions */
  const filteredQuestions = React.useMemo(() => {
    return !activeSubject
      ? questions
      : questions.filter(q => q.subject === activeSubject);
  }, [questions, activeSubject]);

  const current = filteredQuestions[currentIndex];

  const { language, setLanguage, translation, loading: translationLoading } =
    useQuestionTranslation(current?.id, undefined, questions.map((q) => q.id));
  // Hindi keywords only while the Hindi text is actually shown (as Practice).
  const { terms: aiTerms, selectedTerm, explanation, loadingExplanation, openTerm, closeTerm } =
    useAiDictionaryTerms(current?.id, undefined, language === "hi" && translation ? "hi" : "en");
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

  // ✅ Freeze timer when entering view answers mode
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

  /* --------------------------- NAVIGATION --------------------------- */
  const handleNext = () => {
    recordCurrentQuestionTime();
    // 1. Normal next question in current list
    if (currentIndex < filteredQuestions.length - 1) {
      const next = currentIndex + 1;
      setCurrentIndex(next);
      setVisited(prev => ({ ...prev, [filteredQuestions[next].id]: true }));
      // ✅ Scroll to top when moving to next question
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    // 2. Check if we're at the last question of a filtered subject
    if (activeSubject && subjects.length > 0) {
      const currentSubjectIndex = subjects.indexOf(activeSubject);

      // If we're at the last subject (Biology), switch to "All Subjects" view
      if (currentSubjectIndex === subjects.length - 1) {
        Alert.alert(
          "Subject Complete",
          "You've completed all questions in this subject. Switch to All Subjects view?",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Yes",
              onPress: () => {
                setActiveSubject(null); // Switch to All Subjects
                setCurrentIndex(0);
                questionStartTimeRef.current = Date.now();
              }
            }
          ]
        );
        return;
      }

      // Otherwise, offer to move to next subject
      if (currentSubjectIndex !== -1 && currentSubjectIndex < subjects.length - 1) {
        const nextSubject = subjects[currentSubjectIndex + 1];

        Alert.alert(
          "Next Subject",
          `Do you want to move to ${nextSubject}?`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Yes",
              onPress: () => {
                setActiveSubject(nextSubject);
                setCurrentIndex(0);
                questionStartTimeRef.current = Date.now();
              }
            }
          ]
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
      // ✅ Scroll to top when moving to previous question
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const handleJumpTo = index => {
    recordCurrentQuestionTime();
    if (index >= 0 && index < filteredQuestions.length) {
      setCurrentIndex(index);
      setVisited(p => ({ ...p, [filteredQuestions[index].id]: true }));
      // ✅ Scroll to top when jumping to a question
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
    setShowNavigationModal(false);
  };

  const toggleMark = qid => {
    setMarked(prev => ({ ...prev, [qid]: !prev[qid] }));
    setVisited(prev => ({ ...prev, [qid]: true }));
  };

  // Helper to check if next subject is available
  const hasNextSubject = () => {
    if (!activeSubject || subjects.length === 0) return false;
    // Always return true if a subject is selected (including Biology, which goes to All Subjects)
    return true;
  };

  /* --------------------------- FAVORITES --------------------------- */
  const toggleFavorite = async questionId => {
    try {
      if (!userId) {
        Alert.alert('Login required', 'Please login to save favorites.');
        return;
      }

      const isFav = favoriteQuestions[questionId];

      if (isFav) await removeFavoriteQuestion(userId, questionId);
      else await addFavoriteQuestion(userId, questionId);

      setFavoriteQuestions(prev => ({
        ...prev,
        [questionId]: !isFav,
      }));
    } catch (error) {
      console.error('Favorite toggle failed:', error);
      Alert.alert('Error', 'Unable to update favorite status.');
    }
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
            acc +
            (userAnswers[q.id]
              ? userAnswers[q.id] === q.correctOption
                ? 4
                : -1
              : 0),
          0,
        );

      const calculateCorrectAnswers = () =>
        filteredQuestions.filter(q => userAnswers[q.id] === q.correctOption)
          .length;

      const calculateWrongAnswers = () =>
        filteredQuestions.filter(
          q => userAnswers[q.id] && userAnswers[q.id] !== q.correctOption,
        ).length;

      const calculateAccuracy = () => {
        const attempted = Object.keys(userAnswers).length;
        const correct = calculateCorrectAnswers();
        return attempted === 0 ? 0 : Math.round((correct / attempted) * 100);
      };

      const calculateResultsBy = (keyFn, extraFn = () => ({})) => {
        const result = {};

        // iterate only through attempted questions
        Object.entries(userAnswers).forEach(([qid, ans]) => {
          const q = filteredQuestions.find(
            item => String(item.id) === String(qid),
          );
          if (!q) return;

          const key = keyFn(q);
          if (!key) return; // ignore if missing subjectId/chapterId/typeId

          if (!result[key]) {
            result[key] = {
              attempted: 0,
              correct: 0,
              wrong: 0,
              ...extraFn(q),
            };
          }

          result[key].attempted++;
          if (ans === q.correctOption) result[key].correct++;
          else result[key].wrong++;
        });

        return result;
      };

      const resultsBySubject = calculateResultsBy(
        q => q.subjectId,
        q => ({ subjectName: q.rawSubject }),
      );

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

      const resultsByChapter = calculateResultsBy(
        q => q.chapterId,
        q => ({
          chapterName: q.chapter,
          subjectId: q.subjectId,
          subject: q.rawSubject,
        }),
      );

      // All unique chapters across every question in the test (not just attempted)
      const allChapters = {};
      filteredQuestions.forEach(q => {
        if (q.chapterId && !allChapters[q.chapterId]) {
          allChapters[q.chapterId] = { chapterName: q.chapter, subjectId: q.subjectId, subject: q.rawSubject };
        }
      });

      const resultsByType = {};

      Object.entries(userAnswers).forEach(([qid, ans]) => {
        const q = filteredQuestions.find(
          item => String(item.id) === String(qid),
        );
        if (!q) return;

        const typeId = q.typeId;
        const subjectName = q.rawSubject || 'Unknown Subject';

        // initialize type group if not exist
        if (!resultsByType[typeId]) {
          resultsByType[typeId] = {
            typeId,
            typeName: q.type || 'Unknown Type',
            attempted: 0,
            correct: 0,
            wrong: 0,
            subjects: {}, // nested subject breakdown
          };
        }

        // initialize subject inside type if not exist
        if (!resultsByType[typeId].subjects[subjectName]) {
          resultsByType[typeId].subjects[subjectName] = {
            subjectId: q.subjectId,
            attempted: 0,
            correct: 0,
            wrong: 0,
          };
        }

        // update totals
        resultsByType[typeId].attempted++;
        resultsByType[typeId].subjects[subjectName].attempted++;

        if (ans === q.correctOption) {
          resultsByType[typeId].correct++;
          resultsByType[typeId].subjects[subjectName].correct++;
        } else {
          resultsByType[typeId].wrong++;
          resultsByType[typeId].subjects[subjectName].wrong++;
        }
      });

      const responses = filteredQuestions.map(q => ({
        ...q, // Include full question data
        userOption: userAnswers[q.id] || null,
        isCorrect: userAnswers[q.id]
          ? userAnswers[q.id] === q.correctOption
          : null,
      }));

      const resultData = {
        score: calculateScore(),
        totalMarks: filteredQuestions.length * 4,
        answered: Object.keys(userAnswers).length,
        correct: calculateCorrectAnswers(),
        wrong: calculateWrongAnswers(),
        unanswered: filteredQuestions.length - Object.keys(userAnswers).length,
        accuracy: calculateAccuracy(),
        totalTimeTaken: formatTime(filteredQuestions.length * 60 - timeLeft),
        resultsBySubject,
        resultsByChapter,
        resultsByType,
        allChapters,
        responses,
      };

      // Skip submitting to main DB for error practice (question IDs may not exist in main table)
      let dbResultId = null;
      if (!isErrorPractice) {
        const dbResult = await submitTestResult(resultData);
        // Use DB-assigned id so the MyTests merge can deduplicate correctly
        if (dbResult?.id) dbResultId = dbResult.id;
        console.log('✅ Test results submitted:', resultData);
      }

      // Save to AsyncStorage for My Tests history (skip for error practice)
      if (!isErrorPractice) {
        // Slim responses: only {id, userOption, isCorrect} — no full question data
        const slimResponses = responses.map(r => ({
          id: r.id,
          userOption: r.userOption,
          isCorrect: r.isCorrect,
        }));

        const portionName = filteredQuestions[0]?.portionName || null;

        const testRecord = {
          id: dbResultId ?? Date.now(),
          date: new Date().toISOString(),
          testName: testNameForSave || testData?.testname || 'custom-test',
          portionName,
          score: resultData.score,
          totalMarks: resultData.totalMarks,
          correct: resultData.correct,
          wrong: resultData.wrong,
          unanswered: resultData.unanswered,
          accuracy: resultData.accuracy,
          timeTaken: resultData.totalTimeTaken,
          resultsBySubject,
          resultsByType,
          resultsByChapter,
          allChapters,
          responses: slimResponses,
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
      }

      // Remove correctly answered questions from error book (error practice mode)
      if (isErrorPractice) {
        const correctlyAnswered = filteredQuestions.filter(
          q => userAnswers[q.id] === q.correctOption
        );

        // Remove DB questions via API (fire and forget)
        const dbQuestions = correctlyAnswered.filter(q => !q._isTS);
        for (const q of dbQuestions) {
          removeFromErrorBook(q.id).catch(() => {});
        }

        // Remove TS questions from AsyncStorage per-test keys
        const tsQuestions = correctlyAnswered.filter(q => q._isTS);
        if (tsQuestions.length > 0) {
          try {
            const allKeys = await AsyncStorage.getAllKeys();
            const tsKeys = allKeys.filter(k => k.startsWith('ts_result_'));
            if (tsKeys.length > 0) {
              const pairs = await AsyncStorage.multiGet(tsKeys);
              const correctIds = new Set(tsQuestions.map(q => String(q.id)));
              const updates = [];
              for (const [key, val] of pairs) {
                if (!val) continue;
                const result = JSON.parse(val);
                if (!result.userAnswers) continue;
                let changed = false;
                for (const qid of correctIds) {
                  const q = result.questions?.find(q => String(q.id) === qid);
                  if (q && result.userAnswers[qid]) {
                    result.userAnswers[qid] = q.correctOption;
                    changed = true;
                  }
                }
                if (changed) updates.push([key, JSON.stringify(result)]);
              }
              if (updates.length > 0) await AsyncStorage.multiSet(updates);
            }
          } catch (e) {
            console.error('Failed to update ts_results for error book cleanup:', e);
          }
        }
      }

      setFinalResults({
        resultsBySubject,
        resultsByChapter,
        resultsByType,
      });
      setViewAnswersMode(true);   // 🔒 Lock test
      setShowResults(true);

    } catch (error) {
      console.error('Result upload error:', error);
      Alert.alert('Error', 'Failed to save results.');
    }
  };

  /* --------------------------- REPORT --------------------------- */
  const openReportForQuestion = qid => {
    setReportQuestionId(qid);
    setShowReportModal(true);
  };

  const submitReport = async ({ reasons = [], message = '' }) => {
    try {
      if (!reportQuestionId) return;

      await reportWrongQuestion(
        reportQuestionId,
        reasons.join(', ') + (message ? ` | ${message}` : ''),
      );

      setShowReportModal(false);
      setReportQuestionId(null);
      Alert.alert('Reported', 'Thank you for your feedback.');
    } catch {
      Alert.alert('Error', 'Failed to report question.');
    }
  };

  /* --------------------------- LOADING / EMPTY --------------------------- */
  if (loading)
    return (
      <SafeAreaView style={styles.center}>
        <RunningLoader size="large" color="#693f86" />
      </SafeAreaView>
    );

  if (!filteredQuestions.length)
    return (
      <SafeAreaView style={styles.center}>
        <Text style={{ color: 'red', textAlign: 'center', paddingHorizontal: 24 }}>
          {loadFailed
            ? 'Connection problem — check your internet and try again.'
            : 'No questions found.'}
        </Text>
        {loadFailed && (
          <TouchableOpacity
            onPress={() => setRetryCount(c => c + 1)}
            style={{ marginTop: 16 }}
          >
            <Text style={{ color: '#693f86', fontWeight: 'bold' }}>Retry</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ marginTop: 12 }}
        >
          <Text style={{ color: '#2563EB' }}>← Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );

  /* --------------------------- RESULTS --------------------------- */
  if (showResults) {
    return (
      <View style={{ flex: 1 }}>
        <TestResults
          calculateScore={() =>
            filteredQuestions.reduce(
              (acc, q) =>
                acc +
                (userAnswers[q.id]
                  ? userAnswers[q.id] === q.correctOption
                    ? 4
                    : -1
                  : 0),
              0,
            )
          }
          totalMarks={filteredQuestions.length * 4}
          totalTime={filteredQuestions.length * 60}
          timeLeft={timeLeft}
          formatTime={formatTime}
          userAnswers={userAnswers}
          questions={filteredQuestions}
          calculateCorrectAnswers={() =>
            filteredQuestions.filter(q => userAnswers[q.id] === q.correctOption)
              .length
          }
          calculateWrongAnswers={() =>
            filteredQuestions.filter(
              q => userAnswers[q.id] && userAnswers[q.id] !== q.correctOption,
            ).length
          }
          calculateAccuracy={() => {
            const attempted = Object.keys(userAnswers).length;
            const correct = filteredQuestions.filter(
              q => userAnswers[q.id] === q.correctOption,
            ).length;
            return attempted === 0 ? 0 : Math.round((correct / attempted) * 100);
          }}
          resultsBySubject={finalResults.resultsBySubject}
          resultsByType={finalResults.resultsByType}
          resultsByChapter={finalResults.resultsByChapter || {}}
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
      {/* ✅ Header shows RAW subject */}
      <TestHeader
        title={current?.rawSubject || 'Test'}
        subtitle={current?.chapter || ''}
        questions={filteredQuestions}
        currentIndex={currentIndex}
        onJump={handleJumpTo}
        userAnswers={userAnswers}
        marked={marked}
        visited={visited}
        onFinish={() => !viewAnswersMode && setShowFinishConfirm(true)}
        onOpenPopup={() => setShowNavigationModal(true)}
        onBack={() => {
          // Trigger the navigation goBack, which will be intercepted by the listener
          navigation.goBack();
        }}
        viewAnswersMode={viewAnswersMode}
        showResults={() => setShowResults(true)}
      />

      {/* ✅ SUBJECT DROPDOWN */}

      <View style={styles.actionRow}>
        {/* ✅ Favorite + Report */}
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
            totalTime={filteredQuestions.length * 60}
            timeLeft={timeLeft}
            formatTime={formatTime}
          />
        </View>
      </View>

      {/* ✅ Timer */}

      {/* ✅ Question + Navigation */}
      <ScrollView ref={scrollViewRef} contentContainerStyle={styles.content}>
        <TestQuestion
          question={current}
          userAnswers={userAnswers}
          handleAnswer={handleAnswer}
          currentIndex={currentIndex}
          filteredQuestions={filteredQuestions}
          viewAnswersMode={viewAnswersMode}
          isFavorite={current ? !!favoriteQuestions[current.id] : false}
          onToggleFavorite={() => current && toggleFavorite(current.id)}
          onReport={() => current && openReportForQuestion(current.id)}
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
            hasNextSubject={hasNextSubject()} // ✅ Pass this prop
            onFinish={() => !viewAnswersMode && setShowFinishConfirm(true)}
            isFinish={!activeSubject && currentIndex === filteredQuestions.length - 1}
          />
        </View>
      </View>

      {/* ✅ Navigation modal */}
      <Modal visible={showNavigationModal} transparent animationType="fade">
        <View
          style={[
            styles.modalOverlay,
            { paddingHorizontal: 12, height: '60%' },
          ]}
        >
          <View style={[styles.modalBox, { alignItems: 'center' }]}>
            <Text style={styles.modalTitle}>Navigate to Question</Text>

            {/* Color Legend */}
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
              keyExtractor={(item, index) => `nav-${index}`}
              numColumns={5}
              showsVerticalScrollIndicator={true}
              style={{ width: '100%', maxHeight: '85%' }}
              contentContainerStyle={{ paddingBottom: 20 }}
              columnWrapperStyle={{ justifyContent: 'space-around', marginBottom: 10 }}
              renderItem={({ item: q, index }) => {
                const userAns = userAnswers[q.id];
                const isCurrent = index === currentIndex;

                let bg = '#DBEAFE';
                if (viewAnswersMode) {
                  if (userAns) {
                    if (userAns === q.correctOption) bg = '#22C55E'; // Correct
                    else bg = '#EF4444'; // Wrong
                  } else {
                    bg = '#eceaeaff';

                  }
                } else {
                  if (isCurrent) bg = '#FBBF24';
                  else if (userAns) bg = '#35095e';
                  else if (marked[q.id]) bg = '#8e0068';
                  else if (visited[q.id]) bg = '#EF4444'; // ✅ Unanswered (Red)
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

            <View style={{ width: '100%', alignItems: 'center', marginVertical: 12, }}>
              <TouchableOpacity
                onPress={() => setShowNavigationModal(false)}
                style={{
                  backgroundColor: '#693f86',
                  paddingVertical: 12,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                }}
              >
                <Text
                  style={[
                    styles.navBtnText,
                    { color: '#fff', backgroundColor: '#693f86' },
                  ]}
                >
                  Close
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ✅ Report modal */}
      {showReportModal && (
        <ReportModal
          questionId={reportQuestionId}
          onClose={() => {
            setShowReportModal(false);
            setReportQuestionId(null);
          }}
          onSubmit={payload => submitReport(payload)}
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

      {/* ✅ Submit confirm modal */}
      <Modal visible={showFinishConfirm && !viewAnswersMode} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { width: '85%', maxHeight: undefined, padding: 24, paddingBottom: 24 }]}>
            <Text style={{
              fontSize: 20,
              fontFamily: 'Poppins-Bold',
              textAlign: 'center',
              marginBottom: 12,
              color: '#000'
            }}>Submit Test</Text>

            <Text style={{
              textAlign: 'center',
              marginBottom: 24,
              fontSize: 15,
              color: '#4B5563',
              lineHeight: 22
            }}>
              Are you sure you want to submit the test?
            </Text>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                onPress={() => setShowFinishConfirm(false)}
                style={{
                  flex: 1,
                  backgroundColor: '#E5E7EB',
                  paddingVertical: 14,
                  borderRadius: 12,
                  alignItems: 'center'
                }}
              >
                <Text style={{ fontFamily: 'Poppins-Bold', color: '#374151', fontSize: 16 }}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleFinish}
                style={{
                  flex: 1,
                  backgroundColor: '#22C55E',
                  paddingVertical: 14,
                  borderRadius: 12,
                  alignItems: 'center'
                }}
              >
                <Text style={{ color: '#fff', fontFamily: 'Poppins-Bold', fontSize: 16 }}>Submit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* --------------------------- STYLES --------------------------- */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  dropdownContainer: {
    width: '40%',
  },

  dropdown: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    backgroundColor: '#fff',
  },

  dropdownContainerBox: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ccc',
  },

  placeholderStyle: {
    fontSize: 14,
    color: '#000',          // BLACK placeholder
    fontFamily: 'Poppins-SemiBold',
  },

  selectedTextStyle: {
    fontSize: 14,
    color: '#000',          // BLACK selected text
    fontFamily: 'Poppins-SemiBold',
  },

  itemTextStyle: {
    fontSize: 14,
    color: '#000',          // BLACK dropdown list text
  },

  actionRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    gap: 8,
    marginTop: 10,
  },
  timerContainer: {
    width: '60%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  iconBtn: {
    padding: 8,
    backgroundColor: '#E0E7FF',
    borderRadius: 8,
  },

  content: { padding: 12, paddingBottom: 120 },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 0
  },

  modalBox: {
    width: '100%',
    maxHeight: '90%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    paddingBottom: 0
  },

  modalTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-Bold',
    marginBottom: 12,
    textAlign: 'center',
    color: '#000',
  },
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  legendText: {
    fontSize: 12,
    color: '#374151',
    fontFamily: 'Poppins-SemiBold',
  },

  navGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingBottom: 100,
  },
  navCircle: {
    width: 40,
    height: 40,
    borderRadius: 27,
    justifyContent: 'center',
    alignItems: 'center',
    margin: 6,
  },
  navCircleText: { fontSize: 16, color: '#fff', fontFamily: 'Poppins-Bold' },

  navBtn: {
    backgroundColor: '#E5E7EB',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
  },

  nav_con: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
  },
  nav_con_bg: {
    backgroundColor: '#693f86', // ✅ Matched with nav bar color
  },
  nav_con_bar: {
    backgroundColor: '#693f86', // Purple navigation bar
  },
});
