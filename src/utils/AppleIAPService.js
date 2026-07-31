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

async function initialize() {
  await initConnection();
  try {
    await getProducts({ skus: IOS_PRODUCT_IDS });
  } catch (e) {
    console.error('AppleIAPService: failed to preload products', e);
  }

  purchaseUpdateSubscription = purchaseUpdatedListener((purchase) => {
    if (pendingPurchase && purchase.productId === pendingPurchase.productId) {
      const { resolve } = pendingPurchase;
      pendingPurchase = null;
      resolve(purchase);
    }
  });

  purchaseErrorSubscription = purchaseErrorListener((error) => {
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
  if (pendingPurchase) {
    return Promise.reject(new Error('A purchase is already in progress.'));
  }
  return new Promise((resolve, reject) => {
    pendingPurchase = { productId, resolve, reject };
    requestPurchase({ sku: productId }).catch((err) => {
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

function restorePurchases() {
  return getAvailablePurchases();
}

export default {
  initialize,
  teardown,
  purchase,
  finish,
  restorePurchases,
};
