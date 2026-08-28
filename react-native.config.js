module.exports = {
  dependencies: {
    // react-native-iap (Apple IAP) is only ever called when Platform.OS
    // === 'ios' — see PaymentContext.jsx. Android payments go through
    // Razorpay instead, so the native Android module (and the Google
    // Play Billing Library it pulls in) is excluded from autolinking
    // here. Otherwise the Android build compiles and ships a Billing
    // Library dependency for a purchase path that never runs on
    // Android, and Play Console flags it every time Google deprecates
    // an old Billing Library major version.
    'react-native-iap': {
      platforms: {
        android: null,
      },
    },
  },
  assets: ['./assets/fonts/', './node_modules/react-native-vector-icons/Fonts/'],
};
