import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { usePractice } from "../contexts/PracticeContext";
import BannerCarousel from "../components/BannerCarousel";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, FONTS, SPACING, SHADOWS, LAYOUT, TAB_BAR_HEIGHT } from "../constants/theme";
import ScorePredictorPopup from "../components/ScorePredictorPopup";
import ImprovementPlanPopup from "../components/ImprovementPlanPopup";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSubscription } from "../contexts/SubscriptionContext";
import PremiumModal from "../components/PremiumModal";
import { fetchChatQuota, fetchTodaysDailyChallenge } from "../utils/api";

// Rendered before the Ask Mitos AI card (in FEATURES order).
const TOP_FEATURE_IDS = ["practice", "test", "errorbook", "prevtests"];

const FEATURES = [
  { id: "markbooster",  title: "Mark Booster",    subtitle: "AI-Powered Weak Analysis", iconName: "rocket",        iconBg: ["#ede9fe","#ddd6fe"], iconColor: "#7C3AED", accentColor: "#7C3AED", screen: "UserAnalytics" },
  { id: "practice",     title: "Practice",       subtitle: "Your Personal AI Tutor",   iconName: "flash",         iconBg: ["#d1fae5","#6ee7b7"], iconColor: "#059669", accentColor: "#059669", screen: "PracticeHome" },
  { id: "test",         title: "Test",            subtitle: "Custom Tests & Analysis",  iconName: "clipboard",     iconBg: ["#fef3c7","#fde68a"], iconColor: "#D97706", accentColor: "#D97706", screen: "TestHome" },
  { id: "errorbook",    title: "Error Book",      subtitle: "Learn From Your Mistakes", iconName: "book",          iconBg: ["#fee2e2","#fca5a5"], iconColor: "#DC2626", accentColor: "#DC2626", screen: "ErrorBook" },
  { id: "prevtests",    title: "Past Tests",      subtitle: "Revisit & Retake Tests",   iconName: "time",          iconBg: ["#fce7f3","#f9a8d4"], iconColor: "#DB2777", accentColor: "#DB2777", screen: "MyTests" },
  { id: "leaderboard",  title: "Leaderboard",     subtitle: "Your NEET Rank May Be",    iconName: "trophy",        iconBg: ["#ede9fe","#c4b5fd"], iconColor: "#7C3AED", accentColor: "#7C3AED", screen: "Leaderboard" },
  { id: "studymaterial",title: "Study Material",  subtitle: "Complete Study Materials", iconName: "document-text",        iconBg: ["#cffafe","#67e8f9"], iconColor: "#0891B2", accentColor: "#0891B2", screen: "StudyHome" },
  { id: "freematerial", title: "Free Material",   subtitle: "Downloadable DPP Material",iconName: "gift",          iconBg: ["#d1fae5","#6ee7b7"], iconColor: "#059669", accentColor: "#059669", screen: "FreeMaterialsSubject" },
  { id: "favquestions", title: "Favourites",      subtitle: "Save & Revisit Questions", iconName: "heart",         iconBg: ["#fee2e2","#fca5a5"], iconColor: "#DC2626", accentColor: "#DC2626", screen: "FavoriteQuestions" },
];

function FeatureCard({ item, onPress }) {
  return (
    <TouchableOpacity style={styles.featureCard} onPress={onPress} activeOpacity={0.82}>
      <View style={[styles.featureAccentBar, { backgroundColor: item.accentColor }]} />
      <LinearGradient colors={item.iconBg} style={styles.featureIconWrap}>
        <Icon name={item.iconName} size={20} color={item.iconColor} />
      </LinearGradient>
      <Text style={styles.featureCardTitle}>{item.title}</Text>
      {!!item.subtitle && <Text style={styles.featureCardSub}>{item.subtitle}</Text>}
      <View style={[styles.featureArrow, { backgroundColor: item.accentColor + "18" }]}>
        <Icon name="chevron-forward" size={12} color={item.accentColor} />
      </View>
    </TouchableOpacity>
  );
}

export default function HomeScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { updatePracticeData } = usePractice();
  const [showImprovementPlan, setShowImprovementPlan] = useState(false);
  const [showScorePredictor, setShowScorePredictor] = useState(false);
  const [scoreData, setScoreData] = useState(null);
  const [practiceResume, setPracticeResume] = useState(null);
  const [chatQuota, setChatQuota] = useState(null);
  const [dailyChallenge, setDailyChallenge] = useState(null);
  const { isPremium, subscriptionStatus } = useSubscription();
  // REGISTERED users (never started a trial) get the free-trial popup from
  // the Ask Mitos AI card instead of being sent to the paid plans screen.
  const isRegistered = subscriptionStatus === "REGISTERED";
  const [showTrialModal, setShowTrialModal] = useState(false);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem("analyticsImprovementPopupShown").then((val) => {
        if (val !== "true") setTimeout(() => setShowImprovementPlan(true), 2000);
      });
      AsyncStorage.getItem("practice_session_resume").then((val) => {
        if (val) { try { setPracticeResume(JSON.parse(val)); } catch { setPracticeResume(null); } }
        else setPracticeResume(null);
      });
      // Only premium/trial students can actually use AI Chat — skip the
      // fetch entirely for everyone else rather than let it 403 silently.
      if (isPremium) {
        fetchChatQuota()
          .then((data) => setChatQuota(data))
          .catch(() => setChatQuota(null));
      } else {
        setChatQuota(null);
      }
      fetchTodaysDailyChallenge()
        .then((data) => setDailyChallenge(data?.test ? data : null))
        .catch(() => setDailyChallenge(null));
    }, [isPremium])
  );

  const handleResumePractice = () => {
    if (!practiceResume) return;
    updatePracticeData(practiceResume.practiceData);
    navigation.navigate("Practice", { resumeData: practiceResume });
  };

  const handleStartDailyChallenge = () => {
    if (!dailyChallenge?.test) return;
    navigation.navigate("TestSeriesTests", {
      packageId: dailyChallenge.packageId,
      packageTitle: dailyChallenge.packageTitle,
      openTestId: dailyChallenge.test.id,
    });
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 8 }}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
        {/* Banner */}
        <BannerCarousel />

        {/* Today's Daily Challenge */}
        {dailyChallenge?.test && (
          <View style={{ ...styles.section, marginTop: 0 }}>
            <Text style={styles.sectionTitle}>Daily Challenge</Text>
            <TouchableOpacity
              onPress={handleStartDailyChallenge}
              activeOpacity={0.88}
              style={styles.dailyCardShadow}
            >
              <View style={styles.dailyCard}>
                <LinearGradient
                  colors={["#c2410c", "#ea580c", "#f97316"]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.dailyGrad}>
                  <View style={styles.dailyCircle1} />
                  <View style={styles.dailyRow}>
                    <View style={styles.dailyIconWrap}>
                      <Icon name="flame" size={22} color="#fff" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={styles.dailyBadge}>
                        <Text style={styles.dailyBadgeText}>
                          {dailyChallenge.isToday ? "TODAY'S CHALLENGE" : "DAILY CHALLENGE"}
                        </Text>
                      </View>
                      <Text style={styles.dailyTitle} numberOfLines={1}>{dailyChallenge.test.name}</Text>
                      <Text style={styles.dailyMeta}>
                        {dailyChallenge.test.totalQuestions} Questions · {dailyChallenge.test.duration} min
                      </Text>
                    </View>
                    <View style={styles.dailyArrow}>
                      <Icon name="chevron-forward" size={18} color="#fff" />
                    </View>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* All Features */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>All Features</Text>

          {/* Test Series */}
          <TouchableOpacity
            onPress={() => navigation.navigate("TestSeriesPackages")}
            activeOpacity={0.88}
            style={styles.testSeriesCardShadow}
          >
            <View style={styles.testSeriesCard}>
              <LinearGradient
                colors={["#1e3a8a", "#2563eb", "#6366f1"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.testSeriesGrad}>
                <View style={styles.tsCircle1} />
                <View style={styles.tsCircle2} />
                <View style={styles.testSeriesRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={styles.tsBadge}>
                      <Icon name="star" size={10} color="#fbbf24" />
                      <Text style={styles.tsBadgeText}>NEWLY LAUNCHED</Text>
                    </View>
                    <Text style={styles.tsTitle}>Test Series</Text>
                    <Text style={styles.tsSub}>Your gateway to complete NEET test preparation</Text>
                  </View>
                  <View style={styles.tsArrow}>
                    <Icon name="chevron-forward" size={18} color="#fff" />
                  </View>
                </View>
              </View>
            </View>
          </TouchableOpacity>

          {/* Feature Grid — 2 columns */}
          <View style={styles.grid}>
            {/* Practice + Test lead the grid — the core daily actions. */}
            {FEATURES.filter((f) => TOP_FEATURE_IDS.includes(f.id)).map((item) => (
              <FeatureCard
                key={item.id}
                item={item}
                onPress={() => navigation.navigate(item.screen)}
              />
            ))}
            {chatQuota && (
              <FeatureCard
                item={{
                  id: "askai",
                  title: "Ask Mitos AI",
                  // Trial users get a fixed lifetime allowance, not a daily
                  // reset — showing a countdown mid-trial reads as a paywall
                  // clock, so only premium's daily credit count is shown.
                  subtitle: chatQuota.resets === "daily"
                    ? `${chatQuota.remaining}/${chatQuota.limit} credits today`
                    : "Your Personal AI Tutor",
                  iconName: "sparkles",
                  iconBg: ["#f3eaff", "#e9d5ff"],
                  iconColor: "#693f86",
                  accentColor: "#693f86",
                  screen: "AiChat",
                }}
                // push, not navigate — this call passes NO question params
                // at all (general chat), so if "AiChat" were already
                // mounted from a specific-question visit, navigate() would
                // merge onto it and leave the old questionId/question in
                // place instead of clearing them. push always mounts fresh.
                onPress={() => navigation.push("AiChat")}
              />
            )}
            {/* Registered/expired-trial users get zero AI Chat access
                (requirePremium blocks them entirely, backend-side) — show
                the card anyway so they know the feature exists and what
                they currently have (nothing), tapping straight into the
                upgrade flow instead of a screen that would just 403. */}
            {!isPremium && (
              <FeatureCard
                item={{
                  id: "askai-locked",
                  title: "Ask Mitos AI",
                  subtitle: isRegistered ? "" : "0 credits — Premium feature",
                  iconName: "sparkles",
                  iconBg: ["#f3eaff", "#e9d5ff"],
                  iconColor: "#693f86",
                  accentColor: "#693f86",
                }}
                onPress={() => (isRegistered ? setShowTrialModal(true) : navigation.navigate("Subscription"))}
              />
            )}
            {FEATURES.filter((f) => !TOP_FEATURE_IDS.includes(f.id)).map((item) => (
              <FeatureCard
                key={item.id}
                item={item}
                onPress={() => navigation.navigate(item.screen)}
              />
            ))}
          </View>
        </View>

        {/* Continue Learning */}
        {practiceResume && (() => {
          const total = practiceResume.totalQuestions || 1;
          const answered = practiceResume.answeredCount || 0;
          const percent = Math.round((answered / total) * 100);
          const left = total - answered;
          const label = practiceResume.practiceData?.topicName || "Practice Session";
          return (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Continue Learning</Text>
              <TouchableOpacity style={styles.resumeCard} onPress={handleResumePractice} activeOpacity={0.85}>
                <LinearGradient colors={["#eff6ff", "#dbeafe"]} style={StyleSheet.absoluteFill} />
                <View style={styles.resumeGradient}>
                  <View style={styles.resumeIconWrap}>
                    <Icon name="flash" size={22} color={COLORS.primary} />
                  </View>
                  <View style={styles.resumeInfo}>
                    <Text style={styles.resumeLabel}>RESUME WHERE YOU LEFT OFF</Text>
                    <Text style={styles.resumeTitle} numberOfLines={1}>{label}</Text>
                    <View style={styles.progressBg}>
                      <View style={[styles.progressFill, { width: `${percent}%` }]} />
                    </View>
                    <Text style={styles.resumeMeta}>{percent}% complete · {left} questions left</Text>
                  </View>
                  <Icon name="chevron-forward" size={18} color={COLORS.primary} />
                </View>
              </TouchableOpacity>
            </View>
          );
        })()}

        {/* Score Predictor */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Score Predictor</Text>
          <TouchableOpacity onPress={() => setShowScorePredictor(true)} activeOpacity={0.88} style={styles.scoreCardShadow}>
            <View style={styles.scoreCardClip}>
              <LinearGradient
                colors={["#312e81", "#4c1d95", "#5b21b6"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.scoreCard}>
                <View style={styles.scoreCircle1} />
                <View style={styles.scoreCircle2} />
                <View style={styles.scoreRow}>
                  <View style={styles.scoreLeft}>
                    <View style={styles.scoreBadge}>
                      <Icon name="golf" size={11} color="#fbbf24" />
                      <Text style={styles.scoreBadgeText}>NEET PREDICTED SCORE</Text>
                    </View>
                    <View style={styles.scoreNumRow}>
                      {scoreData
                        ? <><Text style={styles.scoreNum}>{scoreData.total}</Text><Text style={styles.scoreMax}> / 720</Text></>
                        : <ActivityIndicator color="#fff" size="small" style={{ marginVertical: 10 }} />
                      }
                    </View>
                    <Text style={styles.scoreNote}>Based on your recent test performance ✨</Text>
                    <View style={styles.fullReportBtn}>
                      <Text style={styles.fullReportText}>Full Report</Text>
                      <Icon name="chevron-forward" size={13} color="#fff" />
                    </View>
                  </View>
                  <View style={styles.scoreStats}>
                    <View style={styles.scoreStatBox}>
                      <Text style={styles.scoreStatVal} numberOfLines={1} adjustsFontSizeToFit>{scoreData ? `${scoreData.meanAcc}%` : "—"}</Text>
                      <Text style={styles.scoreStatLabel} numberOfLines={1}>Accuracy</Text>
                    </View>
                    <View style={styles.scoreStatBox}>
                      <Icon name="stats-chart" size={20} color="#fff" />
                      <Text style={styles.scoreStatLabel} numberOfLines={1}>Details</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <ScorePredictorPopup
        visible={showScorePredictor}
        onClose={() => setShowScorePredictor(false)}
        onScoresLoaded={(data) => setScoreData(data)}
      />
      <ImprovementPlanPopup
        visible={showImprovementPlan}
        onClose={() => setShowImprovementPlan(false)}
      />
      <PremiumModal
        visible={showTrialModal}
        onClose={() => setShowTrialModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  section: { paddingHorizontal: 16, marginTop: 8 },
  sectionTitle: {
    fontFamily: 'Poppins-Bold',
    fontSize: 20,
    color: COLORS.text.primary,
    marginBottom: 12,
  },

  // ── Resume card ─────────────────────────────────────────────
  resumeCard: { borderRadius: 16, overflow: 'hidden', ...SHADOWS.sm },
  resumeGradient: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, gap: 12,
  },
  resumeIconWrap: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
    ...SHADOWS.sm,
  },
  resumeInfo: { flex: 1 },
  resumeLabel: {
    fontFamily: 'Poppins-Bold',
    fontSize: 9, color: COLORS.primary, letterSpacing: 0.8, marginBottom: 2,
  },
  resumeTitle: {
    fontFamily: 'Poppins-Bold',
    fontSize: 15, color: COLORS.text.primary, marginBottom: 6,
  },
  progressBg: { height: 5, backgroundColor: '#bfdbfe', borderRadius: 3, marginBottom: 5 },
  progressFill: { height: 5, backgroundColor: COLORS.primary, borderRadius: 3 },
  resumeMeta: { fontFamily: 'Poppins-Regular', fontSize: 11, color: '#4B5563' },

  // ── Daily Challenge card ────────────────────────────────────
  dailyCardShadow: { borderRadius: 16, ...SHADOWS.sm },
  dailyCard: { borderRadius: 16, overflow: 'hidden' },
  dailyGrad: { padding: 14, position: 'relative' },
  dailyCircle1: {
    position: 'absolute', width: 100, height: 100, borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.08)', right: -20, top: -30,
  },
  dailyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dailyIconWrap: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  dailyBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 20, alignSelf: 'flex-start', marginBottom: 4,
  },
  dailyBadgeText: { fontFamily: 'Poppins-Bold', fontSize: 9, color: '#fff', letterSpacing: 0.6 },
  dailyTitle: { fontFamily: 'Poppins-Bold', fontSize: 14, color: '#fff', marginBottom: 2 },
  dailyMeta: { fontFamily: 'Poppins-Regular', fontSize: 11, color: 'rgba(255,255,255,0.82)' },
  dailyArrow: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center',
  },

  // ── Test Series card ────────────────────────────────────────
  testSeriesCardShadow: { borderRadius: 18, marginBottom: 10, ...SHADOWS.sm },
  testSeriesCard: { borderRadius: 18, overflow: 'hidden' },
  testSeriesGrad: { padding: 20, position: 'relative' },
  tsCircle1: {
    position: 'absolute', width: 140, height: 140, borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.07)', right: -30, top: -40,
  },
  tsCircle2: {
    position: 'absolute', width: 90, height: 90, borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.05)', right: 70, bottom: -25,
  },
  testSeriesRow: { flexDirection: 'row', alignItems: 'center' },
  tsBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 9, paddingVertical: 4,
    borderRadius: 20, alignSelf: 'flex-start', marginBottom: 8,
  },
  tsBadgeText: { fontFamily: 'Poppins-Bold', fontSize: 9, color: '#fff', letterSpacing: 0.6 },
  tsTitle: { fontFamily: 'Poppins-Bold', fontSize: 26, color: '#fff', marginBottom: 4 },
  tsSub: { fontFamily: 'Poppins-Regular', fontSize: 13, color: 'rgba(255,255,255,0.82)' },
  tsArrow: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center',
  },

  // ── Feature Grid ────────────────────────────────────────────
  grid: {
    flexDirection: 'row', flexWrap: 'wrap',
    gap: 10,
  },
  featureCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    paddingTop: 16,
    overflow: 'hidden',
    flex: 1,
    minWidth: '45%',
    ...SHADOWS.sm,
  },
  featureAccentBar: {
    position: 'absolute', top: 0, left: 0, right: 0,
    height: 3, borderTopLeftRadius: 16, borderTopRightRadius: 16,
  },
  featureIconWrap: {
    width: 42, height: 42, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 10,
  },
  featureCardTitle: {
    fontFamily: 'Poppins-Bold',
    fontSize: 13, color: COLORS.text.primary, marginBottom: 2,
  },
  featureCardSub: {
    fontFamily: 'Poppins-Regular',
    fontSize: 11, color: COLORS.text.secondary, marginBottom: 10,
  },
  featureArrow: {
    width: 26, height: 26, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center',
    alignSelf: 'flex-end',
  },

  // ── Score Predictor ─────────────────────────────────────────
  scoreCardShadow: { borderRadius: 18, ...SHADOWS.sm },
  scoreCardClip: { borderRadius: 18, overflow: 'hidden' },
  scoreCard: {
    borderRadius: 18, padding: 20,
    position: 'relative',
  },
  scoreCircle1: {
    position: 'absolute', width: 170, height: 170, borderRadius: 85,
    backgroundColor: 'rgba(255,255,255,0.05)', right: -40, top: -40,
  },
  scoreCircle2: {
    position: 'absolute', width: 110, height: 110, borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.04)', right: 80, bottom: -30,
  },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-start' },
  scoreLeft: { flex: 1, minWidth: 0 },
  scoreBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  scoreBadgeText: {
    fontFamily: 'Poppins-Bold',
    fontSize: 10, color: '#fbbf24', letterSpacing: 0.5,
  },
  scoreNumRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 6 },
  scoreNum: {
    fontFamily: 'Poppins-Bold',
    fontSize: 52, color: '#fff', lineHeight: 58,
  },
  scoreMax: {
    fontFamily: 'Poppins-Medium',
    fontSize: 18, color: 'rgba(255,255,255,0.6)',
  },
  scoreNote: {
    fontFamily: 'Poppins-Regular',
    fontSize: 12, color: 'rgba(255,255,255,0.6)', marginBottom: 14,
  },
  fullReportBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, alignSelf: 'flex-start',
  },
  fullReportText: {
    fontFamily: 'Poppins-SemiBold',
    fontSize: 13, color: '#fff',
  },
  scoreStats: { flexShrink: 0, gap: 8, marginLeft: 12 },
  scoreStatBox: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12, paddingHorizontal: 10, paddingVertical: 12,
    alignItems: 'center', width: 76,
  },
  scoreStatVal: {
    fontFamily: 'Poppins-Bold',
    fontSize: 17, color: '#fff',
  },
  scoreStatLabel: {
    fontFamily: 'Poppins-Regular',
    fontSize: 10, color: 'rgba(255,255,255,0.7)', marginTop: 2,
  },
});
