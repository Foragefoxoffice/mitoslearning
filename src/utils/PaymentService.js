import {
    initConnection,
    endConnection,
    getProducts,
    requestPurchase,
    purchaseUpdatedListener,
    purchaseErrorListener,
    getAvailablePurchases,
    finishTransaction,
} from "react-native-iap";

import { Platform } from "react-native";

/* ======================================================
   GOOGLE PLAY PRODUCT IDS (ONE-TIME PURCHASES)
====================================================== */

const PRODUCT_IDS = [
    "neet_2026_product",
    "neet_2027_product",
    "neet_2028_product",
];

let cachedProducts = [];

class PaymentService {
    purchaseUpdateSubscription = null;
    purchaseErrorSubscription = null;

    verificationCallback = null;
    errorCallback = null;

    /* ======================================================
       INITIALIZE IAP
    ====================================================== */

    async initialize(onVerifySuccess, onError) {
        try {
            this.verificationCallback = onVerifySuccess;
            this.errorCallback = onError;

            await initConnection();
            console.log("📡 IAP connection established");

            await this.loadProducts();
            this.setupPurchaseListeners();
            await this.checkPendingPurchases();

            return true;
        } catch (err) {
            console.error("❌ IAP init failed:", err);
            return false;
        }
    }

    /* ======================================================
       LOAD PRODUCTS FROM PLAY STORE
    ====================================================== */

    async loadProducts(productIds = PRODUCT_IDS) {
        try {
            console.log("📦 Loading products with IDs:", productIds);
            const products = await getProducts({ skus: productIds });

            console.log(
                "🔥 Google Play Products:",
                JSON.stringify(products, null, 2)
            );

            cachedProducts = products;
            return products;
        } catch (err) {
            console.error("❌ Failed to load products:", err);
            return [];
        }
    }

    async getProducts() {
        if (!cachedProducts.length) {
            await this.loadProducts();
        }
        return cachedProducts;
    }

    /* ======================================================
       REQUEST PURCHASE
    ====================================================== */

    async requestPurchase(productId) {
        try {
            console.log("🛒 Requesting purchase:", productId);

            await requestPurchase({
                sku: productId,
                skus: [productId], // Required for some Android builds
                andDangerouslyFinishTransactionAutomatically: false,
            });
        } catch (err) {
            console.error("❌ Purchase request failed:", err);
            throw err;
        }
    }

    /* ======================================================
       PURCHASE LISTENERS
    ====================================================== */

    setupPurchaseListeners() {
        console.log("📡 Setting up purchase listeners");

        this.purchaseUpdateSubscription = purchaseUpdatedListener(
            async (purchase) => {
                try {
                    console.log("✅ PURCHASE RECEIVED:", purchase);

                    if (!purchase.transactionReceipt) return;

                    if (!this.verificationCallback) {
                        console.warn("⚠️ No verification callback registered");
                        return;
                    }

                    // 🔐 VERIFY WITH BACKEND
                    const verified = await this.verificationCallback(purchase);

                    if (!verified) {
                        throw new Error("Purchase verification failed");
                    }

                    // ✅ FINISH TRANSACTION AFTER VERIFICATION
                    await finishTransaction({
                        purchase,
                        isConsumable: false,
                    });

                    console.log("🎉 Transaction finished successfully");
                } catch (err) {
                    console.error("❌ Purchase update error:", err);
                    this.errorCallback?.(err);
                }
            }
        );

        this.purchaseErrorSubscription = purchaseErrorListener((error) => {
            console.error("❌ PURCHASE ERROR:", error);
            this.errorCallback?.(error);
        });
    }

    /* ======================================================
       HANDLE PENDING / UNFINISHED PURCHASES
    ====================================================== */

    async checkPendingPurchases() {
        try {
            const purchases = await getAvailablePurchases();

            if (!purchases.length) return;

            console.log("📦 Pending purchases found:", purchases.length);

            for (const purchase of purchases) {
                try {
                    if (!this.verificationCallback) continue;

                    const verified = await this.verificationCallback(purchase);
                    if (!verified) continue;

                    await finishTransaction({
                        purchase,
                        isConsumable: false,
                    });

                    console.log("✅ Pending purchase resolved");
                } catch (err) {
                    console.error("❌ Pending purchase error:", err);
                }
            }
        } catch (err) {
            console.error("❌ Failed to check pending purchases:", err);
        }
    }

    /* ======================================================
       RESTORE PURCHASES (USER ACTION)
    ====================================================== */

    async restorePurchases() {
        try {
            const purchases = await getAvailablePurchases();

            console.log("🔄 Restore purchases:", purchases);

            if (!purchases.length) return false;

            for (const purchase of purchases) {
                if (this.verificationCallback) {
                    await this.verificationCallback(purchase);
                }
            }

            return true;
        } catch (err) {
            console.error("❌ Restore failed:", err);
            return false;
        }
    }

    /* ======================================================
       CLEANUP
    ====================================================== */

    async endConnection() {
        try {
            this.purchaseUpdateSubscription?.remove();
            this.purchaseErrorSubscription?.remove();
            await endConnection();
            console.log("🔌 IAP connection closed");
        } catch (err) {
            console.error("❌ endConnection error:", err);
        }
    }
}

export default new PaymentService();
