// screens/RegistrationScreen.js
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { verifyWhatsappOtp, verifyEmailOtp, setTokens } from "../utils/api";

export default function RegistrationScreen({ navigation, route }) {
  const { phoneNumber, otp, loginMethod = "whatsapp", email: initialEmail } = route.params;

  const [name, setName] = useState("");
  const [email, setEmail] = useState(initialEmail || "");
  const [phoneInput, setPhoneInput] = useState(phoneNumber || "");
  const [className, setClassName] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleRegister = async () => {
    if (!name || !email || !className) {
      setMessage("All fields required");
      return;
    }

    if (loginMethod === "email" && !phoneInput) {
      setMessage("Phone number is required");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      let res;
      if (loginMethod === "whatsapp") {
        res = await verifyWhatsappOtp(phoneNumber, otp, {
          name,
          email,
          className,
        });
      } else {
        // For email login, we verify OTP again with registration fields
        res = await verifyEmailOtp(initialEmail || email, otp, {
          name,
          phoneNumber: phoneInput,
          className,
        });
      }

      // ✅ Save tokens
      await setTokens(res.accessToken, res.refreshToken, {
        userId: res.user.id,
        role: res.role,
      });

      // ✅ Save user info
      await AsyncStorage.setItem("userEmail", res.user.email || "");
      await AsyncStorage.setItem("userName", res.user.name || "");
      await AsyncStorage.setItem("userClass", res.user.className || "");
      await AsyncStorage.setItem("userPhone", res.user.phoneNumber || "");

      // Navigate to Subscription screen for free trial (Reset stack)
      navigation.reset({
        index: 0,
        routes: [{ name: "Subscription" }],
      });
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || "Registration failed";

      // Check for existing user error
      if (
        errorMsg.toLowerCase().includes("email") &&
        (errorMsg.toLowerCase().includes("taken") || errorMsg.toLowerCase().includes("exist"))
      ) {
        setMessage("This email is already registered. Please login.");
      } else {
        setMessage(errorMsg);
      }
    }

    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBg}>
        <Text style={styles.topTitle}>Complete Registration</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your full name"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Email Address</Text>
        <TextInput
          style={[styles.input, loginMethod === "email" && styles.inputDisabled]}
          placeholder="Enter your email"
          value={email}
          onChangeText={setEmail}
          editable={loginMethod !== "email"}
        />

        {loginMethod === "email" && (
          <>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter phone number"
              value={phoneInput}
              onChangeText={setPhoneInput}
              keyboardType="phone-pad"
            />
          </>
        )}

        <Text style={styles.subTitle}>Select Class</Text>

        <View style={styles.row}>
          {["CLASS_11", "CLASS_12", "REPEATER"].map((cls) => (
            <TouchableOpacity
              key={cls}
              style={[
                styles.classBtn,
                className === cls && styles.classBtnActive,
              ]}
              onPress={() => setClassName(cls)}
            >
              <Text
                style={[
                  styles.classText,
                  className === cls && styles.classTextActive,
                ]}
              >
                {cls.replace("_", " ")}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.btn} onPress={handleRegister}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.btnText}>Submit</Text>
          )}
        </TouchableOpacity>

        {message ? <Text style={styles.error}>{message}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#402F8F" },
  topBg: { height: "30%", justifyContent: "center", alignItems: "center" },
  topTitle: { color: "#fff", fontSize: 26, fontWeight: "700" },
  card: {
    flex: 1,
    backgroundColor: "#fff",
    borderTopLeftRadius: 60,
    borderTopRightRadius: 60,
    padding: 30,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 6,
    marginLeft: 2,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 14,
    borderRadius: 10,
    marginBottom: 15,
    fontSize: 16,
    color: "#374151",
  },
  inputDisabled: {
    backgroundColor: "#F3F4F6",
    color: "#9CA3AF",
  },
  subTitle: { fontSize: 16, fontWeight: "600", marginVertical: 10, color: "#374151" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  classBtn: {
    flex: 1,
    marginHorizontal: 5,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#888",
    alignItems: "center",
  },
  classBtnActive: {
    backgroundColor: "#402F8F",
    borderColor: "#402F8F",
  },
  classText: { color: "#333", fontSize: 14 },
  classTextActive: { color: "#fff", fontWeight: "700" },
  btn: {
    backgroundColor: "#402F8F",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  btnText: { color: "#fff", fontSize: 18, fontWeight: "700" },
  error: {
    color: "red",
    textAlign: "center",
    marginTop: 15,
    fontSize: 14,
  },
});
