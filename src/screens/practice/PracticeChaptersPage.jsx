import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, TouchableOpacity, Image,
  ScrollView, StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  fetchChaptersBySubjectWithCounts,
  fetchChaptersBySubject,
  fetchSubjectChapterCounts,
} from "../../utils/api";
import { getSubjectTheme, getChapterImage } from "../../utils/imageMap";
import RunningLoader from "../../components/RunningLoader";
import { usePractice } from "../../contexts/PracticeContext";
import { COLORS, FONTS, SPACING, LAYOUT, SHADOWS, TAB_BAR_HEIGHT } from "../../constants/theme";

const randomDark = () => {
  const r = Math.floor(Math.random() * 70 + 30);
  const g = Math.floor(Math.random() * 70 + 30);
  const b = Math.floor(Math.random() * 70 + 30);
  return `rgb(${r}, ${g}, ${b})`;
};
const contrast = (rgb) => {
  const [r, g, b] = rgb.match(/\d+/g).map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b > 128 ? "#000" : "#fff";
};

const formatCount = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n));

export default function PracticeChaptersPage() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { subjectId, subjectName } = route.params;

  const { updatePracticeData } = usePractice();
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [studentCounts, setStudentCounts] = useState({}); // chapterId -> students completed
  const colorCache = useRef({});
  const theme = getSubjectTheme(subjectName);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        let data;
        try {
          data = await fetchChaptersBySubjectWithCounts(subjectId);
        } catch {
          data = await fetchChaptersBySubject(subjectId);
        }
        if (!Array.isArray(data)) throw new Error("Invalid data");

        const enriched = data.map((ch) => {
          if (!colorCache.current[ch.id]) {
            const bg = randomDark();
            colorCache.current[ch.id] = { bg, contrastColor: contrast(bg) };
          }
          return { ...ch, ...colorCache.current[ch.id], chapterImage: getChapterImage(ch.name) };
        });
        setChapters(enriched);
      } catch {
        setError("Unable to load chapters. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [subjectId]);

  // 👍 counts are a nice-to-have — never block or fail the chapter list on them.
  useEffect(() => {
    let cancelled = false;
    fetchSubjectChapterCounts(subjectId)
      .then((counts) => { if (!cancelled) setStudentCounts(counts); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [subjectId]);

  if (loading) return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{subjectName}</Text>
      </View>
      <View style={{ paddingTop: "50%" }}><RunningLoader /></View>
    </View>
  );

  if (error) return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{subjectName}</Text>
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
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{subjectName}</Text>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.infoBox}>
          <View style={styles.infoIcon}>
            <Text style={{ color: "#fff", fontFamily: 'Poppins-Bold' }}>i</Text>
          </View>
          <Text style={styles.infoText}>
            <Text style={{ fontFamily: 'Poppins-Bold' }}>Key Info:</Text> Each NCERT concept is framed in{" "}
            <Text style={{ fontFamily: 'Poppins-Bold' }}>10+ question types</Text>. Tap any term or ask{" "}
            <Text style={{ fontFamily: 'Poppins-Bold' }}>Mitos AI</Text> for instant 24×7 help while you practice.
          </Text>
        </View>

        {chapters.map((ch) => (
          <View key={ch.id} style={[styles.card, { backgroundColor: ch.bg }]}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: ch.contrastColor }]}>{ch.name}</Text>
                {(ch.topicCount > 0 || ch.questionCount > 0) && (
                  <Text style={[styles.cardSub, { color: ch.contrastColor }]}>
                    {ch.topicCount > 0 ? `${ch.topicCount} Topics` : ""}
                    {ch.topicCount > 0 && ch.questionCount > 0 ? " • " : ""}
                    {ch.questionCount > 0 ? `${ch.questionCount} Questions` : ""}
                  </Text>
                )}
                {studentCounts[ch.id] > 0 && (
                  <View style={styles.likeRow}>
                    <Icon name="thumbs-up" size={14} color={ch.contrastColor} />
                    <Text style={[styles.likeText, { color: ch.contrastColor }]}>
                      {formatCount(studentCounts[ch.id])}
                    </Text>
                  </View>
                )}
              </View>
              <Image source={ch.chapterImage} style={styles.cardImg} resizeMode="contain" />
            </View>

            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[styles.btn, { borderColor: theme.btn }]}
                onPress={() => {
                  updatePracticeData({ subjectId, chapterId: ch.id, subjectName, topicIds: null, selectedQuestionTypes: [] });
                  navigation.navigate("PracticeTopics");
                }}
              >
                <Text style={[styles.btnText, { color: theme.btn }]}>Practice Topic Wise</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, { borderColor: theme.btn }]}
                onPress={() => {
                  updatePracticeData({ subjectId, chapterId: ch.id, subjectName, topicIds: null, selectedQuestionTypes: [] });
                  navigation.navigate("PracticeQuestionTypes");
                }}
              >
                <Text style={[styles.btnText, { color: theme.btn }]}>Practice Question Type Wise</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: SPACING.md, paddingTop: 14,
    backgroundColor: COLORS.background,
  },
  backBtn: { marginRight: 12, padding: 2 },
  headerTitle: { fontSize: FONTS.sizes.lg, fontFamily: 'Poppins-Bold', color: "#1F2937", flex: 1 },
  scroll: { padding: SPACING.md },
  likeRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4, opacity: 0.9 },
  likeText: { fontSize: 13, fontFamily: "Poppins-SemiBold" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  errorText: { color: "red", fontSize: 16 },
  infoBox: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#F3E8FF", borderColor: "#E9D5FF", borderWidth: 1,
    padding: 10, borderRadius: 12, marginBottom: 16,
  },
  infoIcon: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: "#9333EA",
    alignItems: "center", justifyContent: "center", marginRight: 10,
  },
  infoText: { flex: 1, color: "#4C1D95", fontSize: 13 },
  card: { borderRadius: LAYOUT.borderRadius.lg, padding: SPACING.md, marginBottom: 12, ...SHADOWS.sm },
  cardTop: { flexDirection: "row", alignItems: "center" },
  cardTitle: { fontSize: FONTS.sizes.lg, fontFamily: 'Poppins-Bold', marginBottom: 4 },
  cardSub: { fontSize: FONTS.sizes.sm, opacity: 0.85 },
  cardImg: { width: 60, height: 60, marginLeft: 12 },
  btnRow: { flexDirection: "column", marginTop: 12, gap: 8 },
  btn: {
    backgroundColor: "#fff", borderRadius: LAYOUT.borderRadius.pill,
    borderWidth: 1.5, paddingVertical: 10, alignItems: "center",
  },
  btnText: { fontFamily: 'Poppins-Bold', fontSize: FONTS.sizes.sm },
});
