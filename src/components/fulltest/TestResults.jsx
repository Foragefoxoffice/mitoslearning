import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Dimensions,
  FlatList,
} from "react-native";

import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/Ionicons";
import { useSubscription } from "../../contexts/SubscriptionContext";
import TopicVideoModal from "../study/TopicVideoModal";

const getYouTubeVideoId = (url) => {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
};

const { width } = Dimensions.get("window");

export default function TestResults({
  calculateScore,
  totalMarks,
  totalTime,
  timeLeft,
  formatTime,
  userAnswers = {},
  questions = [],
  calculateCorrectAnswers,
  calculateWrongAnswers,
  calculateAccuracy,
  resultsBySubject = {},
  resultsByType = {},
  onShowAnswers,
  onGoBack,
  isTestSeries = false,
  testId = null,
  testName = '',
  resultsByChapter = {},
  // Test series: the test's explanation/solution video (admin "videoUrl"),
  // shown once the student has finished the test.
  solutionVideoUrl = null,
}) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { isPremium } = useSubscription();

  const [showTypeResults, setShowTypeResults] = useState(false);
  const [showChapterResults, setShowChapterResults] = useState(false);
  const [showSolutionVideo, setShowSolutionVideo] = useState(false);

  /* ---------------- SUBJECT AGGREGATION ---------------- */

  const subjects = ["Physics", "Chemistry", "Biology"];

  const MARKS_PER_CORRECT = 4;
  const NEGATIVE_PER_WRONG = 1;

  const normalizeToNEET = (raw = "") => {
    const s = String(raw).toLowerCase();
    if (s.includes("phys")) return "Physics";
    if (s.includes("chem")) return "Chemistry";
    if (s.includes("bio") || s.includes("bot") || s.includes("zoo"))
      return "Biology";
    return null;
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

  const aggregateSubjects = () => {
    const agg = {
      Physics: { correct: 0, wrong: 0, timeSpent: 0 },
      Chemistry: { correct: 0, wrong: 0, timeSpent: 0 },
      Biology: { correct: 0, wrong: 0, timeSpent: 0 },
    };

    let used = false;

    Object.values(resultsBySubject || {}).forEach((r) => {
      const key = normalizeToNEET(r?.subjectName);
      if (!key) return;

      agg[key].correct += Number(r?.correct || 0);
      agg[key].wrong += Number(r?.wrong || 0);
      agg[key].timeSpent += Number(r?.timeSpent || 0);

      used = true;
    });

    if (!used) {
      Object.values(resultsByType || {}).forEach((type) => {
        Object.entries(type?.subjects || {}).forEach(
          ([name, data]) => {
            const key = normalizeToNEET(name);
            if (!key) return;

            agg[key].correct += Number(data?.correct || 0);
            agg[key].wrong += Number(data?.wrong || 0);
          }
        );
      });
    }

    return agg;
  };

  const subjectAgg = aggregateSubjects();

  const processedSubjects = subjects.map((name) => {
    const { correct = 0, wrong = 0 } = subjectAgg[name] || {};
    const marks = correct * MARKS_PER_CORRECT - wrong * NEGATIVE_PER_WRONG;

    return { name, marks };
  });

  const totalTimeSpent = subjects.reduce((sum, s) => sum + (subjectAgg[s]?.timeSpent || 0), 0);
  const hasTimingData = totalTimeSpent > 0;

  /* ---------------- CALCULATIONS ---------------- */

  const attempted = Object.keys(userAnswers || {}).length;

  const unanswered = questions.length - attempted;

  const accuracy = calculateAccuracy();

  const score = calculateScore();

  const timeTaken = totalTime - timeLeft;

  /* ---------------- UI ---------------- */

  return (
    <View style={styles.mainContainer}>
      {/* Back header */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={onGoBack} style={styles.backArrowBtn}>
          <Icon name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Results</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* ================= MAIN SCROLL ================= */}

      <ScrollView
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.container,
          {
            paddingBottom: 150 + insets.bottom,
          },
        ]}
      >
        {/* Header */}

        <View style={styles.headerSection}>
          <Text style={styles.heading}>Test Completed 🎉</Text>
          <Text style={styles.subHeading}>
            Here is your performance summary
          </Text>
        </View>

        {/* Score Cards */}

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={styles.iconCircle}>
              <Icon name="trophy" size={22} color="#4F46E5" />
            </View>

            <Text style={styles.statLabel}>Score</Text>

            <Text style={styles.statValue}>
              {score}
              <Text style={styles.totalMarks}> / {totalMarks}</Text>
            </Text>
          </View>

          <View style={styles.statCard}>
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: "#FEF2F2" },
              ]}
            >
              <Icon name="time" size={22} color="#EF4444" />
            </View>

            <Text style={styles.statLabel}>Time Taken</Text>

            <Text style={[styles.statValue, { color: "#EF4444" }]}>
              {formatTime(timeTaken)}
            </Text>
          </View>
        </View>

        {/* Solution Video (test series, if the admin added one) */}
        {isTestSeries && !!solutionVideoUrl && (
          <TouchableOpacity
            style={styles.solutionVideoCard}
            onPress={() => setShowSolutionVideo(true)}
            activeOpacity={0.85}
          >
            <View style={styles.solutionVideoIcon}>
              <Icon name="play" size={24} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.solutionVideoTitle}>Watch Solution Video</Text>
              <Text style={styles.solutionVideoSub}>Full explanation of this test</Text>
            </View>
            <Icon name="chevron-forward" size={20} color="#DC2626" />
          </TouchableOpacity>
        )}

        {/* Improvement Card */}

        {isTestSeries ? (
          <View style={styles.improvementCard}>
            <View style={styles.improveHeader}>
              <Text style={styles.targetIcon}>📊</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.improveTitle}>Improve Your Score</Text>
                <Text style={styles.improveSub}>Use your test series tools to get better</Text>
              </View>
            </View>
            <View style={styles.tsActionRow}>
              <TouchableOpacity
                style={[styles.tsActionBtn, { backgroundColor: '#EDE9FE' }]}
                onPress={() => testId && navigation.navigate('TestSeriesResultDetail', { testId, testName, tab: 'errors' })}
              >
                <Icon name="close-circle-outline" size={22} color="#7C3AED" />
                <Text style={[styles.tsActionLabel, { color: '#7C3AED' }]}>Error Book</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tsActionBtn, { backgroundColor: '#FEF3C7' }]}
                onPress={() => testId && navigation.navigate('TestSeriesReattempt', { testId, testName })}
              >
                <Icon name="refresh-circle-outline" size={22} color="#D97706" />
                <Text style={[styles.tsActionLabel, { color: '#D97706' }]}>Reattempt</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tsActionBtn, { backgroundColor: '#DBEAFE' }]}
                onPress={() => testId && navigation.navigate('TestSeriesResultDetail', { testId, testName, tab: 'analytics' })}
              >
                <Icon name="bar-chart-outline" size={22} color="#2563EB" />
                <Text style={[styles.tsActionLabel, { color: '#2563EB' }]}>Analytics</Text>
              </TouchableOpacity>
            </View>
            {!isPremium && (
              <TouchableOpacity
                style={styles.premiumUpsellBanner}
                onPress={() => navigation.navigate('Subscription')}
                activeOpacity={0.85}
              >
                <Icon name="star" size={16} color="#FBBF24" />
                <Text style={styles.premiumUpsellText}>Unlock personalized study plans & more with Premium</Text>
                <Icon name="arrow-forward" size={14} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.improvementCard}>
            <View style={styles.improveHeader}>
              <Text style={styles.targetIcon}>🎯</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.improveTitle}>Personalized Improvement Plan</Text>
                <Text style={styles.improveSub}>Based on your performance analysis</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.improveBtn}
              onPress={() => navigation.navigate("UserAnalytics")}
            >
              <Text style={styles.improveBtnText}>Improve My Score</Text>
              <Icon name="arrow-forward" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        )}

        {/* Subjects */}

        <Text style={styles.sectionTitle}>Subject Wise Score</Text>

        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subjectRow}
        >
          {processedSubjects.map(({ name, marks }) => (
            <View
              key={name}
              style={[
                styles.subjectCard,
                styles[`sub${name}`],
              ]}
            >
              <Text style={styles.subjectText}>{name}</Text>

              <Text style={styles.subjectMarks}>{marks}</Text>

              <Text style={styles.subjectLabel}>Marks</Text>
            </View>
          ))}
        </ScrollView>

        {hasTimingData && (
          <View style={styles.timeCard}>
            <Text style={styles.sectionTitle}>Subject Time</Text>
            {subjects.map((name) => {
              const secs = subjectAgg[name]?.timeSpent || 0;
              const pct = totalTimeSpent > 0 ? Math.round((secs / totalTimeSpent) * 100) : 0;
              const subjectColors = { Physics: '#4F46E5', Chemistry: '#D97706', Biology: '#16A34A' };
              const color = subjectColors[name] || '#6B7280';
              return (
                <View key={name} style={styles.timeRow}>
                  <View style={styles.timeRowHeader}>
                    <View style={[styles.timeDot, { backgroundColor: color }]} />
                    <Text style={styles.timeSubjectName}>{name}</Text>
                    <Text style={styles.timeValue}>{formatSeconds(secs)}</Text>
                    <Text style={styles.timePct}>{pct}%</Text>
                  </View>
                  <View style={styles.timeBarBg}>
                    <View style={[styles.timeBarFill, { width: `${pct}%`, backgroundColor: color }]} />
                  </View>
                </View>
              );
            })}
            <Text style={styles.timeTotalLine}>Total tracked: {formatSeconds(totalTimeSpent)}</Text>
          </View>
        )}

        {/* Grid */}

        <Text style={styles.sectionTitle}>Detailed Analysis</Text>

        <View style={styles.gridContainer}>
          <View style={styles.gridItem}>
            <Text style={[styles.gridValue, { color: "#000" }]}>
              {calculateCorrectAnswers()}
            </Text>
            <Text style={[styles.gridLabel, { color: "#10B981" }]}>
              Correct
            </Text>
          </View>

          <View style={styles.gridItem}>
            <Text style={[styles.gridValue, { color: "#000" }]}>
              {calculateWrongAnswers()}
            </Text>
            <Text style={[styles.gridLabel, { color: "#EF4444" }]}>
              Wrong
            </Text>
          </View>

          <View style={styles.gridItem}>
            <Text style={[styles.gridValue, { color: "#000" }]}>{unanswered}</Text>
            <Text style={[styles.gridLabel, { color: "#F59E0B" }]}>
              Unanswered
            </Text>
          </View>

          <View style={styles.gridItem}>
            <Text style={[styles.gridValue, { color: "#000" }]}>{accuracy}%</Text>
            <Text style={[styles.gridLabel, { color: "#6366F1" }]}>
              Accuracy
            </Text>
          </View>
        </View>

        {/* Buttons */}

        <View style={styles.actionSection}>
          <View style={styles.analysisRow}>
            <TouchableOpacity
              onPress={() => setShowChapterResults(true)}
              style={[styles.actionBtn, styles.outlineBtn, { flex: 1 }]}
            >
              <Icon name="book-outline" size={20} color="#059669" />
              <Text style={[styles.outlineText, { color: '#059669' }]}>Chapter Analysis</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowTypeResults(true)}
              style={[styles.actionBtn, styles.outlineBtn, { flex: 1 }]}
            >
              <Icon name="pie-chart-outline" size={20} color="#4F46E5" />
              <Text style={styles.outlineText}>Type Analysis</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => onShowAnswers?.()}
            style={[styles.actionBtn, styles.primaryBtn]}
          >
            <Icon name="list-outline" size={20} color="#fff" />
            <Text style={styles.primaryText}>View Answers</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onGoBack}
            style={styles.backBtn}
          >
            <Text style={styles.backText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {isTestSeries && !!solutionVideoUrl && (
        <TopicVideoModal
          video={showSolutionVideo ? {
            youtubeId: getYouTubeVideoId(solutionVideoUrl),
            youtubeUrl: solutionVideoUrl,
            title: testName ? `${testName} — Solution` : "Solution Video",
          } : null}
          onClose={() => setShowSolutionVideo(false)}
        />
      )}

      {/* ================= CHAPTER MODAL ================= */}

      <Modal visible={showChapterResults} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { height: Dimensions.get('window').height * 0.85 }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: '#000' }]}>Chapter Analysis</Text>
              <TouchableOpacity onPress={() => setShowChapterResults(false)}>
                <Icon name="close-circle" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>
            {Object.keys(resultsByChapter).length === 0 ? (
              <View style={{ alignItems: 'center', paddingTop: 40 }}>
                <Text style={{ color: '#9CA3AF', fontFamily: 'Poppins-Regular', fontSize: 14 }}>
                  No chapter data available
                </Text>
              </View>
            ) : (
              <FlatList
                data={Object.entries(resultsByChapter)}
                keyExtractor={([id]) => String(id)}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 + insets.bottom }}
                style={{ flex: 1 }}
                renderItem={({ item: [id, ch] }) => {
                  const marks = (ch.correct || 0) * 4 - (ch.wrong || 0);
                  const total = (ch.correct || 0) + (ch.wrong || 0);
                  const subjectColor =
                    (ch.subject || '').toLowerCase().includes('phys') ? '#818CF8' :
                    (ch.subject || '').toLowerCase().includes('chem') ? '#FBBF24' : '#34D399';
                  return (
                    <View style={styles.chapterCard}>
                      <View style={styles.chapterCardHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.chapterName}>{ch.chapterName || 'Unknown Chapter'}</Text>
                          <View style={[styles.subjectPill, { backgroundColor: subjectColor + '22' }]}>
                            <Text style={[styles.subjectPillText, { color: subjectColor === '#FBBF24' ? '#92400E' : subjectColor }]}>
                              {ch.subject || '—'}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.chapterMarksBadge}>
                          <Text style={[styles.chapterMarksValue, { color: marks >= 0 ? '#059669' : '#DC2626' }]}>
                            {marks >= 0 ? '+' : ''}{marks}
                          </Text>
                          <Text style={styles.chapterMarksLabel}>marks</Text>
                        </View>
                      </View>
                      <View style={styles.chapterStatsRow}>
                        <View style={styles.chapterStatItem}>
                          <View style={styles.statBadgeGreen}>
                            <Text style={styles.statBadgeText}>{ch.correct || 0}</Text>
                          </View>
                          <Text style={styles.chapterStatLabel}>Correct</Text>
                        </View>
                        <View style={styles.chapterStatItem}>
                          <View style={styles.statBadgeRed}>
                            <Text style={styles.statBadgeText}>{ch.wrong || 0}</Text>
                          </View>
                          <Text style={styles.chapterStatLabel}>Wrong</Text>
                        </View>
                        <View style={styles.chapterStatItem}>
                          <View style={[styles.statBadgeGreen, { backgroundColor: '#F3F4F6' }]}>
                            <Text style={[styles.statBadgeText, { color: '#6B7280' }]}>
                              {(ch.attempted || 0) - total}
                            </Text>
                          </View>
                          <Text style={styles.chapterStatLabel}>Skipped</Text>
                        </View>
                        <View style={styles.chapterStatItem}>
                          <View style={[styles.statBadgeGreen, { backgroundColor: '#EEF2FF' }]}>
                            <Text style={[styles.statBadgeText, { color: '#4F46E5' }]}>
                              {ch.attempted || 0 > 0 ? Math.round(((ch.correct || 0) / (ch.attempted || 1)) * 100) : 0}%
                            </Text>
                          </View>
                          <Text style={styles.chapterStatLabel}>Accuracy</Text>
                        </View>
                      </View>
                    </View>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* ================= TYPE MODAL ================= */}

      <Modal visible={showTypeResults} transparent animationType="slide">

        <View style={styles.modalOverlay}>

          <View style={[styles.modalContent, { height: Dimensions.get('window').height * 0.85 }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: "#000" }]}>
                Question Type Analysis
              </Text>

              <TouchableOpacity
                onPress={() => setShowTypeResults(false)}
              >
                <Icon
                  name="close-circle"
                  size={28}
                  color="#6B7280"
                />
              </TouchableOpacity>
            </View>
            <FlatList
              data={Object.entries(resultsByType || {})}
              keyExtractor={([id]) => id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: 20,
                paddingBottom: 100 + insets.bottom
              }}
              style={{ flex: 1 }}
              ListFooterComponent={() => <View style={{ height: 20 }} />}
              renderItem={({ item: [id, type] }) => (
                <View key={id} style={styles.typeCard}>
                  {/* Header Row */}
                  <View style={styles.typeHeader}>
                    <Text style={styles.typeName}>
                      {type?.typeName || "General"}
                    </Text>
                    <View style={styles.totalBadge}>
                      <Text style={styles.totalBadgeText}>
                        Total: {(type?.correct || 0) + (type?.wrong || 0)}
                      </Text>
                    </View>
                  </View>

                  {/* Table Header */}
                  <View style={styles.tableHeader}>
                    <Text style={[styles.colSubject, styles.thText]}>Subject</Text>
                    <Text style={[styles.colStat, styles.thText]}>Correct</Text>
                    <Text style={[styles.colStat, styles.thText]}>Wrong</Text>
                  </View>

                  {/* Table Rows */}
                  {Object.entries(type?.subjects || {}).map(([name, data]) => (
                    <View key={name} style={styles.tableRow}>
                      <Text style={[styles.colSubject, styles.tdText]}>
                        {name}
                      </Text>

                      <View style={styles.colStat}>
                        <View style={styles.statBadgeGreen}>
                          <Text style={styles.statBadgeText}>{data?.correct || 0}</Text>
                        </View>
                      </View>

                      <View style={styles.colStat}>
                        <View style={styles.statBadgeRed}>
                          <Text style={styles.statBadgeText}>{data?.wrong || 0}</Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            />

          </View>
        </View>

      </Modal>
    </View >
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },

  topBar: {
    backgroundColor: "#693f86",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  backArrowBtn: {
    padding: 6,
    width: 36,
  },
  topBarTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-Bold',
    color: "#fff",
  },

  container: {
    padding: 20,
  },

  headerSection: {
    alignItems: "center",
    marginBottom: 24,
    paddingTop: 12,
  },

  heading: {
    fontSize: 24,
    fontFamily: 'Poppins-ExtraBold',
    color: "#111827",
  },

  subHeading: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 4,
  },

  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },

  statCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    elevation: 2,
  },

  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EEF2FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },

  statLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontFamily: 'Poppins-SemiBold',
  },

  statValue: {
    fontSize: 20,
    fontFamily: 'Poppins-ExtraBold',
    color: "#111827",
  },

  totalMarks: {
    fontSize: 14,
    color: "#9CA3AF",
  },

  solutionVideoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FECACA",
    elevation: 3,
  },
  solutionVideoIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
  },
  solutionVideoTitle: { fontSize: 16, fontFamily: "Poppins-Bold", color: "#111827" },
  solutionVideoSub: { fontSize: 12, fontFamily: "Poppins-Regular", color: "#6B7280", marginTop: 2 },

  improvementCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    elevation: 3,
  },

  improveHeader: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },

  targetIcon: {
    fontSize: 26,
  },

  improveTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: "#374151",
  },

  improveSub: {
    fontSize: 12,
    color: "#6B7280",
  },

  improveBtn: {
    backgroundColor: "#F59E0B",
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },

  improveBtnText: {
    color: "#fff",
    fontFamily: 'Poppins-Bold',
  },

  tsActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  tsActionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
  },
  tsActionLabel: {
    fontSize: 11,
    fontFamily: 'Poppins-Bold',
  },
  premiumUpsellBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#693f86',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  premiumUpsellText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: '#fff',
  },

  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    marginBottom: 12,
    color: "#374151",
  },

  subjectRow: {
    paddingBottom: 8,
    marginBottom: 20,
  },

  subjectCard: {
    width: width * 0.28,
    padding: 16,
    borderRadius: 16,
    marginRight: 12,
    alignItems: "center",
  },

  subPhysics: { backgroundColor: "#818CF8" },
  subChemistry: { backgroundColor: "#FBBF24" },
  subBiology: { backgroundColor: "#34D399" },

  subjectText: {
    color: "#fff",
    fontFamily: 'Poppins-SemiBold',
  },

  subjectMarks: {
    color: "#fff",
    fontSize: 22,
    fontFamily: 'Poppins-ExtraBold',
  },

  subjectLabel: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 10,
  },

  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },

  gridItem: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    elevation: 2,
  },

  gridValue: {
    fontSize: 22,
    fontFamily: 'Poppins-ExtraBold',
    color: "#111827",
  },

  gridLabel: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
  },

  actionSection: {
    gap: 12,
  },

  actionBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    gap: 6,
  },

  primaryBtn: {
    backgroundColor: "#4F46E5",
  },

  outlineBtn: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#fff",
  },

  primaryText: {
    color: "#fff",
    fontFamily: 'Poppins-Bold',
  },

  outlineText: {
    color: "#4F46E5",
    fontFamily: 'Poppins-SemiBold',
  },

  backBtn: {
    alignItems: "center",
    padding: 10,
  },

  backText: {
    color: "#6B7280",
    fontFamily: 'Poppins-SemiBold',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },

  modalContent: {
    backgroundColor: "#F9FAFB",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    // No fixed padding here so FlatList can scroll to edges if needed
    overflow: 'hidden',
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingHorizontal: 20,
    paddingTop: 20,
  },

  modalTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-Bold',
  },

  typeCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },

  typeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    paddingBottom: 8,
  },

  typeName: {
    fontFamily: 'Poppins-Bold',
    color: "#111827",
    fontSize: 15,
    flex: 1,
  },

  totalBadge: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },

  totalBadgeText: {
    color: "#3B82F6",
    fontSize: 10,
    fontFamily: 'Poppins-Bold',
  },

  /* Table Styles */
  tableHeader: {
    flexDirection: "row",
    marginBottom: 8,
    paddingHorizontal: 4,
  },

  tableRow: {
    flexDirection: "row",
    marginBottom: 8,
    alignItems: "center",
    paddingHorizontal: 4,
  },

  colSubject: {
    flex: 2,
  },

  colStat: {
    width: 60,
    alignItems: "center",
  },

  thText: {
    fontSize: 11,
    color: "#9CA3AF",
    fontFamily: 'Poppins-SemiBold',
    textTransform: "uppercase",
  },

  tdText: {
    fontSize: 13,
    color: "#4B5563",
    fontFamily: 'Poppins-Medium',
  },

  statBadgeGreen: {
    backgroundColor: "#DEF7EC",
    minWidth: 28,
    height: 24,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },

  statBadgeRed: {
    backgroundColor: "#FDE8E8",
    minWidth: 28,
    height: 24,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },

  statBadgeText: {
    fontSize: 12,
    fontFamily: 'Poppins-Bold',
    color: "#1F2937",
  },

  analysisRow: {
    flexDirection: 'row',
    gap: 10,
  },

  chapterCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  chapterCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 10,
  },
  chapterName: {
    fontSize: 14,
    fontFamily: 'Poppins-Bold',
    color: '#111827',
    marginBottom: 4,
    flexShrink: 1,
  },
  subjectPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  subjectPillText: {
    fontSize: 11,
    fontFamily: 'Poppins-SemiBold',
  },
  chapterMarksBadge: {
    alignItems: 'center',
    minWidth: 48,
  },
  chapterMarksValue: {
    fontSize: 22,
    fontFamily: 'Poppins-ExtraBold',
  },
  chapterMarksLabel: {
    fontSize: 10,
    color: '#9CA3AF',
    fontFamily: 'Poppins-Regular',
  },
  chapterStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 10,
  },
  chapterStatItem: {
    alignItems: 'center',
    gap: 4,
  },
  chapterStatLabel: {
    fontSize: 10,
    color: '#6B7280',
    fontFamily: 'Poppins-Regular',
  },
  timeCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
    marginBottom: 8,
    elevation: 1,
  },
  timeRow: { marginBottom: 14 },
  timeRowHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 6 },
  timeDot: { width: 8, height: 8, borderRadius: 4 },
  timeSubjectName: { flex: 1, fontSize: 13, fontFamily: 'Poppins-SemiBold', color: '#374151' },
  timeValue: { fontSize: 13, fontFamily: 'Poppins-Bold', color: '#111827' },
  timePct: { fontSize: 12, color: '#9CA3AF', marginLeft: 4, minWidth: 32, textAlign: 'right' },
  timeBarBg: { height: 6, backgroundColor: '#F3F4F6', borderRadius: 3, overflow: 'hidden' },
  timeBarFill: { height: 6, borderRadius: 3 },
  timeTotalLine: { fontSize: 12, color: '#9CA3AF', textAlign: 'right', marginTop: 4 },
});
