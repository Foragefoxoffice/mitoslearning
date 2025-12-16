import React, { createContext, useContext, useState, useEffect } from 'react';
import PaymentService from '../utils/PaymentService';

const PaymentContext = createContext();

export const usePayment = () => {
    const context = useContext(PaymentContext);
    if (!context) {
        throw new Error('usePayment must be used within PaymentProvider');
    }
    return context;
};

export const PaymentProvider = ({ children }) => {
    const [isPremium, setIsPremium] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [subscriptions, setSubscriptions] = useState([]);
    const [products, setProducts] = useState([]);
    const [purchaseData, setPurchaseData] = useState(null);

    useEffect(() => {
        initializePayment();

        return () => {
            PaymentService.endConnection();
        };
    }, []);

    const initializePayment = async () => {
        try {
            setIsLoading(true);

            // Initialize IAP connection
            await PaymentService.initialize();

            // Check premium status
            const premiumStatus = await PaymentService.checkPremiumStatus();
            setIsPremium(premiumStatus);

            // Get purchase data
            const data = await PaymentService.getPurchaseData();
            setPurchaseData(data);

            // Load available products and subscriptions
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
            setSubscriptions([]);   // You don't have subscription products

        } catch (error) {
            console.error('Error loading products:', error);
        }
    };

    const purchaseSubscription = async (sku) => {
        try {
            setIsLoading(true);
            await PaymentService.requestPurchase(sku); // Use requestPurchase for both subscriptions and products
            // Purchase listener will handle the rest
        } catch (error) {
            console.error('Error purchasing subscription:', error);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const purchaseProduct = async (sku) => {
        try {
            setIsLoading(true);
            await PaymentService.requestPurchase(sku);
            // Purchase listener will handle the rest
        } catch (error) {
            console.error('Error purchasing product:', error);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const restorePurchases = async () => {
        try {
            setIsLoading(true);
            const restored = await PaymentService.restorePurchases();

            if (restored) {
                const premiumStatus = await PaymentService.checkPremiumStatus();
                setIsPremium(premiumStatus);

                const data = await PaymentService.getPurchaseData();
                setPurchaseData(data);
            }

            return restored;
        } catch (error) {
            console.error('Error restoring purchases:', error);
            return false;
        } finally {
            setIsLoading(false);
        }
    };

    const refreshPremiumStatus = async () => {
        const premiumStatus = await PaymentService.checkPremiumStatus();
        setIsPremium(premiumStatus);

        const data = await PaymentService.getPurchaseData();
        setPurchaseData(data);
    };

    const value = {
        isPremium,
        isLoading,
        subscriptions,
        products,
        purchaseData,
        purchaseSubscription,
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
