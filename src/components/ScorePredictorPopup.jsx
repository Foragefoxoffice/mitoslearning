import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Dimensions,
  ScrollView,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { fetchResultByUser } from "../utils/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width } = Dimensions.get("window");

// Circular Progress Component
const CircularProgress = ({ percentage, size = 80, strokeWidth = 8, color }) => {
  const animatedValue = useRef(new Animated.Value(0)).current;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: percentage,
      duration: 1500,
      useNativeDriver: true,
    }).start();
  }, [percentage]);

  const strokeDashoffset = animatedValue.interpolate({
    inputRange: [0, 100],
    outputRange: [circumference, 0],
  });

  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: strokeWidth,
          borderColor: `${color}20`,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text style={{ fontSize: 16, fontFamily: 'Poppins-Bold', color: color }}>
          {Math.round(percentage)}%
        </Text>
      </View>
      <Animated.View
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: strokeWidth,
          borderColor: color,
          borderRightColor: "transparent",
          borderBottomColor: "transparent",
          transform: [
            {
              rotate: animatedValue.interpolate({
                inputRange: [0, 100],
                outputRange: ["0deg", "360deg"],
              }),
            },
          ],
        }}
      />
    </View>
  );
};

export default function ScorePredictorPopup({ visible, onClose, onScoresLoaded }) {
  const [loading, setLoading] = useState(true);
  const [scores, setScores] = useState(null);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadScoreData();
  }, []);

  useEffect(() => {
    if (visible) {
      slideAnim.setValue(0);
      fadeAnim.setValue(0);
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 1,
          tension: 50,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const loadScoreData = async () => {
    try {
      setLoading(true);

      const userId = await AsyncStorage.getItem("userId");
      console.log("User ID for Score Predictor:", userId);
      const res = await fetchResultByUser(Number(userId));

      const tests = Array.isArray(res?.data) ? res.data : [];

      // Filter for last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const recentTests = tests.filter(t => {
        if (!t.createdAt) return false;
        return new Date(t.createdAt) >= thirtyDaysAgo;
      });

      if (recentTests.length === 0) {
        const fallback = {
          total: 645,
          meanAcc: 88,
          subjectScores: { Physics: 160, Chemistry: 165, Biology: 320 },
          isEmpty: true,
        };
        setScores(fallback);
        onScoresLoaded?.(fallback);
        setLoading(false);
        return;
      }

      const { total, scores: subjectScores, meanAcc } = calculatePrediction(recentTests);

      const result = { total, subjectScores, meanAcc };
      setScores(result);
      onScoresLoaded?.(result);
    } catch (err) {
      console.log("Score Predictor Error:", err);
      const fallback = {
        total: 645,
        meanAcc: 88,
        subjectScores: { Physics: 160, Chemistry: 165, Biology: 320 },
        isEmpty: true,
      };
      setScores(fallback);
      onScoresLoaded?.(fallback);
    } finally {
      setLoading(false);
    }
  };

  const calculatePrediction = (tests) => {
    const FACTOR = { Physics: 1.8, Chemistry: 1.8, Biology: 3.6 };

    let stats = {
      Physics: { attempted: 0, correct: 0 },
      Chemistry: { attempted: 0, correct: 0 },
      Biology: { attempted: 0, correct: 0 },
    };

    tests.forEach((t) => {
      const subjectResult = t?.resultsBySubject ? JSON.parse(t.resultsBySubject) : {};

      Object.values(subjectResult).forEach((item) => {
        const name = item.subjectName?.toLowerCase();
        let subject = null;

        if (name.includes("physics")) subject = "Physics";
        if (name.includes("chemistry")) subject = "Chemistry";
        if (name.includes("biology")) subject = "Biology";

        if (!subject) return;

        const correct = Number(item.correct || 0);
        const wrong = Number(item.wrong || 0);

        stats[subject].attempted += correct + wrong;
        stats[subject].correct += correct;
      });
    });

    const accuracy = (c, a) => (a > 0 ? (c / a) * 100 : 0);

    const acc = {
      Physics: accuracy(stats.Physics.correct, stats.Physics.attempted),
      Chemistry: accuracy(stats.Chemistry.correct, stats.Chemistry.attempted),
      Biology: accuracy(stats.Biology.correct, stats.Biology.attempted),
    };

    const subjectScores = {
      Physics: Math.min(180, acc.Physics * FACTOR.Physics),
      Chemistry: Math.min(180, acc.Chemistry * FACTOR.Chemistry),
      Biology: Math.min(360, acc.Biology * FACTOR.Biology),
    };

    const total =
      subjectScores.Physics + subjectScores.Chemistry + subjectScores.Biology;

    return {
      total: Math.round(total),
      meanAcc: Math.round((acc.Physics + acc.Chemistry + acc.Biology) / 3),
      scores: subjectScores,
    };
  };

  const getRankEstimate = (score) => {
    if (score >= 650) return "Top 1000";
    if (score >= 600) return "Top 5000";
    if (score >= 550) return "Top 10000";
    if (score >= 500) return "Top 25000";
    if (score >= 450) return "Top 50000";
    return "Improve My Score";
  };

  const handleImproveScore = () => {
    onClose?.();
    navigation.navigate("UserAnalytics");
  };

  const getPerformanceLevel = (percentage) => {
    if (percentage >= 80) return { text: "Excellent", color: "#10B981", icon: "trophy" };
    if (percentage >= 60) return { text: "Good", color: "#3B82F6", icon: "thumbs-up" };
    if (percentage >= 40) return { text: "Average", color: "#F59E0B", icon: "alert-circle" };
    return { text: "Needs Work", color: "#EF4444", icon: "alert" };
  };

  const subjectConfig = {
    Physics: { icon: "nuclear", color: "#3B82F6", max: 180 },
    Chemistry: { icon: "flask", color: "#F59E0B", max: 180 },
    Biology: { icon: "leaf", color: "#10B981", max: 360 },
  };

  return (
    <>
      {/* Modal */}
      <Modal visible={!!visible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <Animated.View
            style={[
              styles.modalBox,
              {
                opacity: fadeAnim,
                overflow: "visible",
                transform: [
                  {
                    translateY: slideAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [300, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {/* Plain solid header, no LinearGradient — this app's
                react-native-linear-gradient build doesn't reliably center
                content inside a flexDirection:'row' gradient (same bug hit
                in AlreadyLoggedInModal and AiChatScreen's header; the
                column-layout "Predicted Score" gradient below is fine,
                which fits — this is specifically a row-axis issue). */}
            <View style={[styles.headerGradient, { backgroundColor: "#6D28D9" }]}>
              <Text style={styles.title}>🎯 NEET Score Predictor</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => onClose?.()}
              >
                <Icon name="close-circle" size={28} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* onStartShouldSetResponderCapture={() => true} removed — it
                forces this ScrollView to capture React Native's GLOBAL
                touch responder for every touch starting inside it. That
                responder claim isn't scoped to this screen; if it isn't
                released cleanly when this modal closes, later touches
                elsewhere (e.g. back on Home) can get silently swallowed
                while things outside the normal responder chain — the
                native tab bar, the native header — keep working. Matches
                the exact symptom reported: Home's content frozen after
                using this popup, header/bottom nav unaffected. Standard
                ScrollView + keyboardShouldPersistTaps already handles
                nested-touchable scrolling without this override. */}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                flexGrow: 1,
                padding: 20,
                paddingBottom: 140 + insets.bottom,
              }}
            >


              {loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color="#8B5CF6" />
                  <Text style={styles.loadingText}>Analyzing your performance...</Text>
                </View>
              ) : (
                <>
                  {/* Total Score Card — plain solid background, no
                      LinearGradient. This one didn't size itself to fit
                      all its children: the rank badge (the last child,
                      containing a nested TouchableOpacity) was getting
                      clipped/cut off at the card's bottom edge, only a
                      sliver of it visible. Same underlying unreliability
                      as the row-layout header bugs fixed elsewhere in this
                      screen and AlreadyLoggedInModal/AiChatScreen — not
                      worth trusting this library's sizing further here. */}
                  <View style={[styles.totalScoreCard, { backgroundColor: "#7C3AED" }]}>
                    <Text style={styles.totalScoreLabel}>Predicted Score</Text>
                    <Text style={styles.totalScoreValue}>
                      {scores.total} <Text style={styles.totalScoreMax}>/ 720</Text>
                    </Text>
                    <View style={styles.rankBadge}>
                      <Icon name="ribbon" size={16} color="#FCD34D" />
                      <TouchableOpacity onPress={handleImproveScore}>
                        <Text style={[styles.rankText, { textDecorationLine: 'underline' }]}>{getRankEstimate(scores.total)}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Performance Tagline */}
                  <Text style={styles.performanceTagline}>
                    Based on your recent test performance ✨
                  </Text>

                  {/* Suggested Focus Areas */}
                  <View style={styles.focusAreaSection}>
                    <View style={styles.focusPill}>
                      <Text style={styles.focusPillText}>✨ Suggested Focus Areas ✏️✨</Text>
                    </View>
                    <Text style={styles.focusStrategyText}>
                      Target weak chapters first → Practice by NEET question patterns
                      {"\n"}— Track progress consistently
                    </Text>
                  </View>



                  {/* Overall Performance */}
                  {/* <View style={styles.performanceCard}>
                    <View style={styles.performanceHeader}>
                      <Icon
                        name={getPerformanceLevel(scores.meanAcc).icon}
                        size={24}
                        color={getPerformanceLevel(scores.meanAcc).color}
                      />
                      <Text style={styles.performanceTitle}>Overall Performance</Text>
                    </View>
                    <Text
                      style={[
                        styles.performanceLevel,
                        { color: getPerformanceLevel(scores.meanAcc).color },
                      ]}
                    >
                      {getPerformanceLevel(scores.meanAcc).text}
                    </Text>
                    <Text style={styles.performanceAccuracy}>
                      Average Accuracy: {scores.meanAcc}%
                    </Text>
                  </View> */}

                  {/* Subject Cards */}
                  <Text style={styles.sectionTitle}>Subject-wise Analysis</Text>

                  {Object.entries(subjectConfig).map(([subject, config], index) => {
                    const score = Math.round(scores.subjectScores[subject]);
                    const percentage = (score / config.max) * 100;

                    return (
                      <Animated.View
                        key={subject}
                        style={[
                          styles.subjectCard,
                          {
                            opacity: fadeAnim,
                            transform: [
                              {
                                translateX: slideAnim.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [-50, 0],
                                }),
                              },
                            ],
                          },
                        ]}
                      >
                        <View style={styles.subjectHeader}>
                          <View style={styles.subjectTitleRow}>
                            <View
                              style={[
                                styles.subjectIconContainer,
                                { backgroundColor: `${config.color}20` },
                              ]}
                            >
                              <Icon name={config.icon} size={24} color={config.color} />
                            </View>
                            <View style={styles.subjectInfo}>
                              <Text style={styles.subjectName}>{subject}</Text>
                              <Text style={styles.subjectMaxScore}>Max: {config.max}</Text>
                            </View>
                          </View>
                          <CircularProgress
                            percentage={percentage}
                            size={70}
                            strokeWidth={6}
                            color={config.color}
                          />
                        </View>

                        <View style={styles.scoreRow}>
                          <Text style={styles.scoreLabel}>Predicted Score:</Text>
                          <Text style={[styles.scoreValue, { color: config.color, fontSize: 18 }]}>
                            {score} <Text style={{ fontSize: 14, color: '#9CA3AF' }}>/ {config.max}</Text>
                          </Text>
                        </View>

                        {/* Progress Bar */}
                        <View style={styles.progressBarContainer}>
                          <Animated.View
                            style={[
                              styles.progressBar,
                              {
                                backgroundColor: config.color,
                                width: `${percentage}%`,
                                transform: [
                                  {
                                    scaleX: slideAnim.interpolate({
                                      inputRange: [0, 1],
                                      outputRange: [0, 1],
                                    }),
                                  },
                                ],
                                transformOrigin: 'left',
                              },
                            ]}
                          />
                        </View>

                        {/* Improve Button */}
                        <TouchableOpacity
                          style={[styles.improveBtn, { borderColor: config.color }]}
                          onPress={handleImproveScore}
                        >
                          <Text style={[styles.improveBtnText, { color: config.color }]}>
                            Improve {subject}
                          </Text>
                          <Icon name="arrow-forward" size={14} color={config.color} />
                        </TouchableOpacity>
                      </Animated.View>
                    );
                  })}

                  {/* Info Text - How Score is Calculated */}
                  <View style={styles.infoCard}>
                    <View style={styles.infoHeader}>
                      <Icon name="information-circle" size={20} color="#3B82F6" />
                      <Text style={styles.infoTitle}>How is this calculated?</Text>
                    </View>
                    <Text style={styles.infoText}>
                      Your score prediction is calculated based on your test average performance across all subjects.
                    </Text>
                  </View>

                  {/* Tips Section */}
                  <View style={styles.tipsCard}>
                    <View style={styles.tipsHeader}>
                      <Icon name="bulb" size={20} color="#F59E0B" />
                      <Text style={styles.tipsTitle}>Pro Tip</Text>
                    </View>
                    <Text style={styles.tipsText}>
                      Focus on improving your weakest subject to maximize your overall score.
                      Consistent practice is key to NEET success! 🚀
                    </Text>
                  </View>



                  {scores?.isEmpty && (
                    <View style={[StyleSheet.absoluteFill, styles.blurOverlay]}>
                      <View style={styles.blurContent}>
                        <Icon name="lock-closed" size={40} color="#fff" />
                        <Text style={styles.blurTitle}>Prediction Locked</Text>
                        <Text style={styles.blurText}>Take at least one test to unlock your score prediction</Text>
                        <TouchableOpacity
                          style={styles.takeTestBtn}
                          onPress={() => {
                            onClose?.();
                            navigation.navigate("TestHome");
                          }}
                        >
                          <Text style={styles.takeTestBtnText}>Take Test Now</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </>
              )}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalBox: {
    backgroundColor: "#F9FAFB",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    maxHeight: Dimensions.get("window").height * 0.9,
    elevation: 20,
  },
  headerGradient: {
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 22,
    fontFamily: 'Poppins-ExtraBold',
    color: "#fff",
  },
  closeBtn: {
    padding: 4,
  },
  scrollContent: {
    padding: 20,
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6B7280",
    fontFamily: 'Poppins-SemiBold',
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-Bold',
    color: "#374151",
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 40,
  },
  totalScoreCard: {
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    marginBottom: 20,
    elevation: 8,
    shadowColor: "#8B5CF6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  totalScoreLabel: {
    fontSize: 14,
    color: "#E9D5FF",
    fontFamily: 'Poppins-SemiBold',
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  totalScoreValue: {
    fontSize: 56,
    fontFamily: 'Poppins-ExtraBold',
    color: "#fff",
    marginVertical: 8,
  },
  totalScoreMax: {
    fontSize: 16,
    color: "#E9D5FF",
    fontFamily: 'Poppins-SemiBold',
  },
  rankBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 12,
    gap: 6,
  },
  rankText: {
    color: "#FCD34D",
    fontFamily: 'Poppins-Bold',
    fontSize: 14,
  },
  infoCard: {
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  infoTitle: {
    fontSize: 14,
    fontFamily: 'Poppins-Bold',
    color: "#1E40AF",
  },
  infoText: {
    fontSize: 13,
    color: "#1E3A8A",
    lineHeight: 18,
  },
  performanceCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  performanceHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  performanceTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: "#374151",
  },
  performanceLevel: {
    fontSize: 24,
    fontFamily: 'Poppins-ExtraBold',
    marginBottom: 4,
  },
  performanceAccuracy: {
    fontSize: 14,
    color: "#6B7280",
    fontFamily: 'Poppins-SemiBold',
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-ExtraBold',
    color: "#374151",
    marginBottom: 16,
    marginTop: 8,
  },
  subjectCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  subjectHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  subjectTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  subjectIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  subjectInfo: {
    gap: 2,
  },
  subjectName: {
    fontSize: 18,
    fontFamily: 'Poppins-Bold',
    color: "#374151",
  },
  subjectMaxScore: {
    fontSize: 12,
    color: "#6B7280",
    fontFamily: 'Poppins-SemiBold',
  },
  scoreRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  scoreLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontFamily: 'Poppins-SemiBold',
  },
  scoreValue: {
    fontSize: 20,
    fontFamily: 'Poppins-ExtraBold',
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBar: {
    height: "100%",
    borderRadius: 4,
  },
  tipsCard: {
    backgroundColor: "#FFFBEB",
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  tipsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  tipsTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: "#92400E",
  },
  tipsText: {
    fontSize: 14,
    color: "#78350F",
    lineHeight: 20,
  },
  improveBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 8,
    gap: 6,
  },
  improveBtnText: {
    fontFamily: 'Poppins-Bold',
    fontSize: 13,
  },
  blurOverlay: {
    backgroundColor: 'rgba(255, 255, 255, 0.7)', // "little bit blur" - more transparent
    justifyContent: 'flex-start', // Move to top
    alignItems: 'center',
    zIndex: 10,
    paddingTop: 250, // Add spacing from top
  },
  blurContent: {
    backgroundColor: 'rgba(0,0,0,0.8)',
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    width: '80%',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  blurTitle: {
    color: '#fff',
    fontSize: 18,
    fontFamily: 'Poppins-Bold',
    marginTop: 12,
  },
  blurText: {
    color: '#D1D5DB',
    textAlign: 'center',
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
  },
  takeTestBtn: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 15,
  },
  takeTestBtnText: {
    color: '#fff',
    fontFamily: 'Poppins-Bold',
    fontSize: 14,
  },
  performanceTagline: {
    textAlign: 'center',
    color: '#6B7280',
    fontSize: 14,
    marginBottom: 24,
    marginTop: -10,
  },
  focusAreaSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  focusPill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E0E7FF',
  },
  focusPillText: {
    color: '#4F46E5',
    fontFamily: 'Poppins-Bold',
    fontSize: 14,
  },
  focusStrategyText: {
    textAlign: 'center',
    color: '#4B5563',
    fontSize: 13,
    lineHeight: 20,
    paddingHorizontal: 20,
  },
  increaseScoreCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  increaseScoreTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: '#111',
    marginBottom: 12,
  },
  strategyBox: {
    backgroundColor: '#F5F3FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  strategyBoxText: {
    color: '#5B21B6',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricsText: {
    color: '#6B7280',
    fontSize: 12,
  },
});
