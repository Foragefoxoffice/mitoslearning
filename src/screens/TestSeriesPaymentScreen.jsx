import React, { useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ActivityIndicator,
  StyleSheet, Alert, StatusBar, TextInput, ScrollView, KeyboardAvoidingView, Platform, SafeAreaView,
  Image, Dimensions,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  createTestSeriesOrder,
  verifyTestSeriesPayment,
  createBundleOrder,
  verifyBundlePayment,
  validateCoupon,
} from '../utils/api';
import { useSubscription } from '../contexts/SubscriptionContext';
import { IMAGE_BASE_URL } from '../config';

const PRIMARY = '#693f86';
const SCREEN_WIDTH = Dimensions.get('window').width;

export default function TestSeriesPaymentScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { checkStatus, isPremium } = useSubscription();
  const {
    packageId, packageTitle, price, mrp,
    physicalPrice, physicalMrp,
    isPurchased, isPhysicalPurchased,
    onSuccess, isBundle,
    features: routeFeatures,
    paymentSubtitle: routePaymentSubtitle,
    remainingPackages,
    bannerImages: routeBannerImages,
  } = route.params;

  const FALLBACK_FEATURES = [
    'Full 180-question NEET pattern mock tests',
    'Detailed subject-wise performance analysis',
    'Complete solutions & explanations',
    'Lifetime digital access to all tests',
  ];

  const displaySubtitle = routePaymentSubtitle || 'Full NEET mock test series with detailed analysis';
  const baseFeatures = (routeFeatures && Array.isArray(routeFeatures) && routeFeatures.length > 0)
    ? routeFeatures
    : FALLBACK_FEATURES;

  const hasPhysical = !!physicalPrice;

  // Default: if e-test already purchased and physical available → preselect physical
  const defaultType = isPurchased && hasPhysical && !isPhysicalPurchased ? 'PHYSICAL' : 'ETEST';
  const [purchaseType, setPurchaseType] = useState(defaultType);

  const selectedPrice = purchaseType === 'PHYSICAL' ? physicalPrice : price;
  const selectedMrp   = purchaseType === 'PHYSICAL' ? physicalMrp   : mrp;
  const discount = selectedMrp && selectedMrp > selectedPrice
    ? Math.round(((selectedMrp - selectedPrice) / selectedMrp) * 100)
    : null;

  // Test-series-only coupon (normal/premium coupons are rejected by the API)
  const [couponCode, setCouponCode] = useState('');
  const [couponData, setCouponData] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const couponDiscount = Math.min(couponData?.discountAmount ?? 0, selectedPrice || 0);
  const payAmount = (selectedPrice || 0) - couponDiscount;

  const handleApplyCoupon = async () => {
    const trimmed = couponCode.trim().toUpperCase();
    if (!trimmed || !selectedPrice) return;
    setCouponError('');
    setCouponData(null);
    setCouponLoading(true);
    try {
      const result = await validateCoupon(trimmed, null, selectedPrice, 'TEST_SERIES');
      setCouponData(result);
    } catch (e) {
      setCouponError(e?.response?.data?.message || 'Invalid coupon code');
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => { setCouponData(null); setCouponCode(''); setCouponError(''); };

  const selectPurchaseType = (t) => {
    if (t !== purchaseType) removeCoupon(); // price changes → coupon must be re-applied
    setPurchaseType(t);
  };

  const [step, setStep] = useState('confirm'); // 'confirm' | 'address' | 'paying' | 'verifying' | 'success'
  const [orderData, setOrderData] = useState(null);
  const [error, setError] = useState(null);
  const webViewRef = useRef(null);

  const [shipping, setShipping] = useState({
    name: '', phone: '', address: '', city: '', pincode: '',
  });
  const [shippingErrors, setShippingErrors] = useState({});

  const validateShipping = () => {
    const errs = {};
    if (!shipping.name.trim()) errs.name = 'Name is required';
    if (!shipping.phone.trim() || !/^\d{10}$/.test(shipping.phone.trim())) errs.phone = 'Valid 10-digit phone required';
    if (!shipping.address.trim()) errs.address = 'Address is required';
    if (!shipping.city.trim()) errs.city = 'City is required';
    if (!shipping.pincode.trim() || !/^\d{6}$/.test(shipping.pincode.trim())) errs.pincode = 'Valid 6-digit pincode required';
    setShippingErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleProceed = () => {
    setError(null);
    if (purchaseType === 'PHYSICAL') {
      setStep('address');
    } else {
      handleStartPayment();
    }
  };

  const handleStartPayment = async (shippingData) => {
    if (purchaseType === 'PHYSICAL' && !validateShipping()) return;
    try {
      setStep('paying');
      setError(null);
      const data = isBundle
        ? await createBundleOrder(purchaseType, couponData?.code)
        : await createTestSeriesOrder(packageId, purchaseType, couponData?.code);
      setOrderData(data);
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to create order. Please try again.';
      setError(msg);
      setStep(purchaseType === 'PHYSICAL' ? 'address' : 'confirm');
    }
  };

  const razorpayHTML = orderData ? `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body style="margin:0;background:#f9f9f9;display:flex;align-items:center;justify-content:center;height:100vh;">
  <div id="status" style="font-family:sans-serif;font-size:16px;color:#555;text-align:center;padding:24px;">
    Opening payment gateway...
  </div>
  <script>
    var options = {
      key: "${orderData.key}",
      amount: "${orderData.amount}",
      currency: "INR",
      name: "MITOS Learning",
      description: "${packageTitle}",
      order_id: "${orderData.orderId}",
      theme: { color: "${PRIMARY}" },
      modal: { backdropclose: false, escape: false },
      handler: function(response) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: "PAYMENT_SUCCESS",
          orderId: response.razorpay_order_id,
          paymentId: response.razorpay_payment_id,
          signature: response.razorpay_signature
        }));
      }
    };
    var rzp = new Razorpay(options);
    rzp.on("payment.failed", function(response) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: "PAYMENT_FAILED",
        error: response.error.description
      }));
    });
    rzp.open();
  </script>
</body>
</html>
` : '';

  const handleWebViewMessage = async (event) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);

      if (msg.type === 'PAYMENT_SUCCESS') {
        setStep('verifying');
        const shippingDetails = purchaseType === 'PHYSICAL' ? {
          name: shipping.name.trim(),
          phone: shipping.phone.trim(),
          address: shipping.address.trim(),
          city: shipping.city.trim(),
          pincode: shipping.pincode.trim(),
        } : null;
        const payload = isBundle
          ? { orderId: msg.orderId, paymentId: msg.paymentId, signature: msg.signature, shippingDetails, purchaseType }
          : { orderId: msg.orderId, paymentId: msg.paymentId, signature: msg.signature, packageId, shippingDetails, purchaseType };
        const verifyFn = isBundle ? verifyBundlePayment : verifyTestSeriesPayment;
        const result = await verifyFn(payload);

        if (result.success) {
          await checkStatus();
          setStep('success');
          if (onSuccess) onSuccess();
        } else {
          setError('Payment verification failed. Contact support.');
          setStep(purchaseType === 'PHYSICAL' ? 'address' : 'confirm');
        }
      } else if (msg.type === 'PAYMENT_FAILED') {
        setError(msg.error || 'Payment failed. Please try again.');
        setStep(purchaseType === 'PHYSICAL' ? 'address' : 'confirm');
        setOrderData(null);
      }
    } catch (e) {
      console.error('WebView message error:', e);
    }
  };

  // ── Success Screen ──────────────────────────────────────────────────────────
  if (step === 'success') {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <ScrollView contentContainerStyle={styles.successContainer} showsVerticalScrollIndicator={false}>
          <View style={styles.successIcon}>
            <Icon name="checkmark-circle" size={80} color="#16A34A" />
          </View>
          <Text style={styles.successTitle}>Payment Successful!</Text>
          {purchaseType === 'PHYSICAL' ? (
            <View style={styles.premiumBadge}>
              <Icon name="cube" size={14} color="#D97706" />
              <Text style={[styles.premiumBadgeText, { color: '#92400E' }]}>Physical + Online Test Purchased</Text>
            </View>
          ) : (
            <View style={styles.premiumBadge}>
              <Icon name="phone-portrait" size={14} color="#7C3AED" />
              <Text style={styles.premiumBadgeText}>Online Test Series Purchased</Text>
            </View>
          )}
          <Text style={styles.successSub}>
            {isBundle
              ? 'You now have access to ALL current and future test packages!'
              : `You now have full access to ${packageTitle}`}
          </Text>
          {purchaseType === 'PHYSICAL' && (
            <View style={styles.shippingNote}>
              <Icon name="cube-outline" size={16} color="#D97706" />
              <Text style={styles.shippingNoteText}>Your physical study material will be shipped to your address.</Text>
            </View>
          )}
          {remainingPackages && remainingPackages.length > 0 ? (
            <TouchableOpacity
              style={styles.successBtn}
              onPress={() => {
                const [next, ...rest] = remainingPackages;
                navigation.replace('TestSeriesPayment', {
                  packageId: next.id,
                  packageTitle: next.title,
                  price: next.price,
                  mrp: next.mrp,
                  physicalPrice: next.physicalPrice,
                  physicalMrp: next.physicalMrp,
                  isPurchased: false,
                  isPhysicalPurchased: false,
                  features: next.features || null,
                  paymentSubtitle: next.paymentSubtitle || null,
                  remainingPackages: rest,
                });
              }}
            >
              <Icon name="arrow-forward-circle" size={18} color="#fff" />
              <Text style={styles.successBtnText}>
                Next: {remainingPackages[0].title}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.successBtn}
              onPress={() => {
                if (isBundle) {
                  navigation.navigate('TestSeriesPackages');
                } else {
                  navigation.navigate('TestSeriesTests', { packageId, packageTitle });
                }
              }}
            >
              <Icon name="play-circle" size={18} color="#fff" />
              <Text style={styles.successBtnText}>Start Tests</Text>
            </TouchableOpacity>
          )}
          {!isPremium && (
            <View style={styles.upsellCard}>
              <View style={styles.upsellTopRow}>
                <Icon name="star" size={18} color="#FBBF24" />
                <Text style={styles.upsellTitle}>Want the full MITOS experience?</Text>
              </View>
              <Text style={styles.upsellSub}>
                Premium unlocks NCERT study materials, personalized improvement plans, score predictor, and more — everything beyond test series.
              </Text>
              <View style={styles.upsellFeatures}>
                {['📚 NCERT at Fingertips', '🎯 Personalized Study Plan', '📈 Score Predictor', '🔖 Revision Tools'].map((f) => (
                  <View key={f} style={styles.upsellFeatureRow}>
                    <Text style={styles.upsellFeatureText}>{f}</Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity
                style={styles.upsellBtn}
                onPress={() => navigation.navigate('Subscription')}
                activeOpacity={0.85}
              >
                <Icon name="star-outline" size={16} color="#fff" />
                <Text style={styles.upsellBtnText}>Explore Premium</Text>
                <Icon name="arrow-forward" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          )}
          <TouchableOpacity style={styles.backLink} onPress={() => navigation.goBack()}>
            <Text style={styles.backLinkText}>Back to Packages</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ── Verifying Screen ────────────────────────────────────────────────────────
  if (step === 'verifying') {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={styles.verifyingText}>Verifying payment...</Text>
          <Text style={styles.verifyingSubText}>Please wait, do not close this screen</Text>
        </View>
      </View>
    );
  }

  // ── WebView Payment Screen ──────────────────────────────────────────────────
  if (step === 'paying' && orderData) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <View style={styles.webViewHeader}>
          <TouchableOpacity
            onPress={() => {
              Alert.alert(
                'Cancel Payment?',
                'Are you sure you want to cancel this payment?',
                [
                  { text: 'Stay', style: 'cancel' },
                  { text: 'Cancel', style: 'destructive', onPress: () => { setStep(purchaseType === 'PHYSICAL' ? 'address' : 'confirm'); setOrderData(null); } },
                ],
              );
            }}
            style={styles.backBtn}
          >
            <Icon name="close" size={22} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.webViewTitle}>Secure Payment</Text>
          <Icon name="lock-closed" size={16} color="#16A34A" />
        </View>
        <WebView
          ref={webViewRef}
          source={{ html: razorpayHTML }}
          onMessage={handleWebViewMessage}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={PRIMARY} />
            </View>
          )}
          style={{ flex: 1 }}
        />
      </View>
    );
  }

  // ── Address Collection Screen (Physical only) ───────────────────────────────
  if (step === 'address') {
    return (
      <KeyboardAvoidingView
        style={[styles.container, { paddingTop: insets.top }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setStep('confirm')} style={styles.backBtn}>
            <Icon name="arrow-back" size={22} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Delivery Details</Text>
        </View>

        <ScrollView contentContainerStyle={styles.addressContent} keyboardShouldPersistTaps="handled">
          <View style={styles.addressInfo}>
            <Icon name="cube-outline" size={18} color="#D97706" />
            <Text style={[styles.addressInfoText, { color: '#92400E' }]}>
              Your physical study material will be delivered to this address.
            </Text>
          </View>

          <Field label="Full Name *" placeholder="Enter your full name" value={shipping.name}
            onChangeText={(v) => setShipping(s => ({ ...s, name: v }))} error={shippingErrors.name} />
          <Field label="Phone Number *" placeholder="10-digit mobile number" value={shipping.phone}
            onChangeText={(v) => setShipping(s => ({ ...s, phone: v }))} keyboardType="phone-pad"
            maxLength={10} error={shippingErrors.phone} />
          <Field label="Address *" placeholder="Flat / House No, Street, Area" value={shipping.address}
            onChangeText={(v) => setShipping(s => ({ ...s, address: v }))} multiline error={shippingErrors.address} />
          <View style={styles.row2}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Field label="City *" placeholder="City" value={shipping.city}
                onChangeText={(v) => setShipping(s => ({ ...s, city: v }))} error={shippingErrors.city} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Pincode *" placeholder="6-digit pincode" value={shipping.pincode}
                onChangeText={(v) => setShipping(s => ({ ...s, pincode: v }))} keyboardType="numeric"
                maxLength={6} error={shippingErrors.pincode} />
            </View>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Icon name="alert-circle-outline" size={16} color="#DC2626" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity style={styles.payBtn} onPress={() => handleStartPayment()} activeOpacity={0.85}>
            <Icon name="card" size={20} color="#fff" />
            <Text style={styles.payBtnText}>Unlock ₹{payAmount}</Text>
          </TouchableOpacity>

          <View style={styles.secureRow}>
            <Icon name="lock-closed-outline" size={13} color="#9CA3AF" />
            <Text style={styles.secureText}>100% secure payment powered by Razorpay</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // ── Confirm Screen ──────────────────────────────────────────────────────────
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={22} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Purchase Test Series</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Banner images */}
        {routeBannerImages && routeBannerImages.length > 0 && (
          <BannerCarouselSection banners={routeBannerImages} />
        )}

        <View style={styles.packageCard}>
          <View style={styles.packageIconBox}>
            <Icon name="document-text" size={32} color={PRIMARY} />
          </View>
          <Text style={styles.packageTitle}>{packageTitle}</Text>
          <Text style={styles.packageSub}>{displaySubtitle}</Text>
        </View>

        {/* Purchase Type Selection */}
        {hasPhysical && (
          <View style={styles.typeSection}>
            <Text style={styles.typeSectionTitle}>Choose your format</Text>
            <View style={styles.typeOptions}>
              {/* Online Test option — hide if already purchased */}
              {!isPurchased && (
                <TouchableOpacity
                  style={[styles.typeOption, purchaseType === 'ETEST' && styles.typeOptionSelected]}
                  onPress={() => selectPurchaseType('ETEST')}
                  activeOpacity={0.8}
                >
                  <View style={styles.typeOptionHeader}>
                    <Icon name="phone-portrait-outline" size={20} color={purchaseType === 'ETEST' ? PRIMARY : '#6B7280'} />
                    <Text style={[styles.typeOptionTitle, purchaseType === 'ETEST' && { color: PRIMARY }]}>Online Test Series</Text>
                    {purchaseType === 'ETEST' && <Icon name="checkmark-circle" size={18} color={PRIMARY} />}
                  </View>
                  <Text style={styles.typeOptionDesc}>Digital access to all mock tests & analytics</Text>
                  <View style={styles.typeOptionPrice}>
                    {mrp && mrp > price ? <Text style={styles.typeMrpText}>₹{mrp}</Text> : null}
                    <Text style={[styles.typePriceText, { color: PRIMARY }]}>₹{price}</Text>
                    {mrp && mrp > price ? (
                      <View style={styles.discountBadge}>
                        <Text style={styles.discountText}>{Math.round(((mrp - price) / mrp) * 100)}% OFF</Text>
                      </View>
                    ) : null}
                  </View>
                </TouchableOpacity>
              )}

              {/* Physical + Online Test option — hide if already purchased physical */}
              {!isPhysicalPurchased && (
                <TouchableOpacity
                  style={[styles.typeOption, styles.typeOptionPhysical, purchaseType === 'PHYSICAL' && styles.typeOptionPhysicalSelected]}
                  onPress={() => selectPurchaseType('PHYSICAL')}
                  activeOpacity={0.8}
                >
                  <View style={styles.typeOptionHeader}>
                    <Icon name="cube-outline" size={20} color={purchaseType === 'PHYSICAL' ? '#D97706' : '#6B7280'} />
                    <Text style={[styles.typeOptionTitle, purchaseType === 'PHYSICAL' && { color: '#92400E' }]}>Physical + Online Test</Text>
                    {purchaseType === 'PHYSICAL' && <Icon name="checkmark-circle" size={18} color="#D97706" />}
                  </View>
                  <Text style={styles.typeOptionDesc}>Printed study material + full digital access</Text>
                  <View style={styles.typeOptionPrice}>
                    {physicalMrp && physicalMrp > physicalPrice ? <Text style={styles.typeMrpText}>₹{physicalMrp}</Text> : null}
                    <Text style={[styles.typePriceText, { color: '#D97706' }]}>₹{physicalPrice}</Text>
                    {physicalMrp && physicalMrp > physicalPrice ? (
                      <View style={[styles.discountBadge, { backgroundColor: '#FEF3C7' }]}>
                        <Text style={[styles.discountText, { color: '#92400E' }]}>{Math.round(((physicalMrp - physicalPrice) / physicalMrp) * 100)}% OFF</Text>
                      </View>
                    ) : null}
                  </View>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* What's included */}
        <View style={styles.featuresCard}>
          <Text style={styles.featuresTitle}>What's included</Text>
          {[
            ...(purchaseType === 'PHYSICAL' && !(routeFeatures && Array.isArray(routeFeatures) && routeFeatures.length > 0) ? [
              'Printed study material delivered to your door',
            ] : []),
            ...baseFeatures,
          ].map((f, i) => (
            <View key={i} style={styles.featureRow}>
              <Icon name="checkmark-circle" size={18} color="#16A34A" />
              <Text style={styles.featureText}>{f}</Text>
            </View>
          ))}
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Icon name="alert-circle-outline" size={16} color="#DC2626" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
      </ScrollView>

      {/* Fixed bottom pay button */}
      <View style={[styles.fixedBottom, { paddingBottom: insets.bottom + 12 }]}>
        {/* Coupon (test-series coupons only) */}
        <View style={styles.couponRow}>
          <TextInput
            style={styles.couponInput}
            placeholder="Have a test series coupon?"
            placeholderTextColor="#9CA3AF"
            autoCapitalize="characters"
            value={couponCode}
            onChangeText={(t) => {
              setCouponCode(t);
              if (couponData) setCouponData(null);
              if (couponError) setCouponError('');
            }}
            editable={!couponData}
          />
          {couponData ? (
            <TouchableOpacity style={[styles.couponBtn, { backgroundColor: '#EF4444' }]} onPress={removeCoupon}>
              <Text style={styles.couponBtnText}>Remove</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.couponBtn, (!couponCode.trim() || couponLoading) && { opacity: 0.5 }]}
              onPress={handleApplyCoupon}
              disabled={couponLoading || !couponCode.trim()}
            >
              {couponLoading
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.couponBtnText}>Apply</Text>}
            </TouchableOpacity>
          )}
        </View>
        {couponError ? <Text style={styles.couponError}>{couponError}</Text> : null}
        {couponData ? (
          <View style={styles.couponSuccess}>
            <Icon name="checkmark-circle" size={14} color="#16A34A" />
            <Text style={styles.couponSuccessText}>
              {couponData.code} — Save ₹{couponDiscount}
            </Text>
          </View>
        ) : null}

        <TouchableOpacity style={[styles.payBtn, { marginTop: 8 }]} onPress={handleProceed} activeOpacity={0.85}>
          <Icon name={purchaseType === 'PHYSICAL' ? 'cube' : 'card'} size={20} color="#fff" />
          <Text style={styles.payBtnText}>
            {purchaseType === 'PHYSICAL' ? `Proceed · ₹${payAmount}` : `Unlock all tests for ₹${payAmount}`}
          </Text>
        </TouchableOpacity>
        <View style={styles.secureRow}>
          <Icon name="lock-closed-outline" size={13} color="#9CA3AF" />
          <Text style={styles.secureText}>100% secure payment powered by Razorpay</Text>
        </View>
      </View>
    </View>
  );
}

const BANNER_WIDTH = SCREEN_WIDTH - 32; // 16px padding each side
const BANNER_HEIGHT = Math.round(BANNER_WIDTH * 0.48); // ~2:1 ratio

function BannerCarouselSection({ banners }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef(null);

  const validBanners = banners.filter(b => {
    const url = typeof b === 'string' ? b : b?.imageUrl;
    return !!url;
  });

  if (!validBanners.length) return null;

  const handleScroll = useCallback((e) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / BANNER_WIDTH);
    setActiveIndex(idx);
  }, []);

  return (
    <View style={bannerStyles.wrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        snapToInterval={BANNER_WIDTH}
        decelerationRate="fast"
        contentContainerStyle={{ gap: 0 }}
      >
        {validBanners.map((b, i) => {
          const url = typeof b === 'string' ? b : b?.imageUrl;
          const fullUrl = url.startsWith('http') ? url : `${IMAGE_BASE_URL}${url}`;
          return (
            <View key={i} style={bannerStyles.slide}>
              <Image
                source={{ uri: fullUrl }}
                style={bannerStyles.image}
                resizeMode="cover"
              />
            </View>
          );
        })}
      </ScrollView>

      {validBanners.length > 1 && (
        <View style={bannerStyles.dots}>
          {validBanners.map((_, i) => (
            <View
              key={i}
              style={[bannerStyles.dot, i === activeIndex && bannerStyles.dotActive]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const bannerStyles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    backgroundColor: '#000',
  },
  slide: {
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
    overflow: 'hidden',
  },
  image: {
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
    borderRadius: 16,
  },
  dots: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  dotActive: {
    width: 20,
    backgroundColor: '#fff',
  },
});

function Field({ label, error, multiline, ...props }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.fieldInput, multiline && styles.fieldMultiline, error && styles.fieldError]}
        placeholderTextColor="#9CA3AF"
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...props}
      />
      {error ? <Text style={styles.fieldErrorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F8FF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },

  header: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 12, gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6', elevation: 2,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontFamily: 'Poppins-Bold', color: '#111827' },

  content: { padding: 16, paddingBottom: 120 },
  fixedBottom: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  packageCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 20,
    alignItems: 'center', marginBottom: 16,
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4,
  },
  packageIconBox: {
    width: 64, height: 64, borderRadius: 18,
    backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  packageTitle: { fontSize: 18, fontFamily: 'Poppins-ExtraBold', color: '#111827', textAlign: 'center' },
  packageSub: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginTop: 4 },

  // Type selection
  typeSection: { marginBottom: 16 },
  typeSectionTitle: { fontSize: 14, fontFamily: 'Poppins-Bold', color: '#374151', marginBottom: 10 },
  typeOptions: { gap: 10 },
  typeOption: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14,
    borderWidth: 2, borderColor: '#E5E7EB',
    elevation: 1,
  },
  typeOptionSelected: { borderColor: PRIMARY, backgroundColor: '#FAF5FF' },
  typeOptionPhysical: {},
  typeOptionPhysicalSelected: { borderColor: '#D97706', backgroundColor: '#FFFBEB' },
  typeOptionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  typeOptionTitle: { flex: 1, fontSize: 15, fontFamily: 'Poppins-Bold', color: '#374151' },
  typeOptionDesc: { fontSize: 12, color: '#6B7280', marginBottom: 8 },
  typeOptionPrice: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typeMrpText: { fontSize: 13, color: '#9CA3AF', textDecorationLine: 'line-through' },
  typePriceText: { fontSize: 22, fontFamily: 'Poppins-ExtraBold' },

  discountBadge: {
    backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  discountText: { fontSize: 12, fontFamily: 'Poppins-Bold', color: '#16A34A' },

  featuresCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, elevation: 1,
  },
  featuresTitle: { fontSize: 14, fontFamily: 'Poppins-Bold', color: '#374151', marginBottom: 12 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  featureText: { flex: 1, fontSize: 13, color: '#4B5563' },

  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FEF2F2', padding: 12, borderRadius: 10, marginBottom: 12,
  },
  errorText: { flex: 1, fontSize: 13, color: '#DC2626' },

  payBtn: {
    backgroundColor: PRIMARY, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, elevation: 3,
  },
  payBtnText: { fontSize: 17, fontFamily: 'Poppins-ExtraBold', color: '#fff', flexShrink: 1, textAlign: 'center' },
  secureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12 },
  secureText: { fontSize: 12, color: '#9CA3AF' },

  couponRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  couponInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
    color: '#111',
    backgroundColor: '#F9FAFB',
    letterSpacing: 1,
  },
  couponBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 72,
  },
  couponBtnText: { color: '#fff', fontSize: 13, fontFamily: 'Poppins-Bold' },
  couponError: { color: '#EF4444', fontSize: 12, fontFamily: 'Poppins-SemiBold', marginBottom: 4 },
  couponSuccess: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  couponSuccessText: { color: '#16A34A', fontSize: 12, fontFamily: 'Poppins-SemiBold', flex: 1 },

  webViewHeader: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 12, gap: 10,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  webViewTitle: { flex: 1, fontSize: 16, fontFamily: 'Poppins-Bold', color: '#111827' },

  successContainer: { alignItems: 'center', padding: 32, paddingBottom: 48 },
  successIcon: { marginBottom: 16 },
  successTitle: { fontSize: 24, fontFamily: 'Poppins-ExtraBold', color: '#111827', marginBottom: 10 },
  premiumBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#EDE9FE', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, marginBottom: 16,
  },
  premiumBadgeText: { fontSize: 13, fontFamily: 'Poppins-Bold', color: '#5B21B6' },
  successSub: { fontSize: 15, color: '#6B7280', textAlign: 'center', marginBottom: 16, lineHeight: 22 },
  shippingNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: '#FFFBEB', borderRadius: 10, padding: 12, marginBottom: 24,
  },
  shippingNoteText: { flex: 1, fontSize: 13, color: '#92400E', lineHeight: 18 },
  successBtn: {
    backgroundColor: PRIMARY, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 32,
    flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16,
  },
  successBtnText: { fontSize: 16, fontFamily: 'Poppins-ExtraBold', color: '#fff' },
  backLink: { padding: 8 },
  backLinkText: { fontSize: 14, color: PRIMARY, fontFamily: 'Poppins-SemiBold' },

  upsellCard: {
    width: '100%',
    backgroundColor: '#1C1240',
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#FBBF2430',
  },
  upsellTopRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8,
  },
  upsellTitle: {
    fontSize: 15, fontFamily: 'Poppins-ExtraBold', color: '#fff', flex: 1,
  },
  upsellSub: {
    fontSize: 12, color: 'rgba(255,255,255,0.65)', lineHeight: 18, marginBottom: 14,
  },
  upsellFeatures: { gap: 6, marginBottom: 16 },
  upsellFeatureRow: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7,
  },
  upsellFeatureText: { fontSize: 13, color: '#fff', fontFamily: 'Poppins-SemiBold' },
  upsellBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#FBBF24', borderRadius: 12, paddingVertical: 13,
  },
  upsellBtnText: { fontSize: 15, fontFamily: 'Poppins-ExtraBold', color: '#1C1240' },

  verifyingText: { fontSize: 18, fontFamily: 'Poppins-Bold', color: '#111827' },
  verifyingSubText: { fontSize: 13, color: '#6B7280' },

  addressContent: { padding: 16, paddingBottom: 40 },
  addressInfo: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: '#FFFBEB', borderRadius: 10, padding: 12, marginBottom: 16,
  },
  addressInfoText: { flex: 1, fontSize: 13, lineHeight: 18 },
  row2: { flexDirection: 'row' },
  fieldWrap: { marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontFamily: 'Poppins-SemiBold', color: '#374151', marginBottom: 6 },
  fieldInput: {
    backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#111827',
  },
  fieldMultiline: { height: 80, paddingTop: 12 },
  fieldError: { borderColor: '#F87171' },
  fieldErrorText: { fontSize: 11, color: '#DC2626', marginTop: 4 },
});
