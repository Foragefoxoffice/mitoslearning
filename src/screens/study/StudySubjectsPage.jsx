import React, { useEffect, useState, useMemo } from "react";
import {
  View, Text, TouchableOpacity, Image,
  ScrollView, ActivityIndicator, StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchSubjects, fetchChapter } from "../../utils/api";
import { getSubjectImage, getSubjectTheme } from "../../utils/imageMap";
import RunningLoader from "../../components/RunningLoader";
import { COLORS, FONTS, SPACING, LAYOUT, SHADOWS } from "../../constants/theme";

export default function StudySubjectsPage() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingSubjectId, setLoadingSubjectId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchSubjects();
        const list = Array.isArray(data) ? data : [];
        const withCounts = await Promise.all(
          list.map(async (subject) => {
            try {
              const chapters = await fetchChapter(subject.id);
              const arr = Array.isArray(chapters?.data)
                ? chapters.data
                : Array.isArray(chapters) ? chapters : [];
              return { ...subject, chapterCount: arr.length };
            } catch {
              return { ...subject, chapterCount: 0 };
            }
          })
        );
        setSubjects(withCounts);
      } catch {
        setError("Unable to load subjects. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handlePress = (subject) => {
    setLoadingSubjectId(subject.id);
    setTimeout(() => {
      setLoadingSubjectId(null);
      navigation.navigate("StudyChapters", {
        subjectId: subject.id,
        subjectName: subject.name,
      });
    }, 300);
  };

  if (loading) return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Study Material</Text>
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
        <Text style={styles.headerTitle}>Study Material</Text>
      </View>
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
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
        <Text style={styles.headerTitle}>Study Material</Text>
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
          <Text style={styles.infoText}>
            <Text style={{ fontFamily: 'Poppins-Bold' }}>Key Info:</Text> NCERT-aligned notes with exam-focused explanations
          </Text>
        </View>

        {subjects.map((item) => {
          const theme = getSubjectTheme(item.name);
          const img = getSubjectImage(item.name);
          return (
            <View key={item.id} style={[styles.card, { backgroundColor: theme.bg }]}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  {item.chapterCount > 0 && (
                    <Text style={styles.cardSub}>{item.chapterCount} Chapters</Text>
                  )}
                </View>
                <Image source={img} style={styles.cardImg} resizeMode="contain" />
              </View>
              <TouchableOpacity
                style={[styles.btn, { borderColor: theme.btn }]}
                onPress={() => handlePress(item)}
                disabled={loadingSubjectId === item.id}
              >
                {loadingSubjectId === item.id
                  ? <ActivityIndicator color={theme.btn} />
                  : <Text style={[styles.btnText, { color: theme.btn }]}>Revise Chapter Wise</Text>
                }
              </TouchableOpacity>
            </View>
          );
        })}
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
  headerTitle: { fontSize: FONTS.sizes.lg, fontFamily: 'Poppins-Bold', color: "#1F2937" },
  scroll: { padding: SPACING.md },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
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
  infoText: { flex: 1, color: "#4C1D95", fontSize: 13 },
  card: { borderRadius: LAYOUT.borderRadius.lg, padding: SPACING.md, marginBottom: 12, ...SHADOWS.sm },
  cardTop: { flexDirection: "row", alignItems: "center" },
  cardTitle: { fontSize: FONTS.sizes.lg, fontFamily: 'Poppins-Bold', color: "#fff", marginBottom: 4 },
  cardSub: { fontSize: FONTS.sizes.sm, color: "rgba(255,255,255,0.85)" },
  cardImg: { width: 65, height: 65, marginLeft: 12 },
  btn: {
    marginTop: 12, backgroundColor: "#fff", alignSelf: "flex-start",
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: LAYOUT.borderRadius.pill, borderWidth: 1.5,
  },
  btnText: { fontFamily: 'Poppins-Bold', fontSize: FONTS.sizes.sm },
});
