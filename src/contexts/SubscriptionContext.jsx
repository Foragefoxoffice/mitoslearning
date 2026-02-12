import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Platform, AppState } from "react-native";

import {
    startFreeTrial as startTrialAPI,
    getMe,
    getActivePlans
} from "../utils/api";

import { verifyGoogleOneTimePurchase } from "../utils/api"; // 👈 your api.js method

export const SubscriptionContext = createContext();
export const useSubscription = () => useContext(SubscriptionContext);

/* ======================================================
   NEET PLANS (FRONTEND DISPLAY ONLY)
====================================================== */

export const NEET_PLANS = {
    NEET_2026: {
        id: "neet_2026",
        name: "NEET 2026 Plan",
        price: 1399,
        originalPrice: 2499,
        expiryDate: new Date("2026-06-01"),
        description: "Access until June 1, 2026",
    },
    NEET_2027: {
        id: "neet_2027",
        name: "NEET 2027 Plan",
        price: 3599,
        originalPrice: 4999,
        expiryDate: new Date("2027-06-01"),
        description: "Access until June 1, 2027",
    },
    NEET_2028: {
        id: "neet_2028",
        name: "NEET 2028 Plan",
        price: 6299,
        originalPrice: 7999,
        expiryDate: new Date("2028-06-01"),
        description: "Access until June 1, 2028",
    },
};

// Pricing options with offer details for UI display
export const PRICE_PLANS = [
    {
        id: 'neet_2026_product',
        title: 'NEET 2026',
        year: '2026',
        subtitle: 'Best for Class 12',
        price: 1399,
        originalPrice: 2499,
        offerPercent: 20,
        offerAmount: 280,
        finalPrice: 1119,
    },
    {
        id: 'neet_2027_product',
        title: 'NEET 2027',
        year: '2027',
        subtitle: 'Class 11 + 12 Full Prep',
        price: 3599,
        originalPrice: 4999,
        popular: true,
        offerPercent: 20,
        offerAmount: 720,
        finalPrice: 2879,
    },
    {
        id: 'neet_2028_product',
        title: 'NEET 2028',
        year: '2028',
        subtitle: 'Foundation (Class 10+)',
        price: 6299,
        originalPrice: 7999,
        offerPercent: 20,
        offerAmount: 1260,
        finalPrice: 5039,
    },
];

/* ======================================================
   PROVIDER
====================================================== */

export const SubscriptionProvider = ({ children }) => {
    const [subscriptionStatus, setSubscriptionStatus] = useState("loading");
    const [premiumExpiry, setPremiumExpiry] = useState(null);
    const [trialEndsAt, setTrialEndsAt] = useState(null);
    const [currentPlan, setCurrentPlan] = useState(null);
    const [hasUsedTrial, setHasUsedTrial] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [currentUserId, setCurrentUserId] = useState(null);
    const [plans, setPlans] = useState([]); // ✅ Fully dynamic - no hardcoded fallback
    const [plansLoading, setPlansLoading] = useState(false);
    const [monthlyPlan, setMonthlyPlan] = useState(null); // ✅ Store monthly plan separately

    /* ======================================================
       FETCH ACTIVE PLANS FROM BACKEND
    ====================================================== */
    const fetchPlans = async () => {
        try {
            setPlansLoading(true);
           
            const platform = Platform.OS === 'android' ? 'ANDROID' : Platform.OS === 'ios' ? 'IOS' : 'WEB';
            const backendPlans = await getActivePlans(platform);
            console.log("backendPlans", backendPlans);
            // Transform backend plans to UI format
            const transformedPlans = backendPlans.map(plan => {
                const platformPrice = plan.prices?.[0]; // Get first price for this platform
                if (!platformPrice) return null;

                // Extract year from title or expiresAt
                const year = plan.title.match(/\d{4}/)?.[0] ||
                    new Date(plan.expiresAt).getFullYear().toString();

                // ✅ Use backend offer values if available, otherwise fallback for backward compatibility
                const finalPrice = platformPrice.finalPrice || platformPrice.price;
                const originalPrice = platformPrice.mrp || platformPrice.originalPrice || platformPrice.price;
                const discountedPrice = platformPrice.discountedPrice || platformPrice.price;
                const offerPercent = platformPrice.additionalOfferPercent || platformPrice.offerPercent || 0;
                const offerAmount = platformPrice.offerAmount || 0;

                return {
                    id: (platformPrice.productId || `plan_${plan.id}`).trim(),
                    title: plan.title.replace(' Plan', ''),
                    year: year,
                    subtitle: plan.code.includes('2026') ? 'Best for Class 12' :
                        plan.code.includes('2027') ? 'Class 11 + 12 Full Prep' :
                            'Foundation (Class 10+)',
                    price: discountedPrice, // Using discounted price as base price reference
                    originalPrice: originalPrice,
                    discountedPrice: discountedPrice, // ✅ Expose discounted price
                    popular: plan.code.includes('2027'), // Mark 2027 as popular
                    offerPercent: offerPercent,
                    offerAmount: offerAmount,
                    finalPrice: finalPrice,
                    expiresAt: plan.expiresAt,
                    planId: plan.id,
                    priceId: platformPrice.id,
                };
            }).filter(Boolean); // Remove null entries

            // ✅ Separate monthly and yearly plans
            const yearlyPlans = transformedPlans.filter(plan => !plan.title.toUpperCase().includes('MONTH'));
            const monthlyPlans = transformedPlans.filter(plan => plan.title.toUpperCase().includes('MONTH'));

            console.log('✅ Loaded dynamic plans from backend:', transformedPlans.length);
            console.log('📅 Yearly plans:', yearlyPlans.length, '| Monthly plans:', monthlyPlans.length);

            setPlans(yearlyPlans); // Only show yearly plans in main list
            setMonthlyPlan(monthlyPlans[0] || null); // Store first monthly plan for popup

            // ✅ Extract product IDs and load them in PaymentService (include all plans)
            const productIds = backendPlans
                .map(plan => plan.prices?.[0]?.productId?.trim())
                .filter(Boolean); // Remove nulls/undefined

            if (productIds.length > 0) {
                console.log('📦 Loading product IDs in PaymentService:', productIds);
                const PaymentService = require('../utils/PaymentService').default;
                await PaymentService.loadProducts(productIds);
            }
        } catch (error) {
            console.error('❌ Failed to fetch plans from backend:', error);
            setPlans([]); // Set empty array on error - fully dynamic
        } finally {
            setPlansLoading(false);
        }
    };

    /* ======================================================
       LOAD STATUS FROM BACKEND
    ====================================================== */

    const checkStatus = async () => {
        try {
            setIsLoading(true);

            const token = await AsyncStorage.getItem("token");
            if (!token) {
                setSubscriptionStatus("REGISTERED");
                return;
            }

            const res = await getMe();
            const data = res?.data || res;

            console.log("🔄 Refreshed user status from backend:", data.status);

            // Check if user changed (logout/login with different account)
            // Only reset if we had a previous user AND it's different from current
            if (currentUserId && data.id && currentUserId !== data.id) {
                console.log("🔄 User changed - resetting subscription data");
                // Reset all state for new user
                setSubscriptionStatus("loading");
                setPremiumExpiry(null);
                setTrialEndsAt(null);
                setCurrentPlan(null);
                setHasUsedTrial(false);
            }

            // Update current user ID (only if we got a valid ID)
            if (data.id) {
                setCurrentUserId(data.id);
            }

            // Backend enum: REGISTERED, PREMIUM, SUSPENDED, TRIALED
            // TRIALED is used for BOTH active and expired trials
            const backendStatus = data.status || "REGISTERED";

            const trialEnd = data.trialEndsAt ? new Date(data.trialEndsAt) : null;
            const premiumEnd = data.premiumExpiry
                ? new Date(data.premiumExpiry)
                : null;

            // ✅ Only update state if values changed (prevents unnecessary re-renders)
            if (subscriptionStatus !== backendStatus) {
                setSubscriptionStatus(backendStatus);
            }

            if (trialEndsAt?.getTime() !== trialEnd?.getTime()) {
                setTrialEndsAt(trialEnd);
            }

            if (premiumExpiry?.getTime() !== premiumEnd?.getTime()) {
                setPremiumExpiry(premiumEnd);
            }

            // ✅ Check if user has used trial based on trialEndsAt existence
            const hasTrialHistory = !!trialEnd;
            if (hasUsedTrial !== hasTrialHistory) {
                setHasUsedTrial(hasTrialHistory);
            }

            // Detect current plan by expiry
            if (premiumEnd) {
                const plan = Object.values(NEET_PLANS).find(
                    (p) => p.expiryDate.getTime() === premiumEnd.getTime()
                );
                if (currentPlan?.id !== plan?.id) {
                    setCurrentPlan(plan || null);
                }
            } else if (currentPlan !== null) {
                setCurrentPlan(null);
            }
        } catch (err) {
            console.error("Subscription check failed:", err);
            if (subscriptionStatus !== "REGISTERED") {
                setSubscriptionStatus("REGISTERED");
            }
        } finally {
            setIsLoading(false);
        }
    };

    // ✅ Fetch status and plans on mount
    useEffect(() => {
        checkStatus();
        fetchPlans();
    }, []);

    // ✅ Detect logout and login - refresh data when token changes
    useEffect(() => {
        const checkTokenChange = async () => {
            const token = await AsyncStorage.getItem("token");

            if (!token && currentUserId) {
                // User logged out - reset everything
                console.log("🚪 User logged out - resetting subscription data");
                setCurrentUserId(null);
                setSubscriptionStatus("REGISTERED");
                setPremiumExpiry(null);
                setTrialEndsAt(null);
                setCurrentPlan(null);
                setHasUsedTrial(false);
            } else if (token && !currentUserId) {
                // User just logged in - fetch fresh data
                console.log("🔑 User logged in - fetching subscription data");
                checkStatus();
            }
        };

        const interval = setInterval(checkTokenChange, 1000);
        return () => clearInterval(interval);
    }, [currentUserId]);

    // ❌ DISABLED: Refresh status when app becomes active (causes unwanted refreshes)
    // useEffect(() => {
    //     const subscription = AppState.addEventListener('change', (nextAppState) => {
    //         if (nextAppState === 'active') {
    //             console.log("📱 App became active - refreshing user status");
    //             checkStatus();
    //         }
    //     });

    //     return () => {
    //         subscription?.remove();
    //     };
    // }, []);

    /* ======================================================
       START FREE TRIAL
    ====================================================== */

    const activateTrial = async () => {
        try {
            setIsLoading(true);
            await startTrialAPI();
            await checkStatus();
            return true;
        } catch (err) {
            console.error("Trial error:", err);
            throw err;
        } finally {
            setIsLoading(false);
        }
    };

    /* ======================================================
       GOOGLE PLAY VERIFICATION (ONE-TIME PURCHASE)
    ====================================================== */

    const verifyGooglePurchase = async (purchase) => {
        try {
            if (Platform.OS !== "android") return false;

            const payload = {
                purchaseToken: purchase.purchaseToken,
                productId: purchase.productId,
                packageName: purchase.packageNameAndroid,
            };

            await verifyGoogleOneTimePurchase(payload);

            // 🔄 Refresh status from backend
            await checkStatus();

            return true;
        } catch (err) {
            console.error("Google verify failed:", err);
            Alert.alert(
                "Verification Failed",
                "Payment was received but verification failed. Please contact support."
            );
            return false;
        }
    };

    /* ======================================================
       HELPERS
    ====================================================== */

    const getDaysRemaining = () => {
        const now = new Date();

        if ((subscriptionStatus === "TRIAL" || subscriptionStatus === "TRIALED") && trialEndsAt) {
            return Math.ceil((trialEndsAt - now) / (1000 * 60 * 60 * 24));
        }

        if (subscriptionStatus === "PREMIUM" && premiumExpiry) {
            return Math.ceil((premiumExpiry - now) / (1000 * 60 * 60 * 24));
        }

        return 0;
    };

    // ✅ Check if user has premium access
    // TRIALED status is used for BOTH active and expired trials
    // Must check trialEndsAt date to determine if trial is still active
    const getIsPremium = () => {
        if (subscriptionStatus === "PREMIUM") return true;

        if (subscriptionStatus === "TRIALED" && trialEndsAt) {
            const now = new Date();
            return trialEndsAt > now; // Active if trial hasn't expired yet
        }

        return false;
    };

    const isPremium = getIsPremium();

    // ✅ Helper: Check if trial is currently active
    const isTrialActive = () => {
        if (subscriptionStatus !== "TRIALED") return false;
        if (!trialEndsAt) return false;
        const now = new Date();
        return trialEndsAt > now;
    };

    // ✅ Helper: Check if trial has expired
    const isTrialExpired = () => {
        if (subscriptionStatus !== "TRIALED") return false;
        if (!trialEndsAt) return false;
        const now = new Date();
        return trialEndsAt < now;
    };

    /* ======================================================
       CONTEXT VALUE
    ====================================================== */

    return (
        <SubscriptionContext.Provider
            value={{
                subscriptionStatus,
                premiumExpiry,
                trialEndsAt,
                currentPlan,
                hasUsedTrial,
                isLoading,
                isPremium,
                isTrialActive: isTrialActive(),
                isTrialExpired: isTrialExpired(),
                checkStatus,
                activateTrial,
                verifyGooglePurchase, // 🔥 USED BY PaymentService
                getDaysRemaining,
                NEET_PLANS,
                plans, // ✅ Dynamic plans from backend
                plansLoading, // ✅ Loading state for plans
                monthlyPlan, // ✅ Monthly plan for exit popup
                fetchPlans, // ✅ Refresh plans function
            }}
        >
            {children}
        </SubscriptionContext.Provider>
    );
};
