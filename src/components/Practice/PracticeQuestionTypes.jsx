import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
  StyleSheet,
  Alert,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import {
  fetchQuestionType,
  fetchQuestionBychapter,
} from "../../utils/api";
import { usePractice } from "../../contexts/PracticeContext";
import { useSubscription } from "../../contexts/SubscriptionContext";
import RunningLoader from "../RunningLoader";

export default function PracticeQuestionTypes({ navigation }) {
  const { practiceData, updatePracticeData } = usePractice();
  const { subscriptionStatus } = useSubscription(); // ✅ Get subscription status
  const chapterId = practiceData?.chapterId;

  const [questionTypes, setQuestionTypes] = useState([]);
  const [selectedQuestionTypes, setSelectedQuestionTypes] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  /* ------------------------ Load Question Types ------------------------ */
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        if (!chapterId) {
          setError("No chapter selected. Please go back and select a chapter.");
          setLoading(false);
          return;
        }

        // ✅ Fetch questions for the selected chapter
        const questionsRes = await fetchQuestionBychapter(chapterId);
        const questions = Array.isArray(questionsRes?.data)
          ? questionsRes.data
          : [];

        if (questions.length === 0) {
          setError("No questions found for this chapter.");
          setLoading(false);
          return;
        }

        // ✅ Extract unique question type IDs from questions
        const questionTypeIds = [
          ...new Set(questions.map((q) => q.questionTypeId).filter(Boolean)),
        ];

        // ✅ Fetch all available question types
        const typesRes = await fetchQuestionType();
        const allTypes = Array.isArray(typesRes?.data) ? typesRes.data : [];

        // ✅ Filter only types that are available in this chapter
        const chapterTypes = allTypes.filter((t) =>
          questionTypeIds.includes(t.id)
        );

        // ✅ Custom Sort Order
        const customOrder = [
          "Previous Year Questions",
          "Previous Year Questions-Part 1",
          "Previous Year Questions-Part 2",
          "Assertion & Reason Questions",
          "Picture Based Questions",
          "Match Questions",
          "NCERT Exemplar Questions",
        ];

        const sortedTypes = chapterTypes.sort((a, b) => {
          const indexA = customOrder.indexOf(a.name);
          const indexB = customOrder.indexOf(b.name);

          // If both are in the custom list, sort by their order in the list
          if (indexA !== -1 && indexB !== -1) {
            return indexA - indexB;
          }

          // If only A is in the list, move it to the end (B comes first)
          if (indexA !== -1) return 1;

          // If only B is in the list, move it to the end (A comes first)
          if (indexB !== -1) return -1;

          // If neither is in the list, sort alphabetically
          return a.name.localeCompare(b.name);
        });

        setQuestionTypes(sortedTypes);
        setSelectedQuestionTypes([]);
        setSelectAll(false);
      } catch (err) {
        console.error("Error loading question types:", err);
        setError("Unable to load question types. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [chapterId]);

  /* --------------------------- Helper --------------------------- */
  const isRegisteredUser = () => subscriptionStatus === 'REGISTERED';

  /* --------------------------- Search Filter & Sorting --------------------------- */
  const filteredTypes = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    let types = questionTypes;

    if (term) {
      types = questionTypes.filter((t) =>
        (t.name || "").toLowerCase().includes(term)
      );
    }

    // ✅ Sort: Free types first for REGISTERED users
    if (isRegisteredUser()) {
      return [
        ...types.filter(t => !t.isPremium), // Free types
        ...types.filter(t => t.isPremium)   // Premium types
      ];
    }

    return types;
  }, [questionTypes, searchTerm, subscriptionStatus]);

  /* ----------------------- Checkbox Handlers --------------------------- */
  const toggleType = (id, type = null) => {
    // ✅ Check if type is locked for REGISTERED users
    if (type && type.isPremium && isRegisteredUser()) {
      Alert.alert(
        "🔒 Premium Question Type",
        "This question type is only available for Trial and Premium users. Please upgrade to access.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Upgrade Now",
            onPress: () => navigation.navigate("Subscription")
          }
        ]
      );
      return;
    }

    setSelectedQuestionTypes((prev) => {
      let updated;
      if (prev.includes(id)) {
        updated = prev.filter((x) => x !== id);
      } else {
        updated = [...prev, id];
      }

      // Check if all *allowed* types are selected
      const allowedTypes = isRegisteredUser()
        ? filteredTypes.filter(t => !t.isPremium)
        : filteredTypes;

      setSelectAll(updated.length === allowedTypes.length && updated.length > 0);
      return updated;
    });
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedQuestionTypes([]);
      setSelectAll(false);
    } else {
      // ✅ Only select allowed types for REGISTERED users
      const allowedTypes = isRegisteredUser()
        ? filteredTypes.filter(t => !t.isPremium)
        : filteredTypes;

      if (isRegisteredUser() && allowedTypes.length < filteredTypes.length) {
        Alert.alert(
          "ℹ️ Limited Access",
          `As a registered user, you can only select ${allowedTypes.length} free question types. Upgrade to access all types.`,
          [
            {
              text: "Select Free Types",
              onPress: () => {
                const allIds = allowedTypes.map((t) => t.id);
                setSelectedQuestionTypes(allIds);
                setSelectAll(true);
              }
            },
            { text: "Upgrade Now", onPress: () => navigation.navigate("Subscription") }
          ]
        );
        return;
      }

      const allIds = allowedTypes.map((t) => t.id);
      setSelectedQuestionTypes(allIds);
      setSelectAll(true);
    }
  };

  /* ----------------------- Start Practice --------------------------- */
  const handleStartPractice = () => {
    if (!chapterId) {
      alert("Please select a chapter first.");
      return;
    }

    if (selectedQuestionTypes.length === 0) {
      alert("Please select at least one question type.");
      return;
    }

    // ✅ Clear topics and save selected question types
    updatePracticeData({
      subjectId: practiceData.subjectId, // ✅ Keep subjectId
      chapterId, // ✅ Keep chapterId
      topicIds: null,
      selectedQuestionTypes,
    });

    navigation.navigate("Practice");
  };

  /* --------------------------- UI STATES --------------------------- */
  if (loading) {
    return (
      <RunningLoader />
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={{ color: "red", textAlign: "center" }}>{error}</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={{ color: "#2563EB", marginTop: 10 }}>← Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const noMatches =
    !loading && !error && filteredTypes.length === 0 && searchTerm.trim();

  /* --------------------------- MAIN UI --------------------------- */
  return (
    <View style={styles.container}>
      {/* Header */}
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.iconBtn}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }} // ✅ Bigger touch area
        >
          <Icon name="arrow-back" size={20} color="#1E3A8A" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Select Question Types</Text>
      </View>


      {/* Search */}
      <View style={styles.searchContainer}>
        <Icon name="search-outline" size={18} color="#6B7280" />
        <TextInput
          placeholder="Search question types..."
          value={searchTerm}
          onChangeText={setSearchTerm}
          style={styles.searchInput}
          placeholderTextColor="#9CA3AF"
        />
      </View>

      {noMatches ? (
        <Text style={styles.noMatch}>No types match your search.</Text>
      ) : (
        <ScrollView contentContainerStyle={styles.listContainer}>
          {/* Select All Option */}
          {filteredTypes.length > 0 && (
            <TouchableOpacity
              style={styles.row}
              onPress={handleSelectAll}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.checkbox,
                  selectAll && styles.checkboxActive,
                ]}
              >
                {selectAll && <Icon name="checkmark" size={14} color="#fff" />}
              </View>
              <Text style={styles.label}>
                Select All ({filteredTypes.length} Types)
              </Text>
            </TouchableOpacity>
          )}

          {/* Question Type Rows */}
          {filteredTypes.map((type, index) => {
            const isSelected = selectedQuestionTypes.includes(type.id);
            const isLocked = type.isPremium && isRegisteredUser();

            // Show header if this is the first premium type in the sorted list for registered users
            const showPremiumHeader = isRegisteredUser() && type.isPremium && (index === 0 || !filteredTypes[index - 1].isPremium);

            return (
              <React.Fragment key={type.id}>

                <TouchableOpacity
                  style={[
                    styles.row,
                    isLocked && styles.lockedRow
                  ]}
                  onPress={() => toggleType(type.id, type)}
                  activeOpacity={0.8}
                  disabled={false}
                >
                  <View
                    style={[
                      styles.checkbox,
                      isSelected && styles.checkboxActive,
                      isLocked && styles.checkboxLocked,
                    ]}
                  >
                    {isSelected && !isLocked && <Icon name="checkmark" size={14} color="#fff" />}
                    {isLocked && <Icon name="lock-closed" size={12} color="#9CA3AF" />}
                  </View>
                  <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Text style={[styles.label, isLocked && styles.lockedText]}>{type.name}</Text>
                    {isLocked && (
                      <View style={styles.premiumBadge}>
                        <Icon name="lock-closed" size={12} color="#EF4444" />
                        <Text style={styles.premiumText}>Premium</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              </React.Fragment>
            );
          })}
        </ScrollView>
      )}

      {/* Start Button */}
      <TouchableOpacity
        style={[
          styles.practiceBtn,
          { opacity: selectedQuestionTypes.length ? 1 : 0.6 },
        ]}
        onPress={handleStartPractice}
        disabled={!selectedQuestionTypes.length}
      >
        <Text style={styles.practiceBtnText}>Let's Practice →</Text>
      </TouchableOpacity>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   STYLES                                   */
/* -------------------------------------------------------------------------- */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB", padding: 20 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginLeft: 10,
  },
  iconBtn: {
    padding: 8,
    backgroundColor: "#E0E7FF",
    borderRadius: 8,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  searchInput: { flex: 1, marginLeft: 8, color: "#111827" },
  listContainer: { paddingBottom: 100 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderColor: "#9CA3AF",
    borderRadius: 5,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  checkboxActive: { backgroundColor: "#2563EB", borderColor: "#2563EB" },
  label: { fontSize: 14, color: "#111827" },
  noMatch: {
    textAlign: "center",
    color: "#6B7280",
    fontSize: 14,
    marginTop: 20,
  },
  practiceBtn: {
    backgroundColor: "#2563EB",
    borderRadius: 25,
    paddingVertical: 14,
    alignItems: "center",
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
  },
  practiceBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  lockedRow: {
    opacity: 0.6,
    backgroundColor: "#F9FAFB",
  },
  checkboxLocked: {
    backgroundColor: "#F3F4F6",
    borderColor: "#D1D5DB",
  },
  lockedText: {
    color: "#6B7280",
  },
  premiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  premiumText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#EF4444",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  sectionHeaderText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
