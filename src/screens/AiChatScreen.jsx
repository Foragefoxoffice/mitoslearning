import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Image,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ImageViewing from "react-native-image-viewing";
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { sendChatMessage, fetchChatHistory, fetchChatQuota, getAppSettings } from "../utils/api";
import { cleanHtml } from "../utils/cleanHtml";
import HighlightedMathText from "../components/Practice/HighlightedMathText";
import { IMAGE_BASE_URL } from "../config";
import AiDisclaimer from "../components/AiDisclaimer";

// hintImage sometimes comes through as an absolute URL and sometimes as a
// path relative to IMAGE_BASE_URL — same handling TestQuestion.jsx already
// uses for the same field.
const resolveImageUri = (path) => (path?.startsWith("http") ? path : `${IMAGE_BASE_URL}/${(path || "").replace(/^\//, "")}`);

// Tapping one sends it immediately (not just fills the input) — the point
// is to skip typing entirely for a student who doesn't know what to ask
// yet. "Explain the correct answer" only makes sense once answered — the
// backend gates revealing it on hasAnswered anyway, so offering it before
// that would just prompt a refusal.
const PROMPTS_BEFORE_ANSWER = [
  "Explain this question",
  "Explain this question step by step",
  "Give me a hint",
  "What concept is this testing?",
];
// Also sent automatically when the student taps Practice's "Similar
// question" button (route param initialPrompt).
export const SIMILAR_QUESTION_PROMPT = "Give me a similar question";
const PROMPTS_AFTER_ANSWER = [
  "Explain the correct answer",
  SIMILAR_QUESTION_PROMPT,
  "Explain each option",
  "Why are the other options wrong?",
  "Explain this question step by step",
  "Give me a hint",
];
// Shown when there's no question in view (opened from the Home screen card)
// — scoped to the student's own in-app data rather than a specific
// question, matching the general-mode system prompt ai-service now builds.
const PROMPTS_GENERAL = [
  "What's my weakest topic ",
  "What's my predicted NEET score?",
  "What's my leaderboard rank?",
  "How can I improve my weak areas?",
];

// Three-dot "typing" indicator, staggered so each dot rises/fades slightly
// after the last — the standard chat-app "AI is replying" cue.
const TypingDots = () => {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animateDot = (dot, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.delay(600 - delay),
        ]),
      ).start();

    animateDot(dot1, 0);
    animateDot(dot2, 150);
    animateDot(dot3, 300);
  }, [dot1, dot2, dot3]);

  const dotStyle = (anim) => ({
    opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
    transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
  });

  return (
    <View style={styles.typingDotsRow}>
      <Animated.View style={[styles.typingDot, dotStyle(dot1)]} />
      <Animated.View style={[styles.typingDot, dotStyle(dot2)]} />
      <Animated.View style={[styles.typingDot, dotStyle(dot3)]} />
    </View>
  );
};

// Visual restyle only, per explicit scope decision — no History/feedback/
// bookmark/citation UI here. Those need real backend support (a session-
// list endpoint, feedback storage, and — for citations specifically — an
// actual source of real page/paragraph references, which doesn't exist;
// an AI-invented "Pg.NO: 5, Para 5" would just be a plausible-looking
// fabrication) and are planned as separate follow-up work.
export default function AiChatScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { questionId, question, hasAnswered, sourceType, initialPrompt } = route.params || {};
  const activePrompts = !questionId ? PROMPTS_GENERAL : hasAnswered ? PROMPTS_AFTER_ANSWER : PROMPTS_BEFORE_ANSWER;
  const listRef = useRef(null);
  const sendingRef = useRef(false);
  // Core RN's <SafeAreaView> is unreliable on Android (often a no-op) —
  // PracticeScreen.jsx avoids it entirely for this reason, using this hook
  // instead.
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [capMessage, setCapMessage] = useState("");
  const [trialLimitReached, setTrialLimitReached] = useState(false);
  const [premiumLocked, setPremiumLocked] = useState(false);
  const [premiumLockMessage, setPremiumLockMessage] = useState("");
  // Admin-editable (App Settings -> AI Chat Credits -> Upgrade Message);
  // this default only shows if that setting fetch hasn't resolved yet or
  // was never saved.
  const [upgradeMessage, setUpgradeMessage] = useState(
    "Upgrade to Premium and get 3,000 AI credits every month.",
  );
  const [showPromptSuggestions, setShowPromptSuggestions] = useState(false);
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [hintImageViewerVisible, setHintImageViewerVisible] = useState(false);
  const [quota, setQuota] = useState(null);

  const loadQuota = () => {
    // Best-effort — the history fetch below already owns surfacing the
    // premium-locked state, so a quota failure here just means no badge
    // shows, not a second error UI.
    fetchChatQuota()
      .then((data) => setQuota(data))
      .catch(() => {});
  };

  useEffect(() => {
    getAppSettings()
      .then((s) => {
        if (s?.ai_chat_upgrade_message) setUpgradeMessage(s.ai_chat_upgrade_message);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchChatHistory(questionId, sourceType)
      .then((data) => {
        if (!cancelled) setMessages(data?.messages || []);
      })
      .catch((error) => {
        if (cancelled) return;
        // AI features are premium-only — surface that clearly up front
        // instead of showing a normal empty chat that only fails once the
        // student has already typed and sent a question.
        if (error.response?.status === 403) {
          setPremiumLocked(true);
          setPremiumLockMessage(
            error.response?.data?.message || "This feature is available to premium members only.",
          );
        }
        setMessages([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    loadQuota();
    return () => {
      cancelled = true;
    };
  }, [questionId, sourceType]);

  const handleSend = async (overrideText) => {
    const text = (typeof overrideText === "string" ? overrideText : input).trim();
    // sendingRef, not just the `sending` state, guards this — setSending(true)
    // below doesn't take effect until the next render, so a fast
    // double-tap (e.g. two suggestion chips, or the chip and send button
    // near-simultaneously) can call handleSend twice before either sees
    // the updated state, sending the same question twice and burning two
    // credits for what the student experienced as one ask. A ref updates
    // synchronously, so the second call sees it immediately.
    if (!text || sendingRef.current) return;
    sendingRef.current = true;

    setInput("");
    setCapMessage("");
    setTrialLimitReached(false);
    setSending(true);

    const optimisticUserMessage = { id: `local-${Date.now()}`, role: "user", content: text };
    setMessages((prev) => [...prev, optimisticUserMessage]);

    try {
      const result = await sendChatMessage(questionId, text, !!hasAnswered, sourceType);
      setMessages((prev) => [
        ...prev,
        { id: `assistant-${result.sessionId}-${Date.now()}`, role: "assistant", content: result.reply },
      ]);
      loadQuota();
    } catch (error) {
      if (error.response?.status === 429) {
        // Trial users get one fixed lifetime allowance (quota.resets ===
        // "never" — see chatService.js) instead of a daily cap, so hitting
        // it isn't "come back tomorrow", it's "subscribe to keep going".
        if (quota?.resets === "never") {
          setTrialLimitReached(true);
        } else {
          // Only the daily-cap message is meant to reach a student — every
          // other branch below deliberately ignores whatever text the
          // backend sent, so a provider/network error never surfaces raw.
          setCapMessage(error.response?.data?.message || "You've reached today's chat limit — try again tomorrow.");
        }
      } else {
        setCapMessage("Something went wrong. Please try again in a moment.");
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  // Opened with a ready-made ask (e.g. Practice's "Similar question" button):
  // send it once history has loaded — not before, or the reply would land
  // above the loaded history — and never on a premium-locked chat.
  const initialPromptSentRef = useRef(false);
  useEffect(() => {
    if (!initialPrompt || initialPromptSentRef.current || loadingHistory || premiumLocked) return;
    initialPromptSentRef.current = true;
    handleSend(initialPrompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires once; handleSend is recreated every render
  }, [initialPrompt, loadingHistory, premiumLocked]);

  const AiCardHeader = () => (
    <View style={styles.aiCardHeader}>
      <View style={styles.aiAvatar}>
        <Image source={require("../assets/image/logo.png")} style={styles.aiAvatarLogo} />
      </View>
      <Text style={styles.aiCardLabel}>Mitos AI Response</Text>
    </View>
  );

  const renderMessage = ({ item }) => {
    if (item.role === "loading") {
      return (
        <View style={styles.aiCard}>
          <AiCardHeader />
          <TypingDots />
        </View>
      );
    }
    if (item.role === "user") {
      return (
        <View style={styles.userChip}>
          <Icon name="sparkles" size={13} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.userChipText}>{item.content}</Text>
        </View>
      );
    }
    return (
      <View style={styles.aiCard}>
        <AiCardHeader />
        <HighlightedMathText html={cleanHtml(item.content, "#1e1b3a")} />
      </View>
    );
  };

  // Placeholder "typing" card shown in the thread itself while waiting for
  // a reply, not just the small spinner on the send button.
  const listData = sending ? [...messages, { id: "loading", role: "loading" }] : messages;

  return (
    <View style={styles.container}>
      {/* Plain solid header, no LinearGradient — same fix as
          AlreadyLoggedInModal's button: this library was rendering the
          gradient's own fill on top of its children instead of behind
          them on this build, hiding the back button/title/subtitle
          entirely (everything else on this screen — icons, custom fonts —
          renders fine, so it's specific to this native gradient layer). */}
      <View style={[styles.header, { backgroundColor: "#4c1d95", paddingTop: 12 + insets.top }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Icon name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.avatarCircle}>
          <Icon name="sparkles" size={20} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Ask Mitos AI</Text>
          <Text style={styles.headerSubtitle}>Your personal AI tutor</Text>
        </View>
        {/* Trial users get a fixed lifetime allowance, not a daily reset —
            showing "X left" up front reads as a countdown to a paywall
            mid-trial, so it's only shown for premium's daily cap. */}
        {quota && quota.resets === "daily" && (
          <View style={styles.quotaBadge}>
            <Text style={styles.quotaBadgeText}>{quota.remaining}</Text>
            <Text style={styles.quotaBadgeSubtext}>{`/ ${quota.limit} today`}</Text>
          </View>
        )}
      </View>

      {question?.question && (
        <View style={styles.questionCard}>
          <View style={styles.cardHeaderRow}>
            <Icon name="book-outline" size={16} color="#693f86" />
            <Text style={styles.cardHeaderLabel}>About this question</Text>
          </View>
          <ScrollView style={styles.questionPreviewScroll}>
            <HighlightedMathText html={cleanHtml(question.question, "#1e1b3a")} />

            {question.image && (
              <TouchableOpacity onPress={() => setImageViewerVisible(true)}>
                <Image source={{ uri: resolveImageUri(question.image) }} style={styles.previewImage} />
              </TouchableOpacity>
            )}

            {Array.isArray(question.options) &&
              question.options.map((opt, idx) => {
                const label = String.fromCharCode(65 + idx);
                // hasAnswered gates this the same way the rest of the app
                // gates revealed answers — Ask AI in Test view is only
                // reachable in review mode (already answered), and in
                // Practice it's whatever the student has answered so far.
                const isCorrect = hasAnswered && label === question.correctOption;
                return (
                  <View key={idx} style={[styles.optionRow, isCorrect && styles.optionRowCorrect]}>
                    <Text style={[styles.optionLabel, isCorrect && styles.optionLabelCorrect]}>{label}.</Text>
                    <View style={{ flex: 1 }}>
                      <HighlightedMathText html={cleanHtml(opt, "#1e1b3a")} />
                    </View>
                    {isCorrect && <Icon name="checkmark-circle" size={16} color="#16A34A" style={{ marginLeft: 6 }} />}
                  </View>
                );
              })}

            {(question.hint || question.hintImage) && (
              <View style={styles.hintBlock}>
                <Text style={styles.hintLabel}>Hint</Text>
                {question.hintImage && (
                  <TouchableOpacity onPress={() => setHintImageViewerVisible(true)}>
                    <Image source={{ uri: resolveImageUri(question.hintImage) }} style={styles.previewImage} />
                  </TouchableOpacity>
                )}
                {question.hint && <HighlightedMathText html={cleanHtml(question.hint, "#1e1b3a")} />}
              </View>
            )}
          </ScrollView>

          {question.image && (
            <ImageViewing
              images={[{ uri: resolveImageUri(question.image) }]}
              imageIndex={0}
              visible={imageViewerVisible}
              onRequestClose={() => setImageViewerVisible(false)}
            />
          )}
          {question.hintImage && (
            <ImageViewing
              images={[{ uri: resolveImageUri(question.hintImage) }]}
              imageIndex={0}
              visible={hintImageViewerVisible}
              onRequestClose={() => setHintImageViewerVisible(false)}
            />
          )}
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {loadingHistory ? (
          <ActivityIndicator color="#693f86" style={{ marginTop: 30 }} />
        ) : premiumLocked ? (
          <View style={styles.lockedWrap}>
            <View style={styles.lockedIconCircle}>
              <Icon name="lock-closed" size={22} color="#693f86" />
            </View>
            <Text style={styles.lockedTitle}>Premium Feature</Text>
            <Text style={styles.lockedText}>{premiumLockMessage}</Text>
            <Text style={styles.lockedUpgradeMessage}>{upgradeMessage}</Text>
          </View>
        ) : (
          <>
            <FlatList
              ref={listRef}
              style={{ flex: 1 }}
              data={listData}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderMessage}
              contentContainerStyle={{ padding: 14, paddingBottom: 20 }}
              onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
              ListEmptyComponent={
                <View>
                  <Text style={styles.emptyText}>
                    {questionId
                      ? "Ask anything about this question to get started."
                      : "Ask about your Mark Booster, Score Predictor, leaderboard rank, or the app to get started."}
                  </Text>
                  <View style={styles.promptChipRow}>
                    {activePrompts.map((prompt) => (
                      <TouchableOpacity
                        key={prompt}
                        style={styles.promptChip}
                        disabled={sending}
                        onPress={() => handleSend(prompt)}
                      >
                        <Text style={styles.promptChipText}>{prompt}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              }
            />

            {trialLimitReached ? (
              <View style={styles.trialLimitCard}>
                <Icon name="sparkles" size={16} color="#693f86" />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={styles.trialLimitTitle}>Your trial limit is complete</Text>
                  <Text style={styles.trialLimitText}>Subscribe to Premium to keep chatting with Mitos AI.</Text>
                </View>
                <TouchableOpacity
                  style={styles.trialLimitBtn}
                  onPress={() => navigation.navigate("Subscription")}
                >
                  <Text style={styles.trialLimitBtnText}>Subscribe</Text>
                </TouchableOpacity>
              </View>
            ) : capMessage ? (
              <Text style={styles.capMessage}>{capMessage}</Text>
            ) : null}

            <View style={styles.inputArea}>
              {showPromptSuggestions && (
                <View style={styles.promptPopup}>
                  {activePrompts.map((prompt) => (
                    <TouchableOpacity
                      key={prompt}
                      style={styles.promptPopupItem}
                      onPress={() => {
                        setShowPromptSuggestions(false);
                        handleSend(prompt);
                      }}
                    >
                      <Text style={styles.promptPopupItemText}>{prompt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <AiDisclaimer style={{ marginTop: 6 }} />
              <View style={[styles.inputRow, { marginBottom: 10 + insets.bottom }]}>
                <TouchableOpacity
                  style={styles.suggestBtn}
                  onPress={() => setShowPromptSuggestions((v) => !v)}
                >
                  <Icon name="help-circle-outline" size={22} color="#693f86" />
                </TouchableOpacity>
                <TextInput
                  value={input}
                  onChangeText={setInput}
                  placeholder="Ask any question…"
                  placeholderTextColor="#94a3b8"
                  style={styles.input}
                  multiline
                  editable={!sending}
                  onFocus={() => setShowPromptSuggestions(false)}
                />
                <TouchableOpacity
                  onPress={() => handleSend()}
                  disabled={sending || !input.trim()}
                  style={[styles.sendBtn, (sending || !input.trim()) && { opacity: 0.5 }]}
                >
                  {sending ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Icon name="send" size={18} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f3ff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  iconBtn: { padding: 6, marginRight: 6 },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  headerTitle: { fontSize: 19, color: "#fff", fontFamily: "Poppins-Bold" },
  headerSubtitle: { fontSize: 12, color: "rgba(255,255,255,0.85)", marginTop: 1 },
  quotaBadge: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
  },
  quotaBadgeText: { color: "#fff", fontSize: 15, fontFamily: "Poppins-Bold", lineHeight: 17 },
  quotaBadgeSubtext: { color: "rgba(255,255,255,0.8)", fontSize: 9, marginTop: 1 },

  // Slight negative overlap with the header's rounded bottom edge — cards
  // "float" over the gradient, matching the reference design.
  questionCard: {
    backgroundColor: "#fff",
    marginHorizontal: 14,
    marginTop: -14,
    borderRadius: 16,
    padding: 14,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardHeaderRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  cardHeaderLabel: { fontSize: 13, color: "#693f86", fontFamily: "Poppins-Bold", marginLeft: 6 },
  // Bounded + internally scrollable so a long question/options/hint never
  // eats the whole screen, while still being fully viewable on request.
  questionPreviewScroll: { maxHeight: 200 },
  optionRow: { flexDirection: "row", alignItems: "flex-start", marginTop: 8, borderRadius: 8, padding: 4 },
  optionRowCorrect: { backgroundColor: "#C7F9CC" },
  optionLabel: { fontSize: 13, color: "#693f86", fontFamily: "Poppins-Bold", marginRight: 6, marginTop: 2 },
  optionLabelCorrect: { color: "#166534" },
  hintBlock: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#ede9fe" },
  hintLabel: { fontSize: 11, color: "#693f86", fontFamily: "Poppins-Bold", marginBottom: 4 },
  previewImage: {
    width: "100%",
    height: 160,
    resizeMode: "contain",
    borderRadius: 10,
    marginVertical: 8,
  },

  emptyText: { textAlign: "center", color: "#94a3b8", marginTop: 30, fontSize: 13 },
  promptChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 10,
  },
  promptChip: {
    backgroundColor: "#f3eaff",
    borderWidth: 1,
    borderColor: "#e9d5ff",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  promptChipText: { color: "#693f86", fontSize: 12.5, fontFamily: "Poppins-Bold" },

  lockedWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 30 },
  lockedIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#ede9fe",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  lockedTitle: { fontSize: 16, color: "#35095E", fontFamily: "Poppins-Bold", marginBottom: 6 },
  lockedText: { fontSize: 13, color: "#64748b", textAlign: "center", lineHeight: 19 },
  lockedUpgradeMessage: {
    fontSize: 13,
    color: "#693f86",
    fontFamily: "Poppins-Bold",
    textAlign: "center",
    lineHeight: 19,
    marginTop: 10,
  },

  userChip: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#693f86",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 12,
    maxWidth: "82%",
  },
  userChipText: { color: "#fff", fontSize: 14, fontFamily: "Poppins-Bold" },

  // Full-width by design (no alignSelf/maxWidth) — this also sidesteps the
  // WebView-needs-a-definite-width issue the old 88%-shrink-wrapped bubble
  // had, since a full-width block-level card always has one.
  aiCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  aiCardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  aiAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#ede9fe",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  aiAvatarLogo: { width: 18, height: 18, resizeMode: "contain" },
  aiCardLabel: { fontSize: 13, color: "#693f86", fontFamily: "Poppins-Bold" },
  typingDotsRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6 },
  typingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#693f86",
    marginRight: 5,
  },

  capMessage: {
    textAlign: "center",
    color: "#dc2626",
    fontSize: 12,
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  trialLimitCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3eaff",
    borderRadius: 12,
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 12,
  },
  trialLimitTitle: { color: "#35095E", fontSize: 13, fontFamily: "Poppins-Bold" },
  trialLimitText: { color: "#693f86", fontSize: 11, marginTop: 2 },
  trialLimitBtn: {
    backgroundColor: "#693f86",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginLeft: 8,
  },
  trialLimitBtnText: { color: "#fff", fontSize: 12, fontFamily: "Poppins-Bold" },

  inputArea: { position: "relative" },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 14,
    backgroundColor: "#fff",
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: "#693f86",
    paddingLeft: 6,
    paddingRight: 6,
    paddingVertical: 6,
  },
  suggestBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  input: {
    flex: 1,
    fontSize: 14,
    color: "#0f172a",
    maxHeight: 100,
    paddingVertical: 4,
    paddingLeft: 4,
  },
  promptPopup: {
    position: "absolute",
    bottom: "100%",
    left: 14,
    right: 14,
    marginBottom: 8,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e9d5ff",
    paddingVertical: 6,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -2 },
    elevation: 6,
  },
  promptPopupItem: { paddingVertical: 10, paddingHorizontal: 14 },
  promptPopupItemText: { color: "#35095E", fontSize: 13.5, fontFamily: "Poppins-Bold" },
  sendBtn: {
    backgroundColor: "#693f86",
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
});
