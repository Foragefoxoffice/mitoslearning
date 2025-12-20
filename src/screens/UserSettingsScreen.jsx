import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Image,
  Pressable,
  ActivityIndicator,
  Alert,
  StyleSheet,
  ScrollView,
  Linking,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import API, { getMe, logout, uploadProfileImage } from "../utils/api";
import { useNavigation } from "@react-navigation/native";
import Icon from "react-native-vector-icons/Ionicons";
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import RunningLoader from "../components/RunningLoader";
import { useSubscription } from "../contexts/SubscriptionContext";
import { usePayment } from "../contexts/PaymentContext";
// import { useSubscription } from "../contexts/SubscriptionContext"; // 👈 Bypassing Context

const PHONE_REGEX = /^(?:\+?91[-\s]?)?[6-9]\d{9}$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*()_+\-=]{8,}$/;

const GENDERS = [
  { key: "male", label: "Male" },
  { key: "female", label: "Female" },
  { key: "other", label: "Other" },
  { key: "prefer-not-to-say", label: "Prefer not to say" },
];

const IMG_BASE = "https://mitoslearning.in";

export default function UserSettingsScreen() {
  const navigation = useNavigation();
  const { subscriptionStatus: realSubscriptionStatus, premiumExpiry, isTrialActive, isTrialExpired: contextIsTrialExpired, isPremium } = useSubscription();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    name: "",
    age: "",
    gender: "",
  });

  const [touched, setTouched] = useState({});
  const [saving, setSaving] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const isInTrial = isTrialActive;  // Use helper from context
  const isTrialExpired = contextIsTrialExpired;  // Use helper from context
  const isPremiumUser = realSubscriptionStatus === 'PREMIUM';

  useEffect(() => {
    console.log("DEBUG: UserSettings Real Status:", realSubscriptionStatus);
  }, [realSubscriptionStatus]);

  /* ------------------- LOAD PROFILE ------------------- */
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const token = await AsyncStorage.getItem("token");
        if (!token) throw new Error("Please log in again.");

        // 1. Fetch User Profile
        const res = await getMe();
        const data = res?.data || res;
        console.log("DEBUG: Fetched Real Status from API:", data);
        setUser(data);
        setForm({
          name: data?.name || "",
          age: data?.age ? String(data.age) : "",
          gender: (data?.gender || "").toLowerCase(),
        });

        // ✅ Set profile image if it exists
        if (data?.profileImage) {
          const imageUrl = data.profileImage.startsWith('http')
            ? data.profileImage
            : `${IMG_BASE}${data.profileImage.startsWith('/') ? '' : '/'}${data.profileImage}`;
          setProfileImage(imageUrl);
        }

        // Subscription status is managed by SubscriptionContext
        console.log("DEBUG: Fetched Real Status from API:", data.status);

      } catch (e) {
        Alert.alert("Error", e.message || "Failed to load profile");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /* ------------------- VALIDATION ------------------- */
  const errors = useMemo(() => {
    const e = {};
    if (!form.name.trim()) e.name = "Please enter your full name.";

    if (form.age) {
      const age = Number(form.age);
      if (Number.isNaN(age) || !Number.isInteger(age))
        e.age = "Age must be a whole number.";
      else if (age < 13 || age > 120)
        e.age = "Age must be between 13 and 120.";
    }

    return e;
  }, [form]);

  const isValid = Object.keys(errors).length === 0;

  /* ------------------- IMAGE PICKER ------------------- */
  const imagePickerOptions = {
    mediaType: 'photo',
    quality: 0.8,
    maxWidth: 800,
    maxHeight: 800,
  };

  const handleImagePick = () => {
    Alert.alert(
      'Profile Picture',
      'Choose an option',
      [
        {
          text: 'Take Photo',
          onPress: () => launchCamera(imagePickerOptions, handleImageResponse),
        },
        {
          text: 'Choose from Gallery',
          onPress: () => launchImageLibrary(imagePickerOptions, handleImageResponse),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleImageResponse = async (response) => {
    if (response.didCancel) {
      console.log('User cancelled image picker');
      return;
    }

    if (response.error) {
      console.log('ImagePicker Error: ', response.error);
      Alert.alert('Error', 'Failed to pick image');
      return;
    }

    const asset = response.assets?.[0];
    if (!asset?.uri) {
      Alert.alert('Error', 'No image selected');
      return;
    }

    try {
      setUploadingImage(true);
      const result = await uploadProfileImage(user.id, asset.uri);

      // Update local state
      setProfileImage(asset.uri);

      // Update user object with new profile image
      const updatedUser = result.updatedUser || result.user || result;
      setUser(updatedUser);

      // Update AsyncStorage
      if (updatedUser?.profileImage) {
        await AsyncStorage.setItem('userProfileImage', updatedUser.profileImage);
      }

      Alert.alert('Success', 'Profile picture updated successfully!');
    } catch (error) {
      console.error('Upload error:', error);
      Alert.alert('Error', error.response?.data?.message || 'Failed to upload image');
    } finally {
      setUploadingImage(false);
    }
  };

  /* ------------------- SAVE PROFILE ------------------- */
  const onSave = async () => {
    setTouched({
      name: true,
      age: true,
      gender: true,
    });

    if (!isValid) return;

    try {
      setSaving(true);
      if (!user?.id) throw new Error("User not found.");

      const payload = {
        name: form.name.trim(),
      };

      if (form.age) payload.age = form.age;

      const genderMap = {
        male: "MALE",
        female: "FEMALE",
        other: "OTHER",
        "prefer-not-to-say": "PREFER_NOT_TO_SAY",
      };
      if (form.gender)
        payload.gender = genderMap[form.gender] || form.gender;

      // ✅ Send JSON payload (Axios handles Content-Type: application/json)
      const res = await API.put(`/users/update-profile/${user.id}`, payload);

      const updated =
        res?.data?.updatedUser || res?.data?.user || res?.data || null;

      setUser(updated);

      Alert.alert("Success", "Profile updated successfully!");
    } catch (e) {
      Alert.alert("Update failed", e.response?.data?.message || e.message);
    } finally {
      setSaving(false);
    }
  };

  /* ------------------- LOGOUT ------------------- */
  const onLogout = async () => {
    try {
      // Clear all user-related values
      await AsyncStorage.multiRemove([
        "token",
        "refreshToken",
        "userId",
        "role",
      ]);

      // Optional: clear everything
      // await AsyncStorage.clear();

      // Navigate to Login (reset stack)
      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    } catch (err) {
      console.log("Logout error:", err);
      Alert.alert("Error", "Failed to log out. Try again.");
    }
  };

  if (loading) {
    return (

      <RunningLoader />
    );
  }

  /* ------------------- UI ------------------- */
  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 28 }}>

      {/* Back Button */}
      <Pressable
        onPress={() => navigation.goBack()}
        style={styles.backButton}
      >
        <Icon name="arrow-back" size={24} color="#35095E" />
        <Text style={styles.backButtonText}>Back</Text>
      </Pressable>

      {/* Header Card */}
      <View style={styles.headerCard}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>

          {/* ✅ CLICKABLE PROFILE IMAGE WITH UPLOAD */}
          <Pressable onPress={handleImagePick} style={styles.avatarWrap}>
            <View style={styles.avatar}>
              {profileImage || user?.profileImage ? (
                <Image
                  source={{
                    uri: profileImage ||
                      (user.profileImage?.startsWith('http')
                        ? user.profileImage
                        : `${IMG_BASE}${user.profileImage.startsWith('/') ? '' : '/'}${user.profileImage}`)
                  }}
                  style={styles.avatarImage}
                />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={{ fontSize: 26 }}>👤</Text>
                </View>
              )}

              {uploadingImage && (
                <View style={styles.avatarLoading}>
                  <ActivityIndicator color="#fff" size="small" />
                </View>
              )}
            </View>

            <View style={styles.cameraIcon}>
              <Icon name="camera" size={16} color="#fff" />
            </View>
          </Pressable>

          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={styles.name}>{user?.name || "User"}</Text>
            <Text style={styles.email}>{user?.email || ""}</Text>

            {/* Status Badge */}
            {(isInTrial || isTrialExpired || isPremiumUser) && (
              <View style={[
                styles.premiumBadge,
                isInTrial ? styles.trialBadge : isTrialExpired ? styles.expiredBadge : null
              ]}>
                <Text style={[
                  styles.premiumBadgeText,
                  isInTrial ? styles.trialBadgeText : isTrialExpired ? styles.expiredBadgeText : null
                ]}>
                  {isInTrial ? "⏳ Free Trial" : isTrialExpired ? "❌ Trial Expired" : "⭐ Premium"}
                </Text>
              </View>
            )}

            {/* Premium Expiry Date */}
            {isPremiumUser && user?.premiumExpiry && (
              <Text style={styles.expiryDate}>
                Valid until {new Date(user.premiumExpiry).toLocaleDateString('en-IN', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </Text>
            )}
          </View>

          <Pressable onPress={onLogout} style={styles.logoutBtn}>
            <Text style={{ color: "#fff", fontWeight: "700" }}>Log Out</Text>
          </Pressable>
        </View>

        {/* Premium Upgrade Button - Show for Trial users too */}
        {(!isPremiumUser) && (
          <Pressable
            onPress={() => navigation.navigate('Subscription')}
            style={styles.premiumUpgradeBtn}
          >
            <Text style={styles.premiumUpgradeText}>
              {isInTrial ? "🚀 Buy Premium" : isTrialExpired ? "🚀 Renew Premium" : "🚀 Upgrade to Premium"}
            </Text>
          </Pressable>
        )}

        {isPremiumUser && (
          <Pressable
            onPress={() => navigation.navigate('Subscription')}
            style={styles.managePremiumBtn}
          >
            <Text style={styles.managePremiumText}>Manage Subscription</Text>
          </Pressable>
        )}
      </View>

      {/* Form Card */}
      <View style={styles.formCard}>
        <Field
          label="Full Name"
          required
          value={form.name}
          onChangeText={(v) => setForm({ ...form, name: v })}
          onBlur={() => setTouched({ ...touched, name: true })}
          placeholder="Your full name"
          error={touched.name ? errors.name : ""}
        />
        <Hint text="This name will be shown on your profile." />

        {/* Phone Number - Read Only */}
        <View style={{ marginTop: 16 }}>
          <Text style={styles.label}>Phone Number</Text>
          <View style={[styles.input, styles.readOnlyInput]}>
            <Text style={styles.readOnlyText}>{user?.phoneNumber || 'Not set'}</Text>
          </View>
          <Hint text="Phone number cannot be changed." />
        </View>

        {/* Email - Read Only */}
        <View style={{ marginTop: 16 }}>
          <Text style={styles.label}>Email Address</Text>
          <View style={[styles.input, styles.readOnlyInput]}>
            <Text style={styles.readOnlyText}>{user?.email || 'Not set'}</Text>
          </View>
          <Hint text="Email address cannot be changed." />
        </View>

        <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
          <View style={{ flex: 1 }}>
            <Field
              label="Age"
              keyboardType="number-pad"
              value={form.age}
              onChangeText={(v) => setForm({ ...form, age: v })}
              onBlur={() => setTouched({ ...touched, age: true })}
              placeholder="e.g., 18"
              error={touched.age ? errors.age : ""}
            />
            <Hint text="Optional. Must be 13–120." />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Gender</Text>
            <View style={styles.choiceRow}>
              {GENDERS.map((g) => {
                const active = form.gender === g.key;
                return (
                  <Pressable
                    key={g.key}
                    onPress={() => setForm({ ...form, gender: g.key })}
                    style={[
                      styles.choiceChip,
                      active && {
                        backgroundColor: "#35095E",
                        borderColor: "#35095E",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        active && { color: "#fff" },
                      ]}
                    >
                      {g.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Hint text="Optional." />
          </View>
        </View>

        <Pressable
          onPress={onSave}
          disabled={saving || !isValid}
          style={[styles.saveBtn, (saving || !isValid) && { opacity: 0.6 }]}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveText}>Save Changes</Text>
          )}
        </Pressable>

        {/* Help Center Button */}
        <Pressable
          onPress={() => {
            const email = 'support@mitoslearning.in';
            const subject = 'Help Request';
            const body = 'Hi Mitos Learning Team,\n\nI need help with:\n\n';
            const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

            Linking.canOpenURL(mailto)
              .then((supported) => {
                if (supported) {
                  Linking.openURL(mailto);
                } else {
                  Alert.alert('Error', 'Unable to open email client. Please email us at support@mitoslearning.in');
                }
              })
              .catch(() => {
                Alert.alert('Error', 'Unable to open email client. Please email us at support@mitoslearning.in');
              });
          }}
          style={styles.helpCenterBtn}
        >
          <Text style={styles.helpCenterText}>📧 Help Center</Text>
        </Pressable>
      </View>
      <View style={{ height: 80 }} />
    </ScrollView>
  );
}

/* ---------- Small UI pieces ---------- */
function Field({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  keyboardType = "default",
  secureTextEntry,
  error,
  required,
  containerStyle,
}) {
  return (
    <View style={[containerStyle]}>
      <Text style={styles.label}>
        {label} {required && <Text style={{ color: "#DC2626" }}>*</Text>}
      </Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        placeholder={placeholder}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        placeholderTextColor="#94A3B8"
        style={[styles.input, error && { borderColor: "#FCA5A5" }]}
      />

      {error && <Text style={styles.errorText}>{error}</Text>}

    </View>
  );
}

const Hint = ({ text }) => (
  <Text style={{ marginTop: 4, fontSize: 12, color: "#64748B" }}>{text}</Text>
);

/* ---------- Styles ---------- */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    padding: 12,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#35095E",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    borderColor: "rgba(0,122,204,0.22)",
    borderWidth: 1,
    marginBottom: 12,
    elevation: 3,
  },
  avatarWrap: { width: 72, height: 72 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 999,
    backgroundColor: "#e5e7eb",
  },
  avatarFallback: {
    width: 72,
    height: 72,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#e5e7eb",
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 999,
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#35095E',
    borderRadius: 999,
    padding: 6,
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
  name: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
  email: {
    fontSize: 12,
    color: "#64748B",
  },
  logoutBtn: {
    backgroundColor: "#35095E",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    borderColor: "rgba(0,122,204,0.22)",
    borderWidth: 1,
    elevation: 2,
  },
  label: { color: "#0F172A", fontWeight: "700", marginBottom: 6 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: "#0F172A",
  },
  errorText: {
    color: "#DC2626",
    marginTop: 6,
    fontSize: 12,
  },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choiceChip: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#fff",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
  },
  choiceText: {
    color: "#0F172A",
    fontSize: 12,
    fontWeight: "700",
  },
  passwordMeta: {
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  saveBtn: {
    marginTop: 18,
    backgroundColor: "#35095E",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  saveText: {
    color: "#fff",
    fontWeight: "800",
  },
  readOnlyInput: {
    backgroundColor: "#F3F4F6",
    borderColor: "#D1D5DB",
  },
  readOnlyText: {
    color: "#6B7280",
    fontSize: 14,
  },
  helpCenterBtn: {
    marginTop: 12,
    backgroundColor: "#F3F4F6",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#35095E",
  },
  helpCenterText: {
    color: "#35095E",
    fontWeight: "800",
    fontSize: 15,
  },
  premiumBadge: {
    backgroundColor: "#ffd700",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 4,
    alignSelf: "flex-start",
  },
  trialBadge: {
    backgroundColor: "#D1FAE5",
  },
  premiumBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1a1a1a",
  },
  trialBadgeText: {
    color: "#065F46",
  },
  expiredBadge: {
    backgroundColor: "#FEE2E2",
  },
  expiredBadgeText: {
    color: "#991B1B",
  },
  expiryDate: {
    fontSize: 12,
    color: "#666",
    marginTop: 6,
  },
  premiumUpgradeBtn: {
    marginTop: 12,
    backgroundColor: "#667eea",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  premiumUpgradeText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
  managePremiumBtn: {
    marginTop: 12,
    backgroundColor: "#f0f0f0",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  managePremiumText: {
    color: "#667eea",
    fontWeight: "700",
    fontSize: 14,
  },
});
