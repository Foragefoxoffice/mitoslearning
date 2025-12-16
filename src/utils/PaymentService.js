import {
    initConnection,
    endConnection,
    getProducts,
    requestPurchase,
    purchaseUpdatedListener,
    purchaseErrorListener,
    getAvailablePurchases,
    finishTransaction,
    acknowledgePurchaseAndroid,
} from "react-native-iap";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

// Your Google Play Product IDs
const PRODUCT_IDS = [
    "neet_2026_plan",
    "neet_2027_plan",
    "neet_2028_plan",
];

let cachedProducts = [];

class PaymentService {
    purchaseUpdateSubscription = null;
    purchaseErrorSubscription = null;

    /**
     * Initialize IAP + load products + listeners
     */
    async initialize() {
        try {
            await initConnection();
            console.log("📡 IAP Connected");

            await this.loadProducts();       // 🔥 Load product info (offerToken)
            this.setupPurchaseListeners();   // 🔥 Listen for billing updates
            await this.checkPendingPurchases();

            return true;
        } catch (err) {
            console.log("❌ IAP Initialization Error:", err);
            return false;
        }
    }

    /**
     * Load products from Google Play — Billing v6
     */
    async loadProducts() {
        try {
            const result = await getProducts({ skus: PRODUCT_IDS });

            console.log(
                "🔥 RAW PRODUCTS FROM PLAY:",
                JSON.stringify(result, null, 2)
            );

            cachedProducts = result;
            return cachedProducts;
        } catch (error) {
            console.log("❌ Error loading products:", error);
            return [];
        }
    }


    /**
     * Public getter for products
     */
    async getProducts() {
        if (cachedProducts.length === 0) {
            await this.loadProducts();
        }
        return cachedProducts;
    }

    /**
     * Billing v6 purchase flow — requires offerToken for some products
     */
    async requestPurchase(productId) {
        try {
            console.log("🛒 Starting purchase for:", productId);

            const products = await this.getProducts();
            const product = products.find((p) => p.productId === productId);

            if (!product) {
                throw new Error("Product not found: " + productId);
            }

            console.log("📦 Product Details:", JSON.stringify(product, null, 2));

            // For one-time purchases in Billing v6
            let offerToken = null;

            // Extract offerToken from oneTimePurchaseOfferDetails
            if (product.oneTimePurchaseOfferDetails) {
                offerToken = product.oneTimePurchaseOfferDetails.offerToken;
                console.log("🎫 One-time purchase offerToken:", offerToken);
            }

            // Try to purchase
            if (offerToken) {
                console.log("🎫 Using offerToken:", offerToken);
                await requestPurchase({
                    sku: productId,
                    offerToken,
                    andDangerouslyFinishTransactionAutomatically: false,
                });
            } else {
                // Fallback: Try without offerToken (works for Billing v5 or some v6 configs)
                console.log("⚠️ NO OFFER TOKEN FOUND FOR:", productId);
                console.log("⚠️ Product structure:", JSON.stringify(product, null, 2));
                console.log("⚠️ oneTimePurchaseOfferDetails:", product.oneTimePurchaseOfferDetails);
                console.log("⚠️ Attempting purchase without offerToken (Billing v5 fallback)...");

                await requestPurchase({
                    sku: productId,
                    andDangerouslyFinishTransactionAutomatically: false,
                });
            }
        } catch (error) {
            console.log("❌ Purchase Request Error:", error);
            throw error;
        }
    }

    /**
     * Receive purchase updates from Google Play
     */
    setupPurchaseListeners() {
        console.log("📡 Setting up purchase listeners...");

        this.purchaseUpdateSubscription = purchaseUpdatedListener(
            async (purchase) => {
                try {
                    console.log("✅ PURCHASE UPDATED:", purchase);

                    if (!purchase.transactionReceipt) return;

                    // Required on Android
                    if (Platform.OS === "android") {
                        await acknowledgePurchaseAndroid({
                            purchaseToken: purchase.purchaseToken,
                        });
                    }

                    await finishTransaction({
                        purchase,
                        isConsumable: false,
                    });

                    await this.savePurchaseStatus(purchase);

                } catch (err) {
                    console.log("❌ Purchase update error:", err);
                }
            }
        );

        this.purchaseErrorSubscription = purchaseErrorListener((error) => {
            console.log("❌ PURCHASE ERROR:", error);
        });
    }

    /**
     * Restore previous purchases
     */
    async restorePurchases() {
        try {
            const purchases = await getAvailablePurchases();

            console.log("📦 Restored purchases:", purchases);

            if (purchases.length > 0) {
                const last = purchases[purchases.length - 1];
                await this.savePurchaseStatus(last);
                return true;
            }

            return false;
        } catch (error) {
            console.log("❌ Restore Error:", error);
            return false;
        }
    }

    /**
     * Handle transactions that were not completed earlier
     */
    async checkPendingPurchases() {
        try {
            const purchases = await getAvailablePurchases();

            for (const purchase of purchases) {
                if (purchase.purchaseToken && !purchase.isAcknowledgedAndroid) {
                    await acknowledgePurchaseAndroid({
                        purchaseToken: purchase.purchaseToken,
                    });

                    await finishTransaction({
                        purchase,
                        isConsumable: false,
                    });

                    await this.savePurchaseStatus(purchase);
                }
            }
        } catch (error) {
            console.log("❌ Pending Purchase Error:", error);
        }
    }

    /**
     * Mark user premium after successful purchase
     */
    async savePurchaseStatus(purchase) {
        try {
            const data = {
                productId: purchase.productId,
                transactionId: purchase.transactionId,
                purchaseToken: purchase.purchaseToken,
                receipt: purchase.transactionReceipt,
            };

            await AsyncStorage.setItem(
                "premiumPurchase",
                JSON.stringify(data)
            );

            await AsyncStorage.setItem("isPremium", "true");

            console.log("🎉 Premium unlocked:", data);
        } catch (error) {
            console.log("❌ Save Purchase Error:", error);
        }
    }

    /**
     * Check if user is premium
     */
    async checkPremiumStatus() {
        try {
            const isPremium = await AsyncStorage.getItem("isPremium");
            return isPremium === "true";
        } catch (err) {
            console.log("❌ checkPremiumStatus error:", err);
            return false;
        }
    }

    /**
     * Get saved purchase info
     */
    async getPurchaseData() {
        try {
            const data = await AsyncStorage.getItem("premiumPurchase");
            return data ? JSON.parse(data) : null;
        } catch (err) {
            console.log("❌ getPurchaseData error:", err);
            return null;
        }
    }

    /**
     * Close billing connection
     */
    async endConnection() {
        try {
            this.purchaseUpdateSubscription?.remove();
            this.purchaseErrorSubscription?.remove();
            await endConnection();
        } catch (err) {
            console.log("❌ endConnection error:", err);
        }
    }
}

export default new PaymentService();
