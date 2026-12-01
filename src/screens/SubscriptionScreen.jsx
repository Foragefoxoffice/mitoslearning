import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    Modal,
    BackHandler,
    StatusBar,
    useWindowDimensions,
    Image,
    Dimensions,
    Platform,
    Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePreventRemove } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import Fontisto from 'react-native-vector-icons/Fontisto';
import { useSubscription } from '../contexts/SubscriptionContext';
import { usePayment } from '../contexts/PaymentContext';
import { startFreeTrial, fetchSubscriptionFeatures, fetchUpsellBanners } from '../utils/api';
import { bannerMatchesPlatform } from '../utils/bannerPlatform';
import { IMAGE_BASE_URL } from '../config';

const SWIDTH = Dimensions.get('window').width;
const SUB_BANNER_W = SWIDTH;
const SUB_BANNER_H = Math.round(SUB_BANNER_W * 0.48);

function SegmentBannerCarousel({ banners }) {
    const [activeIndex, setActiveIndex] = useState(0);
    const ref = useRef(null);
    const valid = banners.filter(b => b?.imageUrl);
    const onScroll = useCallback((e) => {
        setActiveIndex(Math.round(e.nativeEvent.contentOffset.x / SUB_BANNER_W));
    }, []);
    // After all hooks — returning before useCallback crashed the screen
    // ("Rendered more hooks…") when banners arrived after the first render.
    if (!valid.length) return null;
    return (
        <View style={subBannerStyles.wrapper}>
            <ScrollView
                ref={ref}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={onScroll}
                snapToInterval={SUB_BANNER_W}
                decelerationRate="fast"
            >
                {valid.map((b, i) => {
                    const fullUrl = b.imageUrl.startsWith('http') ? b.imageUrl : `${IMAGE_BASE_URL}${b.imageUrl}`;
                    return (
                        <View key={i} style={subBannerStyles.slide}>
                            <Image source={{ uri: fullUrl }} style={subBannerStyles.image} resizeMode="cover" />
                        </View>
                    );
                })}
            </ScrollView>
            {valid.length > 1 && (
                <View style={subBannerStyles.dots}>
                    {valid.map((_, i) => (
                        <View key={i} style={[subBannerStyles.dot, i === activeIndex && subBannerStyles.dotActive]} />
                    ))}
                </View>
            )}
        </View>
    );
}

const subBannerStyles = StyleSheet.create({
    wrapper: {
        width: SWIDTH,
        height: SUB_BANNER_H,
        overflow: 'hidden',
    },
    slide: { width: SUB_BANNER_W, height: SUB_BANNER_H },
    image: { width: SUB_BANNER_W, height: SUB_BANNER_H },
    dots: {
        position: 'absolute', bottom: 8, left: 0, right: 0,
        flexDirection: 'row', justifyContent: 'center', gap: 6,
    },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
    dotActive: { width: 20, backgroundColor: '#fff' },
});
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
   FEATURE COMPARISON (fallback if API not available)
======================= */
const FALLBACK_COMPARISON_FEATURES = [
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
            { name: 'Line by Line NCERT Qs', free: '8000 Selected Qs', premium: '42000+ Complete Qs' },
            { name: 'Multiple Statement Qs', free: false, premium: true },
            { name: 'Correct-Incorrect Statement Qs', free: false, premium: true },
            { name: 'Theoretical and Analytical Qs', free: false, premium: true },
            { name: 'High Value Numerical Qs for Phy and Chem', free: false, premium: true },
            { name: 'Odd One Out, Fillups and Match Qs', free: false, premium: true },
            { name: 'Picture Based Qs', free: false, premium: true },
            { name: 'Topic-Wise Qs from each Chapter', free: 'Limited', premium: true },
            { name: 'Assertion & Reason Qs', free: 'Limited', premium: true },
            { name: '35 years NEET PYQs', free: true, premium: true },
            { name: 'JEE Mains PYQs', free: false, premium: true },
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
    const { purchaseWithApple } = usePayment();


    const [selectedPlan, setSelectedPlan] = useState(null);
    const [purchasing, setPurchasing] = useState(false);
    const [showMonthlyPopup, setShowMonthlyPopup] = useState(false);
    const [showPolicyConfirm, setShowPolicyConfirm] = useState(false);
    const [pendingPurchasePlan, setPendingPurchasePlan] = useState(null);
    const [showPlanSelector, setShowPlanSelector] = useState(false);
    const [allowBackNavigation, setAllowBackNavigation] = useState(false);
    const [isHeaderStuck, setIsHeaderStuck] = useState(false);
    const [comparisonFeatures, setComparisonFeatures] = useState(FALLBACK_COMPARISON_FEATURES);
    const [segmentBanners, setSegmentBanners] = useState([]);
    const scrollViewRef = useRef(null);
    // iOS can't present a Modal (or the StoreKit sheet) while another Modal
    // is still animating out — it silently never appears. A fixed delay
    // raced the slide-out and lost on slower devices, so the monthly plan
    // button did nothing. Instead, queue the next step and run it from the
    // closing Modal's onDismiss (fires once it's fully gone), with a long
    // fallback in case onDismiss doesn't fire.
    const afterDismissRef = useRef(null);
    const runAfterDismiss = useCallback((fn) => {
        let done = false;
        const run = () => {
            if (done) return;
            done = true;
            afterDismissRef.current = null;
            fn();
        };
        afterDismissRef.current = run;
        setTimeout(run, 1000);
    }, []);
    const flushAfterDismiss = useCallback(() => {
        afterDismissRef.current?.();
    }, []);
    const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation
    const { height: windowHeight } = useWindowDimensions(); // ✅ For sheet scroll height

    const availablePlans = plans;
    const effectiveMonthlyPlan = monthlyPlan;

    useEffect(() => {
        checkStatus();

        // Auto-select plan if passed from AppHeader or PremiumModal
        if (route.params?.selectedPlan) {
            setSelectedPlan(route.params.selectedPlan);
        }
    }, [route.params?.selectedPlan]);

    // Fetch dynamic feature comparison from backend; fall back to hardcoded on error
    useEffect(() => {
        fetchSubscriptionFeatures()
            .then((categories) => {
                if (categories && categories.length > 0) {
                    const mapped = categories.map((cat) => ({
                        category: cat.name,
                        features: cat.features.map((f) => ({
                            name: f.name,
                            free: f.freeValue === 'true' ? true : f.freeValue === 'false' ? false : f.freeValue,
                            premium: f.premValue === 'true' ? true : f.premValue === 'false' ? false : f.premValue,
                        })),
                    }));
                    setComparisonFeatures(mapped);
                }
            })
            .catch(() => {
                // keep fallback
            });
    }, []);

    // ✅ Handle hardware back button
    useEffect(() => {
        const backHandler = BackHandler.addEventListener(
            'hardwareBackPress',
            () => {
                if (allowBackNavigation) {
                    return false; // Allow default back
                }
                if (effectiveMonthlyPlan && !isPremium) {
                    setShowMonthlyPopup(true);
                    return true; // Prevent default back
                }
                return false; // Allow default back
            }
        );

        return () => backHandler.remove();
    }, [effectiveMonthlyPlan, isPremium, allowBackNavigation]);

    // ✅ Handle header back button
    useEffect(() => {
        const unsubscribe = navigation.addListener('beforeRemove', (e) => {
            if (allowBackNavigation) {
                return; // Allow navigation
            }
            if (effectiveMonthlyPlan && !isPremium) {
                e.preventDefault();
                setShowMonthlyPopup(true);
            }
        });

        return unsubscribe;
    }, [navigation, effectiveMonthlyPlan, isPremium, allowBackNavigation]);

    // ✅ iOS-only: the listener above doesn't reliably block native-stack's
    // interactive swipe-back gesture on iOS (only a discrete back-button
    // tap), so the monthly-plan popup could be skipped entirely. Android is
    // unaffected — this hook is inert there since preventRemove is always
    // false on Android.
    usePreventRemove(
        Platform.OS === 'ios' && !allowBackNavigation && !!effectiveMonthlyPlan && !isPremium,
        () => setShowMonthlyPopup(true)
    );

    // ✅ Auto-select plan — 2027 by default, matching the app's current
    // target cohort, regardless of user class. Falls back to the old
    // class-based heuristic only if no 2027 plan exists in the data
    // (e.g. it's been retired) rather than leaving nothing selected.
    useEffect(() => {
        const autoSelect = async () => {
            if (availablePlans.length > 0 && !selectedPlan && !route.params?.selectedPlan) {
                const plan2027 = availablePlans.find((p) => p.title?.includes("2027"));
                if (plan2027) {
                    setSelectedPlan(plan2027);
                    return;
                }

                try {
                    const cls = await AsyncStorage.getItem("userClass");
                    const sortedPlans = [...availablePlans].sort((a, b) => a.finalPrice - b.finalPrice);

                    if (sortedPlans.length === 0) return;

                    if (cls === "REPEATER") {
                        // Lowest
                        setSelectedPlan(sortedPlans[0]);
                    } else if (cls === "CLASS_11") {
                        // Highest
                        setSelectedPlan(sortedPlans[sortedPlans.length - 1]);
                    } else if (cls === "CLASS_12") {
                        // Middle
                        const midIndex = Math.floor(sortedPlans.length / 2);
                        setSelectedPlan(sortedPlans[midIndex]);
                    } else {
                        const midIndex = Math.floor(sortedPlans.length / 2);
                        setSelectedPlan(sortedPlans[midIndex]);
                    }
                } catch (e) {
                    console.log("Error auto-selecting plan:", e);
                }
            }
        };

        // Only run once when plans are loaded
        if (availablePlans.length > 0 && !selectedPlan) {
            autoSelect();
        }
    }, [availablePlans]);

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

    // Fetch upsell banners for this user's segment
    useEffect(() => {
        const segment = isPremium ? 'PREMIUM'
            : isTrialRunning ? 'ACTIVE_TRIAL'
            : isTrialExpired ? 'TRIAL_EXPIRED'
            : subscriptionStatus === 'SUSPENDED' ? 'SUSPENDED'
            : 'REGISTERED';
        if (!segment) return;
        fetchUpsellBanners(segment)
            .then(data => setSegmentBanners(Array.isArray(data) ? data.filter(b => b.isActive && bannerMatchesPlatform(b)) : []))
            .catch(() => {});
    }, [subscriptionStatus, isTrialRunning, isTrialExpired, isPremium]);

    const formatDate = (d) =>
        new Date(d).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });

    // iOS skips the Test Series upsell screen entirely (no Razorpay add-ons
    // are offered there) and purchases the plan directly via Apple IAP.
    const purchaseNow = async (plan) => {
        try {
            setPurchasing(true);
            await purchaseWithApple(plan);
            await checkStatus();
            navigation.replace('MainApp');
        } catch (e) {
            if (e?.code !== 'E_USER_CANCELLED') {
                Alert.alert('Purchase Failed', getSanitizedErrorMessage(e));
            }
        } finally {
            setPurchasing(false);
        }
    };

    // iOS has no screen of its own to host a Terms/Privacy checkbox (it
    // skips TestSeriesUpsellScreen entirely), so it's asked for here instead.
    // Android is unaffected — its checkbox stays on TestSeriesUpsellScreen.
    const confirmPoliciesThenPurchase = (plan) => {
        setPendingPurchasePlan(plan);
        setShowPolicyConfirm(true);
    };

    const handlePurchase = () => {
        if (!selectedPlan) return;
        if (Platform.OS === 'ios') {
            return confirmPoliciesThenPurchase(selectedPlan);
        }
        navigation.navigate('TestSeriesUpsell', { plan: selectedPlan });
    };

    const handleStartTrial = async () => {
        try {
            setPurchasing(true);
            await startFreeTrial();
            await checkStatus();
            Alert.alert('Success', '🎉 Your 10-day free trial has been activated!');
            navigation.replace('MainApp');
        } catch (e) {
            console.error('Trial activation error:', e);
            Alert.alert('Trial Activation Failed', getSanitizedErrorMessage(e));
        } finally {
            setPurchasing(false);
        }
    };

    const handleMonthlyPurchase = () => {
        if (!effectiveMonthlyPlan) return;
        setShowMonthlyPopup(false);
        if (Platform.OS === 'ios') {
            // Open the policy confirm only once this popup has fully closed.
            const plan = effectiveMonthlyPlan;
            runAfterDismiss(() => confirmPoliciesThenPurchase(plan));
            return;
        }
        navigation.navigate('TestSeriesUpsell', { plan: effectiveMonthlyPlan });
    };

    // ✅ Close/back button — this screen has headerShown: false (no
    // navigator back button) and its only other exits (hardware back on
    // Android, swipe-back on iOS) are intentionally intercepted below to
    // show the monthly-plan exit popup first. This button triggers that
    // exact same check rather than silently bypassing it, so a visible
    // way to leave doesn't undercut the existing exit-intent logic.
    const handleClose = () => {
        if (effectiveMonthlyPlan && !isPremium) {
            setShowMonthlyPopup(true);
            return;
        }
        navigation.goBack();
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
            {/* ✅ Close button — this screen has no navigator header, and
                the hardware/swipe back paths below intentionally show the
                monthly-plan popup first, so there's otherwise no visible
                way to leave. Fixed above the scroll content, always tappable. */}
            <TouchableOpacity
                style={[styles.closeButton, { top: insets.top + 12 }]}
                onPress={handleClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
                <Icon name="close" size={22} color="#fff" />
            </TouchableOpacity>

            <ScrollView
                ref={scrollViewRef}
                style={styles.container}
                contentContainerStyle={{ paddingBottom: 220 + insets.bottom }}
                stickyHeaderIndices={[3]} // Index 3 is the sticky comparison header
                showsVerticalScrollIndicator={false}
                onScroll={handleScroll}
                scrollEventThrottle={16}
            >

                {/* ================= TOP SECTION (Index 0) ================= */}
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
                    style={[styles.banner, { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }]}
                >
                    {/* Banner carousel inside gradient */}
                    {segmentBanners.length > 0 && (
                        <SegmentBannerCarousel banners={segmentBanners} />
                    )}
                </LinearGradient>

                {/* Trusted by NEET Toppers Badge (Index 1) */}
                <View style={styles.trustBadge}>
                    <Icon name="trophy" size={20} color="#F59E0B" />
                    <Text style={styles.trustText}>Trusted by NEET Toppers</Text>
                </View>

                {/* Content Part 1: Comparison Title (Index 2) */}
                <View style={[styles.content, { paddingBottom: 0, paddingTop: 8 }]}>
                    <View style={[styles.comparisonSection, { marginBottom: 0 }]}>
                        <Text style={styles.comparisonTitle}>Mitos Premium</Text>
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

                        </>
                    )}
                </View>

                {/* ✅ iOS-ONLY: TERMS & PRIVACY POLICY CONFIRM (before Apple IAP) */}
                <Modal
                    visible={showPolicyConfirm}
                    transparent
                    animationType="fade"
                    onDismiss={flushAfterDismiss}
                    onRequestClose={() => setShowPolicyConfirm(false)}
                >
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitle}>Terms & Privacy Policy</Text>
                            <Text style={styles.policyModalText}>
                                By continuing, you agree to our{' '}
                                <Text
                                    style={styles.policyModalLink}
                                    onPress={() => Linking.openURL(`${IMAGE_BASE_URL}/terms`)}
                                >
                                    Terms of Service
                                </Text>
                                {' '}and{' '}
                                <Text
                                    style={styles.policyModalLink}
                                    onPress={() => Linking.openURL(`${IMAGE_BASE_URL}/privacy`)}
                                >
                                    Privacy Policy
                                </Text>
                                .
                            </Text>
                            <View style={styles.policyModalButtonRow}>
                                <TouchableOpacity
                                    style={styles.policyModalCancelBtn}
                                    onPress={() => setShowPolicyConfirm(false)}
                                >
                                    <Text style={styles.policyModalCancelText}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.policyModalContinueBtn}
                                    onPress={() => {
                                        // Present the StoreKit sheet only once this modal has
                                        // fully closed — same iOS modal-overlap issue as above.
                                        const plan = pendingPurchasePlan;
                                        runAfterDismiss(() => purchaseNow(plan));
                                        setShowPolicyConfirm(false);
                                    }}
                                >
                                    <Text style={styles.policyModalContinueText}>Continue</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>

                {/* ✅ MONTHLY PLAN EXIT POPUP */}
                <Modal
                    visible={showMonthlyPopup}
                    transparent
                    animationType="slide"
                    onDismiss={flushAfterDismiss}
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
                            {effectiveMonthlyPlan && (
                                <LinearGradient
                                    colors={['#667eea', '#764ba2']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={styles.monthlyPlanCard}
                                >
                                    <Text style={styles.monthlyPlanTitle}>{effectiveMonthlyPlan.title}</Text>

                                    <View style={styles.monthlyPriceRow}>
                                        <Text style={styles.monthlyFinalPrice}>₹{effectiveMonthlyPlan.finalPrice}</Text>
                                        {effectiveMonthlyPlan.originalPrice > effectiveMonthlyPlan.finalPrice && (
                                            <Text style={styles.monthlyOriginalPrice}>₹{effectiveMonthlyPlan.originalPrice}</Text>
                                        )}
                                    </View>

                                    {effectiveMonthlyPlan.offerPercent > 0 && (
                                        <View style={styles.monthlyOfferBadge}>
                                            <Text style={styles.monthlyOfferText}>{effectiveMonthlyPlan.offerPercent}% OFF</Text>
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
                        <View style={[styles.sheetContent, { paddingBottom: insets.bottom || 16 }]}>
                            <View style={styles.sheetHeader}>
                                <Text style={styles.sheetTitle}>Choose a Plan</Text>
                                <TouchableOpacity onPress={() => setShowPlanSelector(false)}>
                                    <Icon name="close" size={24} color="#333" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView
                                style={{ maxHeight: windowHeight * 0.75 }}
                                contentContainerStyle={{ paddingBottom: 24 }}
                                showsVerticalScrollIndicator={false}
                            >
                                {availablePlans.map(plan => {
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
                    <View style={[styles.stickyButtonContainer, { paddingBottom: insets.bottom || 12 }]}>
                        <TouchableOpacity
                            style={styles.priceSelector}
                            onPress={() => setShowPlanSelector(!showPlanSelector)}
                            activeOpacity={0.8}
                        >
                            <View style={styles.stickyInfoRow}>
                                {/* Left: Plan Details */}
                                <View style={styles.stickyLeftInfo}>
                                    <Text style={styles.stickyPlanName} numberOfLines={1} ellipsizeMode="tail">{selectedPlan.title}</Text>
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

            {/* ✅ RAZORPAY WEBVIEW MODAL */}
        </View>
    );
};

export default SubscriptionScreen;

/* =======================
   STYLES
======================= */
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8f9fa' },
    closeButton: {
        position: 'absolute',
        right: 16,
        zIndex: 300,
        elevation: 300, // must clear stickyButtonContainer (100) and sheetOverlay (200)
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(0, 0, 0, 0.35)',
        alignItems: 'center',
        justifyContent: 'center',
    },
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
        marginVertical: 4,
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
    policy: { flexDirection: 'row', alignItems: 'center', marginVertical: 8 },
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
    policyModalText: {
        fontSize: 15,
        color: '#444',
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 24,
    },
    policyModalLink: {
        color: '#667eea',
        fontFamily: 'Poppins-SemiBold',
    },
    policyModalButtonRow: {
        flexDirection: 'row',
        gap: 12,
    },
    policyModalCancelBtn: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 14,
        alignItems: 'center',
        backgroundColor: '#F3F4F6',
    },
    policyModalCancelText: {
        color: '#374151',
        fontFamily: 'Poppins-SemiBold',
        fontSize: 15,
    },
    policyModalContinueBtn: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 14,
        alignItems: 'center',
        backgroundColor: '#667eea',
    },
    policyModalContinueText: {
        color: '#fff',
        fontFamily: 'Poppins-ExtraBold',
        fontSize: 15,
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
        marginBottom: 10,
    },
    comparisonTitle: {
        fontSize: 22,
        fontFamily: 'Poppins-ExtraBold',
        color: '#111',
        marginBottom: 4,
        textAlign: 'center',
    },
    comparisonHeader: {
        flexDirection: 'row',
        backgroundColor: '#f8f9fa',
        paddingVertical: 8,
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
        marginTop: 6,
        marginBottom: 3,
        paddingHorizontal: 16,
    },
    comparisonRow: {
        flexDirection: 'row',
        paddingVertical: 7,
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
        paddingTop: 8,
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
        marginBottom: 8,
    },
    stickyInfoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    stickyLeftInfo: {
        flex: 1,
        alignItems: 'flex-start',
    },
    stickyCenterArrow: {
        paddingHorizontal: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stickyRightInfo: {
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    stickyPlanName: {
        fontSize: 16,
        color: '#111',
        fontFamily: 'Poppins-Bold',
        marginBottom: 0,
    },
    stickyValidity: {
        fontSize: 12,
        color: '#6B7280',
        marginBottom: 2,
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
        paddingVertical: 12,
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
        zIndex: 200, // Higher than sticky button (110)
        elevation: 200, // Android: must be higher than sticky button (100)
    },
    sheetContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 20,
        maxHeight: '92%',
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
    webViewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#F3F4F6',
        elevation: 2,
    },
    webViewBackBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: '#F3F4F6',
        alignItems: 'center',
        justifyContent: 'center',
    },
    webViewTitle: {
        flex: 1,
        fontSize: 16,
        fontFamily: 'Poppins-Bold',
        color: '#111827',
    },
});
