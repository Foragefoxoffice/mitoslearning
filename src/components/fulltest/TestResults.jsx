import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Image, ScrollView, Modal, Dimensions } from "react-native";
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
  const [showTypeResults, setShowTypeResults] = useState(false);

  const subjects = ["Physics", "Chemistry", "Biology"];
  const MARKS_PER_CORRECT = 4;
  const NEGATIVE_PER_WRONG = 1;

  const normalizeToNEET = (raw = "") => {
    const s = String(raw).toLowerCase();
    if (s.includes("phys")) return "Physics";
    if (s.includes("chem")) return "Chemistry";
    if (s.includes("bio") || s.includes("bot") || s.includes("zoo")) return "Biology";
    return null;
  };

  const aggregateSubjects = () => {
    const agg = { Physics: { correct: 0, wrong: 0 }, Chemistry: { correct: 0, wrong: 0 }, Biology: { correct: 0, wrong: 0 } };
    const rbsValues = Object.values(resultsBySubject || {});
    let usedSource = false;

    if (rbsValues.length > 0) {
      for (const r of rbsValues) {
        const key = normalizeToNEET(r?.subjectName || r?.name || r?.subject);
        if (!key) continue;
        agg[key].correct += Number(r?.correct || 0);
        agg[key].wrong += Number(r?.wrong || 0);
        usedSource = true;
      }
    }

    if (!usedSource) {
      for (const typeData of Object.values(resultsByType || {})) {
        const subjectsMap = typeData?.subjects || {};
        for (const [subjName, subjData] of Object.entries(subjectsMap)) {
          const key = normalizeToNEET(subjName);
          if (!key) continue;
          agg[key].correct += Number(subjData?.correct || 0);
          agg[key].wrong += Number(subjData?.wrong || 0);
        }
      }
    }

    return agg;
  };

  const subjectAgg = aggregateSubjects();

  const processedSubjects = subjects.map((name) => {
    const { correct = 0, wrong = 0 } = subjectAgg[name] || {};
    const marks = correct * MARKS_PER_CORRECT - wrong * NEGATIVE_PER_WRONG;
    return { name, marks };
  });

  const attempted = Object.keys(userAnswers || {}).length;
  const unanswered = questions.length - attempted;
  const accuracy = calculateAccuracy();
  const score = calculateScore();
  const timeTaken = totalTime - timeLeft;

  return (
    <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
      <View style={styles.container}>
        {/* Header Section */}
        <View style={styles.headerSection}>
          <Image
            source={require("../../assets/image/done.png")}
            style={styles.trophy}
            resizeMode="contain"
          />
          <Text style={styles.heading}>Test Completed!</Text>
          <Text style={styles.subHeading}>Here is your performance summary</Text>
        </View>

        {/* Main Stats Cards */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, styles.scoreCard]}>
            <View style={styles.iconCircle}>
              <Icon name="trophy" size={24} color="#4F46E5" />
            </View>
            <Text style={styles.statLabel}>Score</Text>
            <Text style={styles.statValue}>
              {score} <Text style={styles.totalMarks}>/ {totalMarks}</Text>
            </Text>
          </View>

          <View style={[styles.statCard, styles.timeCard]}>
            <View style={[styles.iconCircle, { backgroundColor: "#FEF2F2" }]}>
              <Icon name="time" size={24} color="#EF4444" />
            </View>
            <Text style={styles.statLabel}>Time Taken</Text>
            <Text style={[styles.statValue, { color: "#EF4444" }]}>
              {formatTime(timeTaken)}
            </Text>
          </View>
        </View>

        {/* Subject Performance */}
        <Text style={styles.sectionTitle}>Subject Wise Score</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subjectRow}>
          {processedSubjects.map(({ name, marks }) => (
            <View key={name} style={[styles.subjectCard, styles[`sub${name}`]]}>
              <Text style={styles.subjectText}>{name}</Text>
              <Text style={styles.subjectMarks}>{marks}</Text>
              <Text style={styles.subjectLabel}>Marks</Text>
            </View>
          ))}
        </ScrollView>

        {/* Detailed Stats Grid */}
        <Text style={styles.sectionTitle}>Detailed Analysis</Text>
        <View style={styles.gridContainer}>
          <View style={styles.gridItem}>
            <Text style={styles.gridValue}>{calculateCorrectAnswers()}</Text>
            <Text style={[styles.gridLabel, { color: "#10B981" }]}>Correct</Text>
            <View style={[styles.progressBar, { backgroundColor: "#10B981", width: "100%" }]} />
          </View>

          <View style={styles.gridItem}>
            <Text style={styles.gridValue}>{calculateWrongAnswers()}</Text>
            <Text style={[styles.gridLabel, { color: "#EF4444" }]}>Wrong</Text>
            <View style={[styles.progressBar, { backgroundColor: "#EF4444", width: "100%" }]} />
          </View>

          <View style={styles.gridItem}>
            <Text style={styles.gridValue}>{unanswered}</Text>
            <Text style={[styles.gridLabel, { color: "#F59E0B" }]}>Unanswered</Text>
            <View style={[styles.progressBar, { backgroundColor: "#F59E0B", width: "100%" }]} />
          </View>

          <View style={styles.gridItem}>
            <Text style={styles.gridValue}>{accuracy}%</Text>
            <Text style={[styles.gridLabel, { color: "#6366F1" }]}>Accuracy</Text>
            <View style={[styles.progressBar, { backgroundColor: "#6366F1", width: `${accuracy}%` }]} />
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionSection}>
          <TouchableOpacity
            onPress={() => setShowTypeResults(true)}
            style={[styles.actionButton, styles.outlineButton]}
          >
            <Icon name="pie-chart-outline" size={20} color="#4F46E5" />
            <Text style={styles.outlineButtonText}>Type Analysis</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onShowAnswers?.(true)}
            style={[styles.actionButton, styles.primaryButton]}
          >
            <Icon name="list-outline" size={20} color="#fff" />
            <Text style={styles.primaryButtonText}>View Answers</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onGoBack}
            style={[styles.actionButton, styles.secondaryButton]}
          >
            <Text style={styles.secondaryButtonText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Type Analysis Modal */}
      <Modal visible={showTypeResults} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Question Type Analysis</Text>
              <TouchableOpacity onPress={() => setShowTypeResults(false)}>
                <Icon name="close-circle" size={28} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {Object.entries(resultsByType || {}).map(([typeId, typeData]) => (
                <View key={typeId} style={styles.typeCard}>
                  <View style={styles.typeCardHeader}>
                    <Text style={styles.typeName}>{typeData?.typeName || "General"}</Text>
                    <View style={styles.badgeContainer}>
                      <View style={[styles.badge, { backgroundColor: "#ECFDF5" }]}>
                        <Text style={[styles.badgeText, { color: "#059669" }]}>✓ {typeData?.correct ?? 0}</Text>
                      </View>
                      <View style={[styles.badge, { backgroundColor: "#FEF2F2" }]}>
                        <Text style={[styles.badgeText, { color: "#DC2626" }]}>✗ {typeData?.wrong ?? 0}</Text>
                      </View>
                    </View>
                  </View>

                  {Object.entries(typeData?.subjects || {}).map(([subName, subData]) => (
                    <View key={subName} style={styles.subjectRowItem}>
                      <Text style={styles.subName}>{subName}</Text>
                      <Text style={styles.subStats}>
                        {subData?.correct ?? 0} Correct • {subData?.wrong ?? 0} Wrong
                      </Text>
                    </View>
                  ))}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  container: {
    padding: 20,
    paddingBottom: 40,
  },
  headerSection: {
    alignItems: "center",
    marginBottom: 24,
  },
  trophy: {
    width: 120,
    height: 120,
    marginBottom: 16,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 4,
  },
  subHeading: {
    fontSize: 14,
    color: "#6B7280",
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
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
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
    fontWeight: "600",
    marginBottom: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },
  totalMarks: {
    fontSize: 14,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 12,
    marginLeft: 4,
  },
  subjectRow: {
    paddingBottom: 8, // For shadow visibility
    marginBottom: 16,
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
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  subjectMarks: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "800",
  },
  subjectLabel: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 10,
    fontWeight: "600",
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  gridItem: {
    width: "48%", // Approx 2 columns
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  gridValue: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 4,
  },
  gridLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    opacity: 0.2,
  },
  actionSection: {
    gap: 12,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  primaryButton: {
    backgroundColor: "#4F46E5",
    shadowColor: "#4F46E5",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  outlineButton: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  outlineButtonText: {
    color: "#4F46E5",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    backgroundColor: "transparent",
  },
  secondaryButtonText: {
    color: "#6B7280",
    fontSize: 16,
    fontWeight: "600",
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#F9FAFB",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: "85%",
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  typeCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  typeCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  typeName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    flex: 1,
  },
  badgeContainer: {
    flexDirection: "row",
    gap: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  subjectRowItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  subName: {
    fontSize: 14,
    color: "#4B5563",
    fontWeight: "500",
  },
  subStats: {
    fontSize: 12,
    color: "#9CA3AF",
  },
});
