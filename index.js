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

    // Process content to replace placeholders (e.g., {{name}}, {{email}}, {{phone}})
    const { title, body } = await processNotificationContent(
        remoteMessage.notification?.title || remoteMessage.data?.title || "Notification",
        remoteMessage.notification?.body || remoteMessage.data?.message || ""
    );

    console.log("  Processed Title:", title);
    console.log("  Processed Body:", body);
    console.log("  Data:", JSON.stringify(remoteMessage.data));

    // IMPORTANT: If the FCM payload contains a 'notification' key, Android/iOS will
    // display it automatically BEFORE this handler runs, so we cannot modify it.
    // 
    // SOLUTION: Backend should send DATA-ONLY notifications (no 'notification' key)
    // with title and message in the 'data' payload. Then we can display a local
    // notification here with the processed content.
    //
    // Example backend payload for data-only notification:
    // {
    //   "data": {
    //     "title": "Welcome {{name}}!",
    //     "message": "Your email is {{email}} and phone is {{phone}}",
    //     "type": "general"
    //   }
    // }
});

AppRegistry.registerComponent(appName, () => App);
