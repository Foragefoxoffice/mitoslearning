import React, { createContext, useState, useEffect, useContext } from 'react';
import { validateSubscription, startFreeTrial as startTrialAPI, verifyGoogleSubscription, verifyAppleSubscription, getMe } from '../utils/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SubscriptionContext = createContext();

export const useSubscription = () => useContext(SubscriptionContext);

// NEET Plan Configurations
export const NEET_PLANS = {
    NEET_2026: {
        id: 'neet_2026_plan',
        name: 'NEET 2026 Plan',
        price: 1399,
        originalPrice: 2499,
        expiryDate: new Date('2026-06-01'),
        description: 'Access until June 1, 2026',
    },
    NEET_2027: {
        id: 'neet_2027_plan',
        name: 'NEET 2027 Plan',
        price: 3599,
        originalPrice: 4999,
        expiryDate: new Date('2027-06-01'),
        description: 'Access until June 1, 2027',
    },
    NEET_2028: {
        id: 'neet_2028_plan',
        name: 'NEET 2028 Plan',
        price: 6299,
        originalPrice: 7999,
        expiryDate: new Date('2028-06-01'),
        description: 'Access until June 1, 2028',
    },
};

export const SubscriptionProvider = ({ children }) => {
    const [subscriptionStatus, setSubscriptionStatus] = useState('loading'); // 'loading', 'REGISTERED', 'TRIAL', 'PREMIUM'
    const [premiumExpiry, setPremiumExpiry] = useState(null);
    const [trialEndsAt, setTrialEndsAt] = useState(null);
    const [currentPlan, setCurrentPlan] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [hasUsedTrial, setHasUsedTrial] = useState(false);

    const checkStatus = async () => {
        try {
            setIsLoading(true);
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                setSubscriptionStatus('REGISTERED');
                setIsLoading(false);
                return;
            }

            const res = await getMe();
            const data = res?.data || res;
            console.log("DEBUG: SubscriptionContext getMe Data:", data);
            console.log("DEBUG: SubscriptionContext getMe Status:", data?.status);

            let calculatedStatus = data.status || 'REGISTERED';
            let trialEnd = data.trialEndsAt ? new Date(data.trialEndsAt) : null;
            let premiumEnd = data.premiumExpiry ? new Date(data.premiumExpiry) : null;
            let hasTrialHistory = !!data.trialStartedAt;

            setSubscriptionStatus(calculatedStatus);
            setPremiumExpiry(premiumEnd);
            setTrialEndsAt(trialEnd);
            setHasUsedTrial(hasTrialHistory);

            // Determine current plan based on expiry date
            if (data.premiumExpiry) {
                const expiry = new Date(data.premiumExpiry);
                const plan = Object.values(NEET_PLANS).find(p =>
                    p.expiryDate.getTime() === expiry.getTime()
                );
                setCurrentPlan(plan || null);
            }
        } catch (error) {
            console.error('Failed to check subscription status (getMe):', error);
            setSubscriptionStatus('REGISTERED');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        checkStatus();
    }, []);

    useEffect(() => {
        console.log("DEBUG: SubscriptionContext Status:", subscriptionStatus);
    }, [subscriptionStatus]);

    const activateTrial = async () => {
        try {
            setIsLoading(true);
            await startTrialAPI();
            await checkStatus();
            return true;
        } catch (error) {
            console.error('Failed to activate trial:', error);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const verifyPurchase = async (purchaseData, platform = 'google') => {
        try {
            setIsLoading(true);

            if (platform === 'google') {
                await verifyGoogleSubscription({
                    purchaseToken: purchaseData.purchaseToken,
                    productId: purchaseData.productId,
                    packageName: purchaseData.packageName || 'com.mitoslearning',
                });
            } else if (platform === 'apple') {
                await verifyAppleSubscription({
                    receiptData: purchaseData.receiptData,
                    isSandbox: purchaseData.isSandbox || false,
                });
            }

            await checkStatus();
            return true;
        } catch (error) {
            console.error('Failed to verify purchase:', error);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    // Calculate days remaining
    const getDaysRemaining = () => {
        if ((subscriptionStatus === 'TRIAL' || subscriptionStatus === 'TRIALED') && trialEndsAt) {
            const diff = trialEndsAt.getTime() - new Date().getTime();
            return Math.ceil(diff / (1000 * 60 * 60 * 24));
        }
        if (subscriptionStatus === 'PREMIUM' && premiumExpiry) {
            const diff = premiumExpiry.getTime() - new Date().getTime();
            return Math.ceil(diff / (1000 * 60 * 60 * 24));
        }
        return 0;
    };

    const isPremium = subscriptionStatus === 'PREMIUM' || subscriptionStatus === 'TRIAL' || subscriptionStatus === 'TRIALED';

    return (
        <SubscriptionContext.Provider
            value={{
                subscriptionStatus,
                premiumExpiry,
                trialEndsAt,
                currentPlan,
                isLoading,
                isPremium,
                hasUsedTrial,
                checkStatus,
                activateTrial,
                verifyPurchase,
                getDaysRemaining,
                NEET_PLANS,
            }}
        >
            {children}
        </SubscriptionContext.Provider>
    );
};
