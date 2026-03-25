import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, TouchableOpacity, Image,
  ScrollView, StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchChaptersBySubjectWithCounts, fetchChaptersBySubject } from "../../utils/api";
import { getChapterImage } from "../../utils/imageMap";
import RunningLoader from "../../components/RunningLoader";
import { COLORS, FONTS, SPACING, LAYOUT, SHADOWS } from "../../constants/theme";

const randomDark = () => {
  const r = Math.floor(Math.random() * 90 + 30);
  const g = Math.floor(Math.random() * 90 + 30);
  const b = Math.floor(Math.random() * 90 + 30);
  return `rgb(${r}, ${g}, ${b})`;
};
const contrast = (rgb) => {
  const [r, g, b] = rgb.match(/\d+/g).map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b > 128 ? "#000" : "#fff";
};

export default function StudyChaptersPage() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { subjectId, subjectName } = route.params;

  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const colorCache = useRef({});

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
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
            colorCache.current[ch.id] = { bg, text: contrast(bg) };
          }
          return { ...ch, ...colorCache.current[ch.id] };
        });

        const valid = enriched.filter((c) => Number(c.questionCount) > 0 || c.questionCount === undefined);
        setChapters(valid.length > 0 ? valid : enriched);
      } catch {
        setError("Unable to load chapters. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [subjectId]);

  if (loading) return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{subjectName}</Text>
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
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{subjectName}</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Info Box */}
        <View style={styles.infoBox}>
          <View style={styles.infoIcon}>
            <Text style={{ color: "#fff", fontFamily: 'Poppins-Bold' }}>i</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.infoText, { fontFamily: 'Poppins-Bold', marginBottom: 2 }]}>
              How to use Study Material effectively
            </Text>
            <Text style={styles.infoText}>
              Revise concepts → practice questions → Use mark booster to focus
            </Text>
          </View>
        </View>

        {chapters.map((ch) => (
          <View key={ch.id} style={[styles.card, { backgroundColor: ch.bg }]}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: ch.text }]}>{ch.name}</Text>
              </View>
              <Image source={getChapterImage(ch.name)} style={styles.cardImg} resizeMode="contain" />
            </View>
            <TouchableOpacity
              style={styles.btn}
              onPress={() => navigation.navigate("StudyTopics", {
                chapterId: ch.id,
                chapterName: ch.name,
              })}
            >
              <Text style={[styles.btnText, { color: ch.bg }]}>Revise Topic Wise</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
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
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3E8FF",
    borderColor: "#E9D5FF",
    borderWidth: 1,
    padding: 10,
    borderRadius: 12,
    marginBottom: 16,
  },
  infoIcon: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: "#9333EA",
    alignItems: "center", justifyContent: "center",
    marginRight: 10,
  },
  infoText: { color: "#4C1D95", fontSize: 13, lineHeight: 18 },
  card: { borderRadius: LAYOUT.borderRadius.lg, padding: SPACING.md, marginBottom: 12, ...SHADOWS.sm },
  cardTop: { flexDirection: "row", alignItems: "center" },
  cardTitle: { fontSize: FONTS.sizes.lg, fontFamily: 'Poppins-Bold' },
  cardImg: { width: 65, height: 65, marginLeft: 12 },
  btn: {
    marginTop: 12, backgroundColor: "#fff", alignSelf: "flex-start",
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: LAYOUT.borderRadius.pill,
  },
  btnText: { fontFamily: 'Poppins-Bold', fontSize: FONTS.sizes.sm },
});
