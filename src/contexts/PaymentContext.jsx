import React, { createContext, useContext, useState, useEffect } from 'react';
import { Alert } from 'react-native';
import PaymentService from '../utils/PaymentService';
import { useSubscription } from './SubscriptionContext';
import { verifyGoogleOneTimePurchase } from '../utils/api';

const PaymentContext = createContext();

export const usePayment = () => {
    const context = useContext(PaymentContext);
    if (!context) {
        throw new Error('usePayment must be used within PaymentProvider');
    }
    return context;
};

export const PaymentProvider = ({ children }) => {
    const { checkStatus, isPremium } = useSubscription(); // Use SubscriptionContext for status
    const [isLoading, setIsLoading] = useState(true);
    const [products, setProducts] = useState([]);
    const [purchaseData, setPurchaseData] = useState(null);

    useEffect(() => {
        initializePayment();

        return () => {
            PaymentService.endConnection();
        };
    }, []);

    const handlePurchaseError = (error) => {
        setIsLoading(false);
        console.error("❌ IAP Error:", error);

        // Extract message
        let message = "An error occurred during purchase.";
        if (error.message) message = error.message;
        else if (typeof error === 'string') message = error;

        // Show detailed error for internal testing debugging
        if (error.code) {
            message += `\nError Code: ${error.code}`;
        }
        if (error.debugMessage) {
            message += `\nDebug: ${error.debugMessage}`;
        }

        Alert.alert("Purchase Failed", message);
    };

    const handlePurchaseVerification = async (purchase) => {
        try {
            console.log("🔍 validating purchase with backend...", purchase.productId);
            console.log("📦 Purchase data:", JSON.stringify(purchase, null, 2));

            // 1. Verify with backend
            // Ensure we have package name, fallback to hardcoded if missing in purchase obj
            const packageName = purchase.packageNameAndroid || "com.mitoslearning";

            const response = await verifyGoogleOneTimePurchase({
                purchaseToken: purchase.purchaseToken,
                productId: purchase.productId,
                packageName: packageName,
            });

            console.log("✅ Backend verification successful:", response);
            console.log("✅ Refreshing user status...");

            // 2. Refresh User Status (Source of Truth)
            await checkStatus();

            return true;
        } catch (error) {
            console.error("❌ Verification failed:", error);
            console.error("❌ Error response:", error.response?.data);

            // Extract backend error message if available
            let errorMessage = error.message || "Purchase verification failed";
            if (error.response?.data?.message) {
                errorMessage = error.response.data.message;
            } else if (error.response?.data?.error) {
                errorMessage = error.response.data.error;
            }

            // Create error with backend message
            const enhancedError = new Error(errorMessage);
            enhancedError.code = error.code || error.response?.status;
            enhancedError.debugMessage = error.response?.data?.details || JSON.stringify(error.response?.data);

            handlePurchaseError(enhancedError);
            return false;
        }
    };

    const initializePayment = async () => {
        try {
            setIsLoading(true);

            // Initialize IAP connection with verification callback AND error callback
            await PaymentService.initialize(handlePurchaseVerification, handlePurchaseError);

            // Load available products
            await loadProducts();
        } catch (error) {
            console.error('Error initializing payment:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const loadProducts = async () => {
        try {
            const products = await PaymentService.getProducts();
            setProducts(products);
        } catch (error) {
            console.error('Error loading products:', error);
        }
    };

    const purchaseProduct = async (sku) => {
        try {
            setIsLoading(true);
            await PaymentService.requestPurchase(sku);
            // Purchase listener in PaymentService will handle the rest via callback
        } catch (error) {
            console.error('Error purchasing product:', error);
            throw error;
        } finally {
            // Note: We don't set loading false immediately if we want to wait for listener, 
            // but requestPurchase is async only for the *request*. The result comes via listener.
            setIsLoading(false);
        }
    };

    const restorePurchases = async () => {
        try {
            setIsLoading(true);
            // restorePurchases in PaymentService now calls the verification callback for found purchases
            const restored = await PaymentService.restorePurchases();

            if (restored) {
                // Update status just in case (though callback does it)
                await checkStatus();
            }

            return restored;
        } catch (error) {
            console.error('Error restoring purchases:', error);
            return false;
        } finally {
            setIsLoading(false);
        }
    };

    // Deprecated: Is handled by SubscriptionContext now
    const refreshPremiumStatus = async () => {
        await checkStatus();
    };

    const value = {
        isPremium, // Expose from SubscriptionContext for compatibility
        isLoading,
        products,
        purchaseData,
        purchaseProduct,
        restorePurchases,
        refreshPremiumStatus,
        loadProducts,
    };

    return (
        <PaymentContext.Provider value={value}>
            {children}
        </PaymentContext.Provider>
    );
};
