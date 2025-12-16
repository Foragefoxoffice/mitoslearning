import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import BannerCarousel from "../components/BannerCarousel";
import { COLORS, FONTS, SPACING, SHADOWS, LAYOUT } from "../constants/theme";
import { useSubscription } from "../contexts/SubscriptionContext";
import Icon from "react-native-vector-icons/Ionicons";

// Import tab contents
import PracticeScreen from "./tabs/PracticeScreen";
import TestScreen from "./tabs/TestScreen";
import StudyScreen from "./tabs/StudyScreen";

import ScorePredictorPopup from "../components/ScorePredictorPopup";

export default function HomeScreen() {
  const [activeTab, setActiveTab] = useState("practice"); // default tab
  const { subscriptionStatus, getDaysRemaining } = useSubscription(); // ✅ Get subscription info
  console.log("Subscription Status:", subscriptionStatus);
  const daysRemaining = getDaysRemaining();

  const renderContent = () => {
    switch (activeTab) {
      case "practice":
        return <PracticeScreen />;
      case "test":
        return <TestScreen />;
      case "study":
        return <StudyScreen />;
      default:
        return <PracticeScreen />;
    }
  };

  return (
    <View style={styles.container}>
      {/* ✅ Trial Banner */}
      {subscriptionStatus === "TRIALED" && (
        <View style={styles.trialBanner}>
          <Icon name="time" size={16} color="#fff" />
          <Text style={styles.trialBannerText}>Free Trial: {daysRemaining} Days Left</Text>
        </View>
      )}
      <BannerCarousel />
      {/* Top Tab Bar */}
      <View style={styles.tabContainer}>
        {["practice", "test", "study"].map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tabButton,
              activeTab === tab && styles.activeTabButton,
            ]}
            onPress={() => setActiveTab(tab)}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === tab && styles.activeTabText,
              ]}
            >
              {tab === "practice"
                ? "Practice"
                : tab === "test"
                  ? "Test"
                  : "Study Material"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Tab Content */}
      <View style={styles.contentContainer}>{renderContent()}</View>
      <ScorePredictorPopup />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: 0
  },
  tabContainer: {
    flexDirection: "row",
    marginHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: LAYOUT.borderRadius.pill,
    padding: SPACING.xs,
    ...SHADOWS.sm,
    marginTop: SPACING.sm,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: SPACING.sm,
    borderRadius: LAYOUT.borderRadius.pill,
  },
  activeTabButton: {
    backgroundColor: COLORS.primary,
    ...SHADOWS.sm,
  },
  tabText: {
    fontSize: FONTS.sizes.sm,
    fontWeight: FONTS.weights.semibold,
    color: COLORS.text.primary,
  },
  activeTabText: {
    color: COLORS.text.light,
  },
  contentContainer: {
    flex: 1,
    padding: SPACING.md,
  },
  trialBanner: {
    backgroundColor: COLORS.warning,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  trialBannerText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 13,
  },
});
