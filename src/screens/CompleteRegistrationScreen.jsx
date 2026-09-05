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
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  Alert,
  Pressable,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { verifyWhatsappOtp, verifyEmailOtp, setTokens, uploadProfileImage } from "../utils/api";
import DocumentPicker from 'react-native-document-picker';
import Icon from "react-native-vector-icons/Ionicons";
import AlreadyLoggedInModal from "../components/AlreadyLoggedInModal";


export default function RegistrationScreen({ navigation, route }) {
  const { phoneNumber, otp, loginMethod = "whatsapp", email: initialEmail } = route.params;

  const [name, setName] = useState("");
  const [email, setEmail] = useState(initialEmail || "");
  const [phoneInput, setPhoneInput] = useState(phoneNumber || "");
  const [className, setClassName] = useState("");
  const [profileImage, setProfileImage] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [conflict, setConflict] = useState(null);

  // Image Picker using Document Picker (no permissions required)
  const handleImagePick = async () => {
    try {
      const result = await DocumentPicker.pick({
        type: [DocumentPicker.types.images],
        copyTo: 'cachesDirectory',
      });

      const asset = result[0];
      if (asset?.fileCopyUri) {
        setProfileImage(asset.fileCopyUri);
      } else if (asset?.uri) {
        setProfileImage(asset.uri);
      }
    } catch (err) {
      if (!DocumentPicker.isCancel(err)) {
        Alert.alert('Error', 'Failed to pick image');
        console.error('Image picker error:', err);
      }
    }
  };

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
      await completeRegistration({ force: false });
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.code === "ALREADY_LOGGED_IN") {
        setConflict({ label: err.response.data.label, since: err.response.data.since });
        setLoading(false);
        return;
      }
      const errorMsg = err.response?.data?.message || err.message || "Registration failed";

      // Check for existing user error
      const lowMsg = errorMsg.toLowerCase();
      if (lowMsg.includes("email") && (lowMsg.includes("taken") || lowMsg.includes("exist") || lowMsg.includes("use"))) {
        setMessage("This email is already registered. Please login.");
      } else if (lowMsg.includes("phone") && (lowMsg.includes("taken") || lowMsg.includes("exist") || lowMsg.includes("use"))) {
        setMessage("This phone number is already registered. Please login.");
      } else {
        setMessage(errorMsg);
      }
    }

    setLoading(false);
  };

  const completeRegistration = async ({ force }) => {
    let res;
    if (loginMethod === "whatsapp") {
      res = await verifyWhatsappOtp(phoneNumber, otp, { name, email, className }, { force });
    } else {
      res = await verifyEmailOtp(initialEmail || email, otp, { name, phoneNumber: phoneInput, className }, { force });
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

    // Navigate to MainApp immediately
    navigation.reset({
      index: 0,
      routes: [{ name: "MainApp" }],
    });

    // Upload profile image if selected (after registration)
    if (profileImage && res.user?.id) {
      try {
        await uploadProfileImage(res.user.id, profileImage);
      } catch (imgErr) {
        console.log('Profile image upload failed:', imgErr);
        // Don't block navigation if image upload fails
      }
    }
  };

  const handleForceRegistration = async () => {
    setConflict(null);
    setLoading(true);
    try {
      await completeRegistration({ force: true });
    } catch (err) {
      setMessage(err.response?.data?.message || err.message || "Registration failed");
    }
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBg}>
        <Text style={styles.topTitle}>Complete Registration</Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View style={styles.card}>
            {/* Profile Image Upload */}
            <View style={styles.profileSection}>
              <Pressable onPress={handleImagePick} style={styles.avatarWrap}>
                <View style={styles.avatar}>
                  {profileImage ? (
                    <Image
                      source={{ uri: profileImage }}
                      style={styles.avatarImage}
                    />
                  ) : (
                    <View style={styles.avatarFallback}>
                      <Text style={{ fontSize: 32 }}>👤</Text>
                    </View>
                  )}

                  {uploadingImage && (
                    <View style={styles.avatarLoading}>
                      <ActivityIndicator color="#fff" size="small" />
                    </View>
                  )}
                </View>

                <View style={styles.cameraIcon}>
                  <Icon name="camera" size={18} color="#fff" />
                </View>
              </Pressable>
              <Text style={styles.profileHint}>Tap to add profile picture (optional)</Text>
            </View>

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
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Improvement Plan Popup Removed */}
      <AlreadyLoggedInModal
        visible={!!conflict}
        label={conflict?.label}
        since={conflict?.since}
        onConfirm={handleForceRegistration}
        onCancel={() => setConflict(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#402F8F" },
  scrollContent: {
    paddingBottom: 20,
  },
  topBg: { height: "30%", justifyContent: "center", alignItems: "center" },
  topTitle: { color: "#fff", fontSize: 26, fontFamily: 'Poppins-Bold' },
  card: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 60,
    borderTopRightRadius: 60,
    padding: 30,
    minHeight: '100%',
  },
  label: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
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
  subTitle: { fontSize: 16, fontFamily: 'Poppins-SemiBold', marginVertical: 10, color: "#374151" },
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
  classTextActive: { color: "#fff", fontFamily: 'Poppins-Bold' },
  btn: {
    backgroundColor: "#402F8F",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  btnText: { color: "#fff", fontSize: 18, fontFamily: 'Poppins-Bold' },
  error: {
    color: "red",
    textAlign: "center",
    marginTop: 15,
    fontSize: 14,
  },
  profileSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 8,
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 999,
    backgroundColor: "#e5e7eb",
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 90,
    height: 90,
    borderRadius: 999,
  },
  avatarFallback: {
    width: 90,
    height: 90,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#e5e7eb",
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#402F8F',
    borderRadius: 999,
    padding: 8,
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileHint: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
});
