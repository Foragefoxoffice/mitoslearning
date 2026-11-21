import React, { useEffect, useState } from "react";
import {
  Modal, View, Text, TouchableOpacity, StyleSheet,
  Linking, useWindowDimensions, ActivityIndicator, Platform,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import YoutubePlayer from "react-native-youtube-iframe";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// The player page react-native-youtube-iframe loads (its DEFAULT_BASE_URL);
// the actual YouTube embed runs in an iframe inside it.
const PLAYER_PAGE_URL = "https://lonelycpp.github.io/react-native-youtube-iframe/iframe_v2.html";

const PLAYER_PARAMS = {
  rel: false,         // end-screen suggestions only from our own channel
  iv_load_policy: 3,  // hide annotations / info cards
  modestbranding: true, // ignored by YouTube since 2023, harmless
};

// Keep students inside the app: tapping the YouTube logo, title or channel
// name would otherwise open the YouTube app (Android: target=_blank opens a
// new window -> system browser; iOS: the library's own guard calls
// Linking.openURL for youtube.com links).
const PLAYER_WEBVIEW_PROPS = {
  allowsFullscreenVideo: true,
  // Swallow new-window requests (logo / title / "Watch on YouTube" links).
  onOpenWindow: () => {},
  // Replaces the library's guard. Sub-frame loads are the YouTube embed
  // itself (and suggested videos playing inside it) — allow those; block any
  // top-level navigation away from the player page.
  onShouldStartLoadWithRequest: (request) => {
    if (request.isTopFrame === false) return true;
    const url = request.mainDocumentURL || request.url || "";
    return url === "about:blank" || url.startsWith(PLAYER_PAGE_URL);
  },
};

// Full-screen player for a topic explanation video.
// `video` is a /topic-videos row: { youtubeId, youtubeUrl, title }.
// `onAction` (optional) shows a header button (default "Practice"). Pressing
// it closes the player first, then calls onAction — on iOS only after the
// dismiss animation, since presenting another Modal (premium popup, test
// instructions sheet) while this one is still closing silently fails there.
export default function TopicVideoModal({ video, onClose, onAction, actionLabel = "Practice", actionIcon = "flash" }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [ready, setReady] = useState(false);
  const [embedError, setEmbedError] = useState(false);

  useEffect(() => {
    setReady(false);
    setEmbedError(false);
  }, [video?.youtubeId]);

  const openOnYoutube = () => video?.youtubeUrl && Linking.openURL(video.youtubeUrl);

  const handleAction = () => {
    onClose();
    setTimeout(onAction, Platform.OS === "ios" ? 450 : 0);
  };

  return (
    <Modal visible={!!video} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn}>
            <Icon name="arrow-back" size={22} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{video?.title}</Text>
          {onAction && (
            <TouchableOpacity style={styles.practiceBtn} onPress={handleAction} activeOpacity={0.8}>
              <Icon name={actionIcon} size={14} color="#fff" />
              <Text style={styles.practiceBtnText}>{actionLabel}</Text>
            </TouchableOpacity>
          )}
        </View>

        {video && (embedError || !video.youtubeId ? (
          <View style={styles.error}>
            <Icon name="lock-closed-outline" size={48} color="#9CA3AF" />
            <Text style={styles.errorTitle}>Can't play here</Text>
            <Text style={styles.errorText}>This video can't be played inside the app.{"\n"}Watch it directly on YouTube.</Text>
            <TouchableOpacity style={styles.openYtBtn} onPress={openOnYoutube}>
              <Icon name="logo-youtube" size={18} color="#fff" />
              <Text style={styles.openYtBtnText}>Watch on YouTube</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.playerWrap}>
            <YoutubePlayer
              height={(width * 9) / 16}
              width={width}
              videoId={video.youtubeId}
              play
              initialPlayerParams={PLAYER_PARAMS}
              onReady={() => setReady(true)}
              onError={() => setEmbedError(true)}
              webViewProps={PLAYER_WEBVIEW_PROPS}
            />
            {!ready && (
              <View style={[StyleSheet.absoluteFill, styles.loading]} pointerEvents="none">
                <ActivityIndicator size="large" color="#fff" />
              </View>
            )}
          </View>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#fff",
    paddingHorizontal: 12, paddingBottom: 12, gap: 10,
    borderBottomWidth: 1, borderBottomColor: "#F3F4F6",
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center",
  },
  headerTitle: { flex: 1, fontSize: 15, fontFamily: "Poppins-Bold", color: "#111827" },
  practiceBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "#35095e", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  practiceBtnText: { color: "#fff", fontFamily: "Poppins-SemiBold", fontSize: 13 },
  playerWrap: { flex: 1, justifyContent: "center" },
  loading: { justifyContent: "center", alignItems: "center" },
  error: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#111", gap: 14, padding: 32 },
  errorTitle: { fontSize: 18, fontFamily: "Poppins-Bold", color: "#fff", textAlign: "center" },
  errorText: { fontSize: 14, color: "#9CA3AF", textAlign: "center", lineHeight: 22 },
  openYtBtn: {
    flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#FF0000",
    paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, marginTop: 4,
  },
  openYtBtnText: { color: "#fff", fontFamily: "Poppins-Bold", fontSize: 15 },
});
