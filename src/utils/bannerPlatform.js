import { Platform } from "react-native";

// Shared by every screen that renders admin-managed banners (Home,
// Test Series, the upsell screens) — a banner is shown here if it's
// tagged MOBILE_APP (legacy "both platforms" value, kept for banners
// created before Android/iOS-specific targeting was added, 2026-09-06)
// or tagged for the device's actual OS.
export function bannerMatchesPlatform(banner) {
  const currentOsPlatform = Platform.OS === "ios" ? "MOBILE_APP_IOS" : "MOBILE_APP_ANDROID";
  return banner.platform === "MOBILE_APP" || banner.platform === currentOsPlatform;
}
