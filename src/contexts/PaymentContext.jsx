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
    const purchaseInProgress = React.useRef(false);

    useEffect(() => {
        initializePayment();

        return () => {
            PaymentService.endConnection();
        };
    }, []);

    const handlePurchaseError = (error) => {
        setIsLoading(false);
        // Only log full error for development
        console.error("❌ IAP Error:", error);

        // Check for user cancellation first - usually we don't need to show an alert
        if (error.code === 'E_USER_CANCELLED' || error.message?.includes('User canceled')) {
            console.log('User cancelled purchase interaction');
            purchaseInProgress.current = false;
            return;
        }

        // If no purchase flow was initiated by the user, suppress the alert (background error)
        if (!purchaseInProgress.current) {
            console.log('Silencing background purchase error:', error.message);
            return;
        }

        purchaseInProgress.current = false;

        // Log technical error details for debugging (not shown to user)
        console.error('Purchase error details:', {
            message: error.message,
            code: error.code,
            response: error.response?.data,
            stack: error.stack
        });

        // Default friendly message
        let userMessage = "We couldn't complete your purchase. Please try again later.";
        const rawMessage = (error.message || "").toLowerCase();

        // 1. Map common error codes/messages to friendly text
        if (rawMessage.includes("invalid productid") || rawMessage.includes("item not found") || rawMessage.includes("plan not found")) {
            userMessage = "This plan is currently unavailable. Please contact support or try a different plan.";
        } else if (rawMessage.includes("network") || rawMessage.includes("internet") || error.code === 'E_NETWORK_ERROR') {
            userMessage = "Please check your internet connection and try again.";
        } else if (rawMessage.includes("already owned") || error.code === 'E_ALREADY_OWNED') {
            userMessage = "You already own this item. Attempting to restore your purchase...";
            // Auto-restore could be triggered here, but for now just inform
            checkStatus();
            return;
        } else if (rawMessage.includes("billing unavailable") || error.code === 'E_SERVICE_ERROR') {
            userMessage = "The billing service is unavailable. Please check your Play Store settings.";
        } else if (rawMessage.includes("payment") || rawMessage.includes("transaction")) {
            userMessage = "Payment could not be processed. Please check your payment method and try again.";
        } else if (rawMessage.includes("cancelled") || rawMessage.includes("canceled")) {
            userMessage = "Purchase was cancelled. You can try again anytime.";
        }

        // 2. Alert with only the friendly message
        Alert.alert("Purchase Failed", userMessage);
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

            purchaseInProgress.current = false;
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
            purchaseInProgress.current = true;
            await PaymentService.requestPurchase(sku);
            // Purchase listener in PaymentService will handle the rest via callback
        } catch (error) {
            console.error('Error purchasing product:', error);
            purchaseInProgress.current = false;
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
            purchaseInProgress.current = true;
            // restorePurchases in PaymentService now calls the verification callback for found purchases
            const restored = await PaymentService.restorePurchases();

            if (restored) {
                // Update status just in case (though callback does it)
                await checkStatus();
            }

            purchaseInProgress.current = false;
            return restored;
        } catch (error) {
            console.error('Error restoring purchases:', error);
            purchaseInProgress.current = false;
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
