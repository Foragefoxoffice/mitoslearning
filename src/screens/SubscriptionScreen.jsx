import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    Linking,
    Modal,
    BackHandler,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import Fontisto from 'react-native-vector-icons/Fontisto';
import { useSubscription } from '../contexts/SubscriptionContext';
import { usePayment } from '../contexts/PaymentContext';
import { startFreeTrial } from '../utils/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

/* =======================
   FEATURE COMPARISON
======================= */
const comparisonFeatures = [
    {
        category: 'NEET Mark Booster - Your personalized improvement plan',
        features: [
            { name: 'Mark Booster for Weak Chapter', free: false, premium: true },
            { name: 'Mark Booster for Weak Question Type', free: false, premium: true },
        ]
    },
    {
        category: 'Test & Analysis',
        features: [
            { name: 'Unlimited Full length NEET mock test', free: false, premium: true },
            { name: 'Custom Chapter Test(50Q, 100Q, 180Q)', free: false, premium: true },
            { name: 'Error Book', free: false, premium: true },
            { name: 'Create Test from Specific Chapter', free: false, premium: true },
            { name: 'Weekly Subject-wise Accuracy Analysis', free: false, premium: true },
            { name: 'Weekly and Monthly Personal Insights', free: false, premium: true },
        ]
    },
    {
        category: 'NCERT at Fingertips',
        features: [
            { name: 'Line by Line NCERT Qs', free: '8000 Selected Qs', premium: '36000+ Complete Qs' },
            { name: 'Multiple Statement Qs', free: false, premium: true },
            { name: 'Correct-Incorrect Statement Qs', free: false, premium: true },
            { name: 'Theoretical and Analytical Qs', free: false, premium: true },
            { name: 'High Value Numerical Qs for Phy and Chem', free: false, premium: true },
            { name: 'Odd One Out, Fillups and Match Qs', free: false, premium: true },
            { name: 'Picture Based Qs', free: false, premium: true },
            { name: 'Topic-Wise Qs from each Chapter', free: 'Limited', premium: true },
            { name: 'Assertion & Reason Qs', free: 'Limited', premium: true },
            { name: '35 years PYQ', free: true, premium: true },
        ]
    },
    {
        category: 'NEET Aligned Study Material',
        features: [
            { name: 'Comprehensive HD notes', free: true, premium: true },
            { name: 'Practice Questions from Specific Notes', free: false, premium: true },
        ]
    },
    {
        category: 'Revision and Score Predictor',
        features: [
            { name: 'Bookmark and Revise Questions', free: true, premium: true },
            { name: 'NEET Score Predictor', free: false, premium: true },
        ]
    },
    {
        category: 'Free Materials & NCERT Corner',
        features: [
            { name: '4000 Qs Containing Downloadable DPPs', free: true, premium: true },
            { name: 'NCERT Exemplar Qs', free: true, premium: true },
            { name: 'NCERT Solved Examples', free: true, premium: true },
            { name: 'NCERT very Short, Short & Long QAs', free: true, premium: true },
        ]
    },
];

// Helper function to sanitize error messages for users
const getSanitizedErrorMessage = (error) => {
    // Default friendly message
    let userMessage = "We couldn't complete your request. Please try again later.";
    const rawMessage = (error?.message || error?.response?.data?.message || "").toLowerCase();
    const errorCode = error?.code || error?.response?.data?.code || "";

    // Map common error codes/messages to friendly text
    if (rawMessage.includes("invalid productid") || rawMessage.includes("plan not found") || rawMessage.includes("item not found")) {
        userMessage = "This plan is currently unavailable. Please contact support or try a different plan.";
    } else if (rawMessage.includes("network") || rawMessage.includes("internet") || errorCode === 'E_NETWORK_ERROR') {
        userMessage = "Please check your internet connection and try again.";
    } else if (rawMessage.includes("already owned") || errorCode === 'E_ALREADY_OWNED') {
        userMessage = "You already own this plan. Your subscription is active.";
    } else if (rawMessage.includes("billing unavailable") || errorCode === 'E_SERVICE_ERROR') {
        userMessage = "The billing service is temporarily unavailable. Please try again in a few minutes.";
    } else if (rawMessage.includes("payment") || rawMessage.includes("transaction")) {
        userMessage = "Payment could not be processed. Please check your payment method and try again.";
    } else if (rawMessage.includes("cancelled") || rawMessage.includes("canceled")) {
        userMessage = "Purchase was cancelled. You can try again anytime.";
    } else if (rawMessage.includes("timeout")) {
        userMessage = "The request timed out. Please check your connection and try again.";
    }

    return userMessage;
};

const SubscriptionScreen = ({ navigation, route }) => {
    const {
        subscriptionStatus,
        trialEndsAt,
        premiumExpiry,
        checkStatus,
        plans, // ✅ Get dynamic plans from context
        plansLoading, // ✅ Get loading state
        monthlyPlan, // ✅ Get monthly plan for exit popup
    } = useSubscription();

    const { purchaseProduct } = usePayment();

    const [selectedPlan, setSelectedPlan] = useState(null);
    const [purchasing, setPurchasing] = useState(false);
    const [acceptedPolicies, setAcceptedPolicies] = useState(false);
    const [showMonthlyPopup, setShowMonthlyPopup] = useState(false); // ✅ Monthly plan exit popup
    const [showPlanSelector, setShowPlanSelector] = useState(false);
    const [allowBackNavigation, setAllowBackNavigation] = useState(false); // ✅ Flag to allow back navigation
    const [isHeaderStuck, setIsHeaderStuck] = useState(false); // ✅ Track if header is stuck
    const [showPolicyError, setShowPolicyError] = useState(false); // ✅ Show policy error highlight
    const scrollViewRef = useRef(null); // ✅ Ref for ScrollView
    const policyRef = useRef(null); // ✅ Ref for policy section
    const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

    useEffect(() => {
        checkStatus();

        // Auto-select plan if passed from AppHeader or PremiumModal
        if (route.params?.selectedPlan) {
            setSelectedPlan(route.params.selectedPlan);
        }
    }, [route.params?.selectedPlan]);

    // ✅ Handle hardware back button
    useEffect(() => {
        const backHandler = BackHandler.addEventListener(
            'hardwareBackPress',
            () => {
                if (allowBackNavigation) {
                    return false; // Allow default back
                }
                if (monthlyPlan && !isPremium) {
                    setShowMonthlyPopup(true);
                    return true; // Prevent default back
                }
                return false; // Allow default back
            }
        );

        return () => backHandler.remove();
    }, [monthlyPlan, isPremium, allowBackNavigation]);

    // ✅ Handle header back button
    useEffect(() => {
        const unsubscribe = navigation.addListener('beforeRemove', (e) => {
            if (allowBackNavigation) {
                return; // Allow navigation
            }
            if (monthlyPlan && !isPremium) {
                e.preventDefault();
                setShowMonthlyPopup(true);
            }
        });

        return unsubscribe;
    }, [navigation, monthlyPlan, isPremium, allowBackNavigation]);

    // ✅ Auto-select plan based on User Class
    useEffect(() => {
        const autoSelect = async () => {
            if (plans.length > 0 && !selectedPlan && !route.params?.selectedPlan) {
                try {
                    const cls = await AsyncStorage.getItem("userClass");
                    const sortedPlans = [...plans].sort((a, b) => a.finalPrice - b.finalPrice);

                    if (sortedPlans.length === 0) return;

                    if (cls === "REPEATER") {
                        // Lowest
                        setSelectedPlan(sortedPlans[0]);
                    } else if (cls === "CLASS_11") {
                        // Highest
                        setSelectedPlan(sortedPlans[sortedPlans.length - 1]);
                    } else if (cls === "CLASS_12") {
                        // Middle
                        // For 3 plans: index 1. For 2 plans: index 1. For 1 plan: index 0.
                        const midIndex = Math.floor(sortedPlans.length / 2);
                        setSelectedPlan(sortedPlans[midIndex]);
                    } else {
                        // Default to middle or popular if known, or just none
                        // Let's default to middle for safety if class not set
                        const midIndex = Math.floor(sortedPlans.length / 2);
                        setSelectedPlan(sortedPlans[midIndex]);
                    }
                } catch (e) {
                    console.log("Error auto-selecting plan:", e);
                }
            }
        };

        // Only run once when plans are loaded
        if (plans.length > 0 && !selectedPlan) {
            autoSelect();
        }
    }, [plans]);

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
            // Scroll to policy section and highlight it
            setShowPolicyError(true);
            policyRef.current?.measureLayout(
                scrollViewRef.current,
                (x, y) => {
                    scrollViewRef.current?.scrollTo({ y: y - 100, animated: true });
                },
                () => { }
            );
            setTimeout(() => setShowPolicyError(false), 3000);
            return;
        }
        try {
            setPurchasing(true);
            await purchaseProduct(selectedPlan.id);
            await checkStatus();
            navigation.navigate('MainApp');
        } catch (e) {
            console.error('Purchase error:', e);
            Alert.alert('Purchase Failed', getSanitizedErrorMessage(e));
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
            console.error('Trial activation error:', e);
            Alert.alert('Trial Activation Failed', getSanitizedErrorMessage(e));
        } finally {
            setPurchasing(false);
        }
    };

    // ✅ Handle monthly plan purchase from popup
    const handleMonthlyPurchase = async () => {
        if (!monthlyPlan) return;
        try {
            setShowMonthlyPopup(false);
            setPurchasing(true);
            await purchaseProduct(monthlyPlan.id);
            await checkStatus();
            navigation.navigate('MainApp');
        } catch (e) {
            console.error('Monthly purchase error:', e);
            Alert.alert('Purchase Failed', getSanitizedErrorMessage(e));
        } finally {
            setPurchasing(false);
        }
    };

    // ✅ Handle scroll to detect when header becomes sticky
    const handleScroll = (event) => {
        const scrollY = event.nativeEvent.contentOffset.y;
        // Approximate threshold: banner height + trust badge + title section
        // Adjust this value based on your actual layout measurements
        const threshold = 400; // Adjust as needed
        setIsHeaderStuck(scrollY > threshold);
    };

    return (
        <View style={{ flex: 1 }}>
            <ScrollView
                ref={scrollViewRef}
                style={styles.container}
                contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
                stickyHeaderIndices={[3]} // Index 3 is the header view
                showsVerticalScrollIndicator={false}
                onScroll={handleScroll}
                scrollEventThrottle={16}
            >

                {/* ================= BANNER (Index 0) ================= */}
                <LinearGradient
                    colors={
                        subscriptionStatus === 'REGISTERED'
                            ? ['#667eea', '#764ba2']
                            : isTrialRunning
                                ? ['#10B981', '#059669']
                                : isTrialExpired
                                    ? ['#ee6363', '#ee6363']
                                    : ['#667eea', '#764ba2']
                    }
                    style={styles.banner}
                >
                    {subscriptionStatus === 'REGISTERED' && (
                        <>

                            <Text style={styles.bannerTitle}>Serious NEET preparation needs more than practice</Text>
                            <Text style={styles.bannerSub}>
                                Without full access, test analysis and improvement tools remain limited.
                                {"\n"}Start your free trial to experience the difference.
                            </Text>
                        </>
                    )}

                    {isTrialRunning && (
                        <>
                            <Text style={styles.bannerTitle}>Your Free Trial Is Active</Text>
                            <Text style={styles.bannerSub}>
                                Use this time to practise and understand how full access improves test performance.
                                Upgrade anytime to continue without limits.
                                {"\n\n"}Trial valid till: {formatDate(trialEndsAt)}
                            </Text>
                        </>
                    )}

                    {isTrialExpired && (
                        <>
                            <Text style={styles.bannerTitle}>Your Free Trial Has Ended</Text>
                            <Text style={styles.bannerSub}>
                                Improvement tools, practice and test analysis are now limited.
                                {"\n"}Upgrade to continue preparing without gaps.
                            </Text>
                        </>
                    )}

                    {isPremium && (
                        <>
                            <Text style={styles.bannerTitle}>You Have Full Access</Text>
                            <Text style={styles.bannerSub}>
                                Continue practising with complete tests, improvement tools, analysis and Practice.
                                {"\n"}Stay consistent to maximise your performance.
                            </Text>
                        </>
                    )}
                </LinearGradient>

                {/* Trusted by NEET Toppers Badge (Index 1) */}
                <View style={styles.trustBadge}>
                    <Icon name="trophy" size={20} color="#F59E0B" />
                    <Text style={styles.trustText}>Trusted by NEET Toppers</Text>
                </View>

                {/* Content Part 1: Comparison Title (Index 2) */}
                <View style={[styles.content, { paddingBottom: 0 }]}>
                    <View style={[styles.comparisonSection, { marginBottom: 0 }]}>
                        <Text style={styles.comparisonTitle}>Get all this with Mitos Premium</Text>
                    </View>
                </View>

                {/* Sticky Header (Index 3) */}
                <View style={{
                    paddingHorizontal: 20,
                    paddingTop: isHeaderStuck ? insets.top + 0 : 0,
                    backgroundColor: '#f8f9fa'
                }}>
                    <View style={styles.comparisonHeader}>
                        <View style={styles.comparisonHeaderLeft}>
                            <Text style={styles.comparisonHeaderText}></Text>
                        </View>
                        <View style={styles.comparisonHeaderColumn}>
                            <Text style={styles.comparisonColumnTitle}>FREE</Text>
                        </View>
                        <View style={[styles.comparisonHeaderColumn, styles.premiumColumn]}>
                            <Text style={[styles.comparisonColumnTitle, styles.premiumColumnText]}>PREMIUM</Text>
                        </View>
                    </View>
                </View>

                {/* Content Part 2: Rows & Pricing (Index 4) */}
                <View style={[styles.content, { paddingTop: 0 }]}>
                    <View style={styles.comparisonSection}>
                        {/* Feature Rows */}
                        {comparisonFeatures.map((section, sectionIndex) => (
                            <View key={sectionIndex}>
                                {/* Category Header */}
                                <Text style={[styles.categoryHeader, { color: "#6D3093" }]}>{section.category}</Text>

                                {/* Features */}
                                {section.features.map((feature, featureIndex) => (
                                    <View key={featureIndex} style={styles.comparisonRow}>
                                        <View style={styles.featureNameColumn}>
                                            <Text style={styles.featureName}>{feature.name}</Text>
                                            {feature.description && (
                                                <Text style={styles.featureDescription}>{feature.description}</Text>
                                            )}
                                        </View>

                                        {/* FREE Column */}
                                        <View style={styles.checkColumn}>
                                            {typeof feature.free === 'string' ? (
                                                <Text style={styles.limitedText}>{feature.free}</Text>
                                            ) : feature.free ? (
                                                <Icon name="checkmark-circle" size={24} color="#10B981" />
                                            ) : (
                                                <Icon name="close-circle" size={24} color="#EF4444" />
                                            )}
                                        </View>

                                        {/* PREMIUM Column */}
                                        <View style={[styles.checkColumn, styles.premiumCheckColumn]}>
                                            {typeof feature.premium === 'string' ? (
                                                <Text style={styles.premiumText}>{feature.premium}</Text>
                                            ) : feature.premium ? (
                                                <Icon name="checkmark-circle" size={24} color="#10B981" />
                                            ) : (
                                                <Icon name="close-circle" size={24} color="#EF4444" />
                                            )}
                                        </View>
                                    </View>
                                ))}
                            </View>
                        ))}
                    </View>

                    {/* ================= PRICING ================= */}
                    {!isPremium && (
                        <>
                            {/* Bonus Gift Message */}
                            <View style={styles.bonusGiftContainer}>
                                <Icon name="gift" size={24} color="#A855F7" />
                                <Text style={styles.bonusGiftText}>
                                    <Text style={{ fontFamily: 'Poppins-Bold' }}>Bonus Gift:</Text> 160 free NEET DPP tests will be sent to your registered mail
                                </Text>
                            </View>

                            <Text style={styles.sectionTitle}>Choose Your Plan</Text>


                            {/* FREE TRIAL CARD - Only for REGISTERED users */}
                            {subscriptionStatus === 'REGISTERED' && (
                                <TouchableOpacity
                                    style={[
                                        styles.planCard,
                                        selectedPlan?.id === 'FREE_TRIAL' && styles.planSelected,
                                    ]}
                                    onPress={() => setSelectedPlan({ id: 'FREE_TRIAL', title: '10-Day Free Trial', finalPrice: 0 })}
                                >
                                    <View style={styles.trialBadge}>
                                        <Text style={styles.trialBadgeText}>🎁 FREE</Text>
                                    </View>

                                    <View style={styles.planHeader}>
                                        <View>
                                            <Text style={styles.planTitle}>10-Day Free Trial</Text>
                                        </View>
                                        {selectedPlan?.id === 'FREE_TRIAL' && (
                                            <Icon name="checkmark-circle" size={28} color="#10B981" />
                                        )}
                                    </View>

                                    {/* Trial Benefits */}
                                    <View style={styles.priceBreakdown}>
                                        <View style={styles.trialBenefitRow}>
                                            <Icon name="checkmark-circle" size={18} color="#10B981" />
                                            <Text style={styles.trialBenefitText}>Full access to all premium features</Text>
                                        </View>
                                        <View style={styles.trialBenefitRow}>
                                            <Icon name="checkmark-circle" size={18} color="#10B981" />
                                            <Text style={styles.trialBenefitText}>No payment Details  required</Text>
                                        </View>
                                        <View style={styles.divider} />
                                        <View style={styles.priceRow}>
                                            <Text style={styles.finalLabel}>Price:</Text>
                                            <Text style={styles.finalPrice}>FREE</Text>
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            )}
                            <Text style={styles.priceNote}>One-time payment • No auto-renewal</Text>

                            {/* POLICY */}
                            <View
                                ref={policyRef}
                                style={[
                                    styles.policyContainer,
                                    showPolicyError && styles.policyContainerError
                                ]}
                            >
                                {showPolicyError && (
                                    <View style={styles.policyErrorBanner}>
                                        <Icon name="alert-circle" size={20} color="#EF4444" />
                                        <Text style={styles.policyErrorText}>Please accept Terms & Privacy Policy to continue</Text>
                                    </View>
                                )}
                                <TouchableOpacity
                                    style={styles.policy}
                                    onPress={() => {
                                        setAcceptedPolicies(!acceptedPolicies);
                                        setShowPolicyError(false);
                                    }}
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
                            </View>
                        </>
                    )}
                </View>

                {/* ✅ MONTHLY PLAN EXIT POPUP */}
                <Modal
                    visible={showMonthlyPopup}
                    transparent
                    animationType="slide"
                    onRequestClose={() => {
                        setShowMonthlyPopup(false);
                        navigation.goBack();
                    }}
                >
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            {/* Header */}
                            <Text style={styles.modalTitle}>⏰ Wait! Try Our Monthly Plan</Text>
                            <Text style={styles.modalSubtitle}>
                                Not ready for a full year? Start with just 1 month!
                            </Text>

                            {/* Monthly Plan Card */}
                            {monthlyPlan && (
                                <LinearGradient
                                    colors={['#667eea', '#764ba2']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={styles.monthlyPlanCard}
                                >
                                    <Text style={styles.monthlyPlanTitle}>{monthlyPlan.title}</Text>

                                    <View style={styles.monthlyPriceRow}>
                                        <Text style={styles.monthlyFinalPrice}>₹{monthlyPlan.finalPrice}</Text>
                                        {monthlyPlan.originalPrice > monthlyPlan.finalPrice && (
                                            <Text style={styles.monthlyOriginalPrice}>₹{monthlyPlan.originalPrice}</Text>
                                        )}
                                    </View>

                                    {monthlyPlan.offerPercent > 0 && (
                                        <View style={styles.monthlyOfferBadge}>
                                            <Text style={styles.monthlyOfferText}>{monthlyPlan.offerPercent}% OFF</Text>
                                        </View>
                                    )}

                                    <Text style={styles.monthlyPlanSubtext}>Perfect for trying out premium features</Text>
                                </LinearGradient>
                            )}

                            {/* Actions */}
                            <TouchableOpacity
                                style={styles.monthlyPurchaseButton}
                                onPress={handleMonthlyPurchase}
                                disabled={purchasing}
                            >
                                <Text style={styles.monthlyPurchaseText}>
                                    {purchasing ? 'Processing...' : '✨ Get Monthly Plan'}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.monthlyDismissButton}
                                onPress={() => {
                                    setShowMonthlyPopup(false);
                                    setAllowBackNavigation(true);
                                    setTimeout(() => {
                                        navigation.goBack();
                                    }, 100);
                                }}
                            >
                                <Text style={styles.monthlyDismissText}>No Thanks, Go Back</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

            </ScrollView >
            {/* ✅ PLAN SELECTION BOTTOM SHEET */}
            {
                showPlanSelector && (
                    <TouchableOpacity
                        style={styles.sheetOverlay}
                        activeOpacity={1}
                        onPress={() => setShowPlanSelector(false)}
                    >
                        <View style={[styles.sheetContent, { paddingBottom: 150 + insets.bottom }]}>
                            <View style={styles.sheetHeader}>
                                <Text style={styles.sheetTitle}>Choose a Plan</Text>
                                <TouchableOpacity onPress={() => setShowPlanSelector(false)}>
                                    <Icon name="close" size={24} color="#333" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false}>
                                {plans.map(plan => {
                                    const isSelected = selectedPlan?.id === plan.id;
                                    const discount = plan.offerPercent || (plan.originalPrice > plan.finalPrice ? Math.round(((plan.originalPrice - plan.finalPrice) / plan.originalPrice) * 100) : 0);
                                    return (
                                        <TouchableOpacity
                                            key={plan.id}
                                            style={[
                                                styles.planCard,
                                                isSelected && styles.planSelected,
                                            ]}
                                            onPress={() => {
                                                setSelectedPlan(plan);
                                                setShowPlanSelector(false);
                                            }}
                                            activeOpacity={0.9}
                                        >
                                            {plan.popular && (
                                                <View style={styles.popularBadge}>
                                                    <Text style={styles.popularText}>MOST POPULAR</Text>
                                                </View>
                                            )}

                                            {/* Header Section */}
                                            <View style={styles.planHeader}>
                                                <View>
                                                    <Text style={styles.planTitle}>{plan.title}</Text>
                                                    <Text style={styles.planSub}>Valid until June 1 {plan.year}</Text>
                                                </View>
                                                {isSelected ? (
                                                    <Icon name="checkmark-circle" size={26} color="#10B981" />
                                                ) : (
                                                    <Icon name="radio-button-off" size={24} color="#D1D5DB" />
                                                )}
                                            </View>

                                            {/* Price Section */}
                                            <View style={styles.priceRow}>
                                                <View>
                                                    <Text style={styles.originalPrice}>₹{plan.originalPrice}</Text>
                                                    {plan.discountedPrice && plan.discountedPrice < plan.originalPrice && plan.discountedPrice > plan.finalPrice && (
                                                        <Text style={styles.intermediatePrice}>₹{plan.discountedPrice}</Text>
                                                    )}
                                                    <Text style={styles.finalPrice}>₹{plan.finalPrice}</Text>
                                                </View>
                                                {discount > 0 && (
                                                    <View style={styles.discountBadge}>
                                                        <Text style={styles.discountText}>{discount}% OFF</Text>
                                                    </View>
                                                )}
                                            </View>


                                            <View style={styles.offerDetailsContainer}>
                                                <Icon name="pricetag" size={14} color="#059669" />
                                                <Text style={styles.offerDetailsText}>
                                                    {plan.offerAmount > 0 ? `Save ₹${plan.offerAmount}` : `${discount}% discount applied`}
                                                    {plan.offerPercent > 0 && ` • Extra ${plan.offerPercent}% off`}
                                                </Text>
                                            </View>

                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                        </View>
                    </TouchableOpacity>
                )
            }

            {/* ✅ UPDATED STICKY BOTTOM BUTTON */}
            {
                !isPremium && selectedPlan && (
                    <View style={[styles.stickyButtonContainer, { paddingBottom: insets.bottom || 20 }]}>
                        <TouchableOpacity
                            style={styles.priceSelector}
                            onPress={() => setShowPlanSelector(!showPlanSelector)}
                            activeOpacity={0.8}
                        >
                            <View style={styles.stickyInfoRow}>
                                {/* Left: Plan Details */}
                                <View style={styles.stickyLeftInfo}>
                                    <Text style={styles.stickyPlanName}>{selectedPlan.title}</Text>
                                    <Text style={styles.stickyPrice}>₹{selectedPlan.finalPrice}</Text>
                                    <Text style={styles.stickyValidity}>Valid until June 1 {selectedPlan.year}</Text>
                                </View>

                                {/* Center: Arrow */}
                                <View style={styles.stickyCenterArrow}>
                                    <Icon
                                        name={showPlanSelector ? "chevron-down" : "chevron-up"}
                                        size={24}
                                        color="#111"
                                    />
                                </View>

                                {/* Right: Recommendation */}
                                <View style={styles.stickyRightInfo}>
                                    <View style={styles.recommendBadge}>
                                        <Text style={styles.recommendText}>Recommended</Text>
                                    </View>
                                </View>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.stickyButton}
                            onPress={() => {
                                if (!acceptedPolicies) {
                                    // Scroll to policy section and highlight it
                                    setShowPolicyError(true);
                                    policyRef.current?.measureLayout(
                                        scrollViewRef.current,
                                        (x, y) => {
                                            scrollViewRef.current?.scrollTo({ y: y - 100, animated: true });
                                        },
                                        () => { }
                                    );
                                    setTimeout(() => setShowPolicyError(false), 3000);
                                    return;
                                }
                                // Proceed with purchase
                                if (selectedPlan.id === 'FREE_TRIAL') {
                                    handleStartTrial();
                                } else {
                                    handlePurchase();
                                }
                            }}
                            disabled={purchasing}
                        >
                            <Text style={styles.stickyButtonText}>
                                {purchasing ? 'Processing...' : 'Get Premium'}
                            </Text>
                            {!purchasing && <Icon name="arrow-forward" size={20} color="#fff" />}
                        </TouchableOpacity>
                    </View>
                )
            }
        </View>
    );
};

export default SubscriptionScreen;

/* =======================
   STYLES
======================= */
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8f9fa' },
    banner: {
        paddingHorizontal: 24,
        paddingBottom: 30,
        paddingTop: 30,
        alignItems: 'center',
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
    },
    bannerTitle: { fontSize: 22, fontFamily: 'Poppins-ExtraBold', color: '#fff', marginTop: 10, textAlign: 'center' },
    bannerSub: { color: '#fff', marginTop: 8, textAlign: 'center', lineHeight: 20, fontSize: 13, opacity: 0.95 },
    trustBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff',
        paddingVertical: 10,
        paddingHorizontal: 16,
        marginHorizontal: 20,
        marginTop: -20,
        borderRadius: 20,
        gap: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    trustText: {
        fontSize: 14,
        fontFamily: 'Poppins-Bold',
        color: '#111',
    },
    content: { padding: 20 },
    sectionTitle: { fontSize: 22, fontFamily: 'Poppins-ExtraBold', marginBottom: 16, color: '#111' },
    featureItem: { flexDirection: 'row', marginBottom: 14 },
    featureIcon: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    featureText: { fontSize: 16, fontFamily: 'Poppins-Bold', color: '#111' },
    featureSub: { fontSize: 14, color: '#666' },

    priceNote: { color: '#666', marginVertical: 10, marginBottom: 17, fontSize: 18 },
    planCard: {
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        overflow: 'visible', // For popular badge
    },
    planSelected: {
        borderColor: '#10B981',
        backgroundColor: '#ECFDF5',
        borderWidth: 2,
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
    popularText: { color: '#fff', fontSize: 11, fontFamily: 'Poppins-Bold', letterSpacing: 0.5 },
    trialBadge: {
        position: 'absolute',
        top: -10,
        right: 14,
        backgroundColor: '#10B981',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        shadowColor: '#10B981',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 4,
    },
    trialBadgeText: { color: '#fff', fontSize: 11, fontFamily: 'Poppins-Bold', letterSpacing: 0.5 },
    trialBenefitRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
        gap: 8,
    },
    trialBenefitText: {
        fontSize: 14,
        color: '#333',
        flex: 1,
    },
    planHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    planTitle: { fontSize: 18, fontFamily: 'Poppins-ExtraBold', color: '#000' },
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
    discountBadge: {
        backgroundColor: '#D1FAE5',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    discountText: {
        color: '#059669',
        fontSize: 12,
        fontFamily: 'Poppins-Bold',
    },
    offerDetailsContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 6,
        marginTop: 8,
        gap: 6,
    },
    offerDetailsText: {
        fontSize: 12,
        color: '#059669',
        fontFamily: 'Poppins-SemiBold',
        flex: 1,
    },
    priceLabel: {
        fontSize: 14,
        color: '#666',
    },
    originalPrice: {
        fontSize: 14,
        color: '#9CA3AF',
        textDecorationLine: 'line-through',
    },
    intermediatePrice: {
        fontSize: 13,
        color: '#6B7280',
        textDecorationLine: 'line-through',
    },
    bonusGiftContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F3E8FF',
        padding: 12,
        borderRadius: 12,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: '#E9D5FF',
        gap: 10,
    },
    bonusGiftText: {
        fontSize: 14,
        color: '#6B21A8',
        flex: 1,
        lineHeight: 20,
    },

    discountedPrice: {
        fontSize: 14,
        color: '#10B981',
        fontFamily: 'Poppins-SemiBold',
    },
    offerAmount: {
        fontSize: 14,
        color: '#EF4444',
        fontFamily: 'Poppins-Bold',
    },
    divider: {
        height: 1,
        backgroundColor: '#E5E7EB',
        marginVertical: 8,
    },
    finalLabel: {
        fontSize: 16,
        fontFamily: 'Poppins-ExtraBold',
        color: '#111',
    },
    finalPrice: {
        fontSize: 22,
        fontFamily: 'Poppins-ExtraBold',
        color: '#10B981',
    },


    policyContainer: {
        marginVertical: 8,
    },
    policyContainerError: {
        padding: 2,
    },
    policyErrorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
        backgroundColor: '#FEF2F2',
        padding: 2,
        borderRadius: 8,
    },
    policyErrorText: {
        flex: 1,
        color: '#EF4444',
        fontSize: 14,
        fontFamily: 'Poppins-SemiBold',
    },
    policy: { flexDirection: 'row', alignItems: 'center', marginVertical: 16, marginBottom: 60 },
    policyText: { marginLeft: 8, color: '#333' },
    link: { color: '#667eea', fontFamily: 'Poppins-Bold' },


    buyButton: {
        backgroundColor: '#10B981',
        paddingVertical: 18,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        marginTop: 10,
    },
    buyText: {
        color: '#fff',
        fontSize: 18,
        fontFamily: 'Poppins-ExtraBold',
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
        fontFamily: 'Poppins-Bold',
    },
    // ✅ Monthly Plan Popup Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 24,
        padding: 24,
        width: '100%',
        maxWidth: 400,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 10,
    },
    modalTitle: {
        fontSize: 24,
        fontFamily: 'Poppins-ExtraBold',
        color: '#111',
        textAlign: 'center',
        marginBottom: 8,
    },
    modalSubtitle: {
        fontSize: 15,
        color: '#666',
        textAlign: 'center',
        marginBottom: 24,
    },
    monthlyPlanCard: {
        padding: 20,
        borderRadius: 16,
        marginBottom: 20,
        alignItems: 'center',
    },
    monthlyPlanTitle: {
        fontSize: 20,
        fontFamily: 'Poppins-Bold',
        color: '#fff',
        marginBottom: 12,
    },
    monthlyPriceRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 8,
    },
    monthlyFinalPrice: {
        fontSize: 36,
        fontFamily: 'Poppins-ExtraBold',
        color: '#fff',
    },
    monthlyOriginalPrice: {
        fontSize: 20,
        color: '#fff',
        opacity: 0.7,
        textDecorationLine: 'line-through',
    },
    monthlyOfferBadge: {
        backgroundColor: '#FFD700',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
        marginTop: 8,
    },
    monthlyOfferText: {
        color: '#111',
        fontSize: 14,
        fontFamily: 'Poppins-Bold',
    },
    monthlyPlanSubtext: {
        color: '#fff',
        opacity: 0.9,
        marginTop: 8,
        fontSize: 14,
    },
    monthlyPurchaseButton: {
        backgroundColor: '#667eea',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
        marginBottom: 12,
    },
    monthlyPurchaseText: {
        color: '#fff',
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
    },
    monthlyDismissButton: {
        paddingVertical: 12,
        alignItems: 'center',
    },
    monthlyDismissText: {
        color: '#666',
        fontSize: 16,
    },
    // ✅ Comparison Table Styles
    comparisonSection: {
        marginTop: 1,
        marginBottom: 20,
    },
    comparisonTitle: {
        fontSize: 22,
        fontFamily: 'Poppins-ExtraBold',
        color: '#111',
        marginBottom: 20,
        textAlign: 'center',
    },
    comparisonHeader: {
        flexDirection: 'row',
        backgroundColor: '#f8f9fa',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderTopLeftRadius: 12,
        borderTopRightRadius: 12,
    },
    comparisonHeaderLeft: {
        flex: 2,
    },
    comparisonHeaderColumn: {
        flex: 1,
        alignItems: 'center',
    },
    premiumColumn: {
        backgroundColor: '#FFF4E6',
    },
    comparisonColumnTitle: {
        fontSize: 14,
        fontFamily: 'Poppins-Bold',
        color: '#111',
    },
    premiumColumnText: {
        color: '#6D3093',
    },
    categoryHeader: {
        fontSize: 12,
        fontFamily: 'Poppins-Bold',
        color: '#A855F',
        marginTop: 16,
        marginBottom: 8,
        paddingHorizontal: 16,
    },
    comparisonRow: {
        flexDirection: 'row',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
        alignItems: 'center',
    },
    featureNameColumn: {
        flex: 2,
    },
    featureName: {
        fontSize: 15,
        fontFamily: 'Poppins-SemiBold',
        color: '#111',
    },
    featureDescription: {
        fontSize: 12,
        color: '#666',
        marginTop: 2,
    },
    checkColumn: {
        flex: 1,
        alignItems: 'center',
    },
    premiumCheckColumn: {
        backgroundColor: '#FFF4E6',
    },
    limitedText: {
        fontSize: 12,
        color: '#666',
        textAlign: 'center',
    },
    premiumText: {
        fontSize: 12,
        color: '#F97316',
        fontFamily: 'Poppins-SemiBold',
        textAlign: 'center',
    },
    // ✅ Sticky Button Styles
    stickyButtonContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#fff',
        paddingHorizontal: 20,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: '#F3F4F6',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 100, // Higher than sheet overlay
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        zIndex: 110, // Ensure it sits on top of sheet
    },
    priceSelector: {
        marginBottom: 16,
    },
    stickyInfoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    stickyLeftInfo: {
        flex: 2,
        alignItems: 'flex-start',
    },
    stickyCenterArrow: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stickyRightInfo: {
        flex: 2,
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    stickyPlanName: {
        fontSize: 16,
        color: '#111',
        fontFamily: 'Poppins-Bold',
        marginBottom: 2,
    },
    stickyValidity: {
        fontSize: 12,
        color: '#6B7280',
        marginBottom: 4,
    },
    stickyPrice: {
        fontSize: 26,
        fontFamily: 'Poppins-ExtraBold',
        color: '#10B981',
    },
    recommendBadge: {
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#10B981',
    },
    recommendText: {
        color: '#10B981',
        fontSize: 12,
        fontFamily: 'Poppins-Bold',
    },
    stickyButton: {
        backgroundColor: '#111',
        paddingVertical: 16,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        width: '100%',
    },
    stickyButtonText: {
        color: '#fff',
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
    },
    // ✅ Sheet Styles
    sheetOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
        zIndex: 50, // Lower than sticky button
    },
    sheetContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 20,
        maxHeight: '85%',
        elevation: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
    },
    sheetHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    sheetTitle: {
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
        color: '#111',
    },
    priceSelector: {
        flex: 1,
        paddingRight: 10,
        justifyContent: 'center',
    },
});
