import { Platform } from 'react-native';

// Main-plan-only: bundled Test Series add-on purchases stay on Razorpay on
// both platforms (out of scope for the Apple IAP migration).
export const shouldUseAppleIAP = (isCombined) => Platform.OS === 'ios' && !isCombined;
