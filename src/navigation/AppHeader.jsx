// src/components/AppHeader.js
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/Ionicons";
import FontAwesome5 from "react-native-vector-icons/FontAwesome5";
import { COLORS, FONTS, SPACING, LAYOUT } from "../constants/theme";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getMe, startFreeTrial, getAppSettings } from "../utils/api";
import BannerCarousel from "../components/BannerCarousel";
import { useNotifications } from "../contexts/NotificationContext";
import { useSubscription } from "../contexts/SubscriptionContext";
import { useNavigation } from "@react-navigation/native";
import PremiumModal from "../components/PremiumModal";
import { IMAGE_BASE_URL } from "../config";

// ✅ PROFILE IMAGE HELPER
function getImageUrl(profileImage) {
  if (!profileImage) return null;
  if (profileImage.startsWith("http")) return profileImage;
  return `${IMAGE_BASE_URL}${profileImage.startsWith("/") ? "" : "/"}${profileImage}`;
}

export default function AppHeader({ onNotificationPress }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [startingTrial, setStartingTrial] = useState(false);
  const [telegramLink, setTelegramLink] = useState('https://t.me/mitoslearning');
  const { unreadCount } = useNotifications();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets(); // ✅ Get safe area insets for status bar

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = await AsyncStorage.getItem("token");
        if (!token) {
          setLoading(false);
          return;
        }

        const response = await getMe();
        console.log("User response:", response);
        const userData = response?.data;
        setUser(userData || {});
      } catch (err) {
        console.log("Error fetching user:", err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
    getAppSettings().then((s) => {
      if (s?.telegram_link) setTelegramLink(s.telegram_link);
    }).catch(() => {});
  }, []);

  // 🧩 Determine which avatar to show
  const profileUri =
    user?.profileImage || user?.profile
      ? user.profileImage?.startsWith("http")
        ? user.profileImage
        : `${IMAGE_BASE_URL}${user.profileImage || user.profile}`
      : null;

  const displayName =
    user?.name || (user?.email ? user.email.split("@")[0] : "User");

  const handleNotificationPress = () => {
    if (onNotificationPress) {
      onNotificationPress();
    } else {
      navigation.navigate('Notifications');
    }
  };

  const handlePlanSelect = (plan) => {
    setShowPlanModal(false);
    navigation.navigate('Subscription', { selectedPlan: plan });
  };

  const handleStartTrial = async () => {
    try {
      setStartingTrial(true);
      await startFreeTrial();
      await checkStatus();
      Alert.alert('Success', '🎉 Your 10-day free trial has been activated!');
      setShowPlanModal(false);
    } catch (e) {
      Alert.alert('Trial Activation Failed', e.response?.data?.message || e.message);
    } finally {
      setStartingTrial(false);
    }
  };

  const {
    subscriptionStatus,
    premiumExpiry,
    isPremium,
    isTrialActive,
    isTrialExpired,
    getDaysRemaining,
    hasUsedTrial,
    checkStatus,
    plans,
  } = useSubscription();

  const suspendedYear = subscriptionStatus === 'SUSPENDED' && premiumExpiry
    ? new Date(premiumExpiry).getFullYear().toString()
    : null;
  const availablePlans = suspendedYear
    ? plans?.filter(plan => plan.year !== suspendedYear) || []
    : plans || [];

  const isInTrial = isTrialActive;  // Use helper from context
  // Strictly hide upgrade button if user is Premium
  const showUpgradeButton = subscriptionStatus !== 'PREMIUM';

  // Show trial option only for REGISTERED users who haven't used trial
  const showTrialOption = subscriptionStatus === 'REGISTERED' && !hasUsedTrial;

  // Handle upgrade button click - show appropriate modal
  const handleUpgradeClick = () => {
    if (isInTrial || isTrialExpired) {
      navigation.navigate('Subscription');
      return;
    }

    if (showTrialOption) {
      // For registered users who haven't used trial, show PremiumModal (trial promotion)
      setShowPremiumModal(true);
    } else {
      // For users who have used trial, show plan selection modal
      setShowPlanModal(true);
    }
  };

  return (
    <View style={[styles.wrapper, { paddingTop: insets.top }]}>
      {/* Header section */}
      <View style={styles.container}>
        {/* Left: Avatar + Greeting */}
        <View style={styles.leftSection}>
          <TouchableOpacity onPress={() => navigation.navigate('UserSettings')} style={styles.avatarContainer}>
            {loading ? (
              <ActivityIndicator color="#2563eb" />
            ) : (
              <Image
                source={
                  profileUri
                    ? { uri: profileUri }
                    : require("../assets/image/avatar.png") // 👈 fallback avatar
                }
                style={styles.avatar}
              />
            )}
          </TouchableOpacity>

          <View style={styles.userInfo}>
            {loading ? (
              <ActivityIndicator size="small" color="#2563eb" />
            ) : (
              <>
                <Text style={styles.userName} numberOfLines={1} ellipsizeMode="tail">
                  {displayName}
                </Text>
                {/* Status Badge */}
                {(isInTrial || isTrialExpired || isPremium) && (
                  <View style={[
                    styles.statusBadge,
                    isInTrial ? styles.trialBadge : isTrialExpired ? styles.expiredBadge : styles.premiumBadge
                  ]}>
                    <Icon
                      name={isInTrial ? "time-outline" : isTrialExpired ? "close-circle" : "star"}
                      size={10}
                      color={isInTrial ? "#10B981" : isTrialExpired ? "#EF4444" : "#FFD700"}
                    />
                    <Text style={[
                      styles.statusText,
                      isInTrial ? styles.trialText : isTrialExpired ? styles.expiredText : styles.premiumText
                    ]}>
                      {isInTrial ? "Free Trial" : isTrialExpired ? "Trial Expired" : "Premium"}
                    </Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>

        {/* Right: Telegram + Upgrade Button + Notification Bell */}
        <View style={styles.rightSection}>
          {/* Telegram button */}
          <TouchableOpacity
            style={styles.telegramBtn}
            onPress={() => Linking.openURL(telegramLink)}
            activeOpacity={0.8}
          >
            <FontAwesome5 name="telegram-plane" size={20} color="#fff" />
          </TouchableOpacity>

          {/* Small upgrade button */}
          {showUpgradeButton && (
            <TouchableOpacity
              onPress={handleUpgradeClick}
              style={[
                styles.upgradeButtonSmall,
                showTrialOption && styles.trialUpgradeButtonSmall,
              ]}
            >
              <Icon
                name={showTrialOption ? "gift" : "star"}
                size={13}
                color={showTrialOption ? "#fff" : "#FFD700"}
              />
              <Text style={styles.upgradeTextSmall}>
                {showTrialOption ? "Free Access" : "Upgrade"}
              </Text>
            </TouchableOpacity>
          )}
{/* 
          <TouchableOpacity
            onPress={() => navigation.navigate('FavoriteQuestions')}
            style={styles.bellContainer}
          >
            <Icon name="heart-outline" size={24} color="#000" />
          </TouchableOpacity> */}

          <TouchableOpacity
            onPress={handleNotificationPress}
            style={styles.bellContainer}
          >
            <Icon name="notifications-outline" size={24} color="#000" />
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* PremiumModal - For trial promotion (registered users who haven't used trial) */}
      <PremiumModal
        visible={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
      />

      {/* Premium Plan Selection Modal - For users who have used trial */}
      <Modal
        visible={showPlanModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPlanModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choose Your Plan</Text>
              <TouchableOpacity onPress={() => setShowPlanModal(false)}>
                <Icon name="close-circle" size={28} color="#666" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>One-time payment • No auto-renewal</Text>

            {availablePlans.map((plan) => (
              <TouchableOpacity
                key={plan.id}
                style={[
                  styles.planCard,
                  plan.popular && styles.popularPlan
                ]}
                onPress={() => handlePlanSelect(plan)}
              >
                {plan.popular && (
                  <View style={styles.popularBadge}>
                    <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
                  </View>
                )}
                <View style={styles.planInfo}>
                  <Text style={styles.planName}>{plan.title}</Text>
                  <Text style={styles.planDescription}>{plan.subtitle}</Text>
                </View>
                <View style={styles.planPricing}>
                  <View>
                    <Text style={styles.planPrice}>₹{plan.finalPrice.toLocaleString('en-IN')}</Text>
                    {plan.originalPrice && (
                      <Text style={styles.originalPrice}>₹{plan.originalPrice.toLocaleString('en-IN')}</Text>
                    )}
                  </View>
                  <Icon name="chevron-forward" size={20} color="#667eea" />
                </View>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowPlanModal(false)}
            >
              <Text style={styles.modalCloseText}>Maybe Later</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal >
    </View >
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: COLORS.background,
    padding: SPACING.md,
    paddingBottom: 0,
  },
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingTop: SPACING.sm,
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "flex-start",
    flex: 1,
    marginRight: SPACING.sm,
  },
  userInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  rightSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    paddingTop: 2,
  },
  avatarContainer: {
    width: 40,
    height: 40,
    backgroundColor: "#FCE9D6", // Keep this or add to theme if needed
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    marginRight: SPACING.md,
    overflow: "hidden",
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 25,
    resizeMode: "cover",
  },
  greeting: {
    fontSize: FONTS.sizes.sm,
    color: COLORS.text.secondary,
  },
  userName: {
    fontSize: FONTS.sizes.lg,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text.primary,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: LAYOUT.borderRadius.md,
    marginTop: 4,
    gap: 4,
  },
  trialBadge: {
    backgroundColor: "#D1FAE5",
    width: 80,
  },
  premiumBadge: {
    backgroundColor: "#FEF3C7",
    width: 80,
  },
  expiredBadge: {
    backgroundColor: "#FEE2E2",
    width: 95,
  },
  statusText: {
    fontSize: 10,
    fontFamily: 'Poppins-Bold',
  },
  trialText: {
    color: "#065F46",
  },
  premiumText: {
    color: "#92400E",
  },
  expiredText: {
    color: "#991B1B",
  },
  upgradeButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#667eea",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: LAYOUT.borderRadius.xl,
    gap: 4,
  },
  trialUpgradeButton: {
    backgroundColor: "#10B981",
  },
  upgradeText: {
    color: COLORS.text.light,
    fontSize: 13,
    fontFamily: 'Poppins-Bold',
  },
  trialUpgradeText: {
    color: COLORS.text.light,
  },
  telegramBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#229ED9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeButtonSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#667eea',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: LAYOUT.borderRadius.xl,
    gap: 4,
  },
  trialUpgradeButtonSmall: {
    backgroundColor: '#10B981',
  },
  upgradeTextSmall: {
    color: '#fff',
    fontSize: 11,
    fontFamily: 'Poppins-Bold',
  },
  bellContainer: {
    width: 45,
    height: 45,
    borderRadius: LAYOUT.borderRadius.md,
    backgroundColor: "#F2F8FF", // Slightly different from background?
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: 8,
    right: 8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.error,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: {
    color: COLORS.text.light,
    fontSize: 10,
    fontFamily: 'Poppins-Bold',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: SPACING.lg,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: LAYOUT.borderRadius.lg,
    padding: SPACING.lg,
    width: "100%",
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text.primary,
  },
  modalSubtitle: {
    fontSize: FONTS.sizes.sm,
    color: COLORS.text.secondary,
    marginBottom: SPACING.lg,
  },
  planCard: {
    backgroundColor: "#f8f9fa",
    borderRadius: LAYOUT.borderRadius.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: COLORS.border,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    position: "relative",
  },
  popularPlan: {
    borderColor: COLORS.secondary,
    backgroundColor: "#f0fdf4",
  },
  trialPlanCard: {
    borderColor: "#10B981",
    backgroundColor: "#ECFDF5",
  },
  trialBadgeCard: {
    position: "absolute",
    top: -8,
    right: 12,
    backgroundColor: "#10B981",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  trialBadgeCardText: {
    fontSize: 10,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text.light,
  },
  trialPriceText: {
    fontSize: FONTS.sizes.lg,
    fontFamily: 'Poppins-Bold',
    color: "#10B981",
  },
  popularBadge: {
    position: "absolute",
    top: -8,
    right: 12,
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  popularBadgeText: {
    fontSize: 10,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text.light,
  },
  planInfo: {
    flex: 1,
  },
  planName: {
    fontSize: FONTS.sizes.md,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text.primary,
    marginBottom: 4,
  },
  planDescription: {
    fontSize: 12,
    color: COLORS.text.secondary,
  },
  planPricing: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  originalPrice: {
    fontSize: 12,
    color: '#EF4444',
    textDecorationLine: 'line-through',
    fontFamily: 'Poppins-SemiBold',
    marginBottom: -2,
    textAlign: 'right',
  },
  planPrice: {
    fontSize: FONTS.sizes.lg,
    fontFamily: 'Poppins-Bold',
    color: "#667eea",
  },
  modalCloseButton: {
    marginTop: SPACING.sm,
    paddingVertical: SPACING.md,
    alignItems: "center",
  },
  modalCloseText: {
    fontSize: FONTS.sizes.sm,
    color: COLORS.text.secondary,
    fontFamily: 'Poppins-SemiBold',
  },
});
