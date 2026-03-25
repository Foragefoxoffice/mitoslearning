import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/Ionicons";
import { fetchTopicsWithPDF } from "../../utils/api";
import { useSubscription } from "../../contexts/SubscriptionContext";
import { useStudy } from "../../contexts/StudyContext"; // ✅
import RunningLoader from "../RunningLoader";
import PremiumModal from "../PremiumModal";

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

export default function StudyTopicsScreen({ onBack }) {
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const { studyData } = useStudy(); // ✅
  const { chapterId, chapterName } = studyData;

  const { subscriptionStatus } = useSubscription();

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showToast, setShowToast] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError(null);

        const resp = await fetchTopicsWithPDF(chapterId);

        // Handle both cached (direct data) and non-cached (response.data) formats
        let list = [];
        if (Array.isArray(resp?.data?.topics)) {
          list = resp.data.topics;
        } else if (Array.isArray(resp?.topics)) {
          list = resp.topics;
        } else if (Array.isArray(resp)) {
          list = resp;
        }

        console.log('Study Topics loaded:', list.length, 'topics');
        setTopics(list);
        if (!list.length) setError("No study materials found.");
      } catch (e) {
        console.error('Error loading study topics:', e);
        setError("Unable to load topics. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [chapterId]);

  /* --------------------------- Helpers --------------------------- */
  const isRegisteredUser = () => subscriptionStatus === 'REGISTERED' || subscriptionStatus === 'TRIALED';

  const isLocked = (t) =>
    false; // ✅ Always UNLOCKED for everyone as requested

  /* --------------------------- Sorting --------------------------- */
  const ordered = useMemo(() => {
    // 2. Sort by special rank / ID
    const normal = topics
      .filter((t) => specialRank(t.name) === -1)
      .sort((a, b) => a.id - b.id);

    const special = topics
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
  }, [topics, subscriptionStatus]);

  const handleStart = (item) => {
    if (isLocked(item)) {
      setShowPremiumModal(true);
      return;
    }
    nav.navigate("StudyMaterials", {
      topicId: item.id,
      topicName: item.name,
    });
  };

  if (loading) return (
    <View style={{ paddingTop: "60%" }}>
      <RunningLoader />
    </View>
  );

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity onPress={onBack} style={{ marginTop: 20 }}>
          <Text style={{ color: '#2563EB' }}>Back</Text>
        </TouchableOpacity>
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
      {/* Custom Header */}
      <View style={[styles.headerRow, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{chapterName || "Topics"}</Text>
      </View>

      <View style={[styles.listPad, { paddingBottom: insets.bottom + 20 }]}>
        {ordered.map((item, index) => (
          <React.Fragment key={item.id}>
            {renderItem({ item, index })}
          </React.Fragment>
        ))}
      </View>

      {showToast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>
            Premium content — login to access
          </Text>
        </View>
      )}

      {/* Premium Modal */}
      <PremiumModal
        visible={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
      />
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
    fontFamily: 'Poppins-ExtraBold',
    color: "#000",
    marginBottom: 12,
  },

  listPad: { paddingTop: 10 },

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

  title: { fontSize: 18, fontFamily: 'Poppins-ExtraBold' },
  sub: { marginTop: 6, fontSize: 14, fontFamily: 'Poppins-Medium' },

  startBtn: {
    backgroundColor: "#fff",
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignSelf: "flex-start",
    borderRadius: 12,
    marginTop: 16,
  },

  startBtnTxt: { fontFamily: 'Poppins-ExtraBold', fontSize: 14, color: "#000" },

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
    fontFamily: 'Poppins-Bold',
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
    fontFamily: 'Poppins-Bold',
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  backBtn: { marginRight: 12 },
  headerTitle: { fontSize: 20, fontFamily: 'Poppins-Bold', color: "#1F2937" },
});
