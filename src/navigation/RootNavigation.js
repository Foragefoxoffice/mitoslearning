import { createNavigationContainerRef } from "@react-navigation/native";

export const navigationRef = createNavigationContainerRef();

/**
 * Helper: Navigate globally
 * Example usage: navigate('Home', { userId: 1 })
 */
export function navigate(name, params) {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name, params);
  }
}

/**
 * Helper: Go back globally
 */
export function goBack() {
  if (navigationRef.isReady() && navigationRef.canGoBack()) {
    navigationRef.goBack();
  }
}

// These three route names only exist inside the bottom tab navigator
// (DashboardTabs, in App.jsx's MainStack), not as direct MainStack routes
// — navigating to them needs the nested { screen, params: { screen } }
// shape. Every other deep-link target in admin's Send Notification
// dropdown (UserAnalytics, TestSeriesPackages, Leaderboard,
// FavoriteQuestions, MyTests, ErrorBook, StudyHome, Notifications,
// Subscription) is reachable with a flat navigate(screen).
const TAB_SCREENS = new Set(["Home", "PracticeHome", "TestHome"]);

/**
 * Navigate to a deep-link target sent from a push notification's `data.screen`
 * (see backend/src/controllers/notificationController.js — same route
 * names as admin's DEEP_LINK_SCREENS options). Retries briefly rather than
 * silently dropping the tap — on a cold start (app opened BY tapping the
 * notification) this can fire before NavigationContainer has mounted.
 */
export function navigateToDeepLink(screen, attempt = 0) {
  if (!screen) return;

  if (!navigationRef.isReady()) {
    if (attempt >= 10) return; // ~3s of retrying, then give up quietly
    setTimeout(() => navigateToDeepLink(screen, attempt + 1), 300);
    return;
  }

  if (TAB_SCREENS.has(screen)) {
    navigationRef.navigate("DashboardTabs", { screen });
  } else {
    navigationRef.navigate(screen);
  }
}
