import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from "react-native";

import BannerCarousel from "../components/BannerCarousel";
import { COLORS, FONTS, SPACING, SHADOWS, LAYOUT } from "../constants/theme";
import { useSubscription } from "../contexts/SubscriptionContext";
import Icon from "react-native-vector-icons/Ionicons";

import PracticeScreen from "./tabs/PracticeScreen";
import TestScreen from "./tabs/TestScreen";
import StudyScreen from "./tabs/StudyScreen";

import ScorePredictorPopup from "../components/ScorePredictorPopup";

export default function HomeScreen() {
  const [activeTab, setActiveTab] = useState("practice");
  const { subscriptionStatus, getDaysRemaining } = useSubscription();
  const daysRemaining = getDaysRemaining();

  const scrollY = useRef(new Animated.Value(0)).current;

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
      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        stickyHeaderIndices={[1]} // ✅ Index 1 is the Tabs View
        nestedScrollEnabled={true}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
      >
        {/* Index 0: Banner Area */}
        <View style={styles.bannerWrapper}>
          {subscriptionStatus === "TRIAL" && (
            <View style={styles.trialBanner}>
              <Icon name="time" size={16} color="#fff" />
              <Text style={styles.trialBannerText}>
                Free Trial: {daysRemaining} Days Left
              </Text>
            </View>
          )}
          {subscriptionStatus === "TRIALED" && (
            <View style={[styles.trialBanner, { backgroundColor: "#EF4444" }]}>
              <Icon name="close-circle" size={16} color="#fff" />
              <Text style={styles.trialBannerText}>
                Trial Expired - Upgrade to Continue
              </Text>
            </View>
          )}
          <BannerCarousel />
        </View>

        {/* Index 1: Sticky Tabs */}
        <View style={styles.stickyTabs}>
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
        </View>

        {/* Index 2: Content */}
        <View style={styles.contentContainer}>{renderContent()}</View>
      </Animated.ScrollView>

      <ScorePredictorPopup />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  scrollContent: {
    paddingBottom: 40,
  },

  bannerWrapper: {
    backgroundColor: COLORS.background,
    // No absolute positioning needed
  },

  stickyTabs: {
    backgroundColor: COLORS.background,
    // No 'position: sticky' needed for RN
    zIndex: 10,
    paddingBottom: 5, // slight padding for aesthetic when stuck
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
    padding: SPACING.md,
  },

  trialBanner: {
    backgroundColor: COLORS.warning,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },

  trialBannerText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 13,
  },
});
