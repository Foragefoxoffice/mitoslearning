import React, { useEffect, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  Alert,
  SafeAreaView,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MathJax from "react-native-mathjax";
import ImageViewing from "react-native-image-viewing";
import Icon from "react-native-vector-icons/Ionicons";
import AntDesign from "react-native-vector-icons/AntDesign";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  removeFavoriteQuestion,
  removeFavoriteTsQuestion,
  checkFavoriteStatus,
  checkTsFavoriteStatus,
} from "../utils/api";

import RunningLoader from "../components/RunningLoader";
import { IMAGE_BASE_URL } from "../config";

export default function FavoriteQuestionsScreen({ navigation }) {
  const [favoriteQuestions, setFavoriteQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

  const [currentPage, setCurrentPage] = useState(1);
  const QUESTIONS_PER_PAGE = 5;

  const [userId, setUserId] = useState(null);

  /* --------------------------- LOAD USER --------------------------- */
  useEffect(() => {
    const loadUser = async () => {
      setUserId(await AsyncStorage.getItem("userId"));
    };
    loadUser();
  }, []);

  /* --------------------------- FETCH FAVORITES --------------------------- */
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;

      const fetchFavs = async () => {
        try {
          setLoading(true);

          const [regular, ts] = await Promise.all([
            checkFavoriteStatus(userId).catch(() => []),
            checkTsFavoriteStatus(userId).catch(() => []),
          ]);

          const combined = [
            ...(Array.isArray(regular) ? regular.map(q => ({ ...q, _source: 'regular' })) : []),
            ...(Array.isArray(ts) ? ts.map(q => ({ ...q, _source: 'ts' })) : []),
          ];
          setFavoriteQuestions(combined);
        } catch (err) {
          Alert.alert("Error", "Unable to load favorite questions.");
        } finally {
          setLoading(false);
        }
      };

      fetchFavs();
    }, [userId])
  );

  /* --------------------------- REMOVE FAVORITE --------------------------- */
  const handleRemove = async (questionId, source) => {
    try {
      if (source === 'ts') {
        await removeFavoriteTsQuestion(userId, questionId);
      } else {
        await removeFavoriteQuestion(userId, questionId);
      }
      setFavoriteQuestions((prev) =>
        prev.filter((q) => !(q.questionId === questionId && q._source === source))
      );
    } catch {
      Alert.alert("Error", "Failed to remove from favorites.");
    }
  };

  /* --------------------------- PAGINATION --------------------------- */
  const totalPages = Math.ceil(favoriteQuestions.length / QUESTIONS_PER_PAGE);
  const currentQuestions = favoriteQuestions.slice(
    (currentPage - 1) * QUESTIONS_PER_PAGE,
    currentPage * QUESTIONS_PER_PAGE
  );

  const paginate = (page) => {
    setCurrentPage(page);
    setExpandedId(null);
  };

  if (loading)
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Icon name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Favorite Questions</Text>
        </View>
        <View style={styles.center}>
          <RunningLoader />
        </View>
      </View>
    );

  /* --------------------------- MAIN UI --------------------------- */
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={20} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Favorite Questions</Text>
        <Text style={{ fontFamily: 'Poppins-Medium', fontSize: 13, color: "#6B7280" }}>
          {favoriteQuestions.length} saved
        </Text>
      </View>

      {/* EMPTY */}
      {!favoriteQuestions.length && (
        <View style={styles.center}>
          <View style={styles.emptyIconWrap}>
            <Icon name="heart-outline" size={52} color="#693f86" />
          </View>
          <Text style={styles.emptyTitle}>No favorites yet</Text>
          <Text style={styles.emptySubtext}>
            Questions you bookmark during practice{"\n"}will appear here
          </Text>
        </View>
      )}

      {/* LIST */}
      <ScrollView contentContainerStyle={{ padding: 14, paddingTop: 16 }}>
        {currentQuestions.map((item, index) => {
          const q = item.question;

          const isExpanded = expandedId === item.questionId;

          return (
            <View key={item.questionId} style={styles.card}>
              {/* Top row */}
              <View style={styles.cardHeader}>
                <Text style={styles.cardIndex}>#{(currentPage - 1) * QUESTIONS_PER_PAGE + index + 1}</Text>
                <TouchableOpacity onPress={() => handleRemove(item.questionId, item._source)}>
                  <Icon name="heart" size={22} color="red" />
                </TouchableOpacity>
              </View>

              {/* QUESTION */}
              <TouchableOpacity
                onPress={() => setExpandedId(isExpanded ? null : item.questionId)}
              >
                <MathJax
                  html={cleanHTML(q.question)}
                  style={styles.questionText}
                  MathJaxOptions={mjOptions}
                />
              </TouchableOpacity>

              {/* IMAGE */}
              {q.image && (
                <>
                  <TouchableOpacity
                    style={{ marginTop: 8 }}
                    onPress={() => {
                      setSelectedImage(`${IMAGE_BASE_URL}/${q.image}`);
                      setImageViewerVisible(true);
                    }}
                  >
                    <Image
                      source={{ uri: `${IMAGE_BASE_URL}/${q.image}` }}
                      style={styles.image}
                    />
                  </TouchableOpacity>

                  <ImageViewing
                    images={[{ uri: selectedImage }]}
                    visible={imageViewerVisible}
                    onRequestClose={() => setImageViewerVisible(false)}
                  />
                </>
              )}

              {/* EXPANDED OPTIONS */}
              {isExpanded && (
                <View style={{ marginTop: 10 }}>
                  {["A", "B", "C", "D"].map((opt) => (
                    q[`option${opt}`] && (
                      <View key={opt} style={styles.optionCard}>
                        <View style={styles.circle}>
                          <Text style={styles.circleText}>
                            {opt === q.correctOption ? "✔" : opt}
                          </Text>
                        </View>
                        <MathJax
                          html={cleanHTML(q[`option${opt}`])}
                          style={styles.optionText}
                          MathJaxOptions={mjOptions}
                        />
                      </View>
                    )
                  ))}

                  {/* Solution */}
                  {q.hint && (
                    <View
                      style={[
                        styles.hintBox,
                        { backgroundColor: "#fff7cc", borderLeftColor: "#f1c40f" },
                      ]}
                    >
                      <Text style={styles.hintTitle}>Solution</Text>
                      <MathJax
                        html={cleanHTML(q.hint)}
                        style={styles.hintText}
                        MathJaxOptions={mjOptions}
                      />
                    </View>
                  )}
                </View>
              )}

              {/* Expand / Collapse */}
              <TouchableOpacity
                onPress={() => setExpandedId(isExpanded ? null : item.questionId)}
                style={styles.expandBtn}
              >
                <Text style={{ color: "#693f86", fontFamily: 'Poppins-Bold' }}>
                  {isExpanded ? "Show less" : "Show options"}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>

      {/* PAGINATION */}
      {favoriteQuestions.length > QUESTIONS_PER_PAGE && (
        <View style={styles.paginationRow}>
          <TouchableOpacity
            disabled={currentPage === 1}
            onPress={() => paginate(currentPage - 1)}
          >
            <AntDesign name="caretleft" size={22} />
          </TouchableOpacity>

          <Text style={styles.pageText}>{currentPage} / {totalPages}</Text>

          <TouchableOpacity
            disabled={currentPage === totalPages}
            onPress={() => paginate(currentPage + 1)}
          >
            <AntDesign name="caretright" size={22} />
          </TouchableOpacity>
        </View>

      )}
      <View style={{ height: 80 + insets.bottom }} />
    </View>
  );
}

/* --------------------------- CLEAN HTML FROM PRACTICE SCREEN --------------------------- */
function cleanHTML(text = "") {
  if (!text) return "<div></div>";
  return `
    <div style="padding:0;margin:0;line-height:1.3;pointer-events:none;">
      ${text
      .replace(/<p>\s*<\/p>/g, "")
      .replace(/<br\s*\/?>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/\n{2,}/g, "\n")
      .replace(/<p[^>]*>/g, "")
      .replace(/<\/p>/g, "")
      .trim()}
    </div>
  `;
}

/* --------------------------- MATHJAX OPTIONS --------------------------- */
const mjOptions = {
  messageStyle: "none",
  extensions: ["tex2jax.js"],
  jax: ["input/TeX", "output/HTML-CSS"],
  tex2jax: {
    inlineMath: [["\\(", "\\)"], ["$", "$"]],
    displayMath: [["$$", "$$"]],
    processEscapes: true,
  },
};

/* --------------------------- STYLES --------------------------- */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F1F8FF" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },

  header: {
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 3,
  },

  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F1F8FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  headerTitle: { fontSize: 18, color: "#111827", fontFamily: 'Poppins-SemiBold', flex: 1 },
  iconBtn: { padding: 8 },

  card: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardIndex: {
    backgroundColor: "#dbeafe",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    color: "#693f86",
    fontFamily: 'Poppins-Bold',
    fontSize: 13,
  },

  questionText: { fontSize: 16, color: "#0f172a", marginTop: 10 },

  image: {
    width: "100%",
    height: 200,
    resizeMode: "contain",
    borderRadius: 10,
    marginTop: 10,
  },

  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#f8fafc",
    marginVertical: 6,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  optionText: { flex: 1, fontSize: 15, color: "#0f172a" },

  circle: {
    width: 30,
    height: 30,
    borderRadius: 20,
    backgroundColor: "#693f86",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  circleText: { color: "#fff", fontFamily: 'Poppins-Bold' },

  hintBox: {
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
    marginTop: 10,
  },
  hintTitle: { fontSize: 16, fontFamily: 'Poppins-Bold', marginBottom: 6 },
  hintText: { fontSize: 14, color: "#6c4e00" },

  expandBtn: {
    alignItems: "flex-end",
    marginTop: 10,
  },

  paginationRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
    paddingBottom: 16,
  },
  pageText: { fontSize: 16, fontFamily: 'Poppins-Bold' },

  emptyIconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#EDE9F6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-SemiBold',
    color: "#111827",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 22,
  },
});
