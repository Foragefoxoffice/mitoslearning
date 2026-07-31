# iOS In-App Purchase (StoreKit) — Design

**Date:** 2026-07-31
**Status:** Approved, pending implementation plan

## Background

Apple rejected the app under Guideline 3.1.1 (Business — Payments — In-App Purchase): the app lets users buy paid digital content (NEET plans) via a payment mechanism other than In-App Purchase (Razorpay WebView checkout). Android is unaffected and must keep using Razorpay exactly as today — Google has not raised the same objection.

## Scope

- **In scope:** the main NEET plan purchase flow only — `TestSeriesUpsellScreen.jsx`'s non-combined path (`openRazorpay()` / `handleRazorpayMessage()` when `!isCombined`).
- **Out of scope:** Test Series bundle/add-on purchases (`isCombined` path, `createCombinedOrder`/`verifyCombinedPayment`). These stay Razorpay-only on both platforms for now; a follow-up can migrate them later if Apple objects to that flow too.
- **Android:** no behavior change. `PaymentContext`'s existing `createOrder`/`verifyPayment` and the Razorpay WebView remain untouched.

## Existing groundwork (already in the codebase)

- Prisma `neetplanprice` model already has an `IOS` value in `neetplanprice_platform` and a nullable `productId` column.
- Backend already has `verifyGooglePurchase` (subscriptionController.js) as a working reference implementation, and `verifyAppleSubscription` as a partial/buggy stub, both already routed (`POST /subscription/google/verify`, `POST /subscription/apple/verify`).
- `react-native-iap@12.16.1` is already an installed dependency, currently unused in `src/`.
- `SubscriptionContext.jsx`'s `fetchPlans()` already sets `plan.id = platformPrice.productId` when `Platform.OS === 'ios'` and a matching `IOS` price row exists — meaning once product IDs are populated in the DB, the app's existing dynamic plan objects automatically carry the correct Apple product ID as `plan.id`, no extra plumbing needed on the plan-fetching side.
- Plan codes (`neetplan.code`): `NEET_2026`, `NEET_2027`, `NEET_2028`, `NEET_MONTH`. Prices (`PRICE_MAP`): ₹1399 / ₹3599 / ₹6299 / ₹299.

## Apple App Store Connect configuration (manual, done outside code)

Apple's current "Create an In-App Purchase" flow only offers **Consumable** / **Non-Consumable** as types (Non-Renewing Subscription is no longer offered there; Auto-Renewable lives in a separate "Subscriptions" section and is out of scope — real recurring billing is much larger scope and was explicitly declined).

**Decision: Non-Consumable.** Apple won't auto-expire it — same as the originally-desired Non-Renewing Subscription would have behaved. The backend remains the source of truth for `premiumExpiry`/access, exactly as it already is for Android/Razorpay.

Product IDs (bundle ID `com.mitoslearning.app`):

| Plan code | Product ID |
|---|---|
| NEET_2026 | `com.mitoslearning.app.neet2026` |
| NEET_2027 | `com.mitoslearning.app.neet2027` |
| NEET_2028 | `com.mitoslearning.app.neet2028` |
| NEET_MONTH | `com.mitoslearning.app.neetmonth` |

These get stored as `neetplanprice.productId` on new `platform: IOS` rows for each plan (existing `ANDROID` rows untouched).

## Frontend design

### `src/utils/AppleIAPService.js` (new)

Mirrors the shape of the existing `PaymentService.js`. Responsibilities:
- `initialize()` — `initConnection()`, load the 4 iOS product IDs, set up `purchaseUpdatedListener` / `purchaseErrorListener`. Called once, iOS-only, at app startup.
- `requestPurchase(productId)` — opens the native StoreKit purchase sheet.
- `restorePurchases()` — `getAvailablePurchases()`, re-verifies each with the backend.
- `finishTransaction(purchase)` — called only after backend verification succeeds (mirrors the non-consumable "don't finish until verified" pattern from the abandoned Android IAP attempt in commit `012e031`).

### `src/contexts/PaymentContext.jsx`

Add a sibling method, `purchaseWithApple(plan)`, alongside the existing `createOrder`/`verifyPayment`. Internally calls `AppleIAPService.requestPurchase(plan.id)`, and on the purchase-updated listener firing, calls a new `verifyApplePurchase` API function, then `checkStatus()` — matching the existing Android success path.

### `src/screens/TestSeriesUpsellScreen.jsx`

`openRazorpay()` branches:
- `Platform.OS === 'ios'` (non-combined only) → `purchaseWithApple(plan)`.
- Otherwise → existing Razorpay flow, unchanged.

User cancels the StoreKit sheet (`E_USER_CANCELLED`) → silent, no error `Alert` (matches standard StoreKit UX conventions). Any other purchase/verification error → same `Alert.alert('Verification Failed', ...)` pattern already used for Razorpay failures.

### `src/screens/UserSettingsScreen.jsx`

Add a "Restore Purchases" button, iOS-only, near the existing Danger Zone / account section (merged earlier). Required by Apple Guideline 3.1.2 for Non-Consumable purchases. Calls `AppleIAPService.restorePurchases()` → `checkStatus()` → success/failure `Alert`.

### `src/utils/api.js`

New export `verifyApplePurchase({ receiptData, productId, planCode })` → `POST /subscription/apple/verify`.

## Backend design

### `backend/src/controllers/subscriptionController.js` — `verifyAppleSubscription`

Rewritten to mirror `verifyGooglePurchase`'s already-correct pattern:

1. Request body becomes `{ receiptData, productId }` (drop trusting a client-supplied `plan` code as the source of truth for which plan was bought, and drop the client-supplied `isSandbox` flag entirely — see next point).
2. Verify the receipt against Apple's **production** `verifyReceipt` URL first, always. If Apple responds with status `21007` ("sandbox receipt sent to production"), retry against the **sandbox** URL. This is Apple's own recommended pattern and removes any reliance on a client-controlled flag for correctness.
3. From the verified response's `latest_receipt_info`, extract `product_id` and `transaction_id`. Reject if the receipt's `product_id` doesn't match the `productId` the client sent.
4. Look up the plan via `getPlanByProductId(productId, "IOS")` (existing helper, already used by the Google flow) instead of trusting a client-supplied plan code.
5. Replay-protection: check `prisma.payment.findFirst({ where: { transactionId } })` before doing any Apple network call or DB write; if found, return "already verified" immediately (mirrors Google's existing pattern; today's Apple endpoint lacks this pre-check and only relies on catching a unique-constraint error after redundantly re-verifying with Apple and re-updating the user).
6. On success: update `user.status`/`premiumExpiry` (existing `calculateStackedExpiry` logic, unchanged), create the `payment` row with `platform: "IOS"`, `neetPlanId`, `neetPlanPriceId` (currently missing on this endpoint), and create a `userneetplan` row (currently missing entirely — Google's flow already does this).

Route (`POST /subscription/apple/verify`) and its wiring in `subscriptionRoutes.js` stay as-is; only the request/response contract and internal logic change.

## Testing

- **Local/simulator:** generate a `.storekit` configuration file (Xcode's StoreKit Testing feature) mirroring the 4 product IDs, so the full purchase → backend-verify → unlock loop can be exercised in the iOS Simulator without touching Apple's real servers.
- **Pre-submission:** one real purchase using an Apple Sandbox Tester account against the actual backend, confirming end-to-end: purchase sheet → receipt verification → `userneetplan`/`payment` rows created → premium unlock reflected in the app → Restore Purchases works on a fresh install/reinstall.

## Explicitly out of scope

- Test Series bundle/add-on purchases (`isCombined` flow).
- Auto-Renewable Subscriptions / real recurring billing.
- Any change to the Android/Razorpay flow.
