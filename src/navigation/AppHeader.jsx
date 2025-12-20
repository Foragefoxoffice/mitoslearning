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
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { COLORS, FONTS, SPACING, LAYOUT } from "../constants/theme";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getMe } from "../utils/api";
import BannerCarousel from "../components/BannerCarousel";
import { useNotifications } from "../contexts/NotificationContext";
import { useSubscription, NEET_PLANS } from "../contexts/SubscriptionContext";
import { useNavigation } from "@react-navigation/native";

// 👇 API base URL
const API_URL = "https://mitoslearning.in";

export default function AppHeader({ onNotificationPress }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const { unreadCount } = useNotifications();
  const navigation = useNavigation();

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
  }, []);

  // 🧩 Determine which avatar to show
  const profileUri =
    user?.profileImage || user?.profile
      ? user.profileImage?.startsWith("http")
        ? user.profileImage
        : `${API_URL}${user.profileImage || user.profile}`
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

  const {
    subscriptionStatus,
    premiumExpiry,
    isPremium,
    isTrialActive,
    isTrialExpired,
    getDaysRemaining,
  } = useSubscription();

  const isInTrial = isTrialActive;  // Use helper from context
  // Strictly hide upgrade button if user is Premium
  const showUpgradeButton = subscriptionStatus !== 'PREMIUM';

  return (
    <View style={styles.wrapper}>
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

        {/* Right: Upgrade Button (if trial) + Notification Bell */}
        <View style={styles.rightSection}>
          {showUpgradeButton && (
            <TouchableOpacity
              onPress={() => setShowPlanModal(true)}
              style={styles.upgradeButton}
            >
              <Icon name="star" size={16} color="#FFD700" />
              <Text style={styles.upgradeText}>Upgrade Premium</Text>
            </TouchableOpacity>
          )}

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

      {/* Premium Plan Selection Modal */}
      <Modal
        visible={showPlanModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPlanModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choose Your NEET Plan</Text>
              <TouchableOpacity onPress={() => setShowPlanModal(false)}>
                <Icon name="close-circle" size={28} color="#666" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Upgrade now and get full access beyond your trial
            </Text>

            {Object.values(NEET_PLANS).map((plan) => (
              <TouchableOpacity
                key={plan.id}
                style={[
                  styles.planCard,
                  plan.id === 'neet_2027_plan' && styles.popularPlan
                ]}
                onPress={() => handlePlanSelect(plan)}
              >
                {plan.id === 'neet_2027_plan' && (
                  <View style={styles.popularBadge}>
                    <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
                  </View>
                )}
                <View style={styles.planInfo}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.planDescription}>{plan.description}</Text>
                </View>
                <View style={styles.planPricing}>
                  <View>
                    <Text style={styles.planPrice}>₹{plan.price.toLocaleString('en-IN')}</Text>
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
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: SPACING.sm,
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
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
    fontWeight: FONTS.weights.bold,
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
    fontWeight: FONTS.weights.bold,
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
    backgroundColor: "#667eea", // Maybe use COLORS.info or primary
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: LAYOUT.borderRadius.xl,
    gap: 4,
  },
  upgradeText: {
    color: COLORS.text.light,
    fontSize: 13,
    fontWeight: FONTS.weights.bold,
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
    fontWeight: FONTS.weights.bold,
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
    fontWeight: FONTS.weights.bold,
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
    fontWeight: FONTS.weights.bold,
    color: COLORS.text.light,
  },
  planInfo: {
    flex: 1,
  },
  planName: {
    fontSize: FONTS.sizes.md,
    fontWeight: FONTS.weights.bold,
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
    fontWeight: '600',
    marginBottom: -2,
    textAlign: 'right',
  },
  planPrice: {
    fontSize: FONTS.sizes.lg,
    fontWeight: FONTS.weights.bold,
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
    fontWeight: FONTS.weights.semibold,
  },
});
