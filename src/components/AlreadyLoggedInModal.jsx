import React from "react";
import { View, Text, TouchableOpacity, Modal, StyleSheet } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import Icon from "react-native-vector-icons/Ionicons";

// Shown when a login/OTP-verify call returns 409 ALREADY_LOGGED_IN — see
// docs/superpowers/specs/2026-09-02-single-device-login-design.md.
// Purely presentational: the caller supplies `onConfirm` (resend the same
// login call with force: true) and `onCancel` (dismiss, stay logged out).
// Styled to match the app's existing modal language (TrialActivatedModal,
// PremiumModal) — gradient header, floating icon badge, Poppins type —
// instead of a plain default alert box.
const AlreadyLoggedInModal = ({ visible, since, onConfirm, onCancel }) => {
  // Device label is deliberately not shown — it's come back as raw
  // technical strings across every environment tested (Android SDK level,
  // then an emulator's internal codename like "sdk_gphone64_arm64"), never
  // anything a real user would recognize as "their phone." Not worth
  // chasing further; the date alone is enough context.
  const sinceText = since ? ` since ${new Date(since).toLocaleDateString()}` : "";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          <LinearGradient colors={["#4C1D95", "#35095E"]} style={styles.modalHeader}>
            <View style={styles.iconContainer}>
              <Icon name="phone-portrait" size={34} color="#35095E" />
            </View>
          </LinearGradient>

          <View style={styles.modalBody}>
            <Text style={styles.title}>Already Logged In</Text>
            <Text style={styles.message}>
              Your account is already logged in on another device{sinceText}.
            </Text>
            <Text style={styles.subMessage}>Log out that device to continue here?</Text>

            {/* Plain solid button, no LinearGradient — the gradient version
                didn't vertically center its icon+text reliably on iOS (a
                known react-native-linear-gradient quirk); a flat color has
                no native gradient layer to get out of sync with, so it
                renders identically on both platforms. */}
            <TouchableOpacity style={styles.confirmButton} onPress={onConfirm} activeOpacity={0.8}>
              <Icon name="log-out-outline" size={20} color="#fff" />
              <Text style={styles.confirmText}>Log out that device</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} activeOpacity={0.7}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "#fff",
    borderRadius: 24,
    overflow: "hidden",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  modalHeader: {
    height: 90,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 40,
    // Explicit top radius on the gradient itself, matching modalContent's
    // 24 — LinearGradient's native layer on iOS doesn't reliably respect
    // a parent's overflow:'hidden' corner clipping, so the top corners
    // rendered square without this even though modalContent already
    // declares the same radius. NOT setting overflow:'hidden' here —
    // borderRadius only rounds this element's own drawn shape, it doesn't
    // clip children, and iconContainer below deliberately overflows past
    // this element's bottom edge (the floating badge over the seam).
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  iconContainer: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    position: "absolute",
    bottom: -38,
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  modalBody: {
    paddingHorizontal: 26,
    paddingBottom: 26,
    paddingTop: 4,
    alignItems: "center",
  },
  title: {
    fontSize: 22,
    fontFamily: "Poppins-ExtraBold",
    color: "#1F2937",
    marginBottom: 12,
    textAlign: "center",
  },
  message: {
    fontSize: 15,
    color: "#4B5563",
    textAlign: "center",
    lineHeight: 22,
  },
  subMessage: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 24,
    lineHeight: 20,
  },
  confirmButton: {
    width: "100%",
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "#DC2626",
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  confirmText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Poppins-Bold",
  },
  cancelBtn: {
    paddingVertical: 14,
    marginTop: 4,
  },
  cancelText: {
    color: "#6B7280",
    fontSize: 15,
    fontFamily: "Poppins-SemiBold",
  },
});

export default AlreadyLoggedInModal;
