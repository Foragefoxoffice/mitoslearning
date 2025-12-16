import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { fetchTopicsWithPDF } from "../../utils/api";
import { useSubscription } from "../../contexts/SubscriptionContext";
import RunningLoader from "../RunningLoader";

const SPECIAL_BOTTOM_ORDER = [
  "Previous Year Questions",
  "Previous Year Questions-Part 1",
  "Previous Year Questions-Part 2",
  "Assertion & Reason Questions",
  "Picture Based Questions",
  "Match Questions",
  "NCERT Exemplar Questions",
];

const specialRank = (name = "") =>
  SPECIAL_BOTTOM_ORDER.findIndex(
    (t) => t.toLowerCase() === String(name).toLowerCase().trim()
  );

// ✅ Dynamic muted color generator
const generateSmoothColor = () => {
  const h = Math.floor(Math.random() * 360);       // full color wheel
  const s = 30 + Math.random() * 15;                // soft saturation 30–45%
  const l = 35 + Math.random() * 10;                // darker muted 35–45%
  const bg = `hsl(${h}, ${s}%, ${l}%)`;
  return { bg, text: "#fff" };
};

export default function StudyTopicsScreen() {
  const nav = useNavigation();
  const { subscriptionStatus } = useSubscription(); // ✅ Get subscription status
  const route = useRoute();
  const chapterId = route?.params?.chapterId;
  const chapterName = route?.params?.chapterName;
  const searchTerm = String(route?.params?.searchTerm || "")
    .trim()
    .toLowerCase();

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError(null);

        const resp = await fetchTopicsWithPDF(chapterId);
        const list = Array.isArray(resp?.data?.topics)
          ? resp.data.topics
          : [];

        setTopics(list);
        if (!list.length) setError("No study materials found.");
      } catch (e) {
        setError("Unable to load topics. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [chapterId]);

  /* --------------------------- Helpers --------------------------- */
  const isRegisteredUser = () => subscriptionStatus === 'REGISTERED';

  const hasPremiumPdf = (topic) =>
    Array.isArray(topic?.pdf) && topic.pdf.some((p) => p?.isPremium);

  const isLocked = (t) =>
    false; // ✅ Always UNLOCKED for everyone as requested

  /* --------------------------- Sorting --------------------------- */
  const ordered = useMemo(() => {
    // 1. Filter by search
    const filteredList = searchTerm
      ? topics.filter((t) => String(t.name || "").toLowerCase().includes(searchTerm))
      : topics;

    // 2. Sort by special rank / ID
    const normal = filteredList
      .filter((t) => specialRank(t.name) === -1)
      .sort((a, b) => a.id - b.id);

    const special = filteredList
      .filter((t) => specialRank(t.name) !== -1)
      .sort((a, b) => specialRank(a.name) - specialRank(b.name));

    const sortedList = [...normal, ...special];

    // 3. If REGISTERED, move free topics to top
    if (isRegisteredUser()) {
      return [
        ...sortedList.filter(t => !isLocked(t)), // Free
        ...sortedList.filter(t => isLocked(t))   // Locked
      ];
    }

    return sortedList;
  }, [topics, searchTerm, subscriptionStatus]);

  const handleStart = (item) => {
    if (isLocked(item)) {
      Alert.alert(
        "🔒 Premium Content",
        "This study material is only available for Trial and Premium users. Please upgrade to access.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Upgrade Now",
            onPress: () => nav.navigate("Subscription")
          }
        ]
      );
      return;
    }
    nav.navigate("StudyMaterials", {
      topicId: item.id,
      topicName: item.name,
    });
  };

  if (loading) {
    return (
      <RunningLoader />
    );
  }
  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }
  if (!ordered.length && searchTerm) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No topics match your search.</Text>
      </View>
    );
  }

  const renderItem = ({ item, index }) => {
    const locked = isLocked(item);
    const color = generateSmoothColor(); // ✅ softened dynamic color

    // Show header if this is the first locked item in the sorted list for registered users
    const showPremiumHeader = isRegisteredUser() && locked && (index === 0 || !isLocked(ordered[index - 1]));

    return (
      <View>
        {showPremiumHeader && (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>Premium Study Materials 🔒</Text>
          </View>
        )}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => handleStart(item)}
          disabled={locked}
        >
          <View style={[
            styles.card,
            { backgroundColor: color.bg },
            locked && styles.cardLocked
          ]}>
            <View style={styles.cardContent}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Text style={[styles.title, { color: color.text, flex: 1 }]}>
                  {item.name}
                </Text>
                {locked && <Text style={{ fontSize: 20 }}>🔒</Text>}
              </View>

              <TouchableOpacity onPress={() => handleStart(item)}
                style={[styles.startBtn, locked && styles.btnLocked]}
                disabled={locked}
              >
                <Text
                  style={[
                    styles.startBtnTxt,
                    locked && styles.startBtnTxtLocked,
                  ]}
                >
                  {locked ? "Unlock Premium" : "Start Studying"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#F1F8FF" }}>
      <Text style={styles.header}>Study Materials - {chapterName || ""}</Text>

      <FlatList
        contentContainerStyle={styles.listPad}
        data={ordered}
        renderItem={renderItem}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
      />

      {showToast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>
            Premium content — login to access
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 8, fontSize: 16, color: "#444" },
  errorText: { fontSize: 16, color: "red" },
  emptyText: { fontSize: 16, color: "#555" },

  header: {
    fontSize: 20,
    fontWeight: "800",
    color: "#000",
    marginBottom: 12,
  },

  listPad: { paddingBottom: 60, paddingTop: 10 },

  card: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    elevation: 3,
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },

  cardContent: {},

  title: { fontSize: 18, fontWeight: "800" },
  sub: { marginTop: 6, fontSize: 14, fontWeight: "500" },

  startBtn: {
    backgroundColor: "#fff",
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignSelf: "flex-start",
    borderRadius: 12,
    marginTop: 16,
  },

  startBtnTxt: { fontWeight: "800", fontSize: 14, color: "#000" },

  btnLocked: {
    backgroundColor: "rgba(255,255,255,0.4)",
  },

  startBtnTxtLocked: {
    color: "#333",
  },

  toast: {
    position: "absolute",
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: "#D97706",
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },

  toastText: {
    color: "#fff",
    fontWeight: "700",
  },

  cardLocked: {
    opacity: 0.7,
  },

  sectionHeader: {
    paddingHorizontal: 4,
    marginTop: 20,
    marginBottom: 10,
  },

  sectionHeaderText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
