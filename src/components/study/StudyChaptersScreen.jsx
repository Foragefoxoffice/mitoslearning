import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { fetchChapter, fetchChapterTopics, fetchQuestionBychapter } from "../../utils/api";
import { getChapterImage } from "../../utils/imageMap";
import RunningLoader from "../RunningLoader";

export default function StudyChaptersScreen() {
  const nav = useNavigation();
  const route = useRoute();
  const subjectId = route?.params?.subjectId;
  const searchTerm = String(route?.params?.searchTerm || "").trim().toLowerCase();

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

  const filtered = useMemo(() => {
    if (!searchTerm) return chapters;
    return chapters.filter((c) => String(c.name || "").toLowerCase().includes(searchTerm));
  }, [chapters, searchTerm]);

  const handlePress = (chapter) => {
    nav.navigate("StudyTopics", { chapterId: chapter.id, chapterName: chapter.name });
  };

  if (loading) {
    return (
   <RunningLoader/>
    );
  }
  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }
  if (filtered.length === 0) {
    return (
      <View style={styles.center}>
        <Text>No chapters match your search.</Text>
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
            {/* <Text style={[styles.chapterSub, { color: item.text }]}>
              {item.topicCount} Topics  |  {item.questionCount} Questions
            </Text> */}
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
    <FlatList
      contentContainerStyle={styles.listPad}
      data={filtered}
      renderItem={renderItem}
      keyExtractor={(it) => String(it.id)}
    />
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
  mtop: { marginTop: 8 },
  error: { color: "red" },
  listPad: {paddingBottom: 60 },
  chapterCard: { borderRadius: 16, padding: 16, marginBottom: 12 },
  chapterInner: { flexDirection: "row", alignItems: "center" },
  chapterTitle: { fontSize: 18, fontWeight: "700" },
  chapterSub: { marginTop: 4 },
  chapterImg: { width: 60, height: 60, marginLeft: 12 },
  btnRow: { flexDirection: "row", marginTop: 12 },
  btnWhite: {
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  btnWhiteText: { fontWeight: "700" },
});
