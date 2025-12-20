import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    BackHandler,
    Linking,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSubscription, NEET_PLANS } from '../contexts/SubscriptionContext';
import { usePayment } from '../contexts/PaymentContext';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';

const SubscriptionScreen = ({ navigation, route }) => {
    const {
        subscriptionStatus,
        isPremium,
        premiumExpiry,
        trialEndsAt,
        currentPlan,
        isLoading: isSubLoading,
        activateTrial,
        checkStatus,
        getDaysRemaining,
        hasUsedTrial,
    } = useSubscription();

    const {
        purchaseProduct,
        restorePurchases,
    } = usePayment();

    const [selectedPlan, setSelectedPlan] = useState(null);
    const [purchasing, setPurchasing] = useState(false);
    const [acceptedPolicies, setAcceptedPolicies] = useState(false);

    useEffect(() => {
        checkStatus();
        if (route.params?.selectedPlan) {
            setSelectedPlan(route.params.selectedPlan);
        }
    }, [route.params?.selectedPlan]);

    // Prevent back navigation if subscription is expired
    useFocusEffect(
        React.useCallback(() => {
            const onBackPress = () => {
                if (subscriptionStatus === 'REGISTERED' && !trialEndsAt) {
                    return false; // Allow back for new users
                }
                return false;
            };

            const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
            return () => subscription.remove();
        }, [subscriptionStatus, trialEndsAt])
    );

    const handleStartTrial = async () => {
        if (!acceptedPolicies) {
            Alert.alert('Accept Policies', 'Please accept our Terms of Service and Privacy Policy to continue.');
            return;
        }
        try {
            setPurchasing(true);
            await activateTrial();
            Alert.alert(
                '🎉 Trial Activated!',
                'Your 10-day free trial has started. Enjoy premium access!',
                [{ text: 'Start Learning', onPress: () => navigation.navigate('MainApp') }]
            );
        } catch (error) {
            Alert.alert('Error', error.response?.data?.message || 'Failed to start trial. Please try again.');
        } finally {
            setPurchasing(false);
        }
    };

    const handlePurchase = async () => {
        if (!selectedPlan) {
            Alert.alert('Select a Plan', 'Please select a subscription plan to continue');
            return;
        }



        if (!acceptedPolicies) {
            Alert.alert('Accept Policies', 'Please accept our Terms of Service and Privacy Policy to continue.');
            return;
        }

        try {
            setPurchasing(true);
            setPurchasing(true);
            const productId = selectedPlan.id;
            await purchaseProduct(productId);
            await checkStatus();

            Alert.alert(
                '✅ Purchase Successful!',
                `You now have premium access until ${selectedPlan.expiryDate.toLocaleDateString('en-IN')}`,
                [{ text: 'Start Learning', onPress: () => navigation.navigate('MainApp') }]
            );
        } catch (error) {
            console.error('Purchase error:', error);
            Alert.alert('Purchase Failed', error.message);
        } finally {
            setPurchasing(false);
        }
    };

    const handleRestore = async () => {
        try {
            setPurchasing(true);
            const restored = await restorePurchases();
            await checkStatus();

            if (restored) {
                Alert.alert('Success', 'Your purchases have been restored.');
            } else {
                Alert.alert('No Purchases Found', 'No previous purchases were found for this account.');
            }
        } catch (error) {
            Alert.alert('Error', 'Failed to restore purchases.');
        } finally {
            setPurchasing(false);
        }
    };

    const premiumFeatures = [
        { icon: 'book', text: '36,000+ NCERT Line by Line Based Questions', message: 'Master every concept — no gaps.', color: '#3B82F6' },
        { icon: 'analytics', text: 'Personalised Weak Area Analytics', message: 'Instant insights to improve faster.', color: '#8B5CF6' },
        { icon: 'extension-puzzle', text: 'Unlimited Custom & Full Tests', message: 'Practice what you want, anytime.', color: '#10B981' },
        { icon: 'rocket', text: 'Mark Booster', message: 'Turn weak areas into strengths.', color: '#F59E0B' },
        { icon: 'help-circle', text: '10+ Question Types', message: 'Be ready for every NEET twist.', color: '#EF4444' },
        { icon: 'calendar', text: '34+ Years NEET PYQs', message: 'Learn patterns. Score smarter.', color: '#6366F1' },
        { icon: 'search', text: '100+ A & R Questions per Chapter', message: 'Sharpen logic & reasoning skills.', color: '#EC4899' },
        { icon: 'document-text', text: 'HD Study Notes', message: 'Fast and clear revision support.', color: '#14B8A6' },
        { icon: 'locate', text: 'NEET Score Predictor', message: 'Track your rank potential.', color: '#F97316' },
        { icon: 'trophy', text: 'Leaderboard Rankings', message: 'See where you stand nationwide.', color: '#EAB308' },
        { icon: 'gift', text: 'Bonus: Free Downloadable NEET DPPs, NCERT Exemplar:', message: 'Solve examples and questions.', color: '#A855F7' },
    ];

    const formatDate = (date) => {
        if (!date) return '';
        return date.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    const getTimeRemaining = () => {
        if (subscriptionStatus !== 'TRIALED' || !trialEndsAt) return null;

        const now = new Date();
        const end = new Date(trialEndsAt);
        const diff = end - now;

        if (diff <= 0) return "Expired";

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

        return `${days} Days ${hours} Hours`;
    };

    // Show premium status if user is already premium or in trial
    if (subscriptionStatus === 'PREMIUM' || subscriptionStatus === 'TRIALED' || subscriptionStatus === 'TRIAL') {
        const daysLeft = getDaysRemaining();
        const expiryDate = subscriptionStatus === 'TRIALED' ? trialEndsAt : premiumExpiry;
        const trialTimeLeft = getTimeRemaining();

        return (
            <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
                <LinearGradient
                    colors={subscriptionStatus === 'TRIAL' ? ['#10B981', '#059669'] : subscriptionStatus === 'TRIALED' ? ['#EF4444', '#DC2626'] : ['#667eea', '#764ba2']}
                    style={styles.premiumBanner}
                >
                    <Icon name={subscriptionStatus === 'TRIAL' ? "time" : subscriptionStatus === 'TRIALED' ? "close-circle" : "checkmark-circle"} size={60} color="#fff" />
                    <Text style={styles.premiumTitle}>
                        {subscriptionStatus === 'TRIAL' ? '⏳ Trial Active' : subscriptionStatus === 'TRIALED' ? '❌ Trial Expired' : '🎉 You\'re Premium!'}
                    </Text>
                    <Text style={styles.premiumSubtitle}>
                        {subscriptionStatus === 'TRIAL' ? `${trialTimeLeft} remaining` : subscriptionStatus === 'TRIALED' ? 'Upgrade to continue learning' : `${daysLeft} days remaining`}
                    </Text>
                    <Text style={styles.expiryText}>
                        {subscriptionStatus === 'TRIAL' ? 'Trial' : subscriptionStatus === 'TRIALED' ? 'Trial expired on' : 'Premium'} {subscriptionStatus === 'TRIALED' ? formatDate(expiryDate) : `until ${formatDate(expiryDate)}`}
                    </Text>
                    {currentPlan && (
                        <View style={styles.currentPlanBadge}>
                            <Text style={styles.currentPlanText}>{currentPlan.name}</Text>
                        </View>
                    )}
                </LinearGradient>

                <View style={styles.content}>
                    <Text style={styles.sectionTitle}>
                        {subscriptionStatus === 'TRIAL' ? 'Your Trial Features' : subscriptionStatus === 'TRIALED' ? 'Premium Features (Locked)' : 'Your Premium Features'}
                    </Text>
                    {premiumFeatures.map((feature, index) => (
                        <View key={index} style={styles.featureItem}>
                            <View style={[styles.featureIconContainer, { backgroundColor: feature.color + '20' }]}>
                                <Icon name={feature.icon} size={20} color={feature.color} />
                            </View>
                            <View style={styles.featureTextContainer}>
                                <Text style={styles.featureText}>{feature.text}</Text>
                                <Text style={styles.featureSubText}>{feature.message}</Text>
                            </View>
                        </View>
                    ))}

                    {/* ✅ SHOW PLANS FOR TRIAL USERS ONLY (Hide if strictly Premium) */}
                    {(subscriptionStatus === 'TRIALED' || subscriptionStatus === 'TRIAL') && subscriptionStatus !== 'PREMIUM' && (
                        <View style={styles.plansSection}>
                            <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Upgrade to Premium</Text>
                            <Text style={styles.plansSectionSubtitle}>Get full access beyond your trial period</Text>

                            {Object.values(NEET_PLANS).map((plan) => (
                                <TouchableOpacity
                                    key={plan.id}
                                    style={[
                                        styles.planCard,
                                        selectedPlan?.id === plan.id && styles.planCardSelected,
                                        plan.id === 'neet_2027_plan' && styles.popularPlanCard,
                                    ]}
                                    onPress={() => setSelectedPlan(plan)}
                                >
                                    {plan.id === 'neet_2027_plan' && (
                                        <View style={styles.popularBadge}>
                                            <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
                                        </View>
                                    )}
                                    <View style={styles.planHeader}>
                                        <View>
                                            <Text style={styles.planName}>{plan.name}</Text>
                                            <Text style={styles.planDescription}>{plan.description}</Text>
                                        </View>
                                        {selectedPlan?.id === plan.id && (
                                            <View style={styles.selectedBadge}>
                                                <Icon name="checkmark-circle" size={24} color="#667eea" />
                                            </View>
                                        )}
                                    </View>
                                    <View style={styles.planPriceContainer}>
                                        <View>
                                            <Text style={styles.planPrice}>₹{plan.price.toLocaleString('en-IN')}</Text>
                                            {plan.originalPrice && (
                                                <Text style={styles.originalPrice}>₹{plan.originalPrice.toLocaleString('en-IN')}</Text>
                                            )}
                                        </View>
                                        <Icon name="chevron-forward" size={24} color="#667eea" />
                                    </View>
                                </TouchableOpacity>
                            ))}

                            {/* Purchase Button */}
                            <TouchableOpacity
                                style={[
                                    styles.purchaseButton,
                                    (!selectedPlan || purchasing) && styles.purchaseButtonDisabled,
                                ]}
                                onPress={handlePurchase}
                                disabled={!selectedPlan || purchasing}
                            >
                                <LinearGradient
                                    colors={selectedPlan && !purchasing ? ['#667eea', '#764ba2'] : ['#ccc', '#999']}
                                    style={styles.purchaseButtonGradient}
                                >
                                    {purchasing ? (
                                        <ActivityIndicator color="#fff" />
                                    ) : (
                                        <Text style={styles.purchaseButtonText}>
                                            {selectedPlan ? 'Buy Premium Now' : 'Select a Plan'}
                                        </Text>
                                    )}
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    )}

                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => navigation.navigate('MainApp')}
                    >
                        <Text style={styles.backButtonText}>Go to Dashboard</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        );
    }

    return (
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            <LinearGradient
                colors={['#667eea', '#764ba2']}
                style={styles.header}
            >
                <Text style={styles.headerTitle}>Upgrade to Premium</Text>
                <Text style={styles.headerSubtitle}>
                    Unlock all features and ace your NEET preparation
                </Text>
            </LinearGradient>

            <View style={styles.content}>
                {/* Trial Button */}
                {subscriptionStatus === 'REGISTERED' && !trialEndsAt && (
                    <>
                        <TouchableOpacity
                            style={styles.policyContainer}
                            onPress={() => setAcceptedPolicies(!acceptedPolicies)}
                            activeOpacity={0.7}
                        >
                            <View style={[styles.checkbox, acceptedPolicies && styles.checkboxChecked]}>
                                {acceptedPolicies && <Icon name="checkmark" size={16} color="#fff" />}
                            </View>
                            <Text style={styles.policyText}>
                                I accept the{' '}
                                <Text
                                    style={styles.policyLink}
                                    onPress={(e) => {
                                        e.stopPropagation();
                                        Linking.openURL('https://mitoslearning.in/terms');
                                    }}
                                >
                                    Terms of Service
                                </Text>
                                {' '}and{' '}
                                <Text
                                    style={styles.policyLink}
                                    onPress={(e) => {
                                        e.stopPropagation();
                                        Linking.openURL('https://mitoslearning.in/privacy');
                                    }}
                                >
                                    Privacy Policy
                                </Text>
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.trialButton}
                            onPress={handleStartTrial}
                            disabled={purchasing}
                        >
                            <LinearGradient
                                colors={['#10B981', '#059669']}
                                style={styles.trialButtonGradient}
                            >
                                {purchasing ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <View>
                                        <Text style={styles.trialButtonTitle}>🎁 Start 10-Day Free Trial</Text>
                                        <Text style={styles.trialButtonSubtitle}>No payment required • Cancel anytime</Text>
                                    </View>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>
                    </>
                )}

                {/* Features Section */}
                <View style={styles.featuresSection}>
                    <Text style={styles.sectionTitle}>What You'll Get</Text>
                    {premiumFeatures.map((feature, index) => (
                        <View key={index} style={styles.featureItem}>
                            <View style={[styles.featureIconContainer, { backgroundColor: feature.color + '20' }]}>
                                <Icon name={feature.icon} size={20} color={feature.color} />
                            </View>
                            <View style={styles.featureTextContainer}>
                                <Text style={styles.featureText}>{feature.text}</Text>
                                <Text style={styles.featureSubText}>{feature.message}</Text>
                            </View>
                        </View>
                    ))}
                </View>

                {/* Plans Section */}
                <View style={styles.plansSection}>
                    <Text style={styles.sectionTitle}>Choose Your NEET Plan</Text>
                    <Text style={styles.plansSectionSubtitle}>Fixed expiry dates • No auto-renewal hassle</Text>

                    {Object.values(NEET_PLANS).map((plan) => (
                        <TouchableOpacity
                            key={plan.id}
                            style={[
                                styles.planCard,
                                selectedPlan?.id === plan.id && styles.planCardSelected,
                                plan.id === 'neet_2027_plan' && styles.popularPlanCard,
                            ]}
                            onPress={() => setSelectedPlan(plan)}
                        >
                            {plan.id === 'neet_2027_plan' && (
                                <View style={styles.popularBadge}>
                                    <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
                                </View>
                            )}
                            <View style={styles.planHeader}>
                                <View>
                                    <Text style={styles.planName}>{plan.name}</Text>
                                    <Text style={styles.planDescription}>{plan.description}</Text>
                                </View>
                                {selectedPlan?.id === plan.id && (
                                    <View style={styles.selectedBadge}>
                                        <Icon name="checkmark-circle" size={24} color="#667eea" />
                                    </View>
                                )}
                            </View>
                            <View style={styles.planPriceContainer}>
                                <View>
                                    <Text style={styles.planPrice}>₹{plan.price.toLocaleString('en-IN')}</Text>
                                    {plan.originalPrice && (
                                        <Text style={styles.originalPrice}>₹{plan.originalPrice.toLocaleString('en-IN')}</Text>
                                    )}

                                </View>
                                <Icon name="chevron-forward" size={24} color="#667eea" />
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Policy Acceptance */}
                <TouchableOpacity
                    style={styles.policyContainer}
                    onPress={() => setAcceptedPolicies(!acceptedPolicies)}
                    activeOpacity={0.7}
                >
                    <View style={[styles.checkbox, acceptedPolicies && styles.checkboxChecked]}>
                        {acceptedPolicies && <Icon name="checkmark" size={16} color="#fff" />}
                    </View>
                    <Text style={styles.policyText}>
                        I accept the{' '}
                        <Text
                            style={styles.policyLink}
                            onPress={(e) => {
                                e.stopPropagation();
                                Linking.openURL('https://mitoslearning.com/playstore-terms');
                            }}
                        >
                            Terms of Service
                        </Text>
                        {' '}and{' '}
                        <Text
                            style={styles.policyLink}
                            onPress={(e) => {
                                e.stopPropagation();
                                Linking.openURL('https://mitoslearning.com/playstore-privacy');
                            }}
                        >
                            Privacy Policy
                        </Text>
                    </Text>
                </TouchableOpacity>

                {/* Purchase Button */}
                <TouchableOpacity
                    style={[
                        styles.purchaseButton,
                        (!selectedPlan || purchasing) && styles.purchaseButtonDisabled,
                    ]}
                    onPress={handlePurchase}
                    disabled={!selectedPlan || purchasing}
                >
                    <LinearGradient
                        colors={selectedPlan && !purchasing ? ['#667eea', '#764ba2'] : ['#ccc', '#999']}
                        style={styles.purchaseButtonGradient}
                    >
                        {purchasing ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={styles.purchaseButtonText}>
                                {selectedPlan ? 'Continue to Payment' : 'Select a Plan'}
                            </Text>
                        )}
                    </LinearGradient>
                </TouchableOpacity>

                {/* Restore Purchases */}
                {/* <TouchableOpacity
                    style={styles.restoreButton}
                    onPress={handleRestore}
                    disabled={purchasing}
                >
                    <Text style={styles.restoreButtonText}>Restore Purchases</Text>
                </TouchableOpacity> */}
            </View>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    header: {
        padding: 30,
        paddingTop: 60,
        paddingBottom: 40,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
    },
    headerTitle: {
        fontSize: 32,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 10,
    },
    headerSubtitle: {
        fontSize: 16,
        color: '#fff',
        opacity: 0.9,
    },
    content: {
        padding: 20,
    },
    trialButton: {
        marginBottom: 30,
        borderRadius: 16,
        overflow: 'hidden',
        elevation: 4,
        shadowColor: '#10B981',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
    },
    trialButtonGradient: {
        paddingVertical: 20,
        alignItems: 'center',
    },
    trialButtonTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#fff',
        textAlign: 'center',
        marginBottom: 4,
    },
    trialButtonSubtitle: {
        fontSize: 14,
        color: '#fff',
        opacity: 0.9,
        textAlign: 'center',
    },
    featuresSection: {
        marginBottom: 30,
    },
    sectionTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1a1a1a',
        marginBottom: 20,
    },
    plansSectionSubtitle: {
        fontSize: 14,
        color: '#666',
        marginBottom: 15,
        marginTop: -10,
    },
    featureItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
    },
    featureIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    featureTextContainer: {
        flex: 1,
    },
    featureText: {
        fontSize: 18,
        color: '#0e0e0eff',
        fontWeight: 'bold',
        flex: 1,
    },
    featureSubText: {
        fontSize: 16,
        color: '#666',
        flex: 1,
    },
    plansSection: {
        marginBottom: 30,
    },
    planCard: {
        backgroundColor: '#fff',
        borderRadius: 15,
        padding: 20,
        marginBottom: 15,
        borderWidth: 2,
        borderColor: '#e0e0e0',
        position: 'relative',
    },
    planCardSelected: {
        borderColor: '#667eea',
        backgroundColor: '#f5f7ff',
    },
    popularPlanCard: {
        borderColor: '#10B981',
    },
    planHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 15,
    },
    planName: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1a1a1a',
        marginBottom: 4,
    },
    planDescription: {
        fontSize: 14,
        color: '#666',
    },
    planPriceContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    originalPrice: {
        fontSize: 16,
        color: '#EF4444',
        textDecorationLine: 'line-through',
        fontWeight: '600',
        textAlign: 'right',
    },
    planPrice: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#667eea',
    },
    popularBadge: {
        position: 'absolute',
        top: -10,
        right: 20,
        backgroundColor: '#10B981',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
        zIndex: 1,
    },
    popularBadgeText: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#fff',
    },
    selectedBadge: {
        marginLeft: 10,
    },
    purchaseButton: {
        marginBottom: 15,
        borderRadius: 12,
        overflow: 'hidden',
    },
    purchaseButtonDisabled: {
        opacity: 0.6,
    },
    purchaseButtonGradient: {
        paddingVertical: 16,
        alignItems: 'center',
    },
    purchaseButtonText: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
    },
    restoreButton: {
        paddingVertical: 12,
        alignItems: 'center',
    },
    restoreButtonText: {
        fontSize: 16,
        color: '#667eea',
        fontWeight: '600',
    },
    premiumBanner: {
        padding: 40,
        paddingTop: 60,
        alignItems: 'center',
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
    },
    premiumTitle: {
        fontSize: 32,
        fontWeight: 'bold',
        color: '#fff',
        marginTop: 15,
        marginBottom: 10,
    },
    premiumSubtitle: {
        fontSize: 18,
        color: '#fff',
        opacity: 0.9,
        marginBottom: 5,
    },
    expiryText: {
        fontSize: 14,
        color: '#fff',
        opacity: 0.8,
    },
    currentPlanBadge: {
        marginTop: 15,
        backgroundColor: 'rgba(255,255,255,0.2)',
        paddingHorizontal: 20,
        paddingVertical: 8,
        borderRadius: 20,
    },
    currentPlanText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
    upgradePrompt: {
        backgroundColor: '#fff',
        borderRadius: 15,
        padding: 20,
        marginTop: 20,
        borderWidth: 2,
        borderColor: '#667eea',
    },
    upgradeTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1a1a1a',
        marginBottom: 8,
    },
    upgradeText: {
        fontSize: 14,
        color: '#666',
        marginBottom: 15,
    },
    upgradeButton: {
        backgroundColor: '#667eea',
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: 'center',
    },
    upgradeButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#fff',
    },
    backButton: {
        marginTop: 20,
        backgroundColor: '#667eea',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    backButtonText: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
    },
    policyContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
        paddingHorizontal: 4,
    },
    checkbox: {
        width: 24,
        height: 24,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: '#667eea',
        marginRight: 12,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#fff',
    },
    checkboxChecked: {
        backgroundColor: '#667eea',
        borderColor: '#667eea',
    },
    policyText: {
        fontSize: 14,
        color: '#333',
        flex: 1,
        lineHeight: 20,
    },
    policyLink: {
        color: '#667eea',
        fontWeight: '600',
        textDecorationLine: 'underline',
    },
});

export default SubscriptionScreen;
