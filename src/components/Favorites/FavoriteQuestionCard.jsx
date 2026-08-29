import React, { useState } from "react";
import { View, Text, TouchableOpacity, Image, StyleSheet } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Icon from "react-native-vector-icons/Ionicons";
import { IMAGE_BASE_URL } from "../../config";
import HighlightedMathText from "../Practice/HighlightedMathText";
import TermExplanationModal from "../Practice/TermExplanationModal";
import { useAiDictionaryTerms } from "../Practice/useAiDictionaryTerms";
import PremiumModal from "../PremiumModal";
import { useSubscription } from "../../contexts/SubscriptionContext";

const cleanHTML = (text = "", color = "#0f172a") => {
  if (!text) return "<div></div>";
  return `
    <div style="padding:0;margin:0;line-height:1.3;pointer-events:none;color:${color};">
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
};

// One card per favorite, not a shared hook on the parent list — the AI
// Dictionary term hook is per-question, and this screen renders several
// questions at once (unlike Practice/Test view's single "current"
// question), so each card owns its own terms/explanation/premium state.
export default function FavoriteQuestionCard({ item, displayIndex, isExpanded, onToggleExpand, onRemove, onImagePress }) {
  const navigation = useNavigation();
  const q = item.question;
  // Same "ts" vs "mock" source distinction handleAskAi below already
  // relies on for sendChatMessage — the dictionary lookup needs it too,
  // since a favorited Test Series question can share a numeric id with
  // an unrelated practice question.
  const { terms, selectedTerm, explanation, loadingExplanation, openTerm, closeTerm } = useAiDictionaryTerms(
    item.questionId,
    item._source === "ts" ? "test-series" : undefined
  );
  const { isPremium } = useSubscription();
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  const handleTermPress = (term) => {
    if (!isPremium) {
      setShowPremiumModal(true);
      return;
    }
    openTerm(term);
  };

  const handleAskAi = () => {
    if (!isPremium) {
      setShowPremiumModal(true);
      return;
    }
    // push, not navigate — see TestQuestion.jsx's handleAskAi for why:
    // navigate() reuses an already-mounted "AiChat" instance and merges
    // params instead of resetting them, which can leave the chat wired to a
    // stale question. push always mounts fresh.
    navigation.push("AiChat", {
      questionId: item.questionId,
      question: {
        ...q,
        options: ["A", "B", "C", "D"].map((opt) => q[`option${opt}`]).filter(Boolean),
      },
      // Favorites merges rows from two independent question tables (see
      // FavoriteQuestionsScreen's `_source`) that each have their own
      // autoincrement id sequence — the same questionId can point at a
      // totally different question depending on which table it's from, so
      // the backend needs to know which one to query.
      sourceType: item._source === "ts" ? "test-series" : "mock",
      // Favorites is a bookmarked-for-review list, not a live attempt —
      // the correct answer is already shown here via the checkmark on
      // "Show options", so it's fine to reveal it in chat too.
      hasAnswered: true,
    });
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardIndex}>#{displayIndex}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <TouchableOpacity onPress={handleAskAi}>
            <Icon name="sparkles-outline" size={20} color="#693f86" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onRemove(item.questionId, item._source)}>
            <Icon name="heart" size={22} color="red" />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity onPress={onToggleExpand}>
        <HighlightedMathText
          html={cleanHTML(q.question)}
          terms={terms}
          onTermPress={handleTermPress}
          style={styles.questionText}
        />
      </TouchableOpacity>

      {q.image && (
        <TouchableOpacity style={{ marginTop: 8 }} onPress={() => onImagePress(`${IMAGE_BASE_URL}/${q.image}`)}>
          <Image source={{ uri: `${IMAGE_BASE_URL}/${q.image}` }} style={styles.image} />
        </TouchableOpacity>
      )}

      {isExpanded && (
        <View style={{ marginTop: 10 }}>
          {["A", "B", "C", "D"].map(
            (opt) =>
              q[`option${opt}`] && (
                <View key={opt} style={styles.optionCard}>
                  <View style={styles.circle}>
                    <Text style={styles.circleText}>{opt === q.correctOption ? "✔" : opt}</Text>
                  </View>
                  <HighlightedMathText
                    html={cleanHTML(q[`option${opt}`])}
                    terms={terms}
                    onTermPress={handleTermPress}
                    style={styles.optionText}
                  />
                </View>
              )
          )}

          {q.hint && (
            <View style={[styles.hintBox, { backgroundColor: "#fff7cc", borderLeftColor: "#f1c40f" }]}>
              <Text style={styles.hintTitle}>Solution</Text>
              <HighlightedMathText html={cleanHTML(q.hint, "#6c4e00")} terms={terms} onTermPress={handleTermPress} style={styles.hintText} />
            </View>
          )}
        </View>
      )}

      <TouchableOpacity onPress={onToggleExpand} style={styles.expandBtn}>
        <Text style={{ color: "#693f86", fontFamily: "Poppins-Bold" }}>{isExpanded ? "Show less" : "Show options"}</Text>
      </TouchableOpacity>

      <TermExplanationModal
        visible={!!selectedTerm}
        term={selectedTerm}
        explanation={explanation}
        loading={loadingExplanation}
        onClose={closeTerm}
      />
      <PremiumModal visible={showPremiumModal} onClose={() => setShowPremiumModal(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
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
    fontFamily: "Poppins-Bold",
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
  circleText: { color: "#fff", fontFamily: "Poppins-Bold" },
  hintBox: {
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
    marginTop: 10,
  },
  hintTitle: { fontSize: 16, fontFamily: "Poppins-Bold", marginBottom: 6, color: "#000000" },
  hintText: { fontSize: 14, color: "#6c4e00" },
  expandBtn: {
    alignItems: "flex-end",
    marginTop: 10,
  },
});
