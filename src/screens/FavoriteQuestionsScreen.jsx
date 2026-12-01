import React, { useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import FavoriteQuestionCard from "../components/Favorites/FavoriteQuestionCard";

export default function FavoriteQuestionsScreen({ navigation }) {
  const [favoriteQuestions, setFavoriteQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

  const [currentPage, setCurrentPage] = useState(1);
  const QUESTIONS_PER_PAGE = 5;
  const [selectedSubject, setSelectedSubject] = useState("All");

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

  /* --------------------------- SUBJECT FILTER --------------------------- */
  const subjects = useMemo(
    () => [
      "All",
      ...new Set(
        favoriteQuestions
          .map((item) => item.question?.subject?.name)
          .filter(Boolean)
      ),
    ],
    [favoriteQuestions]
  );
  const filteredQuestions =
    selectedSubject === "All"
      ? favoriteQuestions
      : favoriteQuestions.filter((item) => item.question?.subject?.name === selectedSubject);

  const selectSubject = (subject) => {
    setSelectedSubject(subject);
    setCurrentPage(1);
    setExpandedId(null);
  };

  // Removing the last favorite in a subject (e.g. unheart from the results
  // list) would otherwise leave the tab selected but gone from the bar,
  // showing an empty list with no visible way back — fall back to "All".
  useEffect(() => {
    if (selectedSubject !== "All" && !subjects.includes(selectedSubject)) {
      setSelectedSubject("All");
      setCurrentPage(1);
    }
  }, [subjects, selectedSubject]);

  /* --------------------------- PAGINATION --------------------------- */
  const totalPages = Math.ceil(filteredQuestions.length / QUESTIONS_PER_PAGE);
  const currentQuestions = filteredQuestions.slice(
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

      {/* SUBJECT FILTER TABS */}
      {favoriteQuestions.length > 0 && subjects.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterContainer}
        >
          {subjects.map((subject) => (
            <TouchableOpacity
              key={subject}
              style={[styles.filterTab, selectedSubject === subject && styles.filterTabActive]}
              onPress={() => selectSubject(subject)}
            >
              <Text style={[styles.filterText, selectedSubject === subject && styles.filterTextActive]}>
                {subject}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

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
      {/* No tab bar on this screen (it's a MainStack route) — only clear the
          system navigation bar, and only when pagination isn't already
          sitting below the list doing that. */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 14,
          paddingTop: 16,
          paddingBottom: (filteredQuestions.length > QUESTIONS_PER_PAGE ? 14 : 14 + insets.bottom),
        }}
      >
        {currentQuestions.map((item, index) => {
          const isExpanded = expandedId === item.questionId;

          return (
            <FavoriteQuestionCard
              key={item.questionId}
              item={item}
              displayIndex={(currentPage - 1) * QUESTIONS_PER_PAGE + index + 1}
              isExpanded={isExpanded}
              onToggleExpand={() => setExpandedId(isExpanded ? null : item.questionId)}
              onRemove={handleRemove}
              onImagePress={(uri) => {
                setSelectedImage(uri);
                setImageViewerVisible(true);
              }}
            />
          );
        })}
      </ScrollView>

      <ImageViewing
        images={[{ uri: selectedImage }]}
        visible={imageViewerVisible}
        onRequestClose={() => setImageViewerVisible(false)}
      />

      {/* PAGINATION */}
      {filteredQuestions.length > QUESTIONS_PER_PAGE && (
        <View style={[styles.paginationRow, { paddingTop: 10, paddingBottom: 12 + insets.bottom }]}>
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
    </View>
  );
}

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

  filterScroll: { flexGrow: 0, flexShrink: 0 },
  filterContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  filterTabActive: {
    backgroundColor: "#693f86",
    borderColor: "#693f86",
  },
  filterText: {
    color: "#6B7280",
    fontSize: 13,
    fontFamily: "Poppins-SemiBold",
  },
  filterTextActive: {
    color: "#FFFFFF",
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
