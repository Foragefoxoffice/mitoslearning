import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";

import {
  fetchChaptersBySubjectWithCounts,
  fetchChaptersBySubject,
} from "../../utils/api";

import { usePractice } from "../../contexts/PracticeContext";
import RunningLoader from "../RunningLoader";

// ✅ Import theme + chapter images
import {
  getSubjectTheme,
  getChapterImage,
} from "../../utils/imageMap";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TAB_BAR_HEIGHT } from "../../constants/theme";

export default function PracticeChapters({ onBack }) { // ✅ Receive onBack prop
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { practiceData, updatePracticeData } = usePractice();
  const { subjectId, subjectName } = practiceData || {};
 
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const theme = getSubjectTheme(subjectName);

  /* -------------------------------------------------------------------------- */
  /*                           LOAD CHAPTERS DATA                               */
  /* -------------------------------------------------------------------------- */
  useEffect(() => {
    if (!subjectId) {
      setError("No subject selected.");
      setLoading(false);
      return;
    }

    const loadChapters = async () => {
      setLoading(true);
      try {
        let data;
        try {
          data = await fetchChaptersBySubjectWithCounts(subjectId);
        } catch {
          // fallback if counts endpoint fails
          data = await fetchChaptersBySubject(subjectId);
        }

        if (!Array.isArray(data)) throw new Error("Invalid data returned");

        // ✅ Map chapters with styling - NO extra API calls
        const chaptersWithInfo = data.map((chapter) => {
          // ✅ Restore dynamic dark color for each chapter
          const r = Math.floor(Math.random() * 70 + 30);
          const g = Math.floor(Math.random() * 70 + 30);
          const b = Math.floor(Math.random() * 70 + 30);
          const cardBg = `rgb(${r}, ${g}, ${b})`;
          const contrastColor = 0.299 * r + 0.587 * g + 0.114 * b > 128 ? "#000" : "#fff";

          return {
            ...chapter,
            // Use data from API response if available
            topicCount: chapter.topicCount || 0,
            questionCount: chapter.questionCount || 0,
            cardBg,
            contrastColor,
            chapterImage: getChapterImage(chapter.name),
          };
        });

        // Filter chapters that have questions (if questionCount is available)
        const validChapters = chaptersWithInfo.filter((c) => c.questionCount > 0 || c.questionCount === 0);
        setChapters(validChapters);

        if (validChapters.length === 0) {
          setError("No chapters found for this subject.");
        }
      } catch (err) {
        console.error("Chapter load error:", err);
        setError("Failed to load chapters. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    loadChapters();
  }, [subjectId]);

  /* -------------------------------------------------------------------------- */
  /*                             CLICK HANDLERS                                 */
  /* -------------------------------------------------------------------------- */

  const handleTopicClick = (chapter) => {
    updatePracticeData({
      subjectId,
      chapterId: chapter.id,
      topicIds: null,
      selectedQuestionTypes: [],
    });
    navigation.navigate("PracticeTopics"); // Navigate further stays same
  };

  const handleQuestionTypeClick = (chapter) => {
    updatePracticeData({
      subjectId,
      chapterId: chapter.id,
      topicIds: null,
    });
    navigation.navigate("PracticeQuestionTypes"); // Navigate further stays same
  };

  /* -------------------------------------------------------------------------- */
  /*                                UI STATES                                   */
  /* -------------------------------------------------------------------------- */

  if (loading) return (
    <View style={{ paddingTop: "60%" }}>
      <RunningLoader />
    </View>
  );

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <TouchableOpacity onPress={onBack}>
          <Text style={{ color: "#2563EB", marginTop: 10 }}>← Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  /* -------------------------------------------------------------------------- */
  /*                              MAIN UI RENDER                                */
  /* -------------------------------------------------------------------------- */

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 20 }}
      showsVerticalScrollIndicator={false}
    >
      {/* ✅ Custom Inline Header */}
      <View style={[styles.headerRow, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{subjectName || "Chapters"}</Text>
      </View>

      {/* 📘 Info Box */}
      <View style={styles.infoBox}>
        <View style={styles.infoIcon}>
          <Text style={{ color: "#fff", fontFamily: 'Poppins-Bold' }}>i</Text>
        </View>
        <Text style={styles.infoText}>
          <Text style={{ fontFamily: 'Poppins-Bold' }}>Key Info:</Text> Each NCERT concept is framed in{" "}
          <Text style={{ fontFamily: 'Poppins-Bold' }}>10+ question types</Text>. Tap any term or ask{" "}
          <Text style={{ fontFamily: 'Poppins-Bold' }}>Mitos AI</Text> for instant help while you practice.
        </Text>
      </View>

      {/* ✅ Chapter Cards */}
      {chapters.map((chapter) => (
        <View key={chapter.id} style={[styles.card, { backgroundColor: chapter.cardBg }]}>
          <View style={styles.cardTop}>
            <View>
              <Text style={[styles.chapterName, { color: chapter.contrastColor }]}>
                {chapter.name}
              </Text>
              <Text style={[styles.chapterInfo, { color: chapter.contrastColor }]}>
                {chapter.topicCount} Topics • {chapter.questionCount} Questions
              </Text>
            </View>
            <View style={styles.imageWrapper}>
              <Image source={chapter.chapterImage} style={styles.image} />
            </View>
          </View>

          {/* ✅ Buttons */}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.button, { borderColor: theme.btn }]}
              onPress={() => handleTopicClick(chapter)}
            >
              <Text style={[styles.buttonText, { color: theme.btn }]}>Practice Topic Wise</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, { borderColor: theme.btn }]}
              onPress={() => handleQuestionTypeClick(chapter)}
            >
              <Text style={[styles.buttonText, { color: theme.btn }]}>Practice Question Type Wise</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({

  container: { backgroundColor: "#F1F8FF" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  error: { color: "red", fontSize: 16 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  backBtn: { marginRight: 12 },
  headerTitle: { fontSize: 20, fontFamily: 'Poppins-Bold', color: "#1F2937" },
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
  card: { borderRadius: 16, padding: 16, marginBottom: 16 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chapterName: { fontSize: 17, fontFamily: 'Poppins-Bold', marginBottom: 6 },
  chapterInfo: { fontSize: 14, opacity: 0.9 },
  imageWrapper: { width: 60, height: 60, overflow: "hidden", justifyContent: "center", alignItems: "center" },
  image: { width: "100%", height: "100%", resizeMode: "contain" },
  buttonRow: { flexDirection: "column", marginTop: 12, gap: 8 },
  button: { backgroundColor: "#fff", borderRadius: 25, borderWidth: 1.5, paddingVertical: 10, alignItems: "center" },
  buttonText: { fontFamily: 'Poppins-Bold', fontSize: 14 },
});
