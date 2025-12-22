import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    Linking,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSubscription, PRICE_PLANS } from '../contexts/SubscriptionContext';
import { usePayment } from '../contexts/PaymentContext';
import { startFreeTrial } from '../utils/api';

/* =======================
   PREMIUM FEATURES
======================= */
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
    { icon: 'gift', text: 'Bonus: Free Downloadable NEET DPPs & NCERT Exemplar', message: 'Solve examples and questions.', color: '#A855F7' },
];

const SubscriptionScreen = ({ navigation, route }) => {
    const {
        subscriptionStatus,
        trialEndsAt,
        premiumExpiry,
        checkStatus,
    } = useSubscription();

    const { purchaseProduct } = usePayment();

    const [selectedPlan, setSelectedPlan] = useState(null);
    const [purchasing, setPurchasing] = useState(false);
    const [acceptedPolicies, setAcceptedPolicies] = useState(false);

    useEffect(() => {
        checkStatus();

        // Auto-select plan if passed from AppHeader or PremiumModal
        if (route.params?.selectedPlan) {
            setSelectedPlan(route.params.selectedPlan);
        }
    }, [route.params?.selectedPlan]);

    /* =======================
       TRIAL LOGIC FIX
    ======================= */
    const now = new Date();

    const isTrialRunning =
        subscriptionStatus === 'TRIALED' &&
        trialEndsAt &&
        new Date(trialEndsAt) > now;

    const isTrialExpired =
        subscriptionStatus === 'TRIALED' &&
        trialEndsAt &&
        new Date(trialEndsAt) <= now;

    const isPremium = subscriptionStatus === 'PREMIUM';

    const formatDate = (d) =>
        new Date(d).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });

    const handlePurchase = async () => {
        if (!selectedPlan) return;
        if (!acceptedPolicies) {
            Alert.alert('Accept Policies', 'Please accept Terms & Privacy Policy');
            return;
        }
        try {
            setPurchasing(true);
            await purchaseProduct(selectedPlan.id);
            await checkStatus();
            navigation.navigate('MainApp');
        } catch (e) {
            Alert.alert('Purchase Failed', e.message);
        } finally {
            setPurchasing(false);
        }
    };

    const handleStartTrial = async () => {
        try {
            setPurchasing(true);
            await startFreeTrial();
            await checkStatus();
            Alert.alert('Success', '🎉 Your 10-day free trial has been activated!');
            navigation.navigate('MainApp');
        } catch (e) {
            Alert.alert('Trial Activation Failed', e.response?.data?.message || e.message);
        } finally {
            setPurchasing(false);
        }
    };

    return (
        <ScrollView style={styles.container}>

            {/* ================= BANNER ================= */}
            <LinearGradient
                colors={
                    subscriptionStatus === 'REGISTERED'
                        ? ['#667eea', '#764ba2']
                        : isTrialRunning
                            ? ['#10B981', '#059669']
                            : isTrialExpired
                                ? ['#EF4444', '#DC2626']
                                : ['#667eea', '#764ba2']
                }
                style={styles.banner}
            >
                <Icon
                    name={
                        subscriptionStatus === 'REGISTERED'
                            ? 'rocket'
                            : isTrialRunning
                                ? 'time'
                                : isTrialExpired
                                    ? 'close-circle'
                                    : 'checkmark-circle'
                    }
                    size={60}
                    color="#fff"
                />
                <Text style={styles.bannerTitle}>
                    {subscriptionStatus === 'REGISTERED'
                        ? '🚀 Choose Your Plan'
                        : isTrialRunning
                            ? '⏳ Trial Active'
                            : isTrialExpired
                                ? '❌ Trial Expired'
                                : "🎉 You're Premium"}
                </Text>
                <Text style={styles.bannerSub}>
                    {subscriptionStatus === 'REGISTERED' && 'Start with a free trial or get premium access'}
                    {isTrialRunning && `Trial ends on ${formatDate(trialEndsAt)}`}
                    {isTrialExpired && `Trial expired on ${formatDate(trialEndsAt)}`}
                    {isPremium && `Premium valid till ${formatDate(premiumExpiry)}`}
                </Text>
            </LinearGradient>

            <View style={styles.content}>

                {/* ================= FEATURES ================= */}
                <Text style={styles.sectionTitle}>What You’ll Get</Text>
                {premiumFeatures.map((f, i) => (
                    <View key={i} style={styles.featureItem}>
                        <View style={[styles.featureIcon, { backgroundColor: f.color + '20' }]}>
                            <Icon name={f.icon} size={20} color={f.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.featureText}>{f.text}</Text>
                            <Text style={styles.featureSub}>{f.message}</Text>
                        </View>
                    </View>
                ))}

                {/* ================= PRICING ================= */}
                {!isPremium && (
                    <>
                        <Text style={styles.sectionTitle}>Choose Your Plan</Text>
                        <Text style={styles.priceNote}>One-time payment • No auto-renewal</Text>

                        {PRICE_PLANS.map(plan => (
                            <TouchableOpacity
                                key={plan.id}
                                style={[
                                    styles.planCard,
                                    selectedPlan?.id === plan.id && styles.planSelected,
                                ]}
                                onPress={() => setSelectedPlan(plan)}
                            >
                                {plan.popular && (
                                    <View style={styles.popularBadge}>
                                        <Text style={styles.popularText}>MOST POPULAR</Text>
                                    </View>
                                )}

                                <View style={styles.planHeader}>
                                    <View>
                                        <Text style={styles.planTitle}>{plan.title}</Text>

                                    </View>
                                    {selectedPlan?.id === plan.id && (
                                        <Icon name="checkmark-circle" size={28} color="#10B981" />
                                    )}
                                </View>

                                {/* Price Breakdown */}
                                <View style={styles.priceBreakdown}>
                                    <View style={styles.priceRow}>
                                        <Text style={styles.priceLabel}>MRP:</Text>
                                        <Text style={styles.originalPrice}>₹{plan.originalPrice}</Text>
                                    </View>
                                    <View style={styles.priceRow}>
                                        <Text style={styles.priceLabel}>Discounted Price:</Text>
                                        <Text style={styles.discountedPrice}>₹{plan.price}</Text>
                                    </View>
                                    <View style={styles.priceRow}>
                                        <Text style={styles.priceLabel}>Additional {plan.offerPercent}% OFF:</Text>
                                        <Text style={styles.offerAmount}>-₹{plan.offerAmount}</Text>
                                    </View>
                                    <View style={styles.divider} />
                                    <View style={styles.priceRow}>
                                        <Text style={styles.finalLabel}>You Pay:</Text>
                                        <Text style={styles.finalPrice}>₹{plan.finalPrice}</Text>
                                    </View>
                                </View>
                            </TouchableOpacity>
                        ))}

                        {/* POLICY */}
                        <TouchableOpacity
                            style={styles.policy}
                            onPress={() => setAcceptedPolicies(!acceptedPolicies)}
                        >
                            <Icon
                                name={acceptedPolicies ? 'checkbox' : 'square-outline'}
                                size={20}
                                color="#667eea"
                            />
                            <Text style={styles.policyText}>
                                I accept{' '}
                                <Text
                                    style={styles.link}
                                    onPress={() => Linking.openURL('https://mitoslearning.in/terms')}
                                >
                                    Terms
                                </Text>{' '}
                                &{' '}
                                <Text
                                    style={styles.link}
                                    onPress={() => Linking.openURL('https://mitoslearning.in/privacy')}
                                >
                                    Privacy Policy
                                </Text>
                            </Text>
                        </TouchableOpacity>

                        {/* BUY BUTTON */}
                        <TouchableOpacity
                            style={[styles.buyButton, (!selectedPlan || purchasing) && { opacity: 0.6 }]}
                            onPress={handlePurchase}
                            disabled={!selectedPlan || purchasing}
                        >
                            {purchasing ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={styles.buyText}>
                                    Buy Premium – ₹{selectedPlan?.finalPrice || ''}
                                </Text>
                            )}
                        </TouchableOpacity>

                        {/* TRIAL ENABLE BUTTON - Only for REGISTERED users */}
                        {subscriptionStatus === 'REGISTERED' && !isPremium && (
                            <TouchableOpacity
                                style={[styles.trialButton, purchasing && { opacity: 0.6 }]}
                                onPress={handleStartTrial}
                                disabled={purchasing}
                            >
                                {purchasing ? (
                                    <ActivityIndicator color="#10B981" />
                                ) : (
                                    <>
                                        <Icon name="gift" size={20} color="#10B981" style={{ marginRight: 8 }} />
                                        <Text style={styles.trialText}>
                                            Start 10-Day Free Trial
                                        </Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        )}
                    </>
                )}
            </View>
        </ScrollView>
    );
};

export default SubscriptionScreen;

/* =======================
   STYLES
======================= */
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8f9fa' },
    banner: {
        padding: 40,
        paddingTop: 70,
        alignItems: 'center',
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
    },
    bannerTitle: { fontSize: 28, fontWeight: '800', color: '#fff', marginTop: 10 },
    bannerSub: { color: '#fff', marginTop: 6 },
    content: { padding: 20 },
    sectionTitle: { fontSize: 22, fontWeight: '800', marginBottom: 16 },
    featureItem: { flexDirection: 'row', marginBottom: 14 },
    featureIcon: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    featureText: { fontSize: 16, fontWeight: '700', color: '#111' },
    featureSub: { fontSize: 14, color: '#666' },

    priceNote: { color: '#666', marginBottom: 12 },
    planCard: {
        backgroundColor: '#fff',
        padding: 20,
        borderRadius: 16,
        marginBottom: 16,
        borderWidth: 2,
        borderColor: '#E5E7EB',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
    },
    planSelected: {
        borderColor: '#10B981',
        backgroundColor: '#F0FDF4',
        shadowColor: '#10B981',
        shadowOpacity: 0.2,
        elevation: 8,
    },
    popularBadge: {
        position: 'absolute',
        top: -10,
        right: 14,
        backgroundColor: '#6366F1',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        shadowColor: '#6366F1',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 4,
    },
    popularText: { color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
    planHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    planTitle: { fontSize: 18, fontWeight: '800' },
    planSub: { color: '#666', marginVertical: 4 },
    priceBreakdown: {
        backgroundColor: '#F9FAFB',
        padding: 14,
        borderRadius: 12,
        marginTop: 14,
        borderWidth: 1,
        borderColor: '#E5E7EB',
    },
    priceRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    priceLabel: {
        fontSize: 14,
        color: '#666',
    },
    originalPrice: {
        fontSize: 14,
        color: '#999',
        textDecorationLine: 'line-through',
    },
    discountedPrice: {
        fontSize: 14,
        color: '#10B981',
        fontWeight: '600',
    },
    offerAmount: {
        fontSize: 14,
        color: '#EF4444',
        fontWeight: '700',
    },
    divider: {
        height: 1,
        backgroundColor: '#E5E7EB',
        marginVertical: 8,
    },
    finalLabel: {
        fontSize: 16,
        fontWeight: '800',
        color: '#111',
    },
    finalPrice: {
        fontSize: 22,
        fontWeight: '900',
        color: '#10B981',
    },

    policy: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
    policyText: { marginLeft: 8, color: '#333' },
    link: { color: '#667eea', fontWeight: '700' },

    buyButton: {
        backgroundColor: '#10B981',
        paddingVertical: 18,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 10,
    },
    buyText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '800',
    },
    trialButton: {
        backgroundColor: '#fff',
        borderWidth: 2,
        borderColor: '#10B981',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 12,
    },
    trialText: {
        color: '#10B981',
        fontSize: 16,
        fontWeight: '700',
    },
});
