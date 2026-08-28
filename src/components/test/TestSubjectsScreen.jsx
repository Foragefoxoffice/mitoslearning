import React, { useEffect, useState, useContext, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchSubjectsByPortions, fetchChaptersBySubject } from "../../utils/api";
import { TestContext } from "../../contexts/TestContext";
import { useSubscription } from "../../contexts/SubscriptionContext";
import RunningLoader from "../RunningLoader";
import PremiumModal from "../PremiumModal";
import { COLORS, FONTS, SPACING, LAYOUT, SHADOWS } from "../../constants/theme";

export default function TestSubjectsScreen({ route, navigation }) {
  const { portionId, needsPremium, isTrialExpired } = route.params || {};
  const { setTestData } = useContext(TestContext);
  const insets = useSafeAreaInsets();

  const [subjects, setSubjects] = useState([]);
  const [expanded, setExpanded] = useState(null);
  const [selectedChapters, setSelectedChapters] = useState({});
  const [loading, setLoading] = useState(true);
  const [questionLimit, setQuestionLimit] = useState(50);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [search, setSearch] = useState("");

  /* ----------------------------- Fetch Data ----------------------------- */
  useEffect(() => {
    const loadSubjects = async () => {
      if (!portionId) return;
      try {
        setLoading(true);
        const subs = await fetchSubjectsByPortions(portionId);
        const subsWithChapters = await Promise.all(
          subs.map(async (s) => {
            const chapters = await fetchChaptersBySubject(s.id);
            return { ...s, chapters };
          })
        );
        setSubjects(subsWithChapters);
        setExpanded(subsWithChapters[0]?.id || null);
      } catch (e) {
        Alert.alert("Error", "Unable to load subjects.");
      } finally {
        setLoading(false);
      }
    };
    loadSubjects();
  }, [portionId]);

  /* ----------------------------- Handlers ----------------------------- */
  const toggleExpand = (id) =>
    setExpanded((prev) => (prev === id ? null : id));

  const toggleChapter = (subjectId, chapterId, name) => {
    setSelectedChapters((prev) => {
      const subjectChapters = prev[subjectId] || {};
      const isSelected = !!subjectChapters[chapterId];
      const updated = {
        ...subjectChapters,
        [chapterId]: isSelected ? undefined : name,
      };
      return { ...prev, [subjectId]: updated };
    });
  };

  const selectAll = (subjectId, chapters) => {
    const allSelected = chapters.every((c) => selectedChapters[subjectId]?.[c.id]);
    setSelectedChapters((prev) => ({
      ...prev,
      [subjectId]: allSelected
        ? {}
        : Object.fromEntries(chapters.map((c) => [c.id, c.name])),
    }));
  };

  const handleStart = () => {
    const selectedIds = Object.values(selectedChapters).flatMap((chaps) =>
      Object.keys(chaps).filter((id) => chaps[id])
    );
    if (!selectedIds.length) {
      Alert.alert("Please select at least one chapter.");
      return;
    }
    setShowLimitModal(true);
  };

  const confirmStart = () => {
    if (needsPremium) {
      setShowLimitModal(false);
      if (isTrialExpired) {
        navigation.navigate('Subscription');
        return;
      }
      setShowPremiumModal(true);
      return;
    }

    const selectedIds = Object.values(selectedChapters).flatMap((chaps) =>
      Object.keys(chaps).filter((id) => chaps[id])
    );
    setTestData({
      testname: "custom-test",
      portionId,
      chapterIds: selectedIds,
      questionLimit,
    });
    setShowLimitModal(false);
    navigation.navigate("TestScreen");
  };

  /* ----------------------------- Filtered Data ----------------------------- */
  const filteredSubjects = useMemo(() => {
    if (!search.trim()) return subjects;
    return subjects
      .map((s) => {
        const chapters = s.chapters.filter((c) =>
          c.name.toLowerCase().includes(search.toLowerCase())
        );
        if (s.name.toLowerCase().includes(search.toLowerCase()) || chapters.length)
          return { ...s, chapters };
        return null;
      })
      .filter(Boolean);
  }, [subjects, search]);

  /* ----------------------------- Colors ----------------------------- */
  const colorMap = {
    Biology: "#32CD32",
    Physics: "#B57170",
    Chemistry: "#E1AD01",
  };

  /* ----------------------------- UI ----------------------------- */
  if (loading)
    return (
      <RunningLoader />
    );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Icon name="arrow-back" size={20} color="#1E3A8A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Customize Test</Text>
        <View style={{ width: 30 }} />
      </View>

      {/* Search */}
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search subjects or chapters..."
        style={styles.searchBox}
      />

      {/* Info */}
      <View style={styles.infoBox}>
        <Icon name="information-circle" size={20} color="#6D28D9" />
        <Text style={styles.infoText}>
          Each NCERT detail is framed in <Text style={{ fontFamily: 'Poppins-Bold' }}>10+</Text> question types.{" "}
          <Text style={{ fontFamily: 'Poppins-Bold' }}>AI Dictionary</Text> and{" "}
          <Text style={{ fontFamily: 'Poppins-Bold' }}>Ask AI</Text> are also available while you take your test.
        </Text>
      </View>

      {/* Content */}
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {filteredSubjects.length === 0 ? (
          <Text style={styles.noResults}>No matching subjects or chapters found.</Text>
        ) : (
          filteredSubjects.map((subject) => {
            const isOpen = expanded === subject.id;
            const bgColor =
              colorMap[
              subject.name.split(" ")[1] || subject.name
              ] || "#64748B";
            const chapters = subject.chapters || [];

            const allSelected =
              chapters.length &&
              chapters.every((c) => selectedChapters[subject.id]?.[c.id]);

            return (
              <View key={subject.id} style={styles.subjectBox}>
                <TouchableOpacity
                  style={[styles.subjectHeader, { backgroundColor: bgColor }]}
                  onPress={() => toggleExpand(subject.id)}
                >
                  <Text style={styles.subjectTitle}>
                    {subject.name} | {chapters.length} Chapters
                  </Text>
                  <Icon
                    name={isOpen ? "chevron-up" : "chevron-down"}
                    size={20}
                    color="#fff"
                  />
                </TouchableOpacity>

                {isOpen && (
                  <View style={styles.subjectBody}>
                    {/* Select All */}
                    <TouchableOpacity
                      style={styles.selectAllBox}
                      onPress={() => selectAll(subject.id, chapters)}
                    >
                      <Icon
                        name={
                          allSelected
                            ? "checkbox-outline"
                            : "square-outline"
                        }
                        size={20}
                        color="#2563EB"
                      />
                      <Text style={styles.selectAllText}>Select All</Text>
                    </TouchableOpacity>

                    {/* Chapters */}
                    {chapters.map((ch) => {
                      const checked =
                        !!selectedChapters[subject.id]?.[ch.id];
                      return (
                        <TouchableOpacity
                          key={ch.id}
                          style={styles.chapterRow}
                          onPress={() =>
                            toggleChapter(subject.id, ch.id, ch.name)
                          }
                        >
                          <Icon
                            name={
                              checked ? "checkbox-outline" : "square-outline"
                            }
                            size={20}
                            color={checked ? "#2563EB" : "#94A3B8"}
                          />
                          <Text style={styles.chapterText}>{ch.name}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { bottom: insets.bottom + SPACING.lg }]}>
        <TouchableOpacity
          onPress={handleStart}
          style={styles.startBtn}
          activeOpacity={0.8}
        >
          <Text style={styles.startText}>Take Your Test →</Text>
        </TouchableOpacity>
      </View>

      {/* Premium Modal */}
      <PremiumModal
        visible={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
      />

      {/* Question Limit Modal */}
      <Modal visible={showLimitModal} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Select Number Of Questions</Text>

            {[50, 100, 180].map((limit) => {
              const selected = questionLimit === limit;
              return (
                <TouchableOpacity
                  key={limit}
                  style={[
                    styles.optionBox,
                    selected && styles.optionSelected,
                  ]}
                  onPress={() => setQuestionLimit(limit)}
                >
                  <View
                    style={[
                      styles.radioCircle,
                      selected && styles.radioActive,
                    ]}
                  />
                  <Text style={styles.optionText}>
                    {limit === "full" ? "Full Test" : `${limit} Questions`}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <View style={styles.modalBtns}>
              <TouchableOpacity
                onPress={() => setShowLimitModal(false)}
                style={[styles.modalBtn, { backgroundColor: "#CDEFE3" }]}
              >
                <Text style={{ color: "#047857", fontFamily: 'Poppins-Bold' }}>
                  Back
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmStart}
                style={[styles.modalBtn, { backgroundColor: "#2563EB" }]}
              >
                <Text style={{ color: "#fff", fontFamily: 'Poppins-Bold' }}>
                  Start Test
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ----------------------------- Styles ----------------------------- */
/* ----------------------------- Styles ----------------------------- */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: SPACING.md,
  },
  headerTitle: {
    fontSize: FONTS.sizes.lg,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text.primary
  },
  iconBtn: {
    backgroundColor: COLORS.surface,
    padding: SPACING.sm,
    borderRadius: LAYOUT.borderRadius.sm,
    ...SHADOWS.sm,
  },
  searchBox: {
    backgroundColor: COLORS.surface,
    marginHorizontal: SPACING.md,
    padding: SPACING.sm,
    borderRadius: LAYOUT.borderRadius.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: FONTS.sizes.md,
    color: COLORS.text.primary,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3E8FF", // Keep or use a theme color like COLORS.infoLight
    padding: SPACING.sm,
    margin: SPACING.md,
    borderRadius: LAYOUT.borderRadius.md,
  },
  infoText: {
    flex: 1,
    color: "#6D28D9",
    marginLeft: SPACING.sm,
    fontSize: FONTS.sizes.sm,
  },
  noResults: {
    textAlign: "center",
    color: COLORS.text.secondary,
    marginTop: SPACING.xl
  },
  subjectBox: {
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm
  },
  subjectHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: SPACING.md,
    borderRadius: LAYOUT.borderRadius.md,
    alignItems: "center",
    ...SHADOWS.sm,
  },
  subjectTitle: {
    color: COLORS.text.light,
    fontFamily: 'Poppins-Bold',
    fontSize: FONTS.sizes.md,
  },
  subjectBody: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: LAYOUT.borderRadius.md,
    marginTop: SPACING.xs,
  },
  selectAllBox: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  selectAllText: {
    marginLeft: SPACING.sm,
    color: COLORS.primary,
    fontFamily: 'Poppins-SemiBold'
  },
  chapterRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 6,
  },
  chapterText: {
    marginLeft: SPACING.sm,
    color: COLORS.text.primary,
    fontSize: FONTS.sizes.sm,
  },
  footer: {
    position: "absolute",
    bottom: SPACING.lg,
    width: "100%",
    alignItems: "center",
  },
  startBtn: {
    backgroundColor: "#2563EB",
    borderRadius: LAYOUT.borderRadius.pill,
    paddingHorizontal: SPACING.xl,
    paddingVertical: 14,
    ...SHADOWS.md,
  },
  startText: {
    color: COLORS.text.light,
    fontFamily: 'Poppins-Bold',
    fontSize: FONTS.sizes.md
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    backgroundColor: COLORS.surface,
    borderRadius: LAYOUT.borderRadius.lg,
    width: "85%",
    padding: SPACING.lg,
    ...SHADOWS.md,
  },
  modalTitle: {
    fontSize: FONTS.sizes.lg,
    fontFamily: 'Poppins-Bold',
    textAlign: "center",
    marginBottom: SPACING.md,
    color: COLORS.primary,
  },
  optionBox: {
    flexDirection: "row",
    alignItems: "center",
    padding: SPACING.md,
    borderRadius: LAYOUT.borderRadius.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
  },
  optionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: "#F0F9FF", // Light primary
  },
  optionText: {
    marginLeft: SPACING.sm,
    color: COLORS.text.primary,
    fontFamily: 'Poppins-Medium'
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.text.secondary,
  },
  radioActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  modalBtns: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: SPACING.md,
  },
  modalBtn: {
    flex: 0.45,
    paddingVertical: SPACING.md,
    borderRadius: LAYOUT.borderRadius.pill,
    alignItems: "center",
  },
});
