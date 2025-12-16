import React, { useEffect, useState } from "react";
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
import { fetchTopics, fetchQuestionByTopic } from "../../utils/api";
import { usePractice } from "../../contexts/PracticeContext";
import { useSubscription } from "../../contexts/SubscriptionContext";
import RunningLoader from "../RunningLoader";

export default function PracticeTopics({ navigation }) {
  const { practiceData, updatePracticeData } = usePractice();
  const { subscriptionStatus } = useSubscription(); // ✅ Get subscription status
  const { chapterId } = practiceData || {};

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  /* --------------------------- FETCH TOPICS --------------------------- */
  useEffect(() => {
    const loadTopics = async () => {
      try {
        if (!chapterId) {
          setError("No chapter selected. Please go back and select a chapter.");
          setLoading(false);
          return;
        }

        const response = await fetchTopics(chapterId);
        const { data } = response;

        const topicsWithCount = await Promise.all(
          data.map(async (topic) => {
            const res = await fetchQuestionByTopic(topic.id);
            return { ...topic, questionCount: res?.data?.length || 0 };
          })
        );

        setTopics(topicsWithCount.filter((t) => t.questionCount > 0));
      } catch (err) {
        console.error("Error loading topics:", err);
        setError("Failed to load topics. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    loadTopics();
  }, [chapterId]);

  /* --------------------------- HELPER: Check if user is REGISTERED --------------------------- */
  const isRegisteredUser = () => subscriptionStatus === 'REGISTERED';

  /* --------------------------- SELECTION LOGIC --------------------------- */
  const toggleTopic = (id, topic = null) => {
    // ✅ Check if topic is locked for REGISTERED users
    if (topic && topic.isPremium && isRegisteredUser()) {
      Alert.alert(
        "🔒 Premium Topic Locked",
        "This topic is only available for Trial and Premium users. Please upgrade to access.",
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

    setSelectedTopics((prev) => {
      // If clicking on "full" when it's already selected → deselect everything
      if (id === "full" && prev.includes("full")) {
        return [];
      }

      // If clicking on "full" when it's not selected → select everything (only non-premium for REGISTERED)
      if (id === "full" && !prev.includes("full")) {
        const allowedTopics = isRegisteredUser()
          ? topics.filter(t => !t.isPremium).map(t => t.id)
          : topics.map((t) => t.id);
        return ["full", ...allowedTopics];
      }

      // If full chapter is selected and user clicks any individual topic
      if (prev.includes("full") && id !== "full") {
        // Remove "full" and the clicked topic, keep all others
        const otherTopics = topics.map((t) => t.id).filter((topicId) => topicId !== id);
        return otherTopics;
      }

      // Normal individual topic toggle
      if (prev.includes(id)) {
        return prev.filter((t) => t !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const handleFullChapter = () => {
    // ✅ Check if REGISTERED user trying to select full chapter with premium topics
    if (isRegisteredUser()) {
      const hasPremiumTopics = topics.some(t => t.isPremium);
      if (hasPremiumTopics) {
        const allowedCount = topics.filter(t => !t.isPremium).length;
        Alert.alert(
          "ℹ️ Limited Access",
          `As a registered user, you can only select ${allowedCount} free topic${allowedCount !== 1 ? 's' : ''} from this chapter. Upgrade to access all ${topics.length} topics.`,
          [
            { text: "Select Free Topics", onPress: () => toggleTopic("full") },
            { text: "Upgrade Now", onPress: () => navigation.navigate("Subscription") }
          ]
        );
        return;
      }
    }
    toggleTopic("full");
  };

  const handleStartPractice = () => {
    if (!chapterId) {
      alert("Please select a chapter first.");
      return;
    }

    // Check if all topics are selected (equivalent to "full chapter")
    const allTopicIds = topics.map((t) => t.id);
    const isFullChapter = allTopicIds.every(id => selectedTopics.includes(id)) && selectedTopics.includes("full");

    updatePracticeData({
      subjectId: practiceData.subjectId, // ✅ Keep subjectId
      chapterId, // ✅ Keep chapterId
      topicIds: isFullChapter ? "all" : selectedTopics.filter(id => id !== "full"),
      selectedQuestionTypes: [], // ✅ Clear question types to avoid conflicts
    });

    navigation.navigate("Practice");
  };

  /* --------------------------- FILTERING & SORTING --------------------------- */
  /* --------------------------- FILTERING & SORTING --------------------------- */
  const customOrder = [
    "Previous Year Questions",
    "Previous Year Questions-Part 1",
    "Previous Year Questions-Part 2",
    "Assertion & Reason Questions",
    "Picture Based Questions",
    "Match Questions",
    "NCERT Exemplar Questions",
  ];

  const filteredTopics = topics.filter((t) =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase())
  ).sort((a, b) => {
    const indexA = customOrder.indexOf(a.name);
    const indexB = customOrder.indexOf(b.name);

    // If both are in the custom list, sort by their order in the list
    if (indexA !== -1 && indexB !== -1) return indexA - indexB;

    // If only A is in the list, move it to the bottom (return 1)
    if (indexA !== -1) return 1;

    // If only B is in the list, move it to the bottom (return -1)
    if (indexB !== -1) return -1;

    return 0; // Keep original order for others
  });

  // ✅ Sort topics: Free topics first for REGISTERED users
  const sortedTopics = isRegisteredUser()
    ? [
      ...filteredTopics.filter(t => !t.isPremium), // Free topics first
      ...filteredTopics.filter(t => t.isPremium)   // Premium topics last
    ]
    : filteredTopics; // Keep sorted order for TRIAL/PREMIUM users

  /* --------------------------- UI STATES --------------------------- */
  if (loading)
    return <RunningLoader />;

  if (error)
    return (
      <View style={styles.center}>
        <Text style={{ color: "red", textAlign: "center" }}>{error}</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={{ color: "#2563EB", marginTop: 10 }}>← Go Back</Text>
        </TouchableOpacity>
      </View>
    );

  /* --------------------------- MAIN UI --------------------------- */
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ flexDirection: "row", alignItems: "center", padding: 5 }}
        >
          <View style={styles.iconBtn}>
            <Icon name="arrow-back" size={20} color="#1E3A8A" />
          </View>
          <Text style={[styles.headerTitle, { marginLeft: 8 }]}>Select Topics</Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Icon name="search-outline" size={18} color="#6B7280" />
        <TextInput
          placeholder="Search topics..."
          value={searchTerm}
          onChangeText={setSearchTerm}
          style={styles.searchInput}
          placeholderTextColor="#9CA3AF"
        />
      </View>

      {/* Topics List */}
      <ScrollView contentContainerStyle={styles.topicList}>
        {/* Full Chapter Option */}
        <TouchableOpacity style={styles.topicRow} onPress={handleFullChapter}>
          <View
            style={[
              styles.checkbox,
              selectedTopics.includes("full") && styles.checkboxActive,
            ]}
          >
            {selectedTopics.includes("full") && (
              <Icon name="checkmark" size={14} color="#fff" />
            )}
          </View>
          <Text style={styles.topicName}>Full Chapter</Text>
        </TouchableOpacity>

        {/* Individual Topics */}
        {sortedTopics.map((topic, index) => {
          const isLocked = topic.isPremium && isRegisteredUser();
          // Show header if this is the first premium topic in the sorted list for registered users
          const showPremiumHeader = isRegisteredUser() && topic.isPremium && (index === 0 || !sortedTopics[index - 1].isPremium);

          return (
            <React.Fragment key={topic.id}>

              <TouchableOpacity
                style={[
                  styles.topicRow,
                  isLocked && styles.lockedRow
                ]}
                onPress={() => toggleTopic(topic.id, topic)}
                disabled={false}
              >
                <View
                  style={[
                    styles.checkbox,
                    selectedTopics.includes(topic.id) && styles.checkboxActive,
                    isLocked && styles.checkboxLocked,
                  ]}
                >
                  {selectedTopics.includes(topic.id) && !isLocked && (
                    <Icon name="checkmark" size={14} color="#fff" />
                  )}
                  {isLocked && (
                    <Icon name="lock-closed" size={12} color="#9CA3AF" />
                  )}
                </View>
                <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text style={[styles.topicName, isLocked && styles.lockedText]}>
                    {topic.name} ({topic.questionCount})
                  </Text>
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

      {/* Start Button */}
      <TouchableOpacity
        style={[
          styles.practiceBtn,
          { opacity: selectedTopics.length > 0 ? 1 : 0.6 },
        ]}
        disabled={selectedTopics.length === 0}
        onPress={handleStartPractice}
      >
        <Text style={styles.practiceBtnText}>
          Start Practice {selectedTopics.length > 0 ? `(${selectedTopics.filter(id => id !== "full").length})` : ""} →
        </Text>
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
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#111827" },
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
  topicList: { paddingBottom: 100 },
  topicRow: {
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
  topicName: { fontSize: 14, color: "#111827" },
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