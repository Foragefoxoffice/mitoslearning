import messaging from "@react-native-firebase/messaging";
import notifee, { AndroidStyle } from "@notifee/react-native";
import { Platform, PermissionsAndroid } from "react-native";
import { saveFcmToken } from "../utils/api";
import { processNotificationContent } from "../utils/stringUtils";
import { showForegroundNotification } from "./foregroundNotificationBanner";
import { NOTIFICATION_CHANNEL_ID } from "../utils/notificationChannel";

let notificationContext = null;

/** Set notification context reference */
export function setNotificationContext(context) {
    notificationContext = context;
}

/** 🔐 Request Android POST_NOTIFICATIONS permission (Android 13+) */
async function requestAndroidPermission() {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
        try {
            const granted = await PermissionsAndroid.request(
                PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
                {
                    title: 'Notification Permission',
                    message: 'Mitos Learning needs notification permission to send you important updates',
                    buttonNeutral: 'Ask Me Later',
                    buttonNegative: 'Cancel',
                    buttonPositive: 'OK',
                }
            );

            console.log('📱 Android Permission Result:', granted);
            return granted === PermissionsAndroid.RESULTS.GRANTED;
        } catch (err) {
            console.warn('❌ Android permission error:', err);
            return false;
        }
    }
    return true; // Not Android 13+, no need for this permission
}

/** 🔐 Ask user for notifications permission */
export async function requestPermission() {
    try {
        // Step 1: Request Android system permission (Android 13+)
        const androidGranted = await requestAndroidPermission();
        if (!androidGranted) {
            console.log('❌ Android POST_NOTIFICATIONS permission denied');
            return false;
        }

        // Step 2: Request Firebase messaging permission
        const authStatus = await messaging().requestPermission();
        const enabled =
            authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
            authStatus === messaging.AuthorizationStatus.PROVISIONAL;

        console.log("📱 Notification Permission:", enabled ? "GRANTED" : "DENIED");
        console.log("📱 Auth Status:", authStatus);

        return enabled;
    } catch (error) {
        console.error('❌ Permission request error:', error);
        return false;
    }
}

/** 🔥 Register FCM + send token to backend */
export async function registerPushToken() {
    try {
        // Check if Firebase messaging is available
        if (!messaging || typeof messaging !== 'function') {
            console.log('⚠️ Firebase messaging not available - skipping push notifications');
            return false;
        }

        const granted = await requestPermission();

        if (!granted) {
            console.log("❌ User did NOT grant notification permission");
            // Don't show alert - just log it
            console.log("ℹ️ Notifications disabled - user can enable later in settings");
            return false;
        }

        // iOS requires explicit APNs registration before getToken() will work;
        // this is a no-op that resolves immediately on Android.
        await messaging().registerDeviceForRemoteMessages();

        // Get token
        const fcmToken = await messaging().getToken();
        console.log("✅ FCM Token:", fcmToken);

        if (!fcmToken) {
            console.error('❌ Failed to get FCM token');
            return false;
        }

        // Send to backend
        try {
            await saveFcmToken(fcmToken);
            console.log("✅ FCM Token saved to backend");
        } catch (err) {
            console.log("❌ Error saving token:", err);
        }

        // Foreground notification handler
        messaging().onMessage(async (remoteMessage) => {
            console.log("📨 Foreground Notification Received:");
            console.log("  Title:", remoteMessage.notification?.title);
            console.log("  Body:", remoteMessage.notification?.body);
            console.log("  Data:", JSON.stringify(remoteMessage.data));

            // Process content to replace placeholders (e.g., {{name}}, {{email}}, {{phone}})
            // Support both regular notifications and data-only notifications
            const { title, body } = await processNotificationContent(
                remoteMessage.notification?.title || remoteMessage.data?.title || "Notification",
                remoteMessage.notification?.body || remoteMessage.data?.message || ""
            );

            console.log("  Processed Title:", title);
            console.log("  Processed Body:", body);

            const imageUrl = remoteMessage.notification?.imageUrl || remoteMessage.data?.imageUrl || null;

            // Add to notification context
            if (notificationContext?.addNotification) {
                const notification = {
                    id: Date.now(),
                    title: title,
                    message: body,
                    finalMessage: body,
                    imageUrl,
                    isRead: false,
                    createdAt: new Date().toISOString(),
                    deepLinkScreen: remoteMessage.data?.screen || null,
                    data: remoteMessage.data,
                };
                notificationContext.addNotification(notification);
                console.log("✅ Added to notification list");
            }

            // Alert.alert is text-only and can't show imageUrl — this banner
            // can, and still deep-links (or falls back to the notification
            // list) on tap the same way the old "View" button did.
            showForegroundNotification({
                title,
                body,
                imageUrl,
                screen: remoteMessage.data?.screen || "Notifications",
            });

            // FCM only auto-posts to the OS notification tray when the app
            // is backgrounded/killed — while foregrounded, Android delivers
            // silently to this onMessage callback and nothing appears in
            // the shade unless we display it ourselves. Confirmed live
            // 2026-09-02: a real premium user saw nothing in the pull-down
            // shade for a foreground send (only the transient in-app banner
            // above, easy to miss/auto-dismisses in 6s), while the same
            // payload sent again while backgrounded showed up correctly via
            // index.js's own auto-display path. Same channel as that path
            // so behavior (image, tap-to-open) matches exactly regardless
            // of whether the app was open when the notification arrived.
            notifee.displayNotification({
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
            }).catch(err => console.error('❌ Foreground notifee display error:', err));
        });

        console.log("✅ Notification handlers registered");
        return true;
    } catch (error) {
        // Handle specific Firebase errors gracefully
        if (error.code === 'messaging/unknown' ||
            error.message?.includes('SERVICE_NOT_AVAILABLE') ||
            error.message?.includes('messaging/unknown')) {
            console.log('⚠️ Firebase Cloud Messaging service not available - continuing without push notifications');
            console.log('ℹ️ This is normal in development or if Firebase is not configured');
            return false;
        }

        console.error('❌ Error in registerPushToken:', error);
        console.log('⚠️ Push notifications disabled - app will continue to work normally');
        return false;
    }
}
