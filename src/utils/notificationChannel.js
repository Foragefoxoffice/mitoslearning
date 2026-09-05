// Shared between index.js (creates the channel + background/killed
// auto-display bypass) and notificationService.js (foreground display) so
// both paths always target the identical Android notification channel.
export const NOTIFICATION_CHANNEL_ID = 'mitos_default_channel_v2';
