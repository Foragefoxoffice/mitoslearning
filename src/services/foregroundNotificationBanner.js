// Same pattern as RootNavigation.js's navigationRef — a plain module-level
// listener slot, since this gets triggered from notificationService.js
// (outside the React tree) and needs to reach a component rendered once
// near the app root (see ForegroundNotificationBanner.jsx).
let listener = null;

export function setForegroundNotificationListener(fn) {
  listener = fn;
}

export function showForegroundNotification(payload) {
  if (listener) listener(payload);
}
