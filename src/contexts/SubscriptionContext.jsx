import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Platform, AppState } from "react-native";

import {
    startFreeTrial as startTrialAPI,
    getMe,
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

            // Backend enum: REGISTERED, PREMIUM, SUSPENDED, TRIALED
            // TRIALED is used for BOTH active and expired trials
            const backendStatus = data.status || "REGISTERED";

            const trialEnd = data.trialEndsAt ? new Date(data.trialEndsAt) : null;
            const premiumEnd = data.premiumExpiry
                ? new Date(data.premiumExpiry)
                : null;

            setSubscriptionStatus(backendStatus);
            setTrialEndsAt(trialEnd);
            setPremiumExpiry(premiumEnd);

            // ✅ Check if user has used trial based on trialEndsAt existence
            setHasUsedTrial(!!trialEnd);

            // Detect current plan by expiry
            if (premiumEnd) {
                const plan = Object.values(NEET_PLANS).find(
                    (p) => p.expiryDate.getTime() === premiumEnd.getTime()
                );
                setCurrentPlan(plan || null);
            } else {
                setCurrentPlan(null);
            }
        } catch (err) {
            console.error("Subscription check failed:", err);
            setSubscriptionStatus("REGISTERED");
        } finally {
            setIsLoading(false);
        }
    };

    // ✅ Fetch status on mount
    useEffect(() => {
        checkStatus();
    }, []);

    // ✅ Refresh status when app becomes active
    useEffect(() => {
        const subscription = AppState.addEventListener('change', (nextAppState) => {
            if (nextAppState === 'active') {
                console.log("📱 App became active - refreshing user status");
                checkStatus();
            }
        });

        return () => {
            subscription?.remove();
        };
    }, []);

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
            }}
        >
            {children}
        </SubscriptionContext.Provider>
    );
};
