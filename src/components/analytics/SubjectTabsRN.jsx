import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation } from "@react-navigation/native";
import { usePractice } from "../../contexts/PracticeContext";
import { useSubscription } from "../../contexts/SubscriptionContext";
import PremiumModal from "../../components/PremiumModal";
import { groupForRN, buildPracticePayload } from "./subjectTabsHelpers";

const COLORS = {
  blue: "#017ACC",
  green: "#31CA31",
  red: "#EF4444",
  border: "rgba(0,122,204,0.25)",
  muted: "#6b7280",
  title: "#0f172a",
};

export default function SubjectTabsRN({ results = [], selectedMonth }) {
  const navigation = useNavigation();
  const { updatePracticeData } = usePractice();
  const { isPremium } = useSubscription(); // ✅ Get premium status (checks trial expiry date)

  const dataMap = useMemo(() => groupForRN(results), [results]);

  const [activeMode, setActiveMode] = useState("chapter");
  const [activeSubjectKey, setActiveSubjectKey] = useState(null);

  // ⭐ NEW: Visible rows count
  const [visibleCount, setVisibleCount] = useState(5);

  // State for Premium Modal
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  // Select data based on selectedMonth or default to latest
  const data = useMemo(() => {
    if (!dataMap || dataMap.size === 0) return null;
    if (selectedMonth && dataMap.has(selectedMonth)) {
      return dataMap.get(selectedMonth);
    }
    // Fallback to latest if no month selected (or not found)
    const months = Array.from(dataMap.keys()).sort((a, b) => new Date(b) - new Date(a));
    return months.length > 0 ? dataMap.get(months[0]) : null;
  }, [dataMap, selectedMonth]);

  if (!data) return null;

  const section =
    activeMode === "chapter" ? data.resultsByChapter :
    activeMode === "type" ? data.resultsByType :
    data.resultsByTopic;

  const subjectKeys = useMemo(() => {
    const set = new Set();
    Object.values(section).forEach((row) => {
      Object.keys(row.subjects || {}).forEach((s) => set.add(s));
    });
    const arr = Array.from(set);
    if (!activeSubjectKey && arr.length) setActiveSubjectKey(arr[0]);
    return arr;
  }, [section]);

  const rows = Object.entries(section)
    .filter(([_, m]) => activeSubjectKey && m.subjects?.[activeSubjectKey])
    .map(([name, metrics]) => {
      const s = metrics.subjects[activeSubjectKey];
      const attempted = s.attempted || 0;
      const correct = s.correct || 0;
      const wrong = s.wrong || 0;
      const acc = attempted ? Math.round((correct / attempted) * 100) : 0;
      const wAcc = attempted ? Math.round((wrong / attempted) * 100) : 0;
      return { name, displayName: metrics.topicName ?? name, metrics, attempted, correct, wrong, acc, wAcc };
    })
    .sort((a, b) => b.wAcc - a.wAcc);

  // ✅ User is locked if they don't have premium access
  const isLocked = !isPremium;

  const practice = (row) => {
    if (isLocked) {
      navigation.navigate("Subscription");
      return;
    }

    updatePracticeData(buildPracticePayload(activeMode, row, activeSubjectKey));
    navigation.navigate("Practice");
  };

  return (
    <View style={styles.wrap}>

      {/* MODE SWITCH */}
      <View style={styles.switchRow}>
        <TouchableOpacity
          onPress={() => {
            setActiveMode("chapter");
            setVisibleCount(5);
          }}
          style={[styles.switchBtn, activeMode === "chapter" && styles.switchBtnActive]}
        >
          <Text style={[styles.switchTxt, activeMode === "chapter" && styles.switchTxtActive]}>
            Weak Chapters
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setActiveMode("topic");
            setVisibleCount(5);
          }}
          style={[styles.switchBtn, activeMode === "topic" && styles.switchBtnActive]}
        >
          <Text style={[styles.switchTxt, activeMode === "topic" && styles.switchTxtActive]}>
            Weak Topics
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setActiveMode("type");
            setVisibleCount(5);
          }}
          style={[styles.switchBtn, activeMode === "type" && styles.switchBtnActive]}
        >
          <Text style={[styles.switchTxt, activeMode === "type" && styles.switchTxtActive]}>
            Weak Types
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.infoContainer}>
        <Icon name="information-circle" size={16} color={COLORS.blue} />
        <Text style={styles.infoText}>
          Performance snapshot based on your tests
        </Text>
      </View>
      {/* SUBJECT CHIPS */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
        {subjectKeys.map((s) => (
          <TouchableOpacity
            key={s}
            onPress={() => {
              setActiveSubjectKey(s);
              setVisibleCount(5);
            }}
            style={[styles.chip, activeSubjectKey === s && styles.chipActive]}
          >
            <Text style={[styles.chipTxt, activeSubjectKey === s && styles.chipTxtActive]}>{s}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* HEADER */}
      <View style={styles.headerCard}>
        <Text style={styles.headerTitle}>
          {activeMode === "chapter" ? "Chapters that Need Focus" :
            activeMode === "type" ? "Question Types that Need Focus" :
            "Topics that Need Focus"}
        </Text>
      </View>

      {/* ROWS — only first visibleCount */}
      {rows.slice(0, visibleCount).map((row) => (
        <View key={row.name} style={styles.rowCard}>

          <View style={{ flex: 1 }}>
            <Text style={styles.chapterName}>{row.displayName}</Text>
            {activeMode === "topic" && (
              <Text style={styles.fromChapterText}>
                From: {Object.keys(row.metrics.chapters || {}).join(', ') || 'Unknown Chapter'}
              </Text>
            )}

            <View style={styles.rowStats}>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Attempted</Text>
                <Text style={styles.statValue}>{row.attempted}</Text>
              </View>

              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Correct</Text>
                <Text style={[styles.statValue, { color: COLORS.blue }]}>{row.correct}</Text>
              </View>

              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Wrong</Text>
                <Text style={[styles.statValue, { color: COLORS.red }]}>{row.wrong}</Text>
              </View>

              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Correct %</Text>
                <Text style={[styles.statValue, { color: COLORS.blue }]}>{row.acc}%</Text>
              </View>

              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Wrong %</Text>
                <Text style={[styles.statValue, { color: COLORS.red }]}>{row.wAcc}%</Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={styles.practiceButton}
            onPress={() => practice(row)}
          >
            <Text style={styles.practiceButtonText}>
              {activeMode === "chapter" ? "Improve this Chapter" :
                activeMode === "type" ? "Improve this Question Type" :
                "Improve this Topic"}
            </Text>
          </TouchableOpacity>

        </View>
      ))}

      {/* VIEW MORE */}
      {rows.length > visibleCount && (
        <TouchableOpacity
          onPress={() => setVisibleCount(visibleCount + 5)}
          style={styles.viewMoreBtn}
        >
          <Text style={styles.viewMoreTxt}>View More</Text>
        </TouchableOpacity>
      )}

      {/* SHOW LESS */}
      {visibleCount > 5 && visibleCount >= rows.length && (
        <TouchableOpacity
          onPress={() => setVisibleCount(5)}
          style={styles.showLessBtn}
        >
          <Text style={styles.showLessTxt}>Show Less</Text>
        </TouchableOpacity>
      )}

      {/* Premium Modal */}
      <PremiumModal
        visible={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  switchRow: {
    flexDirection: "row",
    marginBottom: 12,
    gap: 6,
    backgroundColor: "#f1f5f9",
    borderRadius: 10,
    padding: 4,
  },
  infoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${COLORS.blue}10`,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.muted,
    lineHeight: 16,
  },
  switchBtn: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: "transparent",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },

  switchBtnActive: {
    backgroundColor: COLORS.green,
  },

  switchTxt: {
    color: COLORS.muted,
    fontFamily: 'Poppins-Bold',
    fontSize: 12,
    textAlign: 'center',
  },

  switchTxtActive: {
    color: "#fff",
  },

  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 10,
  },

  chipActive: {
    backgroundColor: COLORS.blue,
    borderColor: COLORS.blue,
  },

  chipTxt: {
    color: COLORS.title,
    fontFamily: 'Poppins-Bold',
  },

  chipTxtActive: {
    color: "#fff",
  },

  headerCard: {
    backgroundColor: COLORS.blue,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 12,
  },

  headerTitle: {
    color: "#fff",
    fontFamily: 'Poppins-ExtraBold',
    fontSize: 15,
  },

  rowCard: {
    backgroundColor: "#ffffff",
    padding: 14,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  chapterName: {
    fontSize: 15,
    fontFamily: 'Poppins-Bold',
    color: COLORS.title,
    marginBottom: 8,
  },

  fromChapterText: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.muted,
    marginTop: -4,
    marginBottom: 8,
  },

  rowStats: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 18,
    rowGap: 6,
  },

  statItem: {
    minWidth: 70,
  },

  statLabel: {
    fontSize: 12,
    color: COLORS.muted,
  },

  statValue: {
    fontSize: 14,
    fontFamily: 'Poppins-Bold',
    color: COLORS.title,
  },

  practiceButton: {
    backgroundColor: COLORS.green,
    paddingVertical: 10,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    marginTop: 10,
  },

  practiceButtonText: {
    color: "#fff",
    fontFamily: 'Poppins-ExtraBold',
    fontSize: 13,
  },

  viewMoreBtn: {
    paddingVertical: 12,
    backgroundColor: COLORS.blue,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
  },

  viewMoreTxt: {
    color: "#fff",
    fontFamily: 'Poppins-ExtraBold',
  },

  showLessBtn: {
    paddingVertical: 12,
    backgroundColor: COLORS.red,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
  },

  showLessTxt: {
    color: "#fff",
    fontFamily: 'Poppins-ExtraBold',
  },
});
