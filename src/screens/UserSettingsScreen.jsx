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
  Platform,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import API, { getMe, logout, uploadProfileImage, deleteAccount, clearAuthState } from "../utils/api";
import { clearAllCache, getCacheStats } from "../utils/cache";
import { useNavigation } from "@react-navigation/native";
import Icon from "react-native-vector-icons/Ionicons";
import DocumentPicker from 'react-native-document-picker';
import RunningLoader from "../components/RunningLoader";
import { useSubscription } from "../contexts/SubscriptionContext";
import { usePayment } from "../contexts/PaymentContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { resetRatingPopup } from "../utils/ratingUtils";
import { IMAGE_BASE_URL } from "../config";
// import { useSubscription } from "../contexts/SubscriptionContext"; // 👈 Bypassing Context

const PHONE_REGEX = /^(?:\+?91[-\s]?)?[6-9]\d{9}$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*()_+\-=]{8,}$/;

const GENDERS = [
  { key: "male", label: "Male" },
  { key: "female", label: "Female" },
  { key: "other", label: "Other" },
  { key: "prefer-not-to-say", label: "Prefer not to say" },
];

const CLASSES = [
  { key: "11", label: "Class 11" },
  { key: "12", label: "Class 12" },
  { key: "Repeater", label: "Repeater" },
];

const IMG_BASE = IMAGE_BASE_URL;

export default function UserSettingsScreen() {
  const navigation = useNavigation();
  const { subscriptionStatus: realSubscriptionStatus, premiumExpiry, trialEndsAt, isTrialActive, isTrialExpired: contextIsTrialExpired, isPremium } = useSubscription();
  const { restoreApplePurchases } = usePayment();
  const [restoringPurchases, setRestoringPurchases] = useState(false);
  const insets = useSafeAreaInsets(); // ✅ Get safe area insets


  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    name: "",
    age: "",
    gender: "",
    className: "",
    phoneNumber: "",
    email: "",
  });

  const [touched, setTouched] = useState({});
  const [saving, setSaving] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [cacheStats, setCacheStats] = useState(null);
  const [clearingCache, setClearingCache] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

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
          className: data?.className || "",
          phoneNumber: data?.phoneNumber || "",
          email: data?.email || "",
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

    // Class is mandatory? Let's assume yes based on UI "*" usually or optional? 
    // If not required before, maybe keep optional. But request implied "make class changeable".
    // Let's make it optional unless User asks otherwise, or follow existing patterns.
    // However, if we look at existing UI, there was no validation for it as it was read-only.
    // Let's add validation if it's required. The prompt doesn't say. Let's stick to Name required only for now.

    // Phone Validation (only if editing)
    if (!user?.phoneNumber && form.phoneNumber) {
      if (!PHONE_REGEX.test(form.phoneNumber)) {
        e.phoneNumber = "Invalid phone number format.";
      }
    }

    // Email Validation (only if editing)
    if (!user?.email && form.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(form.email)) {
        e.email = "Invalid email address.";
      }
    }

    if (form.age) {
      const age = Number(form.age);
      if (Number.isNaN(age) || !Number.isInteger(age))
        e.age = "Age must be a whole number.";
      else if (age < 13 || age > 120)
        e.age = "Age must be between 13 and 120.";
    }

    return e;
  }, [form, user]);

  const isValid = Object.keys(errors).length === 0;

  /* ------------------- IMAGE PICKER ------------------- */
  // Using Document Picker (no permissions required)
  const handleImagePick = async () => {
    try {
      const result = await DocumentPicker.pick({
        type: [DocumentPicker.types.images],
        copyTo: 'cachesDirectory',
      });

      const asset = result[0];
      const imageUri = asset?.fileCopyUri || asset?.uri;

      if (!imageUri) {
        Alert.alert('Error', 'No image selected');
        return;
      }

      try {
        setUploadingImage(true);
        const uploadResult = await uploadProfileImage(user.id, imageUri);

        // Update local state
        setProfileImage(imageUri);

        // Update user object with new profile image
        const updatedUser = uploadResult.updatedUser || uploadResult.user || uploadResult;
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
    } catch (err) {
      if (!DocumentPicker.isCancel(err)) {
        Alert.alert('Error', 'Failed to pick image');
        console.error('Image picker error:', err);
      }
    }
  };

  /* ------------------- SAVE PROFILE ------------------- */
  const onSave = async () => {
    setTouched({
      name: true,
      age: true,
      gender: true,
      className: true,
      phoneNumber: true,
      email: true,
    });

    if (!isValid) return;

    try {
      setSaving(true);
      if (!user?.id) throw new Error("User not found.");

      const payload = {
        name: form.name.trim(),
        className: form.className.trim(),
      };

      if (form.age) payload.age = form.age;

      // Only send if editable (i.e., was empty before)
      if (!user?.phoneNumber && form.phoneNumber) {
        payload.phoneNumber = form.phoneNumber.trim();
      }
      if (!user?.email && form.email) {
        payload.email = form.email.trim();
      }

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

  /* ------------------- CACHE MANAGEMENT ------------------- */
  const loadCacheStats = async () => {
    try {
      const stats = await getCacheStats();
      setCacheStats(stats);
    } catch (error) {
      console.error('Error loading cache stats:', error);
    }
  };

  const handleClearCache = async () => {
    Alert.alert(
      'Clear Cache',
      'This will clear all cached data. You may need to reload some content. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              setClearingCache(true);
              await clearAllCache();
              await loadCacheStats();
              Alert.alert('Success', 'Cache cleared successfully!');
            } catch (error) {
              Alert.alert('Error', 'Failed to clear cache');
            } finally {
              setClearingCache(false);
            }
          },
        },
      ]
    );
  };

  /* ------------------- RESTORE PURCHASES (iOS) ------------------- */
  const handleRestorePurchases = async () => {
    setRestoringPurchases(true);
    try {
      const restored = await restoreApplePurchases();
      Alert.alert(
        restored ? 'Purchases Restored' : 'Nothing to Restore',
        restored
          ? 'Your purchase has been restored.'
          : 'No previous purchases were found for this Apple ID.'
      );
    } catch (e) {
      Alert.alert('Error', 'Failed to restore purchases. Please try again.');
    } finally {
      setRestoringPurchases(false);
    }
  };

  /* ------------------- DELETE ACCOUNT ------------------- */
  const handleDeleteAccount = async () => {
    setDeletingAccount(true);

    try {
      await deleteAccount();
    } catch (error) {
      // The api.js response interceptor auto-retries ERR_NETWORK/ECONNABORTED
      // failures. DELETE /users/me isn't idempotent, so a retried call after
      // a real success can hit the backend's "already deleted" guard and
      // come back as a 404. From the user's point of view the account is
      // gone either way, so treat 404 as success and fall through to
      // cleanup instead of showing an error.
      // Same story when the account was already deleted (e.g. an earlier tap
      // succeeded server-side): DELETE gets 401 (session rotated on delete),
      // the interceptor refreshes, and refresh answers 403 "Account has been
      // deleted" (authController.refreshTokenHandler). Also already gone.
      const alreadyDeleted =
        error.response?.status === 404 ||
        (error.response?.status === 403 &&
          error.response?.data?.message === "Account has been deleted");
      if (!alreadyDeleted) {
        console.error("Delete account error:", error);
        setDeletingAccount(false);
        Alert.alert(
          "Error",
          error.response?.data?.message || "Failed to delete account. Please try again."
        );
        return;
      }
    }

    // Account is confirmed gone server-side (200, 404 or refresh-403) — clean up local
    // state and navigate away unconditionally from here. A failure in this
    // cleanup step is NOT a delete failure and must never be reported as one.
    try {
      clearAuthState();
      await AsyncStorage.multiRemove([
        "token",
        "refreshToken",
        "userId",
        "role",
        "userName",
        "userEmail",
        "userPhone",
        "userClass",
        "userProfileImage",
      ]);
      await clearAllCache();
    } catch (cleanupError) {
      console.log("Post-deletion cleanup error:", cleanupError);
    }

    setDeletingAccount(false);
    navigation.reset({
      index: 0,
      routes: [{ name: "Login" }],
    });
    Alert.alert("Account Deleted", "Your account has been deleted.");
  };

  const confirmDeleteAccount = () => {
    if (deletingAccount) return;

    const subscriptionWarning =
      isInTrial || isPremiumUser
        ? "\n\nYou have an active subscription. Deleting your account won't cancel billing — manage or cancel it from the App Store or Play Store first if you don't want to keep being charged."
        : "";

    Alert.alert(
      "Delete Account",
      `This will permanently delete your account and personal data. This phone number and email can't be used to create a new account. This cannot be undone.${subscriptionWarning}`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: handleDeleteAccount },
      ]
    );
  };

  // Load cache stats on mount
  useEffect(() => {
    loadCacheStats();
  }, []);

  if (loading) {
    return (

      <RunningLoader />
    );
  }

  /* ------------------- UI ------------------- */
  return (
    <ScrollView style={[styles.screen, { paddingTop: insets.top + 0 }]} contentContainerStyle={{ paddingBottom: 28 + insets.bottom }}>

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

            {/* Premium / Trial Expiry Date */}
            {isPremiumUser && premiumExpiry && (
              <Text style={styles.expiryDate}>
                Valid until {new Date(premiumExpiry).toLocaleDateString('en-IN', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </Text>
            )}
            {isInTrial && trialEndsAt && (
              <Text style={styles.expiryDate}>
                Trial valid until {new Date(trialEndsAt).toLocaleDateString('en-IN', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </Text>
            )}
          </View>

          <Pressable onPress={onLogout} style={styles.logoutBtn}>
            <Text style={{ color: "#fff", fontFamily: 'Poppins-Bold' }}>Log Out</Text>
          </Pressable>
        </View>

        {/* Premium Upgrade Button - Show for Trial users too */}
        {(!isPremiumUser) && (
          <Pressable
            onPress={() => navigation.navigate('Subscription')}
            style={[
              styles.premiumUpgradeBtn,
              (!isInTrial && !isTrialExpired) && { backgroundColor: '#10B981' } // Green for REGISTERED (Free Trial offer)
            ]}
          >
            <Text style={styles.premiumUpgradeText}>
              {isInTrial
                ? "🚀 Get Full Access"
                : isTrialExpired
                  ? "🚀 Get Full Access"
                  : "🎁 Get Full Access (Free)" // Text for REGISTERED
              }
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

        {/* Phone Number - Editable ONLY if not set */}
        <View style={{ marginTop: 16 }}>
          {user?.phoneNumber ? (
            <>
              <Text style={styles.label}>Phone Number</Text>
              <View style={[styles.input, styles.readOnlyInput]}>
                <Text style={styles.readOnlyText}>{user.phoneNumber}</Text>
              </View>
              <Hint text="Phone number cannot be changed." />
            </>
          ) : (
            <Field
              label="Phone Number"
              value={form.phoneNumber}
              onChangeText={(v) => setForm({ ...form, phoneNumber: v })}
              onBlur={() => setTouched({ ...touched, phoneNumber: true })}
              placeholder="Enter phone number"
              keyboardType="phone-pad"
              error={touched.phoneNumber ? errors.phoneNumber : ""}
            />
          )}
        </View>

        {/* Email - Editable ONLY if not set */}
        <View style={{ marginTop: 16 }}>
          {user?.email ? (
            <>
              <Text style={styles.label}>Email Address</Text>
              <View style={[styles.input, styles.readOnlyInput]}>
                <Text style={styles.readOnlyText}>{user.email}</Text>
              </View>
              <Hint text="Email address cannot be changed." />
            </>
          ) : (
            <Field
              label="Email Address"
              value={form.email}
              onChangeText={(v) => setForm({ ...form, email: v })}
              onBlur={() => setTouched({ ...touched, email: true })}
              placeholder="Enter email address"
              keyboardType="email-address"
              error={touched.email ? errors.email : ""}
            />
          )}
        </View>


        <View style={{ marginTop: 16 }}>
          <Text style={styles.label}>Class</Text>
          <View style={styles.choiceRow}>
            {CLASSES.map((c) => {
              const active = form.className === c.key;
              return (
                <Pressable
                  key={c.key}
                  onPress={() => setForm({ ...form, className: c.key })}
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
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Hint text="Class can now be updated." />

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
          onPress={async () => {
            const email = 'support@mitoslearning.in';
            const subject = 'Help Request';
            const body = 'Hi Mitos Learning Team,\n\nI need help with:\n\n';
            const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

            try {
              const supported = await Linking.canOpenURL(mailto);
              if (supported) {
                await Linking.openURL(mailto);
              } else {
                // Fallback: Try opening anyway, sometimes canOpenURL lies on Android
                await Linking.openURL(mailto);
              }
            } catch (err) {
              console.error("Email link error:", err);
              Alert.alert('Error', 'Unable to open email client. Please email us at support@mitoslearning.in');
            }
          }}
          style={styles.helpCenterBtn}
        >
          <Text style={styles.helpCenterText}>📧 Help Center</Text>
        </Pressable>

        {/* Test Rating Popup Button - For Development/Testing */}
        {/* <Pressable
          onPress={async () => {
            await resetRatingPopup();
            Alert.alert(
              'Rating Reset',
              'The rating popup state has been reset. You can now test it in Practice.',
              [{ text: 'OK' }]
            );
          }}
          style={styles.testRatingBtn}
        >
          <Text style={styles.testRatingText}>⭐ Reset Rating Status</Text>
        </Pressable> */}

        {/* Cache Management Section */}
        {/* Cache Management Section */}
        <View style={styles.cacheSection}>
          <Text style={styles.cacheSectionTitle}>📦 Cache Management</Text>
          {cacheStats && (
            <View style={styles.cacheStatsContainer}>
              <View style={styles.cacheStatRow}>
                <Text style={styles.cacheStatLabel}>Cached Items:</Text>
                <Text style={styles.cacheStatValue}>{cacheStats.count}</Text>
              </View>
              <View style={styles.cacheStatRow}>
                <Text style={styles.cacheStatLabel}>Cache Size:</Text>
                <Text style={styles.cacheStatValue}>{cacheStats.totalSizeMB} MB</Text>
              </View>
            </View>
          )}
          <Pressable
            onPress={handleClearCache}
            disabled={clearingCache}
            style={[styles.clearCacheBtn, clearingCache && { opacity: 0.6 }]}
          >
            {clearingCache ? (
              <ActivityIndicator color="#DC2626" />
            ) : (
              <Text style={styles.clearCacheText}>🗑️ Clear Cache</Text>
            )}
          </Pressable>
          <Hint text="Clearing cache will free up storage but may slow down the app temporarily." />
        </View>

        {Platform.OS === 'ios' && (
          <View style={styles.restoreSection}>
            <Text style={styles.restoreSectionTitle}>🔄 Restore Purchases</Text>
            <Pressable
              onPress={handleRestorePurchases}
              disabled={restoringPurchases}
              style={[styles.restoreBtn, restoringPurchases && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel="Restore purchases"
              accessibilityState={{ disabled: restoringPurchases }}
            >
              {restoringPurchases ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.restoreBtnText}>Restore Purchases</Text>
              )}
            </Pressable>
            <Hint text="If you've already purchased a plan on this Apple ID, tap this to restore access." />
          </View>
        )}

        {/* Danger Zone */}
        <View style={styles.dangerZone}>
          <Text style={styles.dangerZoneTitle}>⚠️ Danger Zone</Text>
          <Pressable
            onPress={confirmDeleteAccount}
            disabled={deletingAccount}
            style={[styles.deleteAccountBtn, deletingAccount && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel="Delete account"
            accessibilityState={{ disabled: deletingAccount }}
          >
            {deletingAccount ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.deleteAccountText}>🚫 Delete Account</Text>
            )}
          </Pressable>
          <Hint text="Permanently deletes your account. This phone number and email can't be used again." />
        </View>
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
    fontFamily: 'Poppins-SemiBold',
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
    fontFamily: 'Poppins-ExtraBold',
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
  label: { color: "#0F172A", fontFamily: 'Poppins-Bold', marginBottom: 6 },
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
    fontFamily: 'Poppins-Bold',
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
    fontFamily: 'Poppins-ExtraBold',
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
    fontFamily: 'Poppins-ExtraBold',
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
    fontFamily: 'Poppins-Bold',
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
    fontFamily: 'Poppins-Bold',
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
    fontFamily: 'Poppins-Bold',
    fontSize: 14,
  },
  testRatingBtn: {
    marginTop: 12,
    backgroundColor: "#FEF3C7",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#F59E0B",
  },
  testRatingText: {
    color: "#92400E",
    fontFamily: 'Poppins-ExtraBold',
    fontSize: 15,
  },
  cacheSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  cacheSectionTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: "#111827",
    marginBottom: 12,
  },
  cacheStatsContainer: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  cacheStatRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  cacheStatLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontFamily: 'Poppins-SemiBold',
  },
  cacheStatValue: {
    fontSize: 14,
    color: "#111827",
    fontFamily: 'Poppins-Bold',
  },
  clearCacheBtn: {
    backgroundColor: "#FEE2E2",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#DC2626",
  },
  clearCacheText: {
    color: "#DC2626",
    fontFamily: 'Poppins-ExtraBold',
    fontSize: 15,
  },
  restoreSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  restoreSectionTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: "#111827",
    marginBottom: 12,
  },
  restoreBtn: {
    backgroundColor: "#693f86",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  restoreBtnText: {
    color: "#fff",
    fontFamily: 'Poppins-ExtraBold',
    fontSize: 15,
  },
  dangerZone: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  dangerZoneTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: "#DC2626",
    marginBottom: 12,
  },
  deleteAccountBtn: {
    backgroundColor: "#DC2626",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  deleteAccountText: {
    color: "#fff",
    fontFamily: 'Poppins-ExtraBold',
    fontSize: 15,
  },
});
