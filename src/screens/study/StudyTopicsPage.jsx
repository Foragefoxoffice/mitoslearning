import React, { useEffect, useMemo, useState } from "react";
import {
  View, Text, TouchableOpacity,
  ScrollView, StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchTopicsWithPDF, fetchChapterTopicVideos, fetchQuestionByTopic } from "../../utils/api";
import { usePractice } from "../../contexts/PracticeContext";
import { useSubscription } from "../../contexts/SubscriptionContext";
import RunningLoader from "../../components/RunningLoader";
import PremiumModal from "../../components/PremiumModal";
import TopicVideoModal from "../../components/study/TopicVideoModal";
import { COLORS, FONTS, SPACING, LAYOUT } from "../../constants/theme";

const SPECIAL_BOTTOM = [
  "Previous Year Questions", "Previous Year Questions-Part 1",
  "Previous Year Questions-Part 2", "Assertion & Reason Questions",
  "Picture Based Questions", "Match Questions", "NCERT Exemplar Questions",
];
const specialRank = (name = "") =>
  SPECIAL_BOTTOM.findIndex((t) => t.toLowerCase() === name.toLowerCase().trim());

const generateColor = () => {
  const h = Math.floor(Math.random() * 360);
  return { bg: `hsl(${h}, 35%, 38%)`, text: "#fff" };
};

export default function StudyTopicsPage() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { chapterId, chapterName } = route.params;
  const { isPremium, subscriptionStatus, isTrialActive } = useSubscription();
  const { updatePracticeData } = usePractice();

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [videoQuestionCount, setVideoQuestionCount] = useState(0);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        // The PDF endpoint 404s when a chapter has no PDFs, so each source
        // failing on its own just means "nothing from that source".
        const [pdfRes, videoRes] = await Promise.allSettled([
          fetchTopicsWithPDF(chapterId),
          fetchChapterTopicVideos(chapterId),
        ]);
        const resp = pdfRes.status === "fulfilled" ? pdfRes.value : null;
        let pdfTopics = [];
        if (Array.isArray(resp?.data?.topics)) pdfTopics = resp.data.topics;
        else if (Array.isArray(resp?.topics)) pdfTopics = resp.topics;
        else if (Array.isArray(resp)) pdfTopics = resp;
        const videos = videoRes.status === "fulfilled" ? videoRes.value : [];

        // One card per topic: PDF topics get their video attached, and
        // topics that only have a video still get a card.
        const byId = new Map(pdfTopics.map((t) => [t.id, { ...t, hasPdf: true, video: null }]));
        videos.forEach((v) => {
          const existing = byId.get(v.topicId);
          if (existing) existing.video = v;
          else if (v.topic) byId.set(v.topicId, { id: v.topicId, name: v.topic.name, hasPdf: false, video: v });
        });
        const list = [...byId.values()];

        setTopics(list);
        if (!list.length) {
          const bothFailed = pdfRes.status === "rejected" && videoRes.status === "rejected"
            && pdfRes.reason?.response?.status !== 404;
          setError(bothFailed ? "Unable to load topics. Please try again." : "No study materials found for this chapter.");
        }
      } catch {
        setError("Unable to load topics. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [chapterId]);

  const ordered = useMemo(() => {
    const normal = topics.filter((t) => specialRank(t.name) === -1).sort((a, b) => a.id - b.id);
    const special = topics.filter((t) => specialRank(t.name) !== -1).sort((a, b) => specialRank(a.name) - specialRank(b.name));
    return [...normal, ...special];
  }, [topics]);

  const handleStart = (item) => {
    navigation.navigate("StudyMaterials", { topicId: item.id, topicName: item.name });
  };

  const isVideoLocked = (video) => video.isPremium && !isPremium;

  const handleWatch = (item) => {
    if (isVideoLocked(item.video)) {
      setShowPremiumModal(true);
      return;
    }
    setPlayingVideo(item.video);
  };

  // Practice button in the player only shows when the topic has questions
  useEffect(() => {
    setVideoQuestionCount(0);
    if (!playingVideo) return;
    let cancelled = false;
    fetchQuestionByTopic(playingVideo.topicId)
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        setVideoQuestionCount(list.length);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [playingVideo]);

  // Same access rule as the Practice button on the PDF screen
  const handleVideoPractice = () => {
    const topicId = playingVideo.topicId;
    if (!(subscriptionStatus === "PREMIUM" || isTrialActive)) {
      setShowPremiumModal(true);
      return;
    }
    updatePracticeData({
      topicIds: [topicId],
      selectedQuestionTypes: [],
      subjectId: null,
      chapterId: null,
    });
    navigation.navigate("Practice");
  };

  if (loading) return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{chapterName}</Text>
      </View>
      <View style={{ paddingTop: "50%" }}>
        <RunningLoader />
      </View>
    </View>
  );

  if (error) return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{chapterName}</Text>
      </View>
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 16 }}>
          <Text style={{ color: COLORS.primary }}>← Back</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{chapterName}</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        {ordered.map((item) => {
          const { bg, text } = generateColor();
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.card, { backgroundColor: bg }]}
              onPress={() => (item.hasPdf ? handleStart(item) : handleWatch(item))}
              activeOpacity={0.85}
            >
              <Text style={[styles.cardTitle, { color: text }]}>{item.name}</Text>
              <View style={styles.btnRow}>
                {item.hasPdf && (
                  <TouchableOpacity style={styles.btn} onPress={() => handleStart(item)} activeOpacity={0.8}>
                    <Text style={[styles.btnText, { color: bg }]}>Start Studying</Text>
                  </TouchableOpacity>
                )}
                {item.video && (
                  <TouchableOpacity style={styles.videoBtn} onPress={() => handleWatch(item)} activeOpacity={0.8}>
                    <Icon name={isVideoLocked(item.video) ? "lock-closed" : "play-circle"} size={18} color="#fff" />
                    <Text style={styles.videoBtnText}>Watch Video</Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <PremiumModal visible={showPremiumModal} onClose={() => setShowPremiumModal(false)} />
      <TopicVideoModal
        video={playingVideo}
        onClose={() => setPlayingVideo(null)}
        onAction={videoQuestionCount > 0 ? handleVideoPractice : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.md,
    paddingVertical: 14,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  backBtn: { marginRight: 12, padding: 2 },
  headerTitle: { fontSize: FONTS.sizes.lg, fontFamily: 'Poppins-Bold', color: "#1F2937", flex: 1 },
  scroll: { padding: SPACING.md },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  errorText: { color: "red", fontSize: 16 },
  card: {
    borderRadius: LAYOUT.borderRadius.lg,
    padding: SPACING.md,
    marginBottom: 12,
    elevation: 3,
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  cardTitle: { fontSize: FONTS.sizes.md, fontFamily: 'Poppins-Bold', marginBottom: 12 },
  btnRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  btn: {
    backgroundColor: "#fff",
    alignSelf: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: LAYOUT.borderRadius.pill,
  },
  btnText: { fontFamily: 'Poppins-Bold', fontSize: FONTS.sizes.sm },
  videoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1.5,
    borderColor: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: LAYOUT.borderRadius.pill,
  },
  videoBtnText: { fontFamily: 'Poppins-Bold', fontSize: FONTS.sizes.sm, color: "#fff" },
});
