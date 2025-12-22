import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { fetchChapter, fetchChapterTopics, fetchQuestionBychapter } from "../../utils/api";
import { getChapterImage } from "../../utils/imageMap";
import RunningLoader from "../RunningLoader";
import { useStudy } from "../../contexts/StudyContext";

export default function StudyChaptersScreen({ onBack }) {
  const { studyData, updateStudyData } = useStudy();
  const { subjectId, subjectName } = studyData;

  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const colorCacheRef = useRef({});

  useEffect(() => {
    if (!subjectId) return;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchChapter(subjectId);
        if (!Array.isArray(data)) throw new Error("Invalid chapters");

        const enriched = await Promise.all(
          data.map(async (chapter) => {
            let topicCount = 0;
            let questionCount = 0;
            try {
              const topics = await fetchChapterTopics(chapter.id);
              topicCount = Array.isArray(topics) ? topics.length : 0;
            } catch {
              topicCount = 0;
            }
            try {
              const resp = await fetchQuestionBychapter(chapter.id);
              if (Array.isArray(resp?.data)) questionCount = resp.data.length;
              else if (Array.isArray(resp)) questionCount = resp.length;
              else questionCount = 0;
            } catch {
              questionCount = 0;
            }

            if (!colorCacheRef.current[chapter.id]) {
              const c = randomDark();
              colorCacheRef.current[chapter.id] = { bg: c, text: contrast(c) };
            }
            return {
              ...chapter,
              topicCount,
              questionCount,
              ...colorCacheRef.current[chapter.id],
            };
          })
        );

        const valid = enriched.filter((c) => Number(c.questionCount) > 0);
        setChapters(valid);
        if (valid.length === 0) setError("No chapters with questions found in this subject.");
      } catch (e) {
        setError("Unable to load chapters. Please try again later.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [subjectId]);

  const handlePress = (chapter) => {
    updateStudyData({ chapterId: chapter.id, chapterName: chapter.name });
  };

   if (loading) return (
     <View style={{paddingTop: "60%" }}>
     <RunningLoader />
     </View>
   );
   
  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <TouchableOpacity onPress={onBack} style={{ marginTop: 20 }}>
          <Text style={{ color: "#2563EB" }}>← Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const renderItem = ({ item }) => {
    const img = getChapterImage(item.name);
    return (
      <View style={[styles.chapterCard, { backgroundColor: item.bg }]}>
        <View style={styles.chapterInner}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.chapterTitle, { color: item.text }]}>{item.name}</Text>
          </View>
          <Image source={img} style={styles.chapterImg} resizeMode="contain" />
        </View>
        <View style={styles.btnRow}>
          <TouchableOpacity onPress={() => handlePress(item)} style={[styles.btnWhite]}>
            <Text style={[styles.btnWhiteText, { color: item.bg }]}>Learn by Topics</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Custom Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{subjectName || "Chapters"}</Text>
      </View>

      <View style={styles.listPad}>
        {chapters.map((item) => (
          <React.Fragment key={item.id}>
            {renderItem({ item })}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

const randomDark = () => {
  const r = Math.floor(Math.random() * 90 + 30);
  const g = Math.floor(Math.random() * 90 + 30);
  const b = Math.floor(Math.random() * 90 + 30);
  return `rgb(${r}, ${g}, ${b})`;
};
const contrast = (rgb) => {
  const [r, g, b] = rgb.match(/\d+/g).map((n) => +n);
  const L = 0.299 * r + 0.587 * g + 0.114 * b;
  return L > 128 ? "#000" : "#fff";
};

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 16 },
  error: { color: "red" },
  listPad: { paddingBottom: 60 },
  chapterCard: { borderRadius: 16, padding: 16, marginBottom: 12 },
  chapterInner: { flexDirection: "row", alignItems: "center" },
  chapterTitle: { fontSize: 18, fontWeight: "700" },
  chapterImg: { width: 60, height: 60, marginLeft: 12 },
  btnRow: { flexDirection: "row", marginTop: 12 },
  btnWhite: {
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  btnWhiteText: { fontWeight: "700" },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  backBtn: { marginRight: 12 },
  headerTitle: { fontSize: 20, fontWeight: "700", color: "#1F2937" },
});
