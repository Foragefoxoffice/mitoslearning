/**
 * @format
 */


import { AppRegistry } from 'react-native';
import 'react-native-gesture-handler';
import messaging from '@react-native-firebase/messaging';
import App from './App';
import { name as appName } from './app.json';
import { processNotificationContent } from './src/utils/stringUtils';


/** 🔥 Background message handler */
messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    console.log("📨 Background Notification Received:");

    // Process content to replace placeholders (e.g., {{phone}})
    // Note: This only affects logging. The system notification is displayed by Android based on the payload.
    // If the payload has a 'notification' key, Android shows it before we can modify it.
    const { title, body } = await processNotificationContent(
        remoteMessage.notification?.title || "Notification",
        remoteMessage.notification?.body || ""
    );

    console.log("  Title:", title);
    console.log("  Body:", body);
    console.log("  Data:", JSON.stringify(remoteMessage.data));

    // Background notifications are automatically displayed by FCM
    // This handler is just for processing data
});

AppRegistry.registerComponent(appName, () => App);
