// ✅ PracticeScreen.js — Final Clean Version (No Extra Spaces)

import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  FlatList,
  Image,
  ActivityIndicator,
  Modal,
  Alert,
  SafeAreaView,
  StyleSheet,
  TextInput,
  BackHandler,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MathJax from "react-native-mathjax";
import ImageViewing from "react-native-image-viewing";
import Icon from "react-native-vector-icons/Ionicons";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";
import AntDesign from "react-native-vector-icons/AntDesign";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  fetchQuestions,
  fetchQuestionsByTypes,
  getQuestionsBySubjectAndChapterId,
  getQuestionsBySubjectAndQuestionId,
  reportWrongQuestion,
  checkFavoriteStatus,
  addFavoriteQuestion,
  removeFavoriteQuestion,
  completeTopicPractice,
} from "../utils/api";
import { usePractice } from "../contexts/PracticeContext";
import RunningLoader from "../components/RunningLoader";
import HighlightedMathText from "../components/Practice/HighlightedMathText";
import TermExplanationModal from "../components/Practice/TermExplanationModal";
import { useAiDictionaryTerms } from "../components/Practice/useAiDictionaryTerms";
import { useQuestionTranslation } from "../components/Practice/useQuestionTranslation";
import PremiumModal from "../components/PremiumModal";
import { useSubscription } from "../contexts/SubscriptionContext";


import { useNavigation, useRoute } from "@react-navigation/native";
import { IMAGE_BASE_URL } from "../config";
import { SIMILAR_QUESTION_PROMPT } from "./AiChatScreen";

const RESUME_KEY = "practice_session_resume";

export default function PracticeScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const resumeData = route.params?.resumeData ?? null;
  const stripScrollRef = useRef(null);
  const { practiceData, showRating, setShowRating } = usePractice();
  const { topicIds, subjectId, chapterId, selectedQuestionTypes, from } = practiceData || {};
  const [answeredCount, setAnsweredCount] = useState(resumeData?.answeredCount ?? 0);
  const pendingNavigationRef = useRef(false);

  const handleGoBack = async (fromFinish = false) => {
    if (fromFinish) {
      await AsyncStorage.removeItem(RESUME_KEY);
      reportTopicCompletion();
    }
    try {
      const ratingShown = await AsyncStorage.getItem('ratingPopupShown');
      console.log('DEBUG: Rating check on exit', { answeredCount, fromFinish, ratingShown });
      // If user answered 5+ questions OR clicked Finish
      if ((answeredCount >= 5 || fromFinish) && ratingShown !== 'true') {
        console.log('DEBUG: Triggering Rating Popup');
        pendingNavigationRef.current = true;
        setShowRating(true);
        // Don't navigate back yet - let the popup show first
        // Navigation will happen when popup is dismissed
        return;
      }
    } catch (error) {
      console.error('Error checking rating status on exit:', error);
    }
    // Only navigate back if we're not showing the rating popup
    navigation.goBack();
  };

  useEffect(() => {
    const backAction = () => {
      handleGoBack();
      return true;
    };
    const backHandler = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => backHandler.remove();
  }, [answeredCount]); // updated dependency

  // Handle navigation when rating popup is dismissed
  useEffect(() => {
    if (!showRating && pendingNavigationRef.current) {
      pendingNavigationRef.current = false;
      const timer = setTimeout(() => {
        if (navigation.canGoBack()) {
          navigation.goBack();
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [showRating]);

  const insets = useSafeAreaInsets();

  // Adaptive bottom spacing for navigation bar
  const bottomSpacing = insets.bottom > 0 ? insets.bottom + 5 : 25;
  const [questions, setQuestions] = useState(resumeData?.questions ?? []);
  const [filteredQuestions, setFilteredQuestions] = useState(resumeData?.questions ?? []);
  const [currentIndex, setCurrentIndex] = useState(resumeData?.currentIndex ?? 0);
  const { language, setLanguage, translation, loading: translationLoading } =
    useQuestionTranslation(filteredQuestions[currentIndex]?.id, undefined, filteredQuestions.map((q) => q.id));
  // Hindi keywords only when the Hindi text is actually on screen — with no
  // translation the question falls back to English, so its keywords must too.
  const { terms: aiTerms, selectedTerm, explanation, loadingExplanation, openTerm, closeTerm } =
    useAiDictionaryTerms(filteredQuestions[currentIndex]?.id, undefined, language === "hi" && translation ? "hi" : "en");
  const { isPremium } = useSubscription();
  const [showTermPremiumModal, setShowTermPremiumModal] = useState(false);
  // Highlighting itself stays visible to everyone (aiTerms is fetched
  // unconditionally) — only tapping a term to see its explanation is
  // premium-gated, so non-premium students still see which words are
  // AI-explainable and get a clear upgrade prompt when they tap one.
  const handleTermPress = (term) => {
    if (!isPremium) {
      setShowTermPremiumModal(true);
      return;
    }
    openTerm(term);
  };
  const [loading, setLoading] = useState(!resumeData);
  const [userAnswers, setUserAnswers] = useState(resumeData?.userAnswers ?? {});
  const [showLimitModal, setShowLimitModal] = useState(!resumeData);
  const [reportModal, setReportModal] = useState(false);
  const [selectedReportOptions, setSelectedReportOptions] = useState([]);
  const [reportMessage, setReportMessage] = useState("");
  const [showNavigationModal, setShowNavigationModal] = useState(false);
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [favoriteQuestions, setFavoriteQuestions] = useState({});
  const [userId, setUserId] = useState(null);
  const [hintImageViewerVisible, setHintImageViewerVisible] = useState(false);

  const REPORT_OPTIONS = [
    "Wrong / Unclear Question",
    "Wrong Option(s)",
    "Missing / Blurry Image",
    "Incorrect Answer Key",
    "Wrong Solution",
  ];

  /* --------------------------- TOPIC COMPLETION --------------------------- */
  // Finishing a topic-practice session (reached the last question) tells the
  // backend which questions it covered; the backend marks a topic completed
  // only if that was (nearly) all of it — i.e. the "Full" set — so 10/20-
  // question sessions never count. Fire-and-forget: never blocks leaving.
  function reportTopicCompletion() {
    const data = resumeData?.practiceData ?? practiceData;
    const isTopicPractice =
      (data?.topicIds === "all" || (Array.isArray(data?.topicIds) && data.topicIds.length > 0)) &&
      !(Array.isArray(data?.selectedQuestionTypes) && data.selectedQuestionTypes.length > 0) &&
      data?.from !== "analytics";
    if (!isTopicPractice || !filteredQuestions.length) return;
    // Full Chapter: the topics are whichever ones its questions came from
    const topicIds = data.topicIds === "all"
      ? [...new Set(filteredQuestions.map((q) => q.topicId).filter(Boolean))]
      : data.topicIds;
    if (!topicIds.length) return;
    const correct = filteredQuestions.filter((q) => userAnswers[q.id] && userAnswers[q.id] === q.correctOption).length;
    completeTopicPractice({
      topicIds,
      questionIds: filteredQuestions.map((q) => q.id),
      answered: Object.keys(userAnswers).length,
      correct,
    }).catch((err) => console.log("Topic completion not saved:", err?.message));
  }

  /* --------------------------- USER ID --------------------------- */
  useEffect(() => {
    const loadUser = async () => {
      const uid = await AsyncStorage.getItem("userId");
      setUserId(uid);
    };
    loadUser();
  }, []);

  /* --------------------------- SAVE SESSION TO ASYNCSTORAGE (debounced) --------------------------- */
  const saveDebounceRef = useRef(null);
  useEffect(() => {
    if (!filteredQuestions.length || loading) return;
    // Debounce: only write after 500ms idle — prevents blocking main thread on every keypress/swipe
    if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    saveDebounceRef.current = setTimeout(() => {
      const session = {
        practiceData,
        questions: filteredQuestions,
        currentIndex,
        userAnswers,
        answeredCount,
        totalQuestions: filteredQuestions.length,
        savedAt: Date.now(),
      };
      AsyncStorage.setItem(RESUME_KEY, JSON.stringify(session));
    }, 500);
    return () => {
      if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    };
  }, [currentIndex, userAnswers]);

  /* --------------------------- FETCH QUESTIONS --------------------------- */
  useEffect(() => {
    if (resumeData) return; // already restored from resume
    const loadQuestions = async () => {
      try {
        if (!chapterId && !topicIds && !subjectId) {
          console.warn("⚠️ Missing IDs: subjectId/chapterId/topicIds not found");
          setLoading(false);
          return;
        }

        setLoading(true);
        let res = null;

        // -----------------------------------------------
        // 1️⃣ Subject + Type → getQuestionsBySubjectAndQuestionId
        // -----------------------------------------------
        if (subjectId && Array.isArray(selectedQuestionTypes) && selectedQuestionTypes.length > 0 && from == "analytics") {
          const selectedQuestionTypeId = selectedQuestionTypes[0]; // assuming first
          res = await getQuestionsBySubjectAndQuestionId(subjectId, selectedQuestionTypeId);
        }

        // -----------------------------------------------
        // 2️⃣ Subject + Chapter → getQuestionsBySubjectAndChapterId
        // -----------------------------------------------
        else if (subjectId && chapterId && from == "analytics") {
          res = await getQuestionsBySubjectAndChapterId(subjectId, chapterId);
        }

        // -----------------------------------------------
        // 3️⃣ By Question Types (default)
        // -----------------------------------------------
        else if (Array.isArray(selectedQuestionTypes) && selectedQuestionTypes.length > 0) {
          res = await fetchQuestionsByTypes(selectedQuestionTypes, chapterId);
        }

        // -----------------------------------------------
        // 4️⃣ By Topic IDs
        // -----------------------------------------------
        else if (Array.isArray(topicIds) && topicIds.length > 0) {
          res = await fetchQuestions(topicIds);
        }

        // -----------------------------------------------
        // 5️⃣ All topics under a chapter
        // -----------------------------------------------
        else if (topicIds === "all") {
          res = await getQuestionsBySubjectAndChapterId(subjectId, chapterId);
        }

        // -----------------------------------------------
        // Format backend response safely
        // -----------------------------------------------
        let data = [];
        if (Array.isArray(res?.data)) data = res.data;
        else if (Array.isArray(res)) data = res;
        else if (Array.isArray(res?.questions)) data = res.questions;
        else if (Array.isArray(res?.data?.questions)) data = res.data.questions;

        const formatted = (data || []).map((q) => ({
          id: q.id,
          topicId: q.topicId, // for topic completion on Full Chapter ("all") practice
          question: q.question,
          options: [q.optionA, q.optionB, q.optionC, q.optionD].filter(Boolean),
          correctOption: q.correctOption,
          hint: q.hint,
          image: q.image,
          hintImage: q.hintImage,
        }));

        // ✅ Shuffle questions using Fisher-Yates algorithm
        const shuffleArray = (array) => {
          const shuffled = [...array];
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          return shuffled;
        };

        const shuffledQuestions = shuffleArray(formatted);
        setQuestions(shuffledQuestions);
        setFilteredQuestions(shuffledQuestions);

        // -----------------------------------------------
        // 6️⃣ Fetch Favorites
        // -----------------------------------------------
        if (userId && formatted.length > 0) {
          const fav = await checkFavoriteStatus(userId);
          const favMap = {};
          formatted.forEach((q) => {
            favMap[q.id] = fav?.some((f) => f.questionId === q.id);
          });
          setFavoriteQuestions(favMap);
        }
      } catch (err) {
        Alert.alert("Error", "Failed to load questions.");
      } finally {
        setLoading(false);
      }
    };

    loadQuestions();
  }, [topicIds, subjectId, chapterId, selectedQuestionTypes, userId]);

  /* --------------------------- LIMIT --------------------------- */
  const generateLimits = (count) => {
    if (count <= 10) return ["full"];
    if (count <= 40) return [10, 20, "full"];
    if (count <= 80) return [10, 20, 40, "full"];
    return [30, 60, 100, "full"];
  };

  const handleLimitSelect = (limit) => {
    const finalCount = limit === "full" ? questions.length : limit;
    setFilteredQuestions(questions.slice(0, finalCount));
    setShowLimitModal(false);
    setCurrentIndex(0);
  };

  /* --------------------------- STRIP AUTO SCROLL --------------------------- */
  useEffect(() => {
    if (stripScrollRef.current && filteredQuestions.length > 0) {
      const scrollToX = currentIndex * 42;
      stripScrollRef.current.scrollTo({ x: scrollToX, animated: true });
    }
  }, [currentIndex, filteredQuestions.length]);

  /* --------------------------- ANSWERS --------------------------- */
  const handleAnswer = (qid, label) => {
    if (!userAnswers[qid]) {
      setAnsweredCount(prev => prev + 1);
    }
    setUserAnswers((prev) => ({ ...prev, [qid]: label }));
  };

  const toggleFavorite = async (questionId) => {
    try {
      if (!userId) {
        Alert.alert("Login required", "Please login to save favorites.");
        return;
      }
      const isFav = favoriteQuestions[questionId];
      if (isFav) await removeFavoriteQuestion(userId, questionId);
      else await addFavoriteQuestion(userId, questionId);
      setFavoriteQuestions((prev) => ({ ...prev, [questionId]: !isFav }));
    } catch {
      Alert.alert("Error", "Unable to update favorite.");
    }
  };

  const toggleReportOption = (option) => {
    setSelectedReportOptions((prev) =>
      prev.includes(option) ? prev.filter((o) => o !== option) : [...prev, option]
    );
  };

  const handleSubmitReport = async () => {
    try {
      const current = filteredQuestions[currentIndex];
      if (!current) return;
      const combinedReason = selectedReportOptions.join(", ") + (reportMessage ? " | " + reportMessage : "");

      if (!combinedReason) {
        Alert.alert("Required", "Please select a reason or enter details.");
        return;
      }

      await reportWrongQuestion(current.id, combinedReason);
      Alert.alert("Reported", "Thank you for your feedback!");
      setReportModal(false);
      setReportMessage("");
      setSelectedReportOptions([]);
    } catch {
      Alert.alert("Error", "Failed to report question.");
    }
  };

  /* --------------------------- LOADING --------------------------- */
  if (loading)
    return (
      <SafeAreaView style={styles.center}>
        <RunningLoader />
      </SafeAreaView>
    );

  if (!questions.length)
    return (
      <SafeAreaView style={styles.center}>
        <Text>No questions available.</Text>
      </SafeAreaView>
    );

  const current = filteredQuestions[currentIndex];
  const labels = ["A", "B", "C", "D"];
  const userSelected = userAnswers[current?.id];
  const correctOption = current?.correctOption;
  const isCorrect = userSelected === correctOption;
  const isWrong = userSelected && userSelected !== correctOption;

  // Field-by-field fallback to English, not an all-or-nothing swap — a
  // translation row can exist but still be missing one field (rare, but
  // possible), and showing English for just that one piece beats hiding
  // the whole question. `translation` is only non-null when language ===
  // "hi" AND a completed row exists for this exact question (see
  // useQuestionTranslation) — no need to re-check language here too.
  const showTranslated = language === "hi" && !!translation;
  const translatedOptions = translation
    ? [translation.optionA, translation.optionB, translation.optionC, translation.optionD]
    : [];
  const displayQuestion = showTranslated ? (translation.question ?? current?.question) : current?.question;
  const displayOptions = current?.options?.map((opt, idx) => (showTranslated ? (translatedOptions[idx] ?? opt) : opt));
  const displayHint = showTranslated ? (translation.hint ?? current?.hint) : current?.hint;

  // push, not navigate — see TestQuestion.jsx's handleAskAi for why:
  // navigate() reuses an already-mounted "AiChat" instance and merges params
  // instead of resetting them, which can leave the chat wired to a stale
  // question. push always mounts fresh. initialPrompt is auto-sent there.
  const openAiChat = (initialPrompt) =>
    navigation.push("AiChat", {
      questionId: current?.id,
      question: current,
      hasAnswered: !!userAnswers[current?.id],
      initialPrompt,
    });

  /* --------------------------- MAIN UI --------------------------- */
  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => handleGoBack(false)} style={styles.iconBtn}>
          <Icon name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Practice</Text>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          {/* Per-screen language toggle (English default, resets each time
              this screen mounts — the design's separate "global default in
              Settings" isn't built yet). Shows a small loading dot while
              fetching so a slow/first-time fetch doesn't look broken; falls
              back to English silently (no translation exists yet for this
              question) rather than showing an error.
              Hidden on iOS for now (2026-09-01) — this build is going to
              the App Store and the feature isn't ready to ship there yet;
              language stays "en" since nothing can ever set it to "hi"
              here, so useQuestionTranslation's fetch never fires either. */}
          {Platform.OS !== "ios" && (
            <TouchableOpacity
              onPress={() => setLanguage((l) => (l === "en" ? "hi" : "en"))}
              style={styles.langToggle}
            >
              <Text style={styles.langToggleText}>{language === "hi" ? "हिं" : "EN"}</Text>
              {translationLoading && <ActivityIndicator size="small" color="#fff" style={{ marginLeft: 4 }} />}
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => openAiChat()}
            style={styles.iconBtn}
          >
            <Icon name="sparkles-outline" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => toggleFavorite(current?.id)} style={styles.iconBtn}>
            <Icon
              name={favoriteQuestions[current?.id] ? "heart" : "heart-outline"}
              size={22}
              color={favoriteQuestions[current?.id] ? "#ff2f2fff" : "#fff"}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setReportModal(true)} style={styles.iconBtn}>
            <Icon name="flag-outline" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowNavigationModal(true)} style={styles.iconBtn}>
            <MaterialIcons name="grid-view" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* STRIP */}
      <View style={styles.stripRow}>
        <ScrollView
          ref={stripScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingRight: 40 }}
        >
          {filteredQuestions.map((q, i) => {
            const userAns = userAnswers[q.id];
            const corr = q.correctOption;

            // ✅ Background color
            let bg = "#E2E8F0"; // default (unanswered)
            let textColor = "#000"; // default text color

            if (userAns) {
              if (userAns === corr) {
                bg = "#16a34a"; // correct - green
                textColor = "#fff";
              } else {
                bg = "#f14e4e"; // wrong - red
                textColor = "#fff";
              }
            }

            if (i === currentIndex) {
              bg = "#693f86"; // active - purple
              textColor = "#fff";
            }

            return (
              <TouchableOpacity
                key={q.id}
                onPress={() => setCurrentIndex(i)}
                style={[styles.stripNumber, { backgroundColor: bg }]}
              >
                <Text style={[styles.stripText, { color: textColor }]}>
                  {i + 1}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>


      {/* QUESTION + OPTIONS */}
      <ScrollView removeClippedSubviews={true} contentContainerStyle={{ padding: 14, paddingBottom: 30 }}>
        <Text style={styles.qIndex}>
          Question {currentIndex + 1} / {filteredQuestions.length}
        </Text>

        {current && (
          <View style={styles.questionBox}>
            <HighlightedMathText
              key={`question_${current?.id}_${language}`}
              html={cleanHTML(displayQuestion, "#000000")}
              // Keywords stay hidden in the question until the student
              // picks an option — showing them upfront would hint at
              // what's important before they've attempted it themselves.
              terms={userAnswers[current?.id] ? aiTerms : []}
              onTermPress={handleTermPress}
              style={styles.mathjaxText}
            />

          </View>
        )}


        {current?.image && (
          <>
            <TouchableOpacity onPress={() => setImageViewerVisible(true)}>
              <Image
                source={{ uri: `${IMAGE_BASE_URL}/${current.image}` }}
                style={styles.image}
              />
            </TouchableOpacity>
            <ImageViewing
              images={[{ uri: `${IMAGE_BASE_URL}/${current.image}` }]}
              visible={imageViewerVisible}
              onRequestClose={() => setImageViewerVisible(false)}
            />
          </>
        )}

        {displayOptions?.map((opt, idx) => {
          const label = labels[idx];
          const selected = userSelected === label;
          const correct = label === correctOption;
          let bg = "#f8fafc";
          let border = "#e2e8f0";

          if (userSelected) {
            if (correct) {
              bg = "#16a34a33";
              border = "#16a34a";
            }
            if (selected && isWrong) {
              bg = "#dc262633";
              border = "#f14e4eff";
            }
          }

          return (
            <TouchableOpacity
              key={idx}
              style={[styles.optionCard, { backgroundColor: bg, borderColor: border }]}
              onPress={() => handleAnswer(current.id, label)}
              disabled={!!userSelected}
            >
              <View style={[styles.circle, selected && { backgroundColor: isCorrect ? "#16a34a" : "#f14e4eff" }, selected && styles.circleSelected]}>
                <Text style={[styles.circleText, { color: selected ? "#fff" : "#000" }]}>{label}</Text>
              </View>
              <MathJax
                key={`option_${current?.id}_${idx}_${language}`}
                html={cleanHTML(opt, "#000000")}
                style={styles.optionText}
                MathJaxOptions={mjOptions}
              />
            </TouchableOpacity>
          );
        })}

        {userSelected && (
          <View
            style={[
              styles.hintBox,
              {
                backgroundColor: isCorrect ? "#dcfce7" : "#fee2e2",
                borderLeftColor: isCorrect ? "#16a34a" : "#f14e4eff",
              },
            ]}
          >
            <Text
              style={[
                styles.hintTitle,
                { color: isCorrect ? "#16a34a" : "#f14e4eff" },
              ]}
            >
              {isCorrect
                ? `✅ Correct Answer: ${correctOption}`
                : `❌ Correct Answer: ${correctOption}`}
            </Text>
            {current?.hintImage && (
              <TouchableOpacity onPress={() => setHintImageViewerVisible(true)}>
                <Image
                  source={{
                    uri: current.hintImage.startsWith("http")
                      ? current.hintImage
                      : `${IMAGE_BASE_URL}/${current.hintImage.replace(/^\//, "")}`,
                  }}
                  style={styles.image}
                />
              </TouchableOpacity>
            )}
            <ImageViewing
              images={[
                {
                  uri: (current.hintImage || "").startsWith("http")
                    ? current.hintImage
                    : `${IMAGE_BASE_URL}/${(current.hintImage || "").replace(/^\//, "")}`,
                },
              ]}
              visible={hintImageViewerVisible}
              onRequestClose={() => setHintImageViewerVisible(false)}
            />
            {displayHint && (
              <HighlightedMathText
                key={`hint_${current?.id}_${language}`}
                html={cleanHTML(displayHint, "#000000")}
                terms={aiTerms}
                onTermPress={handleTermPress}
                style={styles.hintText}
              />
            )}

          </View>
        )}

        {userSelected && (
          <TouchableOpacity
            style={styles.similarBtn}
            onPress={() => openAiChat(SIMILAR_QUESTION_PROMPT)}
            activeOpacity={0.8}
            accessibilityLabel="Give me a similar question"
          >
            <View style={styles.similarIcon}>
              <Icon name="sparkles" size={18} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.similarTitle}>Give me a similar question</Text>
              <Text style={styles.similarSub}>Practice this concept with Mitos AI</Text>
            </View>
            <Icon name="chevron-forward" size={20} color="#693f86" />
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* NAVIGATION BAR */}
      <View style={[styles.navBarContainer, { paddingBottom: bottomSpacing }]}>
        <View style={styles.navBar}>
          <TouchableOpacity
            onPress={() => setCurrentIndex((i) => Math.max(i - 1, 0))}
            disabled={currentIndex === 0}
            style={styles.navBtn}
          >
            <AntDesign name="arrowleft" color="#fff" size={24} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              if (currentIndex === filteredQuestions.length - 1) {
                handleGoBack(true);
              } else {
                setCurrentIndex((i) => i + 1);
              }
            }}
            style={styles.navBtn}
          >
            {currentIndex === filteredQuestions.length - 1 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ color: "#fff", fontFamily: 'Poppins-Bold', fontSize: 16, marginRight: 4 }}>Finish</Text>
                <Icon name="checkmark-circle-outline" size={20} color="#fff" />
              </View>
            ) : (
              <AntDesign name="arrowright" color="#fff" size={24} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* LIMIT MODAL */}
      <Modal visible={showLimitModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Select Number of Questions</Text>
            {generateLimits(questions.length).map((limit, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => handleLimitSelect(limit)}
                style={styles.limitBtn}
              >
                <Text style={styles.limitText}>
                  {limit === "full"
                    ? `Full (${questions.length})`
                    : `${limit} Questions`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* REPORT MODAL */}
      <Modal visible={reportModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Report Question</Text>
            {REPORT_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt}
                onPress={() => toggleReportOption(opt)}
                style={[
                  styles.reportOption,
                  selectedReportOptions.includes(opt) && styles.reportSelected,
                ]}
              >
                <Text style={styles.reportOptionText}>{opt}</Text>
              </TouchableOpacity>
            ))}

            <TextInput
              value={reportMessage}
              onChangeText={setReportMessage}
              placeholder="Additional details (optional)"
              style={styles.reportInput}
              multiline
            />

            <TouchableOpacity onPress={handleSubmitReport} style={styles.submitBtn}>
              <Text style={{ color: "#fff" }}>Submit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setReportModal(false);
                setReportMessage("");
                setSelectedReportOptions([]);
              }}
              style={styles.cancelBtn}
            >
              <Text style={{ color: "#000" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* NAVIGATION MODAL */}
      <Modal visible={showNavigationModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Navigate to Question</Text>
            <FlatList
              data={filteredQuestions}
              keyExtractor={(item, index) => `nav-${index}`}
              numColumns={5}
              showsVerticalScrollIndicator={true}
              style={{ width: '100%', maxHeight: '90%' }}
              contentContainerStyle={{ paddingBottom: 20 }}
              columnWrapperStyle={{ justifyContent: 'space-around', marginBottom: 10 }}
              renderItem={({ item: q, index }) => {
                const userAns = userAnswers[q.id];
                let bg = "#d2d5d8ff";
                if (userAns)
                  bg = userAns === q.correctOption ? "#16a34a" : "#f14e4eff";
                if (index === currentIndex) bg = "#693f86";
                return (
                  <TouchableOpacity
                    onPress={() => {
                      setCurrentIndex(index);
                      setShowNavigationModal(false);
                    }}
                    style={[styles.navCircle, { backgroundColor: bg }]}
                  >
                    <Text style={{ color: "#000" }}>{index + 1}</Text>
                  </TouchableOpacity>
                );
              }}
            />
            <View style={{ width: '100%', alignItems: 'center', marginTop: 12, marginBottom: 12 }}>
              <TouchableOpacity
                onPress={() => setShowNavigationModal(false)}
                style={{
                  backgroundColor: '#693f86',
                  paddingVertical: 12,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                }}
              >
                <Text style={{ color: "#fff" }}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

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

function cleanHTML(text = "", color = "#000000") {
  if (!text) return "<div></div>";

  let cleaned = text;

  // ----------------------------------------
  // 2️⃣ Keep only single <br> and remove duplicates
  // ----------------------------------------
  cleaned = cleaned
    .replace(/(<br\s*\/?>\s*){2,}/gi, "<br>");  // multiple → single



  // ----------------------------------------
  // 4️⃣ Remove unnecessary extra newlines
  // ----------------------------------------
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n");

  // ----------------------------------------
  // 5️⃣ Disable hyperlinks (non-clickable)
  // ----------------------------------------
  cleaned = cleaned.replace(
    /<a\s+href=["'][^"']*["']/gi,
    "<a style='pointer-events:none;color:inherit;text-decoration:none;'"
  );

  // ----------------------------------------
  // 6️⃣ Wrap final
  // ----------------------------------------
  return `
    <div style="padding:0;margin:0;line-height:1.3;pointer-events:none;color:${color};">
      ${cleaned.trim()}
    </div>
  `;
}


/* ✅ MathJax Options */
const mjOptions = {
  messageStyle: "none",
  extensions: ["tex2jax.js"],
  jax: ["input/TeX", "output/HTML-CSS"],
  tex2jax: {
    inlineMath: [
      ["\\(", "\\)"],
      ["$", "$"],
    ],
    displayMath: [["$$", "$$"], ["\\[", "\\]"]],
    processEscapes: true,
  },
};

/* ✅ STYLES */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    backgroundColor: "#693f86",
    paddingVertical: 14,
    paddingTop: 45,
    paddingHorizontal: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: { fontSize: 18, color: "#fff", fontFamily: 'Poppins-Bold' },
  iconBtn: { padding: 8 },
  langToggle: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
  },
  langToggleText: { color: "#fff", fontFamily: "Poppins-Bold", fontSize: 12 },
  stripRow: { backgroundColor: "#693f86", paddingVertical: 6, paddingHorizontal: 8, marginBottom: 16 },
  stripNumber: { width: 36, height: 36, borderRadius: 20, justifyContent: "center", alignItems: "center", marginRight: 6 },
  stripText: { fontFamily: 'Poppins-Bold', fontSize: 14, color: "#fff" },
  qIndex: { fontSize: 16, fontFamily: 'Poppins-Bold', color: "#1e293b", marginBottom: 6 },
  questionBox: { backgroundColor: "#fff", padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#e2e8f0", marginBottom: 6 },
  mathjaxText: { fontSize: 16, color: "#0f172a", margin: 0, padding: 0 },
  image: { width: "100%", height: 220, resizeMode: "contain", borderRadius: 10 },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginVertical: 4,
  },
  optionText: { flex: 1, fontSize: 15, color: "#0f172a", backgroundColor: "transparent", margin: 0, padding: 0 },
  circle: {
    width: 34,
    height: 34,
    borderRadius: 34,
    borderWidth: 1.5,
    borderColor: "#94a3b8",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  circleText: { fontSize: 15, fontFamily: 'Poppins-Bold' },
  hintBox: { padding: 12, borderRadius: 10, marginTop: 10, borderLeftWidth: 4 },
  hintTitle: { fontFamily: 'Poppins-Bold', fontSize: 16, marginBottom: 8 },
  hintText: { fontSize: 14, color: "#0c4a6e", margin: 0, padding: 0 },
  similarBtn: {
    flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12,
    backgroundColor: "#F3E8FF", borderWidth: 1, borderColor: "#E9D5FF",
    borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14,
  },
  similarIcon: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: "#693f86",
    alignItems: "center", justifyContent: "center",
  },
  similarTitle: { fontFamily: "Poppins-SemiBold", fontSize: 14, color: "#35095e" },
  similarSub: { fontSize: 12, color: "#6B7280", marginTop: 1 },
  navBarContainer: {
    backgroundColor: "#fff" // White background for bottom spacing area
  },
  navBar: { flexDirection: "row", justifyContent: "space-between", backgroundColor: "#693f86" },
  navBtn: { flex: 1, alignItems: "center", paddingVertical: 14 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: 'center', alignItems: 'center', padding: 20, paddingBottom: 0 },

  modalBox: { backgroundColor: "#fff", borderRadius: 12, padding: 12, paddingBottom: 0, width: "100%", maxHeight: "90%" },

  modalTitle: { fontSize: 20, fontFamily: 'Poppins-Bold', marginBottom: 20, textAlign: "center", color: "#693f86" },
  limitBtn: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    paddingVertical: 16,
    borderRadius: 12,
    marginVertical: 6,
    alignItems: "center",
    elevation: 1, // subtle shadow
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  limitText: { fontFamily: 'Poppins-SemiBold', color: "#1f2937", fontSize: 16 },
  reportInput: { minHeight: 80, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8, padding: 8, marginVertical: 10, textAlignVertical: 'top', color: '#000' },
  reportOption: { padding: 10, backgroundColor: "#E5E7EB", borderRadius: 8, marginVertical: 5 },
  reportSelected: { backgroundColor: "#C7D2FE" },
  reportOptionText: { color: '#000', fontSize: 14, fontFamily: 'Poppins-Medium' },
  submitBtn: { backgroundColor: "#693f86", borderRadius: 10, padding: 10, alignItems: "center", marginTop: 10 },
  cancelBtn: { backgroundColor: "#E5E7EB", borderRadius: 10, padding: 10, alignItems: "center", marginTop: 8 },
  navGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", paddingVertical: 10, paddingBottom: 100 },
  navCircle: { width: 42, height: 42, borderRadius: 25, justifyContent: "center", alignItems: "center", margin: 6 },
});
