import React, { createContext, useContext, useState } from 'react';
import PaymentService from '../utils/PaymentService';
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

    const value = {
        isPremium,
        isLoading,
        createOrder,
        verifyPayment,
    };

    return (
        <PaymentContext.Provider value={value}>
            {children}
        </PaymentContext.Provider>
    );
};
