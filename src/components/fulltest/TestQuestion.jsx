import React, { memo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
} from "react-native";
import ImageViewing from "react-native-image-viewing";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation } from "@react-navigation/native";
import { IMAGE_BASE_URL } from "../../config";
import HighlightedMathText from "../Practice/HighlightedMathText";
import PremiumModal from "../PremiumModal";
import { useSubscription } from "../../contexts/SubscriptionContext";

export default memo(function TestQuestion({
  question,
  userAnswers,
  handleAnswer,
  currentIndex,
  filteredQuestions,
  viewAnswersMode = false,
  isFavorite = false,
  onToggleFavorite = null,
  onReport = null,
  terms = [],
  onTermPress = null,
}) {
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [hintImageViewerVisible, setHintImageViewerVisible] = useState(false);
  const [showAiPremiumModal, setShowAiPremiumModal] = useState(false);
  const navigation = useNavigation();
  const { isPremium } = useSubscription();
  const correctOption = question.correctOption;
  const userSelected = userAnswers[question.id];
  const isCorrect = userSelected === correctOption;

  if (!question) return null;

  const handleAskAi = () => {
    if (!isPremium) {
      setShowAiPremiumModal(true);
      return;
    }
    // push (not navigate) — React Navigation's navigate() merges params onto
    // an already-mounted "AiChat" instance instead of resetting them, so a
    // student could see this question's card while chat is still wired to
    // whatever question was open last (confirmed live: a Biology question's
    // "About this question" card with an AI reply grounded in an unrelated
    // Physics question). push always gets a fresh instance.
    navigation.push("AiChat", {
      questionId: question.id,
      question,
      hasAnswered: viewAnswersMode || userSelected !== undefined,
    });
  };

  const labels = ["A", "B", "C", "D"];

  return (
    <View style={styles.wrapper}>
      {/* Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <Text style={[styles.headerText, { marginBottom: 0 }]}>
          Question {currentIndex + 1} / {filteredQuestions.length}
        </Text>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          {viewAnswersMode && (
            <TouchableOpacity onPress={handleAskAi} activeOpacity={0.7}>
              <Icon name="sparkles-outline" size={22} color="#693f86" />
            </TouchableOpacity>
          )}

          {onToggleFavorite && (
            <TouchableOpacity onPress={onToggleFavorite} activeOpacity={0.7}>
              <Icon 
                name={isFavorite ? "heart" : "heart-outline"} 
                size={24} 
                color={isFavorite ? "#EF4444" : "#475569"} 
              />
            </TouchableOpacity>
          )}

          {onReport && (
            <TouchableOpacity onPress={onReport} activeOpacity={0.7}>
              <Icon name="flag-outline" size={24} color="#475569" />
            </TouchableOpacity>
          )}
        </View>
      </View>
      {/* Question */}
      <View style={styles.questionCard}>
        <HighlightedMathText
          key={question.id}
          html={cleanHTML(question.question, "#0f172a")}
          // Keywords stay hidden during the live test entirely (even after
          // picking an option) — only shown once the student is reviewing
          // answers, when the test is already over.
          terms={viewAnswersMode ? terms : []}
          onTermPress={onTermPress}
          style={styles.mathjax}
        />
      </View>

      {/* ✅ Clickable Image With Zoom */}
      {question.image ? (
        <>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setImageViewerVisible(true)}
          >
            <Image
              source={{ uri: `${IMAGE_BASE_URL}/${question.image}` }}
              style={styles.image}
            />
          </TouchableOpacity>

          <ImageViewing
            images={[
              { uri: `${IMAGE_BASE_URL}/${question.image}` },
            ]}
            imageIndex={0}
            visible={imageViewerVisible}
            onRequestClose={() => setImageViewerVisible(false)}
          />
        </>
      ) : null}

      {/* Options */}
      <View style={styles.optionsWrapper}>
        {question.options.map((opt, idx) => {
          const label = labels[idx];
          const selected = userAnswers[question.id] === label;

          return (
            <TouchableOpacity
              key={question.id + "_" + idx}
              disabled={viewAnswersMode}   // ✅ disable clicking
              style={[
                styles.optionCard,

                // ✅ USER VIEW ANSWERS MODE
                viewAnswersMode &&
                label === correctOption && { borderColor: "#22C55E", backgroundColor: "#C7F9CC" },

                viewAnswersMode &&
                userSelected === label &&
                userSelected !== correctOption && {
                  borderColor: "#EF4444",
                  backgroundColor: "#FECACA",
                },

                // ✅ NORMAL MODE
                !viewAnswersMode && selected && styles.optionSelected,
              ]}
              onPress={() => !viewAnswersMode && handleAnswer(question.id, label)}
              activeOpacity={0.7}
            >

              {/* Circle */}
              <View
                style={[
                  styles.circle,
                  selected && !viewAnswersMode && styles.circleSelected,

                  viewAnswersMode && label === correctOption && {
                    backgroundColor: "#22C55E",
                    borderColor: "#166534"
                  },

                  viewAnswersMode &&
                  userSelected === label &&
                  userSelected !== correctOption && {
                    backgroundColor: "#EF4444",
                    borderColor: "#7F1D1D"
                  },
                ]}
              >
                <Text
                  style={[
                    styles.circleText,
                    (selected || viewAnswersMode) && { color: "#000" }
                  ]}
                >
                  {label}
                </Text>
              </View>


              {/* Option text */}
              <HighlightedMathText
                key={"opt" + question.id + "_" + idx}
                html={cleanHTML(opt, "#0f172a")}
                terms={viewAnswersMode ? terms : []}
                onTermPress={onTermPress}
                style={styles.optionText}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      {viewAnswersMode && (question.hint || question.hintImage) ? (
        <View style={styles.hintBox}>
          <Text style={styles.hintTitle}>Solution:</Text>

          {question.hintImage && (
            <>
              <TouchableOpacity onPress={() => setHintImageViewerVisible(true)}>
                <Image
                  source={{
                    uri: question.hintImage.startsWith("http")
                      ? question.hintImage
                      : `${IMAGE_BASE_URL}/${question.hintImage.replace(/^\//, "")}`,
                  }}
                  style={styles.image}
                />
              </TouchableOpacity>

              <ImageViewing
                images={[
                  {
                    uri: (question.hintImage || "").startsWith("http")
                      ? question.hintImage
                      : `${IMAGE_BASE_URL}/${(question.hintImage || "").replace(/^\//, "")}`,
                  },
                ]}
                visible={hintImageViewerVisible}
                onRequestClose={() => setHintImageViewerVisible(false)}
              />
            </>
          )}

          {question.hint && (
            <HighlightedMathText
              html={cleanHTML(question.hint, "#0c4a6e")}
              terms={terms}
              onTermPress={onTermPress}
              style={styles.hintText}
            />
          )}
        </View>
      ) : null}

      <PremiumModal visible={showAiPremiumModal} onClose={() => setShowAiPremiumModal(false)} />

    </View>
  );
});

/* CLEANER HTML */
function cleanHTML(text = "", color = "#0f172a") {
  if (!text) return "<div></div>";

  return `
    <div style="padding:0;margin:0;line-height:1.3;pointer-events:none;color:${color};">
      ${text
      // Remove empty paragraphs
      .replace(/<p>\s*<\/p>/g, "")
      // Replace &nbsp;
      .replace(/&nbsp;/g, " ")
      // Collapse newlines
      .replace(/\n{2,}/g, "\n")
      // Disable hyperlinks — remove href and make <a> non-clickable
      .replace(/<a\s+href=["'][^"']*["']/gi, "<a style='pointer-events:none;color:inherit;text-decoration:none;'")
      // Or completely strip <a> tags if you prefer:
      // .replace(/<\/?a[^>]*>/g, "")
      .trim()}
    </div>
  `;
}

/* STYLES */
const styles = StyleSheet.create({
  wrapper: { paddingBottom: 20 },

  headerText: {
    fontSize: 17,
    fontFamily: 'Poppins-Bold',
    marginBottom: 10,
    color: "#1e293b",
  },

  questionCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 10,
  },

  mathjax: {
    fontSize: 16,
    color: "#0f172a",
  },

  /* ✅ Safe Image Handling */
  image: {
    width: "100%",
    height: 250,
    resizeMode: "contain",
    borderRadius: 10,
    marginVertical: 8,
  },

  optionsWrapper: { marginTop: 10 },

  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 12,
    elevation: 1,
  },

  optionSelected: {
    backgroundColor: "#d7c4e4ff",
    borderColor: "#693f86",
    elevation: 2,
  },

  circle: {
    width: 32,
    height: 32,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: "#94a3b8",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
    backgroundColor: "#fff",
    marginTop: -2,
  },

  circleSelected: {
    backgroundColor: "#693f86",
    borderColor: "#271634ff",
  },

  circleText: {
    fontSize: 15,
    fontFamily: 'Poppins-Bold',
    color: "#475569",
  },

  optionText: {
    flex: 1,
    fontSize: 15,
    color: "#0f172a",
    backgroundColor: "transparent",
  },
  hintBox: {
    backgroundColor: "#E0F2FE",
    padding: 12,
    marginBottom: 20,
    borderRadius: 10,
    marginTop: 10,
    borderLeftWidth: 4,
    borderLeftColor: "#0284C7",
  },
  hintTitle: {
    fontFamily: 'Poppins-Bold',
    fontSize: 16,
    marginBottom: 8,
    color: "#075985",
  },
  hintText: {
    fontSize: 14,
    color: "#0c4a6e",
    marginTop: 8,
  },

});
