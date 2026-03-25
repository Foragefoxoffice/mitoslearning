import React, { useEffect, useMemo, useState } from "react";
import {
  View, Text, TouchableOpacity,
  ScrollView, StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchTopicsWithPDF } from "../../utils/api";
import { useSubscription } from "../../contexts/SubscriptionContext";
import RunningLoader from "../../components/RunningLoader";
import PremiumModal from "../../components/PremiumModal";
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
  const { subscriptionStatus } = useSubscription();

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const resp = await fetchTopicsWithPDF(chapterId);
        let list = [];
        if (Array.isArray(resp?.data?.topics)) list = resp.data.topics;
        else if (Array.isArray(resp?.topics)) list = resp.topics;
        else if (Array.isArray(resp)) list = resp;
        setTopics(list);
        if (!list.length) setError("No study materials found for this chapter.");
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
              onPress={() => handleStart(item)}
              activeOpacity={0.85}
            >
              <Text style={[styles.cardTitle, { color: text }]}>{item.name}</Text>
              <View style={styles.btn}>
                <Text style={[styles.btnText, { color: bg }]}>Start Studying</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <PremiumModal visible={showPremiumModal} onClose={() => setShowPremiumModal(false)} />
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
  btn: {
    backgroundColor: "#fff",
    alignSelf: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: LAYOUT.borderRadius.pill,
  },
  btnText: { fontFamily: 'Poppins-Bold', fontSize: FONTS.sizes.sm },
});
