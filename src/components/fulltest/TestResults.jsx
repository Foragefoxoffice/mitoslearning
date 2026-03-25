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
}) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [showTypeResults, setShowTypeResults] = useState(false);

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

  const aggregateSubjects = () => {
    const agg = {
      Physics: { correct: 0, wrong: 0 },
      Chemistry: { correct: 0, wrong: 0 },
      Biology: { correct: 0, wrong: 0 },
    };

    let used = false;

    Object.values(resultsBySubject || {}).forEach((r) => {
      const key = normalizeToNEET(r?.subjectName);
      if (!key) return;

      agg[key].correct += Number(r?.correct || 0);
      agg[key].wrong += Number(r?.wrong || 0);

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

        {/* Improvement Card */}

        <View style={styles.improvementCard}>
          <View style={styles.improveHeader}>
            <Text style={styles.targetIcon}>🎯</Text>

            <View style={{ flex: 1 }}>
              <Text style={styles.improveTitle}>
                Personalized Improvement Plan
              </Text>

              <Text style={styles.improveSub}>
                Based on your performance analysis
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.improveBtn}
            onPress={() => navigation.navigate("UserAnalytics")}
          >
            <Text style={styles.improveBtnText}>
              Improve My Score
            </Text>

            <Icon name="arrow-forward" size={18} color="#fff" />
          </TouchableOpacity>
        </View>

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
          <TouchableOpacity
            onPress={() => setShowTypeResults(true)}
            style={[styles.actionBtn, styles.outlineBtn]}
          >
            <Icon name="pie-chart-outline" size={20} color="#4F46E5" />
            <Text style={styles.outlineText}>Type Analysis</Text>
          </TouchableOpacity>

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
    width: 28,
    height: 24,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  statBadgeRed: {
    backgroundColor: "#FDE8E8",
    width: 28,
    height: 24,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  statBadgeText: {
    fontSize: 12,
    fontFamily: 'Poppins-Bold',
    color: "#1F2937",
  },
});
