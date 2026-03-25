import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation } from "@react-navigation/native";
import { usePractice } from "../../contexts/PracticeContext";
import { useSubscription } from "../../contexts/SubscriptionContext";
import PremiumModal from "../../components/PremiumModal";

const COLORS = {
  blue: "#017ACC",
  green: "#31CA31",
  red: "#EF4444",
  border: "rgba(0,122,204,0.25)",
  muted: "#6b7280",
  title: "#0f172a",
};

const safeParse = (v) => {
  try {
    return v ? JSON.parse(v) : {};
  } catch {
    return {};
  }
};

function groupForRN(results) {
  const byMonth = new Map();

  results.forEach((t) => {
    if (!t?.createdAt) return;

    const monthKey = new Date(t.createdAt).toISOString().slice(0, 7);
    const monthLabel = new Date(t.createdAt).toLocaleString("en", { month: "long", year: "numeric" });

    if (!byMonth.has(monthKey))
      byMonth.set(monthKey, {
        monthKey,
        monthLabel,
        resultsByType: {},
        resultsByChapter: {},
        resultsBySubject: safeParse(t.resultsBySubject),
      });

    const bucket = byMonth.get(monthKey);
    const rbt = safeParse(t.resultsByType);
    const rbc = safeParse(t.resultsByChapter);

    // WRONG BY TYPE
    Object.entries(rbt).forEach(([typeId, d]) => {
      const typeName = d.typeName || `Type ${typeId}`;
      if (!bucket.resultsByType[typeName]) {
        bucket.resultsByType[typeName] = { typeId, attempted: 0, correct: 0, wrong: 0, subjects: {} };
      }
      bucket.resultsByType[typeName].attempted += d.attempted || 0;
      bucket.resultsByType[typeName].correct += d.correct || 0;
      bucket.resultsByType[typeName].wrong += d.wrong || 0;

      Object.entries(d.subjects || {}).forEach(([subj, sm]) => {
        if (!bucket.resultsByType[typeName].subjects[subj]) {
          bucket.resultsByType[typeName].subjects[subj] = { subjectId: sm.subjectId, attempted: 0, correct: 0, wrong: 0 };
        }
        bucket.resultsByType[typeName].subjects[subj].attempted += sm.attempted || 0;
        bucket.resultsByType[typeName].subjects[subj].correct += sm.correct || 0;
        bucket.resultsByType[typeName].subjects[subj].wrong += sm.wrong || 0;
      });
    });

    // WRONG BY CHAPTER
    Object.entries(rbc).forEach(([chapterId, d]) => {
      const chapterName = d.chapterName || chapterId;
      if (!bucket.resultsByChapter[chapterName]) {
        bucket.resultsByChapter[chapterName] = {
          chapterId,
          attempted: 0,
          correct: 0,
          wrong: 0,
          subjects: {},
        };
      }
      bucket.resultsByChapter[chapterName].attempted += d.attempted || 0;
      bucket.resultsByChapter[chapterName].correct += d.correct || 0;
      bucket.resultsByChapter[chapterName].wrong += d.wrong || 0;

      const subj = d.subject || "Unknown";
      if (!bucket.resultsByChapter[chapterName].subjects[subj]) {
        bucket.resultsByChapter[chapterName].subjects[subj] = {
          subjectId: d.subjectId,
          attempted: 0,
          correct: 0,
          wrong: 0,
        };
      }
      bucket.resultsByChapter[chapterName].subjects[subj].attempted += d.attempted || 0;
      bucket.resultsByChapter[chapterName].subjects[subj].correct += d.correct || 0;
      bucket.resultsByChapter[chapterName].subjects[subj].wrong += d.wrong || 0;
    });
  });

  const months = Array.from(byMonth.keys()).sort((a, b) => new Date(b) - new Date(a));
  // Return all data map to allow selection
  return byMonth;
}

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
    activeMode === "chapter" ? data.resultsByChapter : data.resultsByType;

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
      return { name, metrics, attempted, correct, wrong, acc, wAcc };
    })
    .sort((a, b) => b.wAcc - a.wAcc);

  // ✅ User is locked if they don't have premium access
  const isLocked = !isPremium;

  const practice = (row) => {
    if (isLocked) {
      navigation.navigate("Subscription");
      return;
    }

    if (activeMode === "chapter") {
      updatePracticeData({
        chapterId: row.metrics.chapterId,
        subjectId: row.metrics.subjects?.[activeSubjectKey]?.subjectId || null,
        topicIds: null,
        selectedQuestionTypes: [],
        from: "analytics",
      });
    } else {
      updatePracticeData({
        chapterId: null,
        subjectId: row.metrics.subjects?.[activeSubjectKey]?.subjectId || null,
        topicIds: null,
        selectedQuestionTypes: [row.metrics.typeId],
        from: "analytics",
      });
    }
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
            setActiveMode("type");
            setVisibleCount(5);
          }}
          style={[styles.switchBtn, activeMode === "type" && styles.switchBtnActive]}
        >
          <Text style={[styles.switchTxt, activeMode === "type" && styles.switchTxtActive]}>
            Weak Question Types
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
          {activeMode === "chapter" ? "Chapters that Need Focus" : "Question Types that Need Focus"}
        </Text>
      </View>

      {/* ROWS — only first visibleCount */}
      {rows.slice(0, visibleCount).map((row) => (
        <View key={row.name} style={styles.rowCard}>

          <View style={{ flex: 1 }}>
            <Text style={styles.chapterName}>{row.name}</Text>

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
              {activeMode === "chapter" ? "Improve this Chapter" : "Improve this Question Type"}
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
    gap: 10,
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
    paddingVertical: 10,
    backgroundColor: "#f1f5f9",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },

  switchBtnActive: {
    backgroundColor: COLORS.green,
  },

  switchTxt: {
    color: COLORS.title,
    fontFamily: 'Poppins-Bold',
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
