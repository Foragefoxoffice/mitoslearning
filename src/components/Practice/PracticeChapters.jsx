import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from "react-native";

import {
  fetchChapter,
  fetchChapterTopics,
  fetchQuestionBychapter,
} from "../../utils/api";

import { usePractice } from "../../contexts/PracticeContext";
import RunningLoader from "../RunningLoader";

// ✅ Import theme + chapter images
import {
  getSubjectTheme,
  getChapterImage,
} from "../../utils/imageMap";

export default function PracticeChapters({ navigation }) {
  const { practiceData, updatePracticeData } = usePractice();
  const { subjectId, subjectName } = practiceData || {};

  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const theme = getSubjectTheme(subjectName); // ✅ Subject theme

  /* -------------------------------------------------------------------------- */
  /*                           LOAD CHAPTERS DATA                               */
  /* -------------------------------------------------------------------------- */
  useEffect(() => {
    if (!subjectId) {
      setError("No subject selected. Please go back and select a subject.");
      setLoading(false);
      return;
    }

    const loadChapters = async () => {
      setLoading(true);
      try {
        const data = await fetchChapter(subjectId);
        if (!Array.isArray(data)) throw new Error("Invalid data returned");

        const chaptersWithInfo = await Promise.all(
          data.map(async (chapter) => {
            let topicCount = 0;
            let questionCount = 0;

            // ✅ Fetch topics count
            try {
              const topics = await fetchChapterTopics(chapter.id);
              topicCount = Array.isArray(topics) ? topics.length : 0;
            } catch { }

            // ✅ Fetch question count
            try {
              const questionsResp = await fetchQuestionBychapter(chapter.id);

              if (Array.isArray(questionsResp?.data)) {
                questionCount = questionsResp.data.length;
              } else if (Array.isArray(questionsResp)) {
                questionCount = questionsResp.length;
              }
            } catch { }

            // ✅ Restore dynamic dark color for each chapter
            const r = Math.floor(Math.random() * 70 + 30);
            const g = Math.floor(Math.random() * 70 + 30);
            const b = Math.floor(Math.random() * 70 + 30);
            const cardBg = `rgb(${r}, ${g}, ${b})`;

            // ✅ Auto text color based on luminance
            const contrastColor =
              0.299 * r + 0.587 * g + 0.114 * b > 128 ? "#000" : "#fff";

            return {
              ...chapter,
              topicCount,
              questionCount,
              cardBg,
              contrastColor,
              chapterImage: getChapterImage(chapter.name),
            };
          })
        );

        const validChapters = chaptersWithInfo.filter(
          (c) => c.questionCount > 0
        );

        setChapters(validChapters);

        if (validChapters.length === 0) {
          setError("No chapters with questions found for this subject.");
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
      subjectId, // ✅ Keep subjectId
      chapterId: chapter.id,
      topicIds: null,
      selectedQuestionTypes: [],
    });
    navigation.navigate("PracticeTopics");
  };

  const handleQuestionTypeClick = (chapter) => {
    updatePracticeData({
      subjectId, // ✅ Keep subjectId
      chapterId: chapter.id,
      topicIds: null,
    });
    navigation.navigate("PracticeQuestionTypes");
  };

  /* -------------------------------------------------------------------------- */
  /*                                UI STATES                                   */
  /* -------------------------------------------------------------------------- */

  if (loading) {
    return (
      <RunningLoader />
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={{ color: "#2563EB", marginTop: 10 }}>← Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  /* -------------------------------------------------------------------------- */
  /*                              MAIN UI RENDER                                */
  /* -------------------------------------------------------------------------- */

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* 📘 Info Box */}
      <View style={styles.infoBox}>
        <View style={styles.infoIcon}>
          <Text style={{ color: "#fff", fontWeight: "bold" }}>i</Text>
        </View>
        <Text style={styles.infoText}>
          <Text style={{ fontWeight: "700" }}>Key Info:</Text> Each NCERT
          concept is framed in{" "}
          <Text style={{ fontWeight: "700" }}>10+ question types</Text>.
        </Text>
      </View>

      {/* ✅ Chapter Cards */}
      {chapters.map((chapter) => (
        <View
          key={chapter.id}
          style={[styles.card, { backgroundColor: chapter.cardBg }]}
        >
          <View style={styles.cardTop}>
            <View>
              <Text
                style={[
                  styles.chapterName,
                  { color: chapter.contrastColor },
                ]}
              >
                {chapter.name}
              </Text>

              <Text
                style={[
                  styles.chapterInfo,
                  { color: chapter.contrastColor },
                ]}
              >
                {chapter.topicCount} Topics • {chapter.questionCount} Questions
              </Text>
            </View>

            <View style={styles.imageWrapper}>
              <Image
                source={chapter.chapterImage}
                style={styles.image}
              />
            </View>

          </View>

          {/* ✅ Buttons */}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.button, { borderColor: theme.btn }]}
              onPress={() => handleTopicClick(chapter)}
            >
              <Text style={[styles.buttonText, { color: theme.btn }]}>
                Attempt by Topics
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, { borderColor: theme.btn }]}
              onPress={() => handleQuestionTypeClick(chapter)}
            >
              <Text style={[styles.buttonText, { color: theme.btn }]}>
                Attempt by Question Type
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   STYLES                                   */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  container: {
    paddingBottom: 60,
    backgroundColor: "#F1F8FF",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  error: {
    color: "red",
    fontSize: 16,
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
  infoText: {
    flex: 1,
    color: "#4C1D95",
    fontSize: 14,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,

  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chapterName: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 6,
  },
  chapterInfo: {
    fontSize: 14,
    opacity: 0.9,
  },
  imageWrapper: {
    width: 60,
    height: 60,
    overflow: "hidden",    // ✅ critical fix
    justifyContent: "center",
    alignItems: "center",
  },
  image: {
    width: "100%",
    height: "100%",
    resizeMode: "contain",
  },

  buttonRow: {
    flexDirection: "column",
    marginTop: 12,
    gap: 8,
  },
  button: {
    backgroundColor: "#fff",
    borderRadius: 25,
    borderWidth: 1.5,
    paddingVertical: 10,
    alignItems: "center",
  },
  buttonText: {
    fontWeight: "700",
    fontSize: 14,
  },
});
