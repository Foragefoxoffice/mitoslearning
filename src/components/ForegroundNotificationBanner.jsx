import React, { useEffect, useRef, useState } from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet, Animated } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { setForegroundNotificationListener } from "../services/foregroundNotificationBanner";
import { navigateToDeepLink } from "../navigation/RootNavigation";

const AUTO_DISMISS_MS = 6000;

// Renders a tappable banner (with image, unlike Alert.alert which is
// text-only) when a push notification arrives while the app is open.
// Mounted once near the app root in App.jsx; notificationService.js's
// onMessage handler triggers it via showForegroundNotification() instead
// of Alert.alert, since Alert has no way to display the notification image.
export default function ForegroundNotificationBanner() {
  const [notif, setNotif] = useState(null);
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const dismissTimer = useRef(null);

  useEffect(() => {
    setForegroundNotificationListener((payload) => {
      clearTimeout(dismissTimer.current);
      setNotif(payload);
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      dismissTimer.current = setTimeout(dismiss, AUTO_DISMISS_MS);
    });
    return () => {
      setForegroundNotificationListener(null);
      clearTimeout(dismissTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dismiss = () => {
    clearTimeout(dismissTimer.current);
    Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => setNotif(null));
  };

  if (!notif) return null;

  const handlePress = () => {
    const screen = notif.screen;
    dismiss();
    if (screen) navigateToDeepLink(screen);
  };

  return (
    <Animated.View
      style={[styles.container, { top: insets.top + 8, opacity }]}
      pointerEvents="box-none"
    >
      <TouchableOpacity style={styles.card} onPress={handlePress} activeOpacity={0.9}>
        {notif.imageUrl && <Image source={{ uri: notif.imageUrl }} style={styles.image} />}
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{notif.title}</Text>
          {!!notif.body && <Text style={styles.body} numberOfLines={2}>{notif.body}</Text>}
        </View>
        <TouchableOpacity onPress={dismiss} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { position: "absolute", left: 12, right: 12, zIndex: 9999, elevation: 20 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 10,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  image: { width: 48, height: 48, borderRadius: 8, marginRight: 10, backgroundColor: "#f1f5f9" },
  title: { fontSize: 14, fontFamily: "Poppins-Bold", color: "#35095E" },
  body: { fontSize: 12, color: "#475569", marginTop: 2 },
  closeBtn: { paddingLeft: 8 },
  closeText: { color: "#94a3b8", fontSize: 16 },
});
