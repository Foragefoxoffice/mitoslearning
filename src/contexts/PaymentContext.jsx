import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import PaymentService from '../utils/PaymentService';
import AppleIAPService from '../utils/AppleIAPService';
import { verifyAppleSubscription } from '../utils/api';
import { useSubscription } from './SubscriptionContext';

const PaymentContext = createContext();

export const usePayment = () => {
    const context = useContext(PaymentContext);
    if (!context) {
        throw new Error('usePayment must be used within PaymentProvider');
    }
    return context;
};

export const PaymentProvider = ({ children }) => {
    const { checkStatus, isPremium } = useSubscription();
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (Platform.OS === 'ios') {
            AppleIAPService.initialize().catch((e) => {
                console.error('AppleIAPService failed to initialize:', e);
            });
        }
    }, []);

    // plan must be the full plan object from SubscriptionContext (includes planId, priceId)
    const createOrder = async (plan, coupon) => {
        setIsLoading(true);
        try {
            const orderData = await PaymentService.createOrder(plan, coupon);
            return orderData;
        } finally {
            setIsLoading(false);
        }
    };

    const verifyPayment = async ({ orderId, paymentId, signature, planCode }) => {
        setIsLoading(true);
        try {
            const result = await PaymentService.verifyPayment({ orderId, paymentId, signature, planCode });
            await checkStatus();
            return result;
        } finally {
            setIsLoading(false);
        }
    };

    // plan.id is the Apple product ID on iOS (see SubscriptionContext.fetchPlans)
    const purchaseWithApple = async (plan) => {
        setIsLoading(true);
        try {
            let purchase;
            try {
                purchase = await AppleIAPService.purchase(plan.id);
            } catch (e) {
                console.error('purchaseWithApple: AppleIAPService.purchase failed', e?.code, e?.message);
                throw e;
            }

            console.log('purchaseWithApple: got purchase, verifying with backend', purchase.productId, purchase.transactionId);
            let result;
            try {
                result = await verifyAppleSubscription({
                    receiptData: purchase.transactionReceipt,
                    productId: purchase.productId,
                    transactionId: purchase.transactionId,
                });
            } catch (e) {
                console.error('purchaseWithApple: backend verifyAppleSubscription failed', e?.response?.status, JSON.stringify(e?.response?.data));
                throw e;
            }

            await AppleIAPService.finish(purchase);
            await checkStatus();
            return result;
        } finally {
            setIsLoading(false);
        }
    };

    const restoreApplePurchases = async () => {
        setIsLoading(true);
        try {
            const purchases = await AppleIAPService.restorePurchases();
            for (const purchase of purchases) {
                await verifyAppleSubscription({
                    receiptData: purchase.transactionReceipt,
                    productId: purchase.productId,
                    transactionId: purchase.transactionId,
                });
            }
            await checkStatus();
            return purchases.length > 0;
        } finally {
            setIsLoading(false);
        }
    };

    const value = {
        isPremium,
        isLoading,
        createOrder,
        verifyPayment,
        purchaseWithApple,
        restoreApplePurchases,
    };

    return (
        <PaymentContext.Provider value={value}>
            {children}
        </PaymentContext.Provider>
    );
};
