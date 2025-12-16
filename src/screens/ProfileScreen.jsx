import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView } from 'react-native';
import { COLORS, FONTS, SPACING, SHADOWS, LAYOUT } from '../constants/theme';
import { useSubscription } from '../contexts/SubscriptionContext';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';

export default function ProfileScreen() {
  const { subscriptionStatus, trialEndsAt } = useSubscription();
  const navigation = useNavigation();

  const getTimeRemaining = () => {
    if ((subscriptionStatus !== 'TRIAL' && subscriptionStatus !== 'TRIALED') || !trialEndsAt) return null;

    const now = new Date();
    const end = new Date(trialEndsAt);
    const diff = end - now;

    if (diff <= 0) return "Expired";

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    return `${days} Days ${hours} Hours`;
  };

  const timeRemaining = getTimeRemaining();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.headerTitle}>My Profile</Text>

        {/* Subscription Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Subscription Status</Text>
          <View style={[styles.statusBadge,
          subscriptionStatus === 'PREMIUM' ? styles.badgePremium :
            (subscriptionStatus === 'TRIAL' || subscriptionStatus === 'TRIALED') ? styles.badgeTrial : styles.badgeFree
          ]}>
            <Text style={styles.statusText}>
              {subscriptionStatus === 'PREMIUM' ? 'Premium Plan' :
                (subscriptionStatus === 'TRIAL' || subscriptionStatus === 'TRIALED') ? 'Free Trial' : 'Registered User'}
            </Text>
          </View>

          {(subscriptionStatus === 'TRIAL' || subscriptionStatus === 'TRIALED') && timeRemaining && (
            <View style={styles.trialInfo}>
              <Icon name="time-outline" size={20} color={COLORS.warning} />
              <Text style={styles.trialText}>{timeRemaining} Remaining</Text>
            </View>
          )}

          {subscriptionStatus !== 'PREMIUM' && (
            <TouchableOpacity
              style={styles.upgradeBtn}
              onPress={() => navigation.navigate('Subscription')}
            >
              <Text style={styles.upgradeBtnText}>Upgrade to Premium</Text>
            </TouchableOpacity>
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.md,
  },
  headerTitle: {
    fontSize: FONTS.sizes.xl,
    fontWeight: FONTS.weights.bold,
    color: COLORS.text.primary,
    marginBottom: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: LAYOUT.borderRadius.md,
    padding: SPACING.md,
    ...SHADOWS.md,
    marginBottom: SPACING.md,
  },
  cardTitle: {
    fontSize: FONTS.sizes.lg,
    fontWeight: FONTS.weights.semibold,
    color: COLORS.text.primary,
    marginBottom: SPACING.sm,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: LAYOUT.borderRadius.sm,
    marginBottom: SPACING.sm,
  },
  badgePremium: { backgroundColor: COLORS.success + '20' }, // 20% opacity
  badgeTrial: { backgroundColor: COLORS.warning + '20' },
  badgeFree: { backgroundColor: COLORS.text.secondary + '20' },
  statusText: {
    fontSize: FONTS.sizes.md,
    fontWeight: FONTS.weights.medium,
    color: COLORS.text.primary,
  },
  trialInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
  },
  trialText: {
    marginLeft: SPACING.xs,
    color: COLORS.warning,
    fontWeight: FONTS.weights.medium,
  },
  upgradeBtn: {
    backgroundColor: COLORS.primary,
    padding: SPACING.sm,
    borderRadius: LAYOUT.borderRadius.md,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  upgradeBtnText: {
    color: COLORS.text.light,
    fontWeight: FONTS.weights.semibold,
  },
});