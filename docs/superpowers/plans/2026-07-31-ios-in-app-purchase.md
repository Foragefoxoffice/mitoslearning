# iOS In-App Purchase (StoreKit) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let iOS users buy the main NEET plan via Apple's native In-App Purchase (StoreKit), resolving Apple Guideline 3.1.1 rejection, while Android keeps using Razorpay exactly as today.

**Architecture:** `TestSeriesUpsellScreen.jsx`'s single purchase entry point branches on `Platform.OS`. iOS calls a new `AppleIAPService` (thin wrapper around `react-native-iap`) via `PaymentContext.purchaseWithApple()`, which POSTs the StoreKit receipt to a rewritten `verifyAppleSubscription` backend endpoint that mirrors the existing, working `verifyGooglePurchase` pattern (plan lookup by product ID, replay protection, `userneetplan`/`payment` row creation). Android's `createOrder`/`verifyPayment` Razorpay path is untouched.

**Tech Stack:** React Native (`react-native-iap@12.16.1`, already installed), Express + Prisma backend (MySQL), Apple's legacy `verifyReceipt` HTTP API.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-31-ios-in-app-purchase-design.md`
- Scope is the main NEET plan purchase only (`TestSeriesUpsellScreen.jsx`'s non-`isCombined` path). Test Series bundle add-ons stay Razorpay-only on both platforms — do not touch `createCombinedOrder`/`verifyCombinedPayment`.
- Android's `PaymentContext.createOrder`/`verifyPayment` and the Razorpay WebView flow must not change.
- Apple product type is **Non-Consumable** (App Store Connect no longer offers Non-Renewing Subscription in its creation flow). Product IDs: `com.mitoslearning.app.neet2026`, `com.mitoslearning.app.neet2027`, `com.mitoslearning.app.neet2028`, `com.mitoslearning.app.neetmonth`.
- This repo pair is two separate git repositories: frontend at `/Users/arundurai/mitos/mitoslearning` and backend at `/Users/arundurai/mitos/backend`. Commit each repo's changes separately.
- Neither repo has an established pattern for testing screens or Express route handlers end-to-end (frontend's only existing tests are pure-function unit tests in `__tests__/`; backend has zero test infrastructure). Follow that existing convention: write real unit tests only for pure, side-effect-free logic; verify everything else (native purchase sheets, Apple server calls, screen wiring) manually via Xcode Simulator / a sandbox tester, per the spec's own Testing section.

---

### Task 1: Populate iOS product IDs in the database

No code changes — this uses the existing admin panel (`admin/src/pages/admin/EditNeetPlanPage.jsx`, backed by `POST /api/neet-plans/price`, which already accepts `platform` and `productId`).

**Files:** none (data only)

- [ ] **Step 1: Add an IOS price row for each of the 4 plans via the admin panel**

For each plan (`NEET_2026`, `NEET_2027`, `NEET_2028`, `NEET_MONTH`), open its edit page in the admin app and add a price entry with:
  - Platform: `IOS`
  - Price: same INR amount as the `ANDROID` row (₹1399 / ₹3599 / ₹6299 / ₹299) — this is what your backend charges/tracks; Apple's own charged amount will differ slightly per its price-tier system, which is fine.
  - Product ID: `com.mitoslearning.app.neet2026` (and `.neet2027`, `.neet2028`, `.neetmonth` respectively) — must exactly match what you created in App Store Connect.

If the admin UI form doesn't expose a Product ID field yet, use this directly instead (replace `<ADMIN_TOKEN>` with a valid admin bearer token and `<PLAN_ID>` with the plan's numeric id from `GET /api/neet-plans`):

```bash
curl -X POST https://mitoslearning.in/api/neet-plans/price \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "planId": <PLAN_ID>,
    "platform": "IOS",
    "price": 1399,
    "productId": "com.mitoslearning.app.neet2026"
  }'
```

- [ ] **Step 2: Verify the rows were created correctly**

```bash
curl "https://mitoslearning.in/api/neet-plans?platform=IOS"
```

Expected: all 4 plans appear, each with a `prices` (or `neetplanprice`) entry where `platform: "IOS"` and `productId` matches the App Store Connect product ID exactly (no leading/trailing whitespace).

---

### Task 2: Backend — extract and test the Apple receipt entry-picking helper

Apple's `verifyReceipt` response can contain purchase records for *multiple* different products a user has ever bought (e.g. `NEET_2026` last year, `NEET_2027` this year). Picking the wrong entry silently grants the wrong plan — this is the one piece of the Apple flow worth a real, isolated unit test before it's wired into the network/DB-heavy handler.

Backend has no test runner configured yet (`"test": "echo ... && exit 1"` in `backend/package.json`). Add a minimal one, scoped to this pure helper only — do not attempt to retrofit tests onto the rest of the untested Express app.

**Files:**
- Create: `backend/src/utils/appleReceipt.js`
- Create: `backend/src/utils/appleReceipt.test.js`
- Modify: `backend/package.json` (add `jest` devDependency + test script)

**Interfaces:**
- Produces: `pickReceiptEntry(appleVerifyResponse, productId) => { product_id, transaction_id, ... } | null` — consumed by Task 3.

- [ ] **Step 1: Add Jest to the backend**

```bash
cd /Users/arundurai/mitos/backend
npm install --save-dev jest
```

Edit `backend/package.json`:
```diff
   "scripts": {
-    "test": "echo \"Error: no test specified\" && exit 1",
+    "test": "jest",
     "dev": "nodemon server.js",
     "postinstall": "patch-package"
   },
```
```diff
   "devDependencies": {
     "nodemon": "^3.1.9",
-    "patch-package": "^8.0.1"
+    "patch-package": "^8.0.1",
+    "jest": "^29.7.0"
   }
```

- [ ] **Step 2: Write the failing test**

Create `backend/src/utils/appleReceipt.test.js`:

```javascript
const { pickReceiptEntry } = require('./appleReceipt');

describe('pickReceiptEntry', () => {
  it('returns null when there are no in_app entries', () => {
    const result = pickReceiptEntry({ receipt: { in_app: [] } }, 'com.mitoslearning.app.neet2026');
    expect(result).toBeNull();
  });

  it('returns null when no entry matches the requested productId', () => {
    const appleData = {
      receipt: {
        in_app: [
          { product_id: 'com.mitoslearning.app.neet2027', transaction_id: 'txn_1' },
        ],
      },
    };
    const result = pickReceiptEntry(appleData, 'com.mitoslearning.app.neet2026');
    expect(result).toBeNull();
  });

  it('picks the entry matching productId, ignoring unrelated products the user also owns', () => {
    const appleData = {
      receipt: {
        in_app: [
          { product_id: 'com.mitoslearning.app.neet2026', transaction_id: 'txn_old' },
          { product_id: 'com.mitoslearning.app.neet2027', transaction_id: 'txn_other' },
        ],
      },
    };
    const result = pickReceiptEntry(appleData, 'com.mitoslearning.app.neet2027');
    expect(result).toEqual({ product_id: 'com.mitoslearning.app.neet2027', transaction_id: 'txn_other' });
  });

  it('when multiple entries match productId (repeat purchase), picks the most recent one', () => {
    const appleData = {
      receipt: {
        in_app: [
          { product_id: 'com.mitoslearning.app.neet2026', transaction_id: 'txn_first' },
          { product_id: 'com.mitoslearning.app.neet2026', transaction_id: 'txn_second' },
        ],
      },
    };
    const result = pickReceiptEntry(appleData, 'com.mitoslearning.app.neet2026');
    expect(result.transaction_id).toBe('txn_second');
  });

  it('prefers latest_receipt_info over receipt.in_app when both are present', () => {
    const appleData = {
      latest_receipt_info: [
        { product_id: 'com.mitoslearning.app.neet2026', transaction_id: 'txn_from_latest' },
      ],
      receipt: {
        in_app: [
          { product_id: 'com.mitoslearning.app.neet2026', transaction_id: 'txn_from_in_app' },
        ],
      },
    };
    const result = pickReceiptEntry(appleData, 'com.mitoslearning.app.neet2026');
    expect(result.transaction_id).toBe('txn_from_latest');
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

```bash
cd /Users/arundurai/mitos/backend && npx jest src/utils/appleReceipt.test.js
```
Expected: FAIL — `Cannot find module './appleReceipt'`.

- [ ] **Step 4: Write the minimal implementation**

Create `backend/src/utils/appleReceipt.js`:

```javascript
/**
 * Picks the purchase record for `productId` out of an Apple verifyReceipt
 * response. Apple returns every product a user has ever bought in the same
 * receipt, so a naive "take the last entry" approach can silently return
 * the wrong plan for a user who owns more than one.
 */
function pickReceiptEntry(appleVerifyResponse, productId) {
  const entries = appleVerifyResponse.latest_receipt_info
    || appleVerifyResponse.receipt?.in_app
    || [];

  const matching = entries.filter((entry) => entry.product_id === productId);
  if (matching.length === 0) return null;

  return matching[matching.length - 1];
}

module.exports = { pickReceiptEntry };
```

- [ ] **Step 5: Run the test to verify it passes**

```bash
cd /Users/arundurai/mitos/backend && npx jest src/utils/appleReceipt.test.js
```
Expected: PASS (5 tests).

- [ ] **Step 6: Commit**

```bash
cd /Users/arundurai/mitos/backend
git add package.json package-lock.json src/utils/appleReceipt.js src/utils/appleReceipt.test.js
git commit -m "feat: add Apple receipt entry-picking helper with tests"
```

---

### Task 3: Backend — rewrite `verifyAppleSubscription`

Replaces the buggy stub (trusts a client-supplied `plan` code, no replay protection, no `userneetplan` row) with a version that mirrors the already-correct `verifyGooglePurchase` pattern.

**Files:**
- Modify: `backend/src/controllers/subscriptionController.js:805-876` (the `exports.verifyAppleSubscription` function)

**Interfaces:**
- Consumes: `pickReceiptEntry` from Task 2 (`require('../utils/appleReceipt')`); existing `getPlanByProductId(productId, platform)`, `calculateStackedExpiry(userId, baseExpiry)`, `getNeetExpiry(planCode)` helpers already in this file.
- Produces: `POST /subscription/apple/verify` now expects `{ receiptData, productId }` (no more `plan` or `isSandbox` in the request body) — consumed by Task 5's `verifyAppleSubscription` API call on the frontend.

- [ ] **Step 1: Replace the function**

In `backend/src/controllers/subscriptionController.js`, add near the top (with the other requires, e.g. after the `razorpay` require):

```javascript
const { pickReceiptEntry } = require("../utils/appleReceipt");
```

Then replace the entire existing `exports.verifyAppleSubscription = async (req, res) => { ... };` block (lines 805-876) with:

```javascript
exports.verifyAppleSubscription = async (req, res) => {
  try {
    const { receiptData, productId } = req.body;
    const userId = parseInt(req.user?.id);

    if (!userId || isNaN(userId)) {
      return res.status(401).json({ message: "Authentication required" });
    }

    console.log(`👉 [VERIFY_APPLE] Start: userId=${userId}, productId=${productId}`);

    if (!receiptData || !productId) {
      console.warn("⚠️ [VERIFY_APPLE] Missing required fields");
      return res.status(400).json({ message: "Missing required fields" });
    }

    /* -------------------------------
       LOOKUP PLAN BY PRODUCT ID
    -------------------------------- */
    const plan = await getPlanByProductId(productId, "IOS");

    if (!plan) {
      console.warn(`⚠️ [VERIFY_APPLE] Plan not found for productId: ${productId}`);
      return res.status(400).json({
        message: "Invalid productId. Plan not found in database."
      });
    }

    let premiumExpiry = new Date(plan.expiresAt);
    const now = new Date();
    if (plan.code.toUpperCase().includes('MONTH') || premiumExpiry <= now) {
      if (plan.code.toUpperCase().includes('MONTH')) {
        premiumExpiry = new Date(now.getTime() + (30 * 24 * 60 * 60 * 1000));
      } else {
        const fallbackExpiry = getNeetExpiry(plan.code);
        if (fallbackExpiry) premiumExpiry = fallbackExpiry;
      }
    }

    premiumExpiry = await calculateStackedExpiry(userId, premiumExpiry);

    const planPrice = plan.selectedPrice;

    /* -------------------------------
       VERIFY RECEIPT WITH APPLE
       Always try production first; retry against sandbox only if Apple
       reports 21007 (sandbox receipt sent to the production endpoint).
       This is Apple's own recommended pattern and avoids trusting a
       client-supplied "isSandbox" flag for correctness.
    -------------------------------- */
    const callAppleVerify = async (url) => {
      const { data } = await axios.post(url, {
        "receipt-data": receiptData,
        password: process.env.APPLE_SHARED_SECRET,
      });
      return data;
    };

    let appleData = await callAppleVerify("https://buy.itunes.apple.com/verifyReceipt");
    if (appleData.status === 21007) {
      console.log("ℹ️ [VERIFY_APPLE] Sandbox receipt detected, retrying against sandbox URL");
      appleData = await callAppleVerify("https://sandbox.itunes.apple.com/verifyReceipt");
    }

    if (appleData.status !== 0) {
      console.warn(`⚠️ [VERIFY_APPLE] Apple API status: ${appleData.status}`);
      return res.status(400).json({ message: "Invalid receipt", status: appleData.status });
    }

    const latest = pickReceiptEntry(appleData, productId);

    if (!latest) {
      console.warn(`⚠️ [VERIFY_APPLE] No matching purchase found in receipt for productId: ${productId}`);
      return res.status(400).json({ message: "No purchase found in receipt for this product" });
    }

    const transactionId = latest.transaction_id;

    /* -------------------------------
       PREVENT REPLAY ATTACK (Duplicate Transaction)
    -------------------------------- */
    const existingPayment = await prisma.payment.findFirst({
      where: { transactionId },
    });

    if (existingPayment) {
      console.log(`ℹ️ [VERIFY_APPLE] Purchase already verified for transaction: ${transactionId}`);
      return res.json({
        message: "Purchase already verified",
        premiumExpiry,
      });
    }

    /* -------------------------------
       UPDATE USER
    -------------------------------- */
    await prisma.user.update({
      where: { id: userId },
      data: { status: "PREMIUM", premiumExpiry },
    });

    /* -------------------------------
       SAVE PAYMENT (Handles race condition)
    -------------------------------- */
    try {
      await prisma.payment.create({
        data: {
          userId,
          amount: planPrice.price,
          currency: planPrice.currency,
          paymentMethod: "OTHER",
          paymentStatus: "COMPLETED",
          transactionId,
          subscriptionType: plan.code,
          paymentGateway: "AppleStore",
          description: `Apple purchase - ${plan.title}`,
          gatewayResponse: JSON.stringify(appleData),
          neetPlanId: plan.id,
          neetPlanPriceId: planPrice.id,
          platform: "IOS",
          updatedAt: new Date(),
        },
      });
    } catch (paymentError) {
      if (paymentError.code === 'P2002') {
        console.log("ℹ️ [VERIFY_APPLE] Duplicate payment creation detected (Race Condition). Handling gracefully.");
      } else {
        throw paymentError;
      }
    }

    /* -------------------------------
       CREATE USER NEET PLAN RECORD
    -------------------------------- */
    try {
      await prisma.userneetplan.create({
        data: {
          userId,
          planId: plan.id,
          priceId: planPrice.id,
          platform: "IOS",
          expiresAt: premiumExpiry,
          isActive: true,
        },
      });
    } catch (planError) {
      console.error("⚠️ [VERIFY_APPLE] Failed to create userNeetPlan:", planError.message);
    }

    console.log(`🎉 [VERIFY_APPLE] Success for user ${userId}`);
    return res.json({
      message: "Apple purchase verified",
      plan: plan.code,
      planTitle: plan.title,
      premiumExpiry,
    });
  } catch (e) {
    console.error("❌ [VERIFY_APPLE] Fatal Error:", e?.response?.data || e.message || e);
    res.status(500).json({ message: "Apple verification failed", error: e.message || "Unknown error" });
  }
};
```

- [ ] **Step 2: Manually verify the negative paths (no real purchase needed yet)**

Real receipt verification requires an actual StoreKit purchase (Task 9), but the input-validation and lookup-failure paths can be checked right now against your running backend:

```bash
# Missing fields -> 400
curl -X POST https://mitoslearning.in/api/subscription/apple/verify \
  -H "Authorization: Bearer <A_REAL_USER_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{}'
# Expected: 400 {"message":"Missing required fields"}

# Unknown productId -> 400
curl -X POST https://mitoslearning.in/api/subscription/apple/verify \
  -H "Authorization: Bearer <A_REAL_USER_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"receiptData":"fake","productId":"com.mitoslearning.app.doesnotexist"}'
# Expected: 400 {"message":"Invalid productId. Plan not found in database."}
```

- [ ] **Step 3: Commit**

```bash
cd /Users/arundurai/mitos/backend
git add src/controllers/subscriptionController.js
git commit -m "fix: rewrite verifyAppleSubscription to mirror verifyGooglePurchase pattern

Looks up the plan by productId instead of trusting a client-supplied
plan code, adds replay protection, always tries Apple's production
verifyReceipt URL first (retrying sandbox only on status 21007 instead
of trusting a client isSandbox flag), and creates the userneetplan +
full payment platform/plan fields that were previously only written by
the Google Play verify flow."
```

---

### Task 4: Frontend — `AppleIAPService.js`

New thin wrapper around `react-native-iap`, mirroring the shape of the existing `src/utils/PaymentService.js`.

**Files:**
- Create: `mitoslearning/src/utils/AppleIAPService.js`
- Create: `mitoslearning/__tests__/AppleIAPService.test.js`

**Interfaces:**
- Produces: default export `{ initialize(), teardown(), purchase(productId), finish(purchase), restorePurchases() }` — consumed by Task 5 (`PaymentContext.jsx`).
- `purchase(productId)` resolves with a `react-native-iap` `Purchase` object: `{ productId, transactionId, transactionReceipt, ... }`.

- [ ] **Step 1: Write the failing test**

Create `mitoslearning/__tests__/AppleIAPService.test.js`:

```javascript
jest.mock('react-native-iap', () => ({
  initConnection: jest.fn(() => Promise.resolve(true)),
  endConnection: jest.fn(() => Promise.resolve(true)),
  getProducts: jest.fn(() => Promise.resolve([])),
  requestPurchase: jest.fn(() => Promise.resolve()),
  finishTransaction: jest.fn(() => Promise.resolve(true)),
  getAvailablePurchases: jest.fn(() => Promise.resolve([])),
  purchaseUpdatedListener: jest.fn(),
  purchaseErrorListener: jest.fn(),
}));

const RNIap = require('react-native-iap');
const AppleIAPService = require('../src/utils/AppleIAPService').default;

describe('AppleIAPService.purchase', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('resolves with the purchase object when purchaseUpdatedListener fires for the same productId', async () => {
    let updateCallback;
    RNIap.purchaseUpdatedListener.mockImplementation((cb) => {
      updateCallback = cb;
      return { remove: jest.fn() };
    });
    RNIap.purchaseErrorListener.mockImplementation(() => ({ remove: jest.fn() }));

    await AppleIAPService.initialize();

    const purchasePromise = AppleIAPService.purchase('com.mitoslearning.app.neet2026');

    // Simulate the native module firing the purchase-updated event
    updateCallback({
      productId: 'com.mitoslearning.app.neet2026',
      transactionId: 'txn_123',
      transactionReceipt: 'base64-receipt',
    });

    const result = await purchasePromise;
    expect(result.transactionId).toBe('txn_123');
    expect(RNIap.requestPurchase).toHaveBeenCalledWith({ sku: 'com.mitoslearning.app.neet2026' });
  });

  it('rejects when purchaseErrorListener fires', async () => {
    let errorCallback;
    RNIap.purchaseUpdatedListener.mockImplementation(() => ({ remove: jest.fn() }));
    RNIap.purchaseErrorListener.mockImplementation((cb) => {
      errorCallback = cb;
      return { remove: jest.fn() };
    });

    await AppleIAPService.initialize();

    const purchasePromise = AppleIAPService.purchase('com.mitoslearning.app.neet2026');
    errorCallback({ code: 'E_USER_CANCELLED', message: 'User cancelled' });

    await expect(purchasePromise).rejects.toMatchObject({ code: 'E_USER_CANCELLED' });
  });

  it('ignores purchaseUpdatedListener events for a different productId', async () => {
    let updateCallback;
    RNIap.purchaseUpdatedListener.mockImplementation((cb) => {
      updateCallback = cb;
      return { remove: jest.fn() };
    });
    RNIap.purchaseErrorListener.mockImplementation(() => ({ remove: jest.fn() }));

    await AppleIAPService.initialize();

    const purchasePromise = AppleIAPService.purchase('com.mitoslearning.app.neet2026');
    updateCallback({ productId: 'com.mitoslearning.app.neet2027', transactionId: 'unrelated' });

    let settled = false;
    purchasePromise.then(() => { settled = true; });
    await new Promise((r) => setTimeout(r, 10));
    expect(settled).toBe(false);

    // Clean up the still-pending promise so Jest doesn't warn
    updateCallback({ productId: 'com.mitoslearning.app.neet2026', transactionId: 'txn_final' });
    await purchasePromise;
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/AppleIAPService.test.js
```
Expected: FAIL — `Cannot find module '../src/utils/AppleIAPService'`.

- [ ] **Step 3: Write the minimal implementation**

Create `mitoslearning/src/utils/AppleIAPService.js`:

```javascript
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

export const IOS_PRODUCT_IDS = [
  'com.mitoslearning.app.neet2026',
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
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/AppleIAPService.test.js
```
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
cd /Users/arundurai/mitos/mitoslearning
git add src/utils/AppleIAPService.js __tests__/AppleIAPService.test.js
git commit -m "feat: add AppleIAPService wrapping react-native-iap for StoreKit purchases"
```

---

### Task 5: Frontend — `PaymentContext.jsx` iOS methods

**Files:**
- Modify: `mitoslearning/src/contexts/PaymentContext.jsx`
- Modify: `mitoslearning/src/utils/api.js:680-695` (existing `verifyAppleSubscription` export)
- Create: `mitoslearning/__tests__/PaymentContext.applePurchase.test.js`

**Interfaces:**
- Consumes: `AppleIAPService` default export from Task 4; `verifyAppleSubscription({ receiptData, productId })` from `utils/api.js`.
- Produces: `usePayment()` now also returns `purchaseWithApple(plan)` and `restoreApplePurchases()` — consumed by Task 6 (`TestSeriesUpsellScreen.jsx`) and Task 7 (`UserSettingsScreen.jsx`).

- [ ] **Step 1: Update the `verifyAppleSubscription` API contract**

In `mitoslearning/src/utils/api.js`, replace lines 680-695:

```diff
 // ⭐ Apple: verify subscription purchase
 export const verifyAppleSubscription = async ({
   receiptData,
-  isSandbox,
+  productId,
 }) => {
   try {
     const { data } = await API.post("/subscription/apple/verify", {
       receiptData,
-      isSandbox,
+      productId,
     });
     return data;
   } catch (error) {
     console.error("Error verifying Apple subscription:", error);
     throw error;
   }
 };
```

- [ ] **Step 2: Write the failing test**

Create `mitoslearning/__tests__/PaymentContext.applePurchase.test.js`:

```javascript
import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import AppleIAPService from '../src/utils/AppleIAPService';
import { verifyAppleSubscription } from '../src/utils/api';
import { PaymentProvider, usePayment } from '../src/contexts/PaymentContext';

jest.mock('../src/utils/AppleIAPService', () => ({
  __esModule: true,
  default: {
    purchase: jest.fn(),
    finish: jest.fn(() => Promise.resolve(true)),
    restorePurchases: jest.fn(),
    initialize: jest.fn(() => Promise.resolve()),
  },
}));
jest.mock('../src/utils/api', () => ({
  verifyAppleSubscription: jest.fn(),
}));
jest.mock('../src/contexts/SubscriptionContext', () => ({
  useSubscription: () => ({ checkStatus: jest.fn(), isPremium: false }),
}));

const wrapper = ({ children }) => <PaymentProvider>{children}</PaymentProvider>;

describe('purchaseWithApple', () => {
  beforeEach(() => jest.clearAllMocks());

  it('purchases via AppleIAPService, verifies with the backend, and finishes the transaction', async () => {
    const purchase = {
      productId: 'com.mitoslearning.app.neet2026',
      transactionReceipt: 'base64-receipt',
    };
    AppleIAPService.purchase.mockResolvedValue(purchase);
    verifyAppleSubscription.mockResolvedValue({ premiumExpiry: '2026-06-01' });

    const { result } = renderHook(() => usePayment(), { wrapper });

    await act(async () => {
      await result.current.purchaseWithApple({ id: 'com.mitoslearning.app.neet2026' });
    });

    expect(AppleIAPService.purchase).toHaveBeenCalledWith('com.mitoslearning.app.neet2026');
    expect(verifyAppleSubscription).toHaveBeenCalledWith({
      receiptData: 'base64-receipt',
      productId: 'com.mitoslearning.app.neet2026',
    });
    expect(AppleIAPService.finish).toHaveBeenCalledWith(purchase);
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

```bash
cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/PaymentContext.applePurchase.test.js
```
Expected: FAIL — `Cannot find module '@testing-library/react-native'` (install it first, see below) or, once installed, `purchaseWithApple is not a function`.

If `@testing-library/react-native` isn't installed yet: `npm install --save-dev @testing-library/react-native` (`react-test-renderer` is already a devDependency and is its only peer requirement).

- [ ] **Step 4: Write the minimal implementation**

Replace the full contents of `mitoslearning/src/contexts/PaymentContext.jsx`:

```javascript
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
            const purchase = await AppleIAPService.purchase(plan.id);
            const result = await verifyAppleSubscription({
                receiptData: purchase.transactionReceipt,
                productId: purchase.productId,
            });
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
```

- [ ] **Step 5: Run the test to verify it passes**

```bash
cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/PaymentContext.applePurchase.test.js
```
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
cd /Users/arundurai/mitos/mitoslearning
git add src/contexts/PaymentContext.jsx src/utils/api.js __tests__/PaymentContext.applePurchase.test.js
git commit -m "feat: add purchaseWithApple/restoreApplePurchases to PaymentContext"
```

---

### Task 6: Frontend — `TestSeriesUpsellScreen.jsx` platform branching

**Files:**
- Modify: `mitoslearning/src/screens/TestSeriesUpsellScreen.jsx`
- Create: `mitoslearning/__tests__/TestSeriesUpsellScreen.shouldUseAppleIAP.test.js`

**Interfaces:**
- Consumes: `purchaseWithApple` from `usePayment()` (Task 5).
- Produces: named export `shouldUseAppleIAP(isCombined)` (pure, testable in isolation).

- [ ] **Step 1: Write the failing test**

Create `mitoslearning/__tests__/TestSeriesUpsellScreen.shouldUseAppleIAP.test.js`:

```javascript
import { Platform } from 'react-native';
import { shouldUseAppleIAP } from '../src/screens/TestSeriesUpsellScreen';

describe('shouldUseAppleIAP', () => {
  afterEach(() => {
    Platform.OS = 'ios';
  });

  it('is true on iOS for the main plan (not combined with test series)', () => {
    Platform.OS = 'ios';
    expect(shouldUseAppleIAP(false)).toBe(true);
  });

  it('is false on iOS when the purchase includes a test series bundle', () => {
    Platform.OS = 'ios';
    expect(shouldUseAppleIAP(true)).toBe(false);
  });

  it('is false on android regardless of bundle selection', () => {
    Platform.OS = 'android';
    expect(shouldUseAppleIAP(false)).toBe(false);
    expect(shouldUseAppleIAP(true)).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/TestSeriesUpsellScreen.shouldUseAppleIAP.test.js
```
Expected: FAIL — `shouldUseAppleIAP is not a function` (or undefined export).

- [ ] **Step 3: Add the branching logic**

In `mitoslearning/src/screens/TestSeriesUpsellScreen.jsx`, update the RN import (line 2-6) to include `Platform`:

```diff
 import {
   View, Text, TouchableOpacity, FlatList,
   ActivityIndicator, StyleSheet, StatusBar,
   Modal, Alert, TextInput, ScrollView, Image, Dimensions, Linking,
+  Platform,
 } from 'react-native';
```

Add this named export right after the `COLORS` constant (line 20), before `UpsellBannerCarousel`:

```javascript
// Main-plan-only: bundled Test Series add-on purchases stay on Razorpay on
// both platforms (out of scope for the Apple IAP migration).
export const shouldUseAppleIAP = (isCombined) => Platform.OS === 'ios' && !isCombined;
```

Update the context destructure (line 89):
```diff
-  const { createOrder, verifyPayment } = usePayment();
+  const { createOrder, verifyPayment, purchaseWithApple } = usePayment();
```

Update `openRazorpay` (starts at line 195) to branch, and add a new `handleApplePurchase`:

```diff
   const openRazorpay = async () => {
     if (!plan) return;
     if (!acceptedPolicies) {
       setShowPolicyError(true);
       setTimeout(() => setShowPolicyError(false), 3000);
       return;
     }
+    if (shouldUseAppleIAP(isCombined)) {
+      return handleApplePurchase();
+    }
     try {
       setPurchasing(true);
       let orderData;
       if (isCombined) {
         orderData = await createCombinedOrder({
           planCode: plan.code,
           priceId: plan.priceId,
           testPackageIds: bundleSelected ? [] : [...selected],
           includeBundle: bundleSelected,
           coupon: couponData?.code,
         });
       } else {
         orderData = await createOrder(plan, couponData?.code);
       }
       setRazorpayOrder({ ...orderData, planTitle: plan.title, planCode: plan.code });
     } catch (e) {
       Alert.alert('Payment Failed', e?.response?.data?.message || 'Could not start payment. Please try again.');
     } finally {
       setPurchasing(false);
     }
   };
+
+  const handleApplePurchase = async () => {
+    setPurchasing(true);
+    try {
+      await purchaseWithApple(plan);
+      await checkStatus();
+      navigation.replace('MainApp');
+    } catch (e) {
+      if (e?.code !== 'E_USER_CANCELLED') {
+        Alert.alert('Purchase Failed', e?.response?.data?.message || 'Could not complete purchase. Please try again.');
+      }
+    } finally {
+      setPurchasing(false);
+    }
+  };
```

`checkStatus` is already destructured from `useSubscription()` at line 90 in this file, so no new import is needed there.

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd /Users/arundurai/mitos/mitoslearning && npx jest __tests__/TestSeriesUpsellScreen.shouldUseAppleIAP.test.js
```
Expected: PASS (3 tests).

- [ ] **Step 5: Manual check — the Razorpay path still renders on Android**

This screen imports `WebView` and native modules that aren't meaningfully exercised by Jest; confirm by eye that the diff didn't touch the `isCombined`/Android branch or the `Modal`/`WebView` JSX (lines ~562-633) at all — only `openRazorpay` gained an early-return branch and a new sibling function was added. Full behavioral confirmation happens on-device in Task 9.

- [ ] **Step 6: Commit**

```bash
cd /Users/arundurai/mitos/mitoslearning
git add src/screens/TestSeriesUpsellScreen.jsx __tests__/TestSeriesUpsellScreen.shouldUseAppleIAP.test.js
git commit -m "feat: route main-plan purchases to Apple IAP on iOS"
```

---

### Task 7: Frontend — "Restore Purchases" button in Settings

Required by Apple Guideline 3.1.2 for Non-Consumable in-app purchases.

**Files:**
- Modify: `mitoslearning/src/screens/UserSettingsScreen.jsx`

**Interfaces:**
- Consumes: `restoreApplePurchases()` from `usePayment()` (Task 5).

- [ ] **Step 1: Add imports**

```diff
-import React, { useEffect, useMemo, useState } from "react";
+import React, { useEffect, useMemo, useState } from "react";
 import {
+  Platform,
```
(Add `Platform` to whichever existing multi-line `react-native` import block is in this file, alongside the other RN component imports.)

```diff
 import { useSubscription } from "../contexts/SubscriptionContext";
+import { usePayment } from "../contexts/PaymentContext";
```

- [ ] **Step 2: Add state and the context hook**

Near the top of the component function (alongside the existing `useSubscription()` call at line 48):

```diff
   const { subscriptionStatus: realSubscriptionStatus, premiumExpiry, isTrialActive, isTrialExpired: contextIsTrialExpired, isPremium } = useSubscription();
+  const { restoreApplePurchases } = usePayment();
+  const [restoringPurchases, setRestoringPurchases] = useState(false);
```

- [ ] **Step 3: Add the handler**

Right after `handleClearCache` (ends at line 324), before the `/* ------------------- DELETE ACCOUNT ------------------- */` comment:

```javascript
  /* ------------------- RESTORE PURCHASES (iOS) ------------------- */
  const handleRestorePurchases = async () => {
    setRestoringPurchases(true);
    try {
      const restored = await restoreApplePurchases();
      Alert.alert(
        restored ? 'Purchases Restored' : 'Nothing to Restore',
        restored
          ? 'Your purchase has been restored.'
          : 'No previous purchases were found for this Apple ID.'
      );
    } catch (e) {
      Alert.alert('Error', 'Failed to restore purchases. Please try again.');
    } finally {
      setRestoringPurchases(false);
    }
  };
```

- [ ] **Step 4: Add the UI section**

In the JSX, insert this right before the `{/* Danger Zone */}` comment (line 745):

```jsx
        {Platform.OS === 'ios' && (
          <View style={styles.restoreSection}>
            <Text style={styles.restoreSectionTitle}>🔄 Restore Purchases</Text>
            <Pressable
              onPress={handleRestorePurchases}
              disabled={restoringPurchases}
              style={[styles.restoreBtn, restoringPurchases && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel="Restore purchases"
              accessibilityState={{ disabled: restoringPurchases }}
            >
              {restoringPurchases ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.restoreBtnText}>Restore Purchases</Text>
              )}
            </Pressable>
            <Hint text="If you've already purchased a plan on this Apple ID, tap this to restore access." />
          </View>
        )}

```

- [ ] **Step 5: Add styles**

In the `StyleSheet.create({...})` block, add these entries right before `dangerZone:` (line 1097):

```javascript
  restoreSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  restoreSectionTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: "#111827",
    marginBottom: 12,
  },
  restoreBtn: {
    backgroundColor: "#693f86",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  restoreBtnText: {
    color: "#fff",
    fontFamily: 'Poppins-ExtraBold',
    fontSize: 15,
  },
```

- [ ] **Step 6: Manual check**

No automated test — this is UI wiring with no pure logic to isolate, consistent with the rest of this screen (which has no existing tests either). Verified on-device in Task 9. For now, confirm the file still parses:

```bash
cd /Users/arundurai/mitos/mitoslearning && npx eslint src/screens/UserSettingsScreen.jsx
```
Expected: no new errors introduced (pre-existing warnings in this file, if any, are fine).

- [ ] **Step 7: Commit**

```bash
cd /Users/arundurai/mitos/mitoslearning
git add src/screens/UserSettingsScreen.jsx
git commit -m "feat: add iOS Restore Purchases button to Settings (Apple 3.1.2)"
```

---

### Task 8: iOS — StoreKit Configuration file for local testing

Lets you exercise the full purchase sheet in the Simulator without touching Apple's servers.

**Files:**
- Create: `mitoslearning/ios/mitoslearning/Products.storekit`

- [ ] **Step 1: Create the StoreKit configuration file**

```json
{
  "identifier": "F3C6A9F1-0000-0000-0000-000000000001",
  "nonRenewingSubscriptions": [],
  "products": [
    {
      "displayPrice": "1399.00",
      "familyShareable": false,
      "internalID": "6740000000001",
      "localizations": [
        {
          "description": "Full access to NEET 2026 prep content until June 2026",
          "displayName": "NEET 2026 Plan",
          "locale": "en_US"
        }
      ],
      "productID": "com.mitoslearning.app.neet2026",
      "referenceName": "NEET 2026 Plan",
      "type": "NonConsumable"
    },
    {
      "displayPrice": "3599.00",
      "familyShareable": false,
      "internalID": "6740000000002",
      "localizations": [
        {
          "description": "Full access to NEET 2027 prep content until June 2027",
          "displayName": "NEET 2027 Plan",
          "locale": "en_US"
        }
      ],
      "productID": "com.mitoslearning.app.neet2027",
      "referenceName": "NEET 2027 Plan",
      "type": "NonConsumable"
    },
    {
      "displayPrice": "6299.00",
      "familyShareable": false,
      "internalID": "6740000000003",
      "localizations": [
        {
          "description": "Full access to NEET 2028 prep content until June 2028",
          "displayName": "NEET 2028 Plan",
          "locale": "en_US"
        }
      ],
      "productID": "com.mitoslearning.app.neet2028",
      "referenceName": "NEET 2028 Plan",
      "type": "NonConsumable"
    },
    {
      "displayPrice": "299.00",
      "familyShareable": false,
      "internalID": "6740000000004",
      "localizations": [
        {
          "description": "1 month of NEET prep content access",
          "displayName": "NEET Monthly Plan",
          "locale": "en_US"
        }
      ],
      "productID": "com.mitoslearning.app.neetmonth",
      "referenceName": "NEET Monthly Plan",
      "type": "NonConsumable"
    }
  ],
  "settings": {
    "_failTransactionsEnabled": false,
    "_locale": "en_US",
    "_storefront": "USA",
    "_storeKitErrors": []
  },
  "subscriptionGroups": [],
  "version": {
    "major": 3,
    "minor": 0
  }
}
```

- [ ] **Step 2: Wire it into the Xcode scheme (manual, Xcode GUI step)**

1. Open `mitoslearning/ios/mitoslearning.xcworkspace` in Xcode.
2. Product → Scheme → Edit Scheme… → Run (left sidebar) → Options tab.
3. Under "StoreKit Configuration", select `Products.storekit`.
4. Close the dialog.

- [ ] **Step 3: Manual smoke test — purchase sheet appears, no backend involved**

Run the app in the iOS Simulator (`npx react-native run-ios`), navigate to the paywall, tap a plan's buy button. Expected: the native StoreKit purchase sheet appears showing "NEET 2026 Plan — ₹1399.00" (or whichever plan), and completing it (Simulator auto-confirms, no real Apple ID needed with a local StoreKit config) resolves without crashing the app — at this point it will attempt to call the real backend verify endpoint (Task 9 covers checking that part end-to-end).

- [ ] **Step 4: Commit**

```bash
cd /Users/arundurai/mitos/mitoslearning
git add ios/mitoslearning/Products.storekit
git commit -m "test: add StoreKit configuration file for local IAP testing

Xcode scheme wiring (Edit Scheme > Run > Options > StoreKit
Configuration) is a local, non-shared Xcode setting and must be
redone by anyone else pulling this branch."
```

---

### Task 9: Full manual end-to-end verification

No new code — this is the acceptance gate before uploading the build.

- [ ] **Step 1: Simulator purchase against the real backend**

With the `Products.storekit` config wired in (Task 8) and the app pointed at the real backend (its normal API base URL), buy a plan in the Simulator. Confirm:
- The purchase sheet completes without error.
- `checkStatus()` reflects `PREMIUM` afterward (app navigates to `MainApp`, premium features unlock).
- A new row exists in `payment` (via `GET /api/neet-plans` admin tooling, DB inspection, or a temporary log) with `paymentGateway: "AppleStore"`, `platform: "IOS"`, and matching `neetPlanId`/`neetPlanPriceId`.
- A new row exists in `userneetplan` with `platform: "IOS"`.

- [ ] **Step 2: Restore Purchases**

Delete the app from the Simulator and reinstall it (or log in as the same test user on a fresh install). Go to Settings → Restore Purchases. Confirm it reports "Purchases Restored" and premium status returns without a new payment/plan row being created (replay protection from Task 3 should make this a no-op on the backend).

- [ ] **Step 3: Real Apple Sandbox Tester purchase (pre-submission gate)**

Using an Apple Sandbox Tester account (App Store Connect → Users and Access → Sandbox Testers) on a real device or Simulator signed into that sandbox account (StoreKit Configuration removed from the scheme for this test, so it hits Apple's real sandbox servers), repeat Step 1 end-to-end. This is the final check that the production `verifyReceipt` → sandbox-retry-on-21007 logic (Task 3) actually works against Apple's real infrastructure before the build is uploaded for review.

- [ ] **Step 4: Confirm Android is unaffected**

Run the existing Razorpay flow on an Android device/emulator once (buy a plan through the normal WebView checkout) to confirm nothing in `PaymentContext.jsx` or `TestSeriesUpsellScreen.jsx` broke the Android path.
