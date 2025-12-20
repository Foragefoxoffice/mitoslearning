import messaging from "@react-native-firebase/messaging";
import { Alert, Platform, PermissionsAndroid } from "react-native";
import { saveFcmToken } from "../utils/api";
import { processNotificationContent } from "../utils/stringUtils";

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
        const granted = await requestPermission();

        if (!granted) {
            console.log("❌ User did NOT grant notification permission");
            Alert.alert(
                "Notifications Disabled",
                "Please enable notifications in Settings to receive important updates about your NEET preparation.",
                [{ text: "OK" }]
            );
            return false;
        }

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

            // Add to notification context
            if (notificationContext?.addNotification) {
                const notification = {
                    id: Date.now(), // temporary ID
                    title: title,
                    message: body,
                    isRead: false,
                    createdAt: new Date().toISOString(),
                    data: remoteMessage.data,
                };
                notificationContext.addNotification(notification);
                console.log("✅ Added to notification list");
            }

            // Show alert with processed text
            Alert.alert(
                title,
                body,
                [
                    {
                        text: "View",
                        onPress: () => {
                            // Navigate to notifications screen if navigation is available
                            if (notificationContext?.navigation) {
                                notificationContext.navigation.navigate('Notifications');
                            }
                        },
                    },
                    { text: "Dismiss", style: "cancel" },
                ]
            );
        });

        console.log("✅ Notification handlers registered");
        return true;
    } catch (error) {
        console.error('❌ Error in registerPushToken:', error);
        return false;
    }
}
