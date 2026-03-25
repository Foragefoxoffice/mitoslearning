import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { sendWhatsappOtp, verifyWhatsappOtp } from "../utils/api";

export default function WhatsappOtpScreen({ navigation }) {
  const [step, setStep] = useState("otp"); // or "phone" initially
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState("");
  
  // ✅ store OTP from Step 1 to reuse during Step 2
  const [savedOtp, setSavedOtp] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [className, setClassName] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  /* ===========================
     ✅ SEND OTP
  ============================*/
  const handleSendOtp = async () => {
    setLoading(true);
    setMessage("");

    try {
      await sendWhatsappOtp(phoneNumber);
      setStep("otp");
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to send OTP");
    }

    setLoading(false);
  };

  /* ===========================
     ✅ VERIFY OTP
  ============================*/
  const handleVerifyOtp = async () => {
    setLoading(true);
    setMessage("");

    try {
      const res = await verifyWhatsappOtp(phoneNumber, otp);

      if (res.requiresRegistration) {
        setSavedOtp(otp); // ✅ SAVE OTP for registration submit
        setStep("register");
        return;
      }

      navigation.replace("Home");
    } catch (err) {
      setMessage(err.response?.data?.message || "Invalid OTP");
    }

    setLoading(false);
  };

  /* ===========================
     ✅ COMPLETE REGISTRATION
  ============================*/
  const handleCompleteRegistration = async () => {
    if (!name || !email || !className) {
      setMessage("All fields required");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const res = await verifyWhatsappOtp(phoneNumber, savedOtp, {
        name,
        email,
        className,
      });

      navigation.replace("Home");
    } catch (err) {
      setMessage(err.response?.data?.message || "Invalid OTP");
    }

    setLoading(false);
  };

  return (
    <View style={styles.container}>
      {/* ✅ OTP STEP */}
      {step === "otp" && (
        <>
          <Text style={styles.title}>Enter OTP</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter OTP"
            keyboardType="number-pad"
            maxLength={6}
            value={otp}
            onChangeText={setOtp}
          />

          <TouchableOpacity style={styles.btn} onPress={handleVerifyOtp}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Verify OTP</Text>}
          </TouchableOpacity>
        </>
      )}

      {/* ✅ COMPLETE REGISTRATION STEP */}
      {step === "register" && (
        <>
          <Text style={styles.title}>Complete Registration</Text>

          <TextInput
            style={styles.input}
            placeholder="Name"
            value={name}
            onChangeText={setName}
          />

          <TextInput
            style={styles.input}
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Select Class</Text>

          <View style={styles.classRow}>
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

          <TouchableOpacity style={styles.btn} onPress={handleCompleteRegistration}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Submit</Text>}
          </TouchableOpacity>
        </>
      )}

      {message ? <Text style={styles.error}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: "center" },
  title: { fontSize: 28, fontFamily: 'Poppins-Bold', textAlign: "center", marginBottom: 30 },
  input: {
    borderWidth: 1, borderColor: "#ccc", padding: 15,
    borderRadius: 10, marginBottom: 15, fontSize: 16
  },
  btn: {
    backgroundColor: "#0c8a3f",
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
  },
  btnText: { color: "#fff", fontSize: 18, fontFamily: 'Poppins-SemiBold' },
  error: { color: "red", textAlign: "center", marginTop: 10 },
  label: { fontSize: 18, marginVertical: 10, fontFamily: 'Poppins-SemiBold' },
  classRow: { flexDirection: "row", justifyContent: "space-between" },
  classBtn: {
    flex: 1,
    marginHorizontal: 5,
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#aaa",
    alignItems: "center",
  },
  classBtnActive: {
    backgroundColor: "green",
    borderColor: "green",
  },
  classText: { fontSize: 14, color: "#000" },
  classTextActive: { color: "#fff", fontFamily: 'Poppins-Bold' },
});
