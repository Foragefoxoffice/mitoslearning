/**
 * @format
 */


import { AppRegistry } from 'react-native';
import 'react-native-gesture-handler';
import messaging from '@react-native-firebase/messaging';
import notifee, { AndroidImportance, AndroidStyle, EventType } from '@notifee/react-native';
import App from './App';
import { name as appName } from './app.json';
import { processNotificationContent } from './src/utils/stringUtils';
import { navigateToDeepLink } from './src/navigation/RootNavigation';
// A NEW channel id, distinct from the manifest's old
// "mitos_default_channel" — Android caches a channel's importance/behavior
// from whenever it was FIRST created on that device and ignores any later
// changes, so installs from early on could be stuck on a low-importance
// channel that silently drops notification images (only fixable, until
// now, by uninstalling and reinstalling). A fresh id means every device
// gets this channel's settings for real, no reinstall required. Exported
// from its own module (not just local here) so notificationService.js's
// foreground handler can display into this exact same channel too.
import { NOTIFICATION_CHANNEL_ID } from './src/utils/notificationChannel';

// Created eagerly at module load — NOT only inside displayRemoteNotification
// below, since that function only runs for data-only messages, and the
// backend currently sends BOTH `notification` and `data` on every message
// (see notificationController.js's comment on why). That means Android's
// own OS-level auto-display handles every message today, using whatever
// channel AndroidManifest.xml's default_notification_channel_id names —
// now this same v2 id. If this channel weren't created until inside
// displayRemoteNotification, Android would auto-create it itself on first
// use with unspecified/default settings the moment an auto-displayed
// notification arrives, silently reintroducing the exact stale-channel bug
// this id change is meant to fix. Creating it here, unconditionally, the
// moment the JS bundle loads (before any notification can possibly arrive)
// guarantees the HIGH-importance, image-capable definition is what Android
// actually has on file, regardless of which path ends up displaying a
// given message.
notifee.createChannel({
    id: NOTIFICATION_CHANNEL_ID,
    name: 'Mitos Notifications',
    importance: AndroidImportance.HIGH,
});

// Builds and shows the actual Android notification ourselves via Notifee,
// with BigPictureStyle image support we control directly — see backend's
// notificationController.js for why the FCM payload is data-only (no
// top-level `notification`) on purpose, which is what routes every message
// through this handler instead of Android's own auto-display.
async function displayRemoteNotification(remoteMessage) {
    const { title, body } = await processNotificationContent(
        remoteMessage.data?.title || "Notification",
        remoteMessage.data?.message || ""
    );
    const imageUrl = remoteMessage.data?.imageUrl || null;

    await notifee.displayNotification({
        title,
        body,
        data: remoteMessage.data,
        android: {
            channelId: NOTIFICATION_CHANNEL_ID,
            smallIcon: 'ic_launcher',
            pressAction: { id: 'default' },
            ...(imageUrl && {
                largeIcon: imageUrl,
                style: { type: AndroidStyle.BIGPICTURE, picture: imageUrl },
            }),
        },
    });
}

/** 🔥 Background message handler — app closed or backgrounded */
messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    console.log("📨 Background Notification Received:", JSON.stringify(remoteMessage.data));
    // A `notification` key means Android already auto-displayed this one
    // itself before this handler ran (see backend's notificationController.js
    // — it currently sends both `notification` and `data` for compatibility
    // with app installs that predate this file's Notifee support). Only
    // display it ourselves when the payload is genuinely data-only, so this
    // mobile code is safe to ship independently of whenever the backend
    // switches over — no risk of a duplicate notification either way.
    if (!remoteMessage.notification) {
        await displayRemoteNotification(remoteMessage);
    }
});

// Tapping a Notifee-displayed notification while the app is backgrounded
// or fully killed doesn't go through RNFirebase's onNotificationOpenedApp/
// getInitialNotification (those only fire for FCM's own auto-displayed
// notifications) — Notifee's own press event is what fires here instead.
notifee.onBackgroundEvent(async ({ type, detail }) => {
    if (type === EventType.PRESS) {
        navigateToDeepLink(detail.notification?.data?.screen);
    }
});

AppRegistry.registerComponent(appName, () => App);
