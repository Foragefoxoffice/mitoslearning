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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchTopicsByChapterWithCounts, fetchTopicsWithPDF, fetchChapterTopicVideos, fetchChapterTopicProgress } from "../../utils/api";
import { usePractice } from "../../contexts/PracticeContext";
import { useSubscription } from "../../contexts/SubscriptionContext";
import RunningLoader from "../RunningLoader";
import PremiumModal from "../../components/PremiumModal";
import TopicVideoModal from "../study/TopicVideoModal";

// Below this many, a topic shows "Be the first to complete" instead of a
// small, unconvincing number.
const MIN_COUNT_TO_SHOW = 10;
const formatCount = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n));

export default function PracticeTopics({ navigation }) {
  const { practiceData, updatePracticeData } = usePractice();
  const { isPremium, isTrialExpired } = useSubscription(); // ✅ Get premium status (checks trial expiry date)
  const { chapterId } = practiceData || {};
  const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [pdfTopicIds, setPdfTopicIds] = useState(() => new Set());
  const [videosByTopic, setVideosByTopic] = useState(() => new Map());
  const [playingVideo, setPlayingVideo] = useState(null); // { video, topic }
  const [completedTopicIds, setCompletedTopicIds] = useState(() => new Set());
  const [completionCounts, setCompletionCounts] = useState({}); // topicId -> students completed

  /* --------------------------- FETCH TOPICS --------------------------- */
  useEffect(() => {
    const loadTopics = async () => {
      try {
        if (!chapterId) {
          setError("No chapter selected. Please go back and select a chapter.");
          setLoading(false);
          return;
        }

        // ✅ Fetch topics with counts directly from API (cached!)
        const response = await fetchTopicsByChapterWithCounts(chapterId);
        console.log("Topics data", response);
        const topicsData = Array.isArray(response) ? response : response?.data || [];

        // Filter topics that have questions
        const topicsWithQuestions = topicsData.filter((t) => t.questionCount > 0);
        setTopics(topicsWithQuestions);
      } catch (err) {
        console.error("Error loading topics:", err);
        setError("Failed to load topics. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    loadTopics();
  }, [chapterId]);

  /* ----------------- STUDY CONTENT (video / PDF per topic) ----------------- */
  // Loaded separately so the topic list never waits on it; a failure just
  // means no ▶ / 📄 buttons (the PDF endpoint 404s when a chapter has none).
  useEffect(() => {
    if (!chapterId) return;
    let cancelled = false;
    fetchTopicsWithPDF(chapterId)
      .then((resp) => {
        const list = Array.isArray(resp?.data?.topics) ? resp.data.topics
          : Array.isArray(resp?.topics) ? resp.topics
          : Array.isArray(resp) ? resp : [];
        if (!cancelled) setPdfTopicIds(new Set(list.map((t) => t.id)));
      })
      .catch(() => {});
    fetchChapterTopicVideos(chapterId)
      .then((videos) => {
        if (!cancelled) setVideosByTopic(new Map(videos.map((v) => [v.topicId, v])));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [chapterId]);

  /* -------------- COMPLETION (✅ mine + "N students completed") -------------- */
  // Refetched on focus so finishing a practice session shows its ✅ on return.
  useEffect(() => {
    if (!chapterId) return;
    let cancelled = false;
    const load = () =>
      fetchChapterTopicProgress(chapterId)
        .then(({ completedTopicIds: ids, counts }) => {
          if (cancelled) return;
          setCompletedTopicIds(new Set(ids));
          setCompletionCounts(counts);
        })
        .catch(() => {});
    load();
    const unsubscribe = navigation.addListener("focus", load);
    return () => { cancelled = true; unsubscribe(); };
  }, [chapterId, navigation]);

  const isVideoLocked = (video) => video.isPremium && !isPremium;

  const openVideo = (topic) => {
    const video = videosByTopic.get(topic.id);
    if (isVideoLocked(video)) {
      setShowPremiumModal(true);
      return;
    }
    setPlayingVideo({ video, topic });
  };

  const openPdf = (topic) => {
    navigation.navigate("StudyMaterials", { topicId: topic.id, topicName: topic.name });
  };

  // "Practice" inside the video player → practise just that topic
  const practiceVideoTopic = () => {
    const { topic } = playingVideo;
    if (topic.isPremium && isLocked) {
      if (isTrialExpired) {
        navigation.navigate('Subscription');
        return;
      }
      setShowPremiumModal(true);
      return;
    }
    updatePracticeData({
      subjectId: practiceData.subjectId,
      chapterId,
      topicIds: [topic.id],
      selectedQuestionTypes: [],
    });
    navigation.navigate("Practice");
  };

  /* --------------------------- Helper --------------------------- */
  // ✅ User is locked if they don't have premium access
  const isLocked = !isPremium;

  /* --------------------------- SELECTION LOGIC --------------------------- */
  const toggleTopic = (id, topic = null) => {
    // ✅ Check if topic is locked for non-premium users
    if (topic && topic.isPremium && isLocked) {
      if (isTrialExpired) {
        navigation.navigate('Subscription');
        return;
      }
      setShowPremiumModal(true);
      return;
    }

    setSelectedTopics((prev) => {
      // If clicking on "full" when it's already selected → deselect everything
      if (id === "full" && prev.includes("full")) {
        return [];
      }

      // If clicking on "full" when it's not selected → select everything (only non-premium for locked users)
      if (id === "full" && !prev.includes("full")) {
        const allowedTopics = isLocked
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
    // ✅ Always allow selection of free topics
    toggleTopic("full");

    // ✅ Show modal AFTER selection if there are locked premium topics
    if (isLocked) {
      const hasPremiumTopics = topics.some(t => t.isPremium);
      if (hasPremiumTopics) {
        if (isTrialExpired) {
          navigation.navigate('Subscription');
          return;
        }
        setShowPremiumModal(true);
      }
    }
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

  // ✅ Sort topics: Free topics first for locked users
  const sortedTopics = isLocked
    ? [
      ...filteredTopics.filter(t => !t.isPremium), // Free topics first
      ...filteredTopics.filter(t => t.isPremium)   // Premium topics last
    ]
    : filteredTopics; // Keep sorted order for premium users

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
    <View style={[styles.container, { paddingTop: insets.top + 0 }]}>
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
      {/* 📘 Info Box */}
      <View style={styles.infoBox}>
        <View style={styles.infoIcon}>
          <Text style={{ color: "#fff", fontFamily: 'Poppins-Bold' }}>i</Text>
        </View>
        <Text style={styles.infoText}>
          <Text style={{ fontFamily: 'Poppins-Bold' }}>Key Info:</Text> NEET repeats concepts in different
          question formats - practice all to avoid surprises. Tap any term or ask{" "}
          <Text style={{ fontFamily: 'Poppins-Bold' }}>Mitos AI</Text> for instant help.
        </Text>
      </View>

      {/* Topics List */}
      <ScrollView contentContainerStyle={[styles.topicList, { paddingBottom: insets.bottom + 100 }]}>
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
          const isTopicLocked = topic.isPremium && isLocked;
          // Show header if this is the first premium topic in the sorted list for locked users
          const showPremiumHeader = isLocked && topic.isPremium && (index === 0 || !sortedTopics[index - 1].isPremium);

          return (
            <React.Fragment key={topic.id}>

              <TouchableOpacity
                style={[
                  styles.topicRow,
                  isTopicLocked && styles.lockedRow
                ]}
                onPress={() => toggleTopic(topic.id, topic)}
                disabled={false}
              >
                <View
                  style={[
                    styles.checkbox,
                    selectedTopics.includes(topic.id) && styles.checkboxActive,
                    isTopicLocked && styles.checkboxLocked,
                  ]}
                >
                  {selectedTopics.includes(topic.id) && !isTopicLocked && (
                    <Icon name="checkmark" size={14} color="#fff" />
                  )}
                  {isTopicLocked && (
                    <Icon name="lock-closed" size={12} color="#9CA3AF" />
                  )}
                </View>
                <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View style={{ flexShrink: 1 }}>
                    <Text style={[styles.topicName, isTopicLocked && styles.lockedText]}>
                      {topic.name} ({topic.questionCount}Q)
                    </Text>
                    {(() => {
                      const done = completedTopicIds.has(topic.id);
                      const count = completionCounts[topic.id] || 0;
                      return (
                        <View style={styles.progressLine}>
                          {done && (
                            <View style={styles.doneBadge}>
                              <Icon name="checkmark-circle" size={13} color="#16A34A" />
                              <Text style={styles.doneText}>Completed</Text>
                            </View>
                          )}
                          <Text style={styles.countText} numberOfLines={1}>
                            {count >= MIN_COUNT_TO_SHOW
                              ? `${formatCount(count)} students completed`
                              : done ? "" : "Be the first to complete"}
                          </Text>
                        </View>
                      );
                    })()}
                  </View>
                  {isTopicLocked && (
                    <View style={styles.premiumBadge}>
                      <Icon name="lock-closed" size={12} color="#EF4444" />
                      <Text style={styles.premiumText}>Premium</Text>
                    </View>
                  )}
                </View>
                {(videosByTopic.has(topic.id) || pdfTopicIds.has(topic.id)) && (
                  <View style={styles.studyBtns}>
                    {videosByTopic.has(topic.id) && (
                      <TouchableOpacity
                        style={[styles.studyBtn, styles.videoBtn]}
                        onPress={() => openVideo(topic)}
                        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        accessibilityLabel={`Watch video: ${topic.name}`}
                      >
                        <Icon
                          name={isVideoLocked(videosByTopic.get(topic.id)) ? "lock-closed" : "play"}
                          size={isVideoLocked(videosByTopic.get(topic.id)) ? 13 : 15}
                          color="#DC2626"
                        />
                      </TouchableOpacity>
                    )}
                    {pdfTopicIds.has(topic.id) && (
                      <TouchableOpacity
                        style={[styles.studyBtn, styles.pdfBtn]}
                        onPress={() => openPdf(topic)}
                        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        accessibilityLabel={`Open notes: ${topic.name}`}
                      >
                        <Icon name="document-text-outline" size={16} color="#0F766E" />
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            </React.Fragment>
          );
        })}
      </ScrollView>

      {/* Start Button */}
      <TouchableOpacity
        style={[
          styles.practiceBtn,
          {
            opacity: selectedTopics.length > 0 ? 1 : 0.6,
            bottom: insets.bottom + 20, // ✅ Position above system navigation
          },
        ]}
        disabled={selectedTopics.length === 0}
        onPress={handleStartPractice}
      >
        <Text style={styles.practiceBtnText}>
          Start Practice {selectedTopics.length > 0 ? `(${selectedTopics.filter(id => id !== "full").length})` : ""} →
        </Text>
      </TouchableOpacity>

      {/* Premium Modal */}
      <PremiumModal
        visible={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
      />

      <TopicVideoModal
        video={playingVideo?.video}
        onClose={() => setPlayingVideo(null)}
        onAction={playingVideo ? practiceVideoTopic : undefined}
      />
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   STYLES                                   */
/* -------------------------------------------------------------------------- */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB", paddingHorizontal: 20, paddingBottom: 20 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3E8FF",
    borderColor: "#E9D5FF",
    borderWidth: 1,
    padding: 10,
    borderRadius: 12,
    marginBottom: 20,
  },
  infoIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#9333EA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  infoText: { flex: 1, color: "#4C1D95", fontSize: 14 },
  headerTitle: { fontSize: 18, fontFamily: 'Poppins-Bold', color: "#111827" },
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
  topicList: {},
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
  topicName: { flexShrink: 1, fontSize: 14, color: "#111827" },
  progressLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  doneBadge: {
    flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: "#DCFCE7", paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8,
  },
  doneText: { fontSize: 11, fontFamily: "Poppins-SemiBold", color: "#15803D" },
  countText: { flexShrink: 1, fontSize: 11, color: "#6B7280" },
  studyBtns: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: 10 },
  studyBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  videoBtn: { backgroundColor: "#FEE2E2" },
  pdfBtn: { backgroundColor: "#CCFBF1" },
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
    fontFamily: 'Poppins-SemiBold',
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
  practiceBtnText: { color: "#fff", fontFamily: 'Poppins-Bold', fontSize: 16 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  sectionHeaderText: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});