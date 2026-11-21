import {
  initConnection,
  endConnection,
  getProducts,
  requestPurchase,
  finishTransaction,
  getAvailablePurchases,
  purchaseUpdatedListener,
  purchaseErrorListener,
} from 'react-native-iap';

// NEET_2026 is intentionally excluded: that plan's window already ended
// and it's currently inactive (see backend/scripts/seedIosProductIds.js).
export const IOS_PRODUCT_IDS = [
  'com.mitoslearning.app.neet2027',
  'com.mitoslearning.app.neet2028',
  'com.mitoslearning.app.neetmonth',
];

let purchaseUpdateSubscription = null;
let purchaseErrorSubscription = null;
let pendingPurchase = null; // { productId, resolve, reject }

// productId -> StoreKit product. The App Store charges the price set in
// App Store Connect, not our DB price, so plan cards on iOS show these
// (see getProductPrices / SubscriptionContext.fetchPlans).
let productsById = {};
let resolveProductsReady;
const productsReady = new Promise((resolve) => { resolveProductsReady = resolve; });

async function initialize() {
  try {
    await initConnection();
    const products = await getProducts({ skus: IOS_PRODUCT_IDS });
    productsById = Object.fromEntries(products.map((p) => [p.productId, p]));
    console.log('AppleIAPService: loaded products', products.map((p) => `${p.productId}=${p.localizedPrice}`));
  } catch (e) {
    console.error('AppleIAPService: failed to preload products', e);
  } finally {
    resolveProductsReady();
  }

  purchaseUpdateSubscription = purchaseUpdatedListener((purchase) => {
    console.log('AppleIAPService: purchaseUpdatedListener fired', purchase.productId, purchase.transactionId);
    if (pendingPurchase && purchase.productId === pendingPurchase.productId) {
      const { resolve } = pendingPurchase;
      pendingPurchase = null;
      resolve(purchase);
    }
  });

  purchaseErrorSubscription = purchaseErrorListener((error) => {
    console.error('AppleIAPService: purchaseErrorListener fired', JSON.stringify(error));
    if (pendingPurchase) {
      const { reject } = pendingPurchase;
      pendingPurchase = null;
      reject(error);
    }
  });
}

function teardown() {
  purchaseUpdateSubscription?.remove();
  purchaseErrorSubscription?.remove();
  purchaseUpdateSubscription = null;
  purchaseErrorSubscription = null;
  return endConnection();
}

function purchase(productId) {
  console.log('AppleIAPService: requesting purchase for', productId);
  if (pendingPurchase) {
    return Promise.reject(new Error('A purchase is already in progress.'));
  }
  return new Promise((resolve, reject) => {
    pendingPurchase = { productId, resolve, reject };
    requestPurchase({ sku: productId }).catch((err) => {
      console.error('AppleIAPService: requestPurchase() rejected', JSON.stringify(err), err?.message);
      if (pendingPurchase?.productId === productId) {
        pendingPurchase = null;
        reject(err);
      }
    });
  });
}

function finish(purchaseObj) {
  return finishTransaction({ purchase: purchaseObj, isConsumable: false });
}

// { [productId]: { localizedPrice: "₹499.00", price: 499 } } — empty if
// StoreKit couldn't be reached; callers then keep the DB price.
async function getProductPrices(timeoutMs = 8000) {
  await Promise.race([productsReady, new Promise((r) => setTimeout(r, timeoutMs))]);
  return Object.fromEntries(
    Object.values(productsById).map((p) => [
      p.productId,
      { localizedPrice: p.localizedPrice, price: Number(p.price) },
    ])
  );
}

function restorePurchases() {
  return getAvailablePurchases();
}

export default {
  initialize,
  teardown,
  purchase,
  finish,
  restorePurchases,
  getProductPrices,
};
