import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { sendWhatsappOtp, sendEmailOtp } from "../utils/api";
import Icon from "react-native-vector-icons/Ionicons";

export default function LoginScreen({ navigation }) {
  const [loginMethod, setLoginMethod] = useState("whatsapp"); // 'whatsapp' or 'email'
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleSendOtp = async () => {
    if (!inputValue.trim()) {
      setMessage(`Please enter your ${loginMethod === "whatsapp" ? "WhatsApp number" : "email address"}`);
      return;
    }

    if (loginMethod === "whatsapp" && inputValue.length < 10) {
      setMessage("Please enter a valid phone number");
      return;
    }

    if (loginMethod === "email" && !/\S+@\S+\.\S+/.test(inputValue)) {
      setMessage("Please enter a valid email address");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      if (loginMethod === "whatsapp") {
        await sendWhatsappOtp(inputValue);
        navigation.navigate("OtpScreen", { phoneNumber: inputValue, loginMethod: "whatsapp" });
      } else {
        await sendEmailOtp(inputValue);
        navigation.navigate("OtpScreen", { email: inputValue, loginMethod: "email" });
      }
    } catch (err) {
      setMessage(err.response?.data?.message || err.message || "Failed to send OTP. Please try again.");
    }

    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        {/* Top Section with Purple Background */}
        <View style={styles.topSection}>
          {/* Logo */}
          <Image
            source={require("../assets/image/logo.png")}
            style={styles.illustration}
            resizeMode="contain"
          />

        </View>

        {/* Bottom White Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.title}>Welcome Back!</Text>
            <Text style={styles.subtitle}>
              {loginMethod === "whatsapp"
                ? "Enter your WhatsApp number to continue"
                : "Enter your Email address to continue"}
            </Text>
          </View>

          {/* Toggle Login Method */}
          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[
                styles.toggleButton,
                loginMethod === "whatsapp" && styles.toggleButtonActive,
              ]}
              onPress={() => {
                setLoginMethod("whatsapp");
                setInputValue("");
                setMessage("");
              }}
            >
              <Icon
                name="logo-whatsapp"
                size={18}
                color={loginMethod === "whatsapp" ? "#fff" : "#35095E"}
              />
              <Text
                style={[
                  styles.toggleText,
                  loginMethod === "whatsapp" && styles.toggleTextActive,
                ]}
              >
                WhatsApp
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.toggleButton,
                loginMethod === "email" && styles.toggleButtonActive,
              ]}
              onPress={() => {
                setLoginMethod("email");
                setInputValue("");
                setMessage("");
              }}
            >
              <Icon
                name="mail"
                size={18}
                color={loginMethod === "email" ? "#fff" : "#35095E"}
              />
              <Text
                style={[
                  styles.toggleText,
                  loginMethod === "email" && styles.toggleTextActive,
                ]}
              >
                Email
              </Text>
            </TouchableOpacity>
          </View>

          {/* Input Field */}
          <View style={styles.inputContainer}>
            <View style={styles.inputWrapper}>
              <Icon
                name={loginMethod === "whatsapp" ? "logo-whatsapp" : "mail"}
                size={20}
                color="#35095E"
                style={styles.inputIcon}
              />
              {loginMethod === "whatsapp" && (
                <Text style={styles.countryCode}>+91</Text>
              )}
              <TextInput
                style={styles.input}
                placeholder={
                  loginMethod === "whatsapp"
                    ? "Enter WhatsApp number"
                    : "Enter Email Address"
                }
                placeholderTextColor="#9CA3AF"
                keyboardType={
                  loginMethod === "whatsapp" ? "phone-pad" : "email-address"
                }
                autoCapitalize="none"
                maxLength={loginMethod === "whatsapp" ? 10 : 50}
                value={inputValue}
                onChangeText={setInputValue}
              />
            </View>
          </View>

          {/* Error Message */}
          {message ? (
            <View style={styles.errorContainer}>
              <Icon name="alert-circle" size={16} color="#EF4444" />
              <Text style={styles.errorText}>{message}</Text>
            </View>
          ) : null}

          {/* Send OTP Button */}
          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleSendOtp}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <View style={styles.buttonContent}>
                <Text style={styles.buttonText}>Send OTP</Text>
                <Icon name="arrow-forward" size={20} color="#fff" />
              </View>
            )}
          </TouchableOpacity>

          {/* Info Text */}
          <Text style={styles.infoText}>
            We'll send you a verification code via {loginMethod === "whatsapp" ? "WhatsApp" : "Email"}
          </Text>
        </View>
      </KeyboardAvoidingView>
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
    height: "40%",
    backgroundColor: "#35095E",
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 20,
  },
  logo: {
    width: 140,
    height: 45,
    marginBottom: 20,
  },
  illustration: {
    width: "70%",
    height: 180,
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
  cardHeader: {
    marginBottom: 24,
    textAlign: "center",
  },
  title: {
    fontSize: 28,
    fontFamily: 'Poppins-ExtraBold',
    color: "#35095E",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    color: "#6B7280",
    lineHeight: 22,
    textAlign: "center",
  },
  toggleContainer: {
    flexDirection: "row",
    backgroundColor: "#F3E8FF",
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
  },
  toggleButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  toggleButtonActive: {
    backgroundColor: "#35095E",
  },
  toggleText: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
    color: "#35095E",
  },
  toggleTextActive: {
    color: "#fff",
  },
  inputContainer: {
    marginBottom: 16,
    textAlign: "center",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: "#F9FAFB",
  },
  inputIcon: {
    marginRight: 8,
  },
  countryCode: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: "#35095E",
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 16,
    fontSize: 16,
    color: "#111827",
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
  infoText: {
    textAlign: "center",
    color: "#9CA3AF",
    fontSize: 13,
    marginTop: 16,
    lineHeight: 20,
  },
});
