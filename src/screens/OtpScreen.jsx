import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Image,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { verifyWhatsappOtp, verifyEmailOtp, sendWhatsappOtp, sendEmailOtp, setTokens } from "../utils/api";
import Icon from "react-native-vector-icons/Ionicons";
import { useSubscription } from "../contexts/SubscriptionContext";
import AlreadyLoggedInModal from "../components/AlreadyLoggedInModal";

export default function OtpScreen({ navigation, route }) {
  const { phoneNumber, email, loginMethod = "whatsapp" } = route.params;
  const identifier = loginMethod === "whatsapp" ? phoneNumber : email;
  const { checkStatus } = useSubscription();

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState("");
  const [countdown, setCountdown] = useState(30);
  const [conflict, setConflict] = useState(null); // { label, since } | null
  const inputRefs = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(timerRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, []);

  const handleResend = useCallback(async () => {
    if (countdown > 0 || resending) return;
    setResending(true);
    setMessage("");
    try {
      if (loginMethod === "whatsapp") {
        await sendWhatsappOtp(phoneNumber);
      } else {
        await sendEmailOtp(email);
      }
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
      setCountdown(30);
      clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) { clearInterval(timerRef.current); return 0; }
          return prev - 1;
        });
      }, 1000);
      setMessage("");
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to resend OTP. Please try again.");
    }
    setResending(false);
  }, [countdown, resending, loginMethod, phoneNumber, email]);

  const handleOtpChange = (value, index) => {
    // Check if user pasted a 6-digit code
    if (value.length === 6 && /^\d{6}$/.test(value)) {
      const newOtp = value.split("");
      setOtp(newOtp);
      inputRefs.current[5]?.focus();
      return;
    }

    // Normal typing: Only allow numbers and take the last character if length > 1 (unless it was a paste handled above)
    // If length > 1 and not 6, we probably just want the last char (standard behavior for single inputs)
    const val = value.slice(-1);

    if (!/^\d*$/.test(val)) return;

    const newOtp = [...otp];
    newOtp[index] = val;
    setOtp(newOtp);

    // Auto-focus next input
    if (val && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async () => {
    const otpString = otp.join("");

    if (otpString.length !== 6) {
      setMessage("Please enter complete OTP");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      await completeVerification({ force: false });
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.code === "ALREADY_LOGGED_IN") {
        setConflict({ label: err.response.data.label, since: err.response.data.since });
      } else {
        setMessage(err.response?.data?.message || err.message || "Invalid OTP. Please try again.");
      }
    }

    setLoading(false);
  };

  const completeVerification = async ({ force }) => {
    const otpString = otp.join("");
    let res;
    if (loginMethod === "whatsapp") {
      res = await verifyWhatsappOtp(phoneNumber, otpString, null, { force });
    } else {
      res = await verifyEmailOtp(email, otpString, null, { force });
    }

    // If user needs registration
    if (res.requiresRegistration) {
      navigation.replace("RegistrationScreen", {
        phoneNumber,
        email,
        otp: otpString,
        loginMethod
      });
      return;
    }

    // Save tokens
    await setTokens(res.accessToken, res.refreshToken, {
      userId: res.user.id,
      role: res.role,
    });
    console.log(res);

    // Save user info
    await AsyncStorage.setItem("userEmail", res.user.email || "");
    await AsyncStorage.setItem("userName", res.user.name || "");
    await AsyncStorage.setItem("userClass", res.user.className || "");
    await AsyncStorage.setItem("userPhone", res.user.phoneNumber || "");

    // Navigate to main app (Reset stack) FIRST — don't make the user wait
    // on a background data refresh to get into the app. checkStatus() is a
    // network call; if it's slow, blocking navigation on it left the OTP
    // screen sitting there with no error and no spinner (login had already
    // succeeded — tokens were saved — the screen just never moved on).
    // Matches CompleteRegistrationScreen.jsx's existing pattern (navigate
    // first, non-critical follow-up after, not awaited).
    navigation.reset({
      index: 0,
      routes: [{ name: "MainApp" }],
    });

    // Fetch fresh subscription data in the background — not awaited, and
    // failure here shouldn't block or error out a login that already
    // succeeded.
    console.log("🔄 Fetching subscription data after login...");
    checkStatus().catch((e) => console.log("checkStatus after login failed:", e?.message));
  };

  const handleForceLogin = async () => {
    setConflict(null);
    setLoading(true);
    try {
      await completeVerification({ force: true });
    } catch (err) {
      setMessage(err.response?.data?.message || err.message || "Login failed. Please try again.");
    }
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        {/* Top Section */}
        <View style={styles.topSection}>
          {/* Logo */}
          <Image
            source={require("../assets/image/logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />

          <View style={styles.iconContainer}>
            <Icon name={loginMethod === "whatsapp" ? "shield-checkmark" : "mail-unread"} size={60} color="#fff" />
          </View>

          <Text style={styles.topTitle}>OTP Verification</Text>
          <Text style={styles.topSubText}>
            We've sent a code to
          </Text>
          <Text style={styles.phoneNumber}>{identifier}</Text>
        </View>

        {/* Bottom Card */}
        <View style={styles.card}>
          <Text style={styles.title}>Enter Verification Code</Text>

          {/* OTP Input Boxes */}
          <View style={styles.otpContainer}>
            {otp.map((digit, index) => (
              <TextInput
                key={index}
                ref={(ref) => (inputRefs.current[index] = ref)}
                style={[
                  styles.otpInput,
                  digit && styles.otpInputFilled,
                ]}
                value={digit}
                onChangeText={(value) => handleOtpChange(value, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                keyboardType="number-pad"
                // maxLength={1} // Removed to allow pasting
                selectTextOnFocus
              />
            ))}
          </View>

          {/* Error Message */}
          {message ? (
            <View style={styles.errorContainer}>
              <Icon name="alert-circle" size={16} color="#EF4444" />
              <Text style={styles.errorText}>{message}</Text>
            </View>
          ) : null}

          {/* Verify Button */}
          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleVerifyOtp}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <View style={styles.buttonContent}>
                <Text style={styles.buttonText}>Verify & Continue</Text>
                <Icon name="checkmark-circle" size={22} color="#fff" />
              </View>
            )}
          </TouchableOpacity>

          {/* Resend OTP */}
          <View style={styles.resendContainer}>
            <Text style={styles.resendText}>Didn't receive the code? </Text>
            {resending ? (
              <ActivityIndicator size="small" color="#35095E" />
            ) : countdown > 0 ? (
              <Text style={styles.resendCooldown}>Resend in {countdown}s</Text>
            ) : (
              <TouchableOpacity onPress={handleResend}>
                <Text style={styles.resendLink}>Resend OTP</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
      <AlreadyLoggedInModal
        visible={!!conflict}
        label={conflict?.label}
        since={conflict?.since}
        onConfirm={handleForceLogin}
        onCancel={() => setConflict(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#35095E",
  },
  keyboardView: {
    flex: 1,
  },
  topSection: {
    height: "42%",
    backgroundColor: "#35095E",
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 20,
  },
  logo: {
    width: 120,
    height: 40,
    marginBottom: 20,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  topTitle: {
    color: "#fff",
    fontSize: 26,
    fontFamily: 'Poppins-ExtraBold',
    marginBottom: 8,
    textAlign: "center",
  },
  topSubText: {
    color: "#E0E0E0",
    fontSize: 15,
  },
  phoneNumber: {
    color: "#fff",
    fontSize: 17,
    fontFamily: 'Poppins-Bold',
    marginTop: 4,
  },
  card: {
    flex: 1,
    backgroundColor: "#fff",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 24,
    paddingTop: 32,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 10,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Poppins-Bold',
    color: "#35095E",
    marginBottom: 24,
    textAlign: "center",
  },
  otpContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
    gap: 8,
  },
  otpInput: {
    flex: 1,
    height: 56,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    textAlign: "center",
    fontSize: 24,
    fontFamily: 'Poppins-Bold',
    color: "#35095E",
    backgroundColor: "#F9FAFB",
  },
  otpInputFilled: {
    borderColor: "#35095E",
    backgroundColor: "#F3E8FF",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: "#EF4444",
    fontSize: 14,
    flex: 1,
  },
  button: {
    backgroundColor: "#35095E",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
    shadowColor: "#35095E",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  buttonText: {
    color: "#fff",
    fontSize: 18,
    fontFamily: 'Poppins-Bold',
  },
  resendContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  resendText: {
    color: "#6B7280",
    fontSize: 14,
  },
  resendLink: {
    color: "#35095E",
    fontSize: 14,
    fontFamily: 'Poppins-Bold',
  },
  resendCooldown: {
    color: "#9CA3AF",
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
  },
});
