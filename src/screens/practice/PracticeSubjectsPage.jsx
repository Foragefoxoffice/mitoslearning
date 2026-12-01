import React, { useEffect, useState } from "react";
import {
  View, Text, TouchableOpacity, Image,
  ScrollView, ActivityIndicator, StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchSubjects, fetchChapter } from "../../utils/api";
import RunningLoader from "../../components/RunningLoader";
import { COLORS, FONTS, SPACING, LAYOUT, SHADOWS, TAB_BAR_HEIGHT } from "../../constants/theme";

const SUBJECT_STYLES = {
  "11th Biology":   { image: require("../../assets/practice/11th-biology.png"),  bgColor: "#32CD32", btn: "#1E7A1E" },
  "11th Physics":   { image: require("../../assets/practice/11th-physics.png"),  bgColor: "#B57170", btn: "#8A5756" },
  "11th Chemistry": { image: require("../../assets/practice/11th-chemistry.png"), bgColor: "#E1AD01", btn: "#B88A00" },
  "12th Biology":   { image: require("../../assets/practice/12th-biology.png"),  bgColor: "#00A86B", btn: "#007A4D" },
  "12th Physics":   { image: require("../../assets/practice/12th-physics.png"),  bgColor: "#967969", btn: "#6D584D" },
  "12th Chemistry": { image: require("../../assets/practice/12th-chemistry.png"), bgColor: "#CDC50A", btn: "#9B9500" },
};

export default function PracticeSubjectsPage() {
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
          list.map(async (s) => {
            try {
              const ch = await fetchChapter(s.id);
              const arr = Array.isArray(ch?.data) ? ch.data : Array.isArray(ch) ? ch : [];
              return { ...s, chapterCount: arr.length };
            } catch {
              return { ...s, chapterCount: 0 };
            }
          })
        );
        // Sort: 11th first, Bio > Phy > Chem
        const order = { Biology: 1, Physics: 2, Chemistry: 3 };
        const getRank = (n) => n.includes("Biology") ? 1 : n.includes("Physics") ? 2 : 3;
        withCounts.sort((a, b) => {
          const a11 = a.name.includes("11th"), b11 = b.name.includes("11th");
          if (a11 !== b11) return a11 ? -1 : 1;
          return getRank(a.name) - getRank(b.name);
        });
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
      navigation.navigate("PracticeChapters", {
        subjectId: subject.id,
        subjectName: subject.name,
      });
    }, 300);
  };

  if (loading) return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Practice</Text>
      </View>
      <View style={{ paddingTop: "50%" }}><RunningLoader /></View>
    </View>
  );

  if (error) return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Practice</Text>
      </View>
      <View style={styles.center}><Text style={styles.errorText}>{error}</Text></View>
    </View>
  );

  return (
    <View style={styles.screen}>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.infoBox}>
          <View style={styles.infoIcon}>
            <Text style={{ color: "#fff", fontFamily: 'Poppins-Bold' }}>i</Text>
          </View>
          <Text style={styles.infoText}>
            <Text style={{ fontFamily: 'Poppins-Bold' }}>Key Info:</Text> Practice from{" "}
            <Text style={{ fontFamily: 'Poppins-Bold' }}>50000+ NCERT Line by line questions</Text>. Tap any term or ask{" "}
            <Text style={{ fontFamily: 'Poppins-Bold' }}>Mitos AI</Text> for instant 24×7 help while you practice.
          </Text>
        </View>

        {subjects.map((item) => {
          const style = SUBJECT_STYLES[item.name] || {};
          return (
            <View key={item.id} style={[styles.card, { backgroundColor: style.bgColor || "#ddd" }]}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  {item.chapterCount > 0 && (
                    <Text style={styles.cardSub}>{item.chapterCount} Chapters</Text>
                  )}
                </View>
                <Image
                  source={style.image || require("../../assets/practice/test-img1.png")}
                  style={styles.cardImg}
                  resizeMode="contain"
                />
              </View>
              <TouchableOpacity
                style={[styles.btn, { borderColor: style.btn }]}
                onPress={() => handlePress(item)}
                disabled={loadingSubjectId === item.id}
              >
                {loadingSubjectId === item.id
                  ? <ActivityIndicator color={style.btn} />
                  : <Text style={[styles.btnText, { color: style.btn }]}>Practice Chapter Wise</Text>
                }
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>

      <View style={{marginBottom: 60}}></View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: SPACING.md, paddingVertical: 14,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1, borderBottomColor: "#e5e7eb",
  },
  backBtn: { marginRight: 12, padding: 2 },
  headerTitle: { fontSize: FONTS.sizes.lg, fontFamily: 'Poppins-Bold', color: "#1F2937" },
  scroll: { padding: SPACING.md },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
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
