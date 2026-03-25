import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import BannerCarousel from "../components/BannerCarousel";
import { COLORS, FONTS, SPACING, SHADOWS, LAYOUT } from "../constants/theme";
import { useSubscription } from "../contexts/SubscriptionContext";
import Icon from "react-native-vector-icons/Ionicons";

import PracticeScreen from "./tabs/PracticeScreen";
import TestScreen from "./tabs/TestScreen";
import StudyScreen from "./tabs/StudyScreen";

import ScorePredictorPopup from "../components/ScorePredictorPopup";
import ImprovementPlanPopup from "../components/ImprovementPlanPopup";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function HomeScreen({ route, navigation }) {
  const [activeTab, setActiveTab] = useState("test");
  const { subscriptionStatus, getDaysRemaining, isTrialActive, isTrialExpired } = useSubscription();
  const daysRemaining = getDaysRemaining();

  const scrollY = useRef(new Animated.Value(0)).current;
  const [showImprovementPlan, setShowImprovementPlan] = useState(false);

  // Show ImprovementPlanPopup for new users or if not dismissed
  useEffect(() => {
    const checkImprovementPlan = async () => {
      try {
        const hasShown = await AsyncStorage.getItem("analyticsImprovementPopupShown");
        if (hasShown !== "true") {
          // Longer delay to ensure everything is loaded
          setTimeout(() => {
            setShowImprovementPlan(true);
          }, 2000);
        }
      } catch (error) {
        console.log("Error checking improvement plan status:", error);
      }
    };
    checkImprovementPlan();
  }, []);

  // Also check on focus if it hasn't been shown yet
  useFocusEffect(
    useCallback(() => {
      if (!showImprovementPlan) {
        AsyncStorage.getItem("analyticsImprovementPopupShown").then(val => {
          if (val !== "true") {
            setShowImprovementPlan(true);
          }
        });
      }
    }, [showImprovementPlan])
  );

  useEffect(() => {
    if (route?.params?.tab) {
      setActiveTab(route.params.tab);
      // clear params so it doesn't stick
      navigation.setParams({ tab: undefined });
    }
  }, [route?.params?.tab]);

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

          <BannerCarousel />
        </View>

        {/* Index 1: Sticky Tabs */}
        <View style={styles.stickyTabs}>
          <View style={styles.tabContainer}>
            {["test", "practice", "study"].map((tab) => (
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

      <ImprovementPlanPopup
        visible={showImprovementPlan}
        onClose={() => setShowImprovementPlan(false)}
      />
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
