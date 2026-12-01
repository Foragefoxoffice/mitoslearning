import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList,
  ActivityIndicator, StyleSheet, StatusBar,
  Modal, Alert, TextInput, ScrollView, Image, Dimensions, Linking,
  Platform,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { usePayment } from '../contexts/PaymentContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { fetchTestSeriesPackages, fetchBundlePrice, createCombinedOrder, verifyCombinedPayment, validateCoupon, fetchUpsellBanners } from '../utils/api';
import { IMAGE_BASE_URL } from '../config';
import { shouldUseAppleIAP } from '../utils/purchaseRouting';
import { bannerMatchesPlatform } from '../utils/bannerPlatform';

const SCREEN_WIDTH = Dimensions.get('window').width;
const UPSELL_BANNER_WIDTH = SCREEN_WIDTH - 32;
const UPSELL_BANNER_HEIGHT = Math.round(UPSELL_BANNER_WIDTH * 0.45);

const PRIMARY = '#693f86';
const COLORS = ['#693f86', '#2563EB', '#059669', '#D97706', '#DC2626'];

function UpsellBannerCarousel({ banners }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef(null);
  const valid = banners.filter(b => b?.imageUrl);
  if (!valid.length) return null;
  const handleScroll = useCallback((e) => {
    setActiveIndex(Math.round(e.nativeEvent.contentOffset.x / UPSELL_BANNER_WIDTH));
  }, []);
  return (
    <View style={upsellBannerStyles.wrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        snapToInterval={UPSELL_BANNER_WIDTH}
        decelerationRate="fast"
      >
        {valid.map((b, i) => {
          const fullUrl = b.imageUrl.startsWith('http') ? b.imageUrl : `${IMAGE_BASE_URL}${b.imageUrl}`;
          return (
            <View key={i} style={upsellBannerStyles.slide}>
              <Image source={{ uri: fullUrl }} style={upsellBannerStyles.image} resizeMode="cover" />
            </View>
          );
        })}
      </ScrollView>
      {valid.length > 1 && (
        <View style={upsellBannerStyles.dots}>
          {valid.map((_, i) => (
            <View key={i} style={[upsellBannerStyles.dot, i === activeIndex && upsellBannerStyles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

const upsellBannerStyles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    height: UPSELL_BANNER_HEIGHT,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    backgroundColor: '#000',
  },
  slide: { width: UPSELL_BANNER_WIDTH, height: UPSELL_BANNER_HEIGHT },
  image: { width: UPSELL_BANNER_WIDTH, height: UPSELL_BANNER_HEIGHT, borderRadius: 16 },
  dots: {
    position: 'absolute', bottom: 8, left: 0, right: 0,
    flexDirection: 'row', justifyContent: 'center', gap: 6,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotActive: { width: 20, backgroundColor: '#fff' },
});

export default function TestSeriesUpsellScreen({ navigation, route }) {
  const { plan } = route.params || {};
  const insets = useSafeAreaInsets();
  const { createOrder, verifyPayment, purchaseWithApple } = usePayment();
  const { subscriptionStatus, isTrialActive, isTrialExpired, checkStatus } = useSubscription();

  const [packages, setPackages] = useState([]);
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [upsellBanners, setUpsellBanners] = useState([]);
  const [selected, setSelected] = useState(new Set()); // individual package ids
  const [bundleSelected, setBundleSelected] = useState(false);
  const [razorpayOrder, setRazorpayOrder] = useState(null);
  const [purchasing, setPurchasing] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponData, setCouponData] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [showPolicyError, setShowPolicyError] = useState(false);

  // Map subscription state to BannerTargetUser enum
  const userSegment = (() => {
    if (subscriptionStatus === 'PREMIUM') return 'PREMIUM';
    if (subscriptionStatus === 'SUSPENDED') return 'SUSPENDED';
    if (isTrialActive) return 'ACTIVE_TRIAL';
    if (isTrialExpired) return 'TRIAL_EXPIRED';
    if (subscriptionStatus === 'TRIALED') return 'TRIALED';
    return 'REGISTERED';
  })();

  useEffect(() => {
    Promise.all([
      fetchTestSeriesPackages().catch(() => []),
      fetchBundlePrice().catch(() => null),
    ]).then(([pkgData, bundleData]) => {
      const available = pkgData.filter(p => p.isActive && !p.isPurchased && p.price > 0);
      setPackages(available);
      if (bundleData?.isActive && !bundleData?.isPurchased) setBundle(bundleData);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!userSegment || userSegment === 'loading') return;
    fetchUpsellBanners(userSegment)
      .then(data => setUpsellBanners(Array.isArray(data) ? data.filter(b => b.isActive && bannerMatchesPlatform(b)) : []))
      .catch(() => {});
  }, [userSegment]);

  const allSelected = packages.length > 0 && selected.size === packages.length;

  const toggleBundle = () => {
    if (bundleSelected) {
      setBundleSelected(false);
    } else {
      setBundleSelected(true);
      setSelected(new Set()); // deselect individuals when bundle chosen
    }
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(packages.map(p => p.id)));
      setBundleSelected(false); // deselect bundle when all individuals chosen
    }
  };

  const togglePackage = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        setBundleSelected(false); // deselect bundle when any individual selected
      }
      return next;
    });
  };

  // Test series add-ons stay Razorpay-only, which iOS can't use (Apple
  // Guideline 3.1.1) — so iOS users never see the option to add them here.
  const showTestSeries = Platform.OS !== 'ios';

  // Must be computed before isCombined/testSeriesAddOn reference it
  const totalPrice = packages
    .filter(p => selected.has(p.id))
    .reduce((sum, p) => sum + Number(p.price), 0);

  const isCombined = bundleSelected || selected.size > 0;
  const testSeriesAddOn = bundleSelected ? (bundle?.price ?? 0) : totalPrice;
  const basePlanPrice = Number(plan?.finalPrice) || Number(plan?.price) || 0;
  // Coupon applies to the whole order (premium + selected test series).
  // iOS never shows test series, so there it's just the plan price.
  const couponBaseAmount = showTestSeries ? basePlanPrice + testSeriesAddOn : basePlanPrice;
  const couponDiscount = Math.min(couponData?.discountAmount ?? 0, couponBaseAmount);
  const totalPayAmount = couponBaseAmount - couponDiscount;

  const handleApplyCoupon = async () => {
    const trimmed = couponCode.trim().toUpperCase();
    if (!trimmed || !plan?.code) return;
    setCouponError('');
    setCouponData(null);
    setCouponLoading(true);
    try {
      const result = await validateCoupon(trimmed, plan.code, couponBaseAmount);
      setCouponData(result);
    } catch (e) {
      setCouponError(e?.response?.data?.message || 'Invalid coupon code');
    } finally {
      setCouponLoading(false);
    }
  };

  // Selection changed after a coupon was applied → recompute the discount
  // against the new total (percentage coupons scale with the order).
  useEffect(() => {
    if (!couponData?.code || !plan?.code) return;
    if (Number(couponData.originalAmount) === couponBaseAmount) return;
    let cancelled = false;
    setCouponLoading(true);
    validateCoupon(couponData.code, plan.code, couponBaseAmount)
      .then(result => { if (!cancelled) setCouponData(result); })
      .catch(e => {
        if (cancelled) return;
        setCouponData(null);
        setCouponError(e?.response?.data?.message || 'Coupon no longer valid');
      })
      .finally(() => { if (!cancelled) setCouponLoading(false); });
    return () => { cancelled = true; };
  }, [couponBaseAmount, couponData?.code, couponData?.originalAmount, plan?.code]);

  const openRazorpay = async () => {
    if (!plan) return;
    if (!acceptedPolicies) {
      setShowPolicyError(true);
      setTimeout(() => setShowPolicyError(false), 3000);
      return;
    }
    if (shouldUseAppleIAP(isCombined)) {
      return handleApplePurchase();
    }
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

  const handleApplePurchase = async () => {
    setPurchasing(true);
    try {
      await purchaseWithApple(plan);
      await checkStatus();
      navigation.replace('MainApp');
    } catch (e) {
      console.error('handleApplePurchase: purchase failed', e?.code, e?.message, JSON.stringify(e?.response?.data));
      if (e?.code !== 'E_USER_CANCELLED') {
        Alert.alert('Purchase Failed', e?.response?.data?.message || 'Could not complete purchase. Please try again.');
      }
    } finally {
      setPurchasing(false);
    }
  };

  const handleRazorpayMessage = async (event) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);

      if (msg.type === 'PAYMENT_SUCCESS') {
        setRazorpayOrder(null);
        setPurchasing(true);
        try {
          if (isCombined) {
            await verifyCombinedPayment({
              orderId: msg.orderId,
              paymentId: msg.paymentId,
              signature: msg.signature,
              planCode: razorpayOrder.planCode,
              testPackageIds: bundleSelected ? [] : [...selected],
              includeBundle: bundleSelected,
            });
          } else {
            await verifyPayment({
              orderId: msg.orderId,
              paymentId: msg.paymentId,
              signature: msg.signature,
              planCode: razorpayOrder.planCode,
            });
          }
          await checkStatus();
          navigation.replace('MainApp');
        } catch (e) {
          Alert.alert('Verification Failed', 'Payment received but verification failed. Please contact support.');
        } finally {
          setPurchasing(false);
        }
      } else if (msg.type === 'PAYMENT_FAILED') {
        setRazorpayOrder(null);
        Alert.alert('Payment Failed', msg.error || 'Payment could not be completed. Please try again.');
      }
    } catch (e) {
      console.error('WebView message error:', e);
    }
  };

  const cancelPayment = () => {
    Alert.alert(
      'Cancel Payment?',
      'Are you sure you want to cancel this payment?',
      [
        { text: 'Stay', style: 'cancel' },
        { text: 'Cancel', style: 'destructive', onPress: () => setRazorpayOrder(null) },
      ]
    );
  };

  const renderPackage = ({ item, index }) => {
    const color = COLORS[index % COLORS.length];
    const testCount = item._count?.tests ?? 0;
    const discount = item.mrp && item.mrp > item.price
      ? Math.round(((item.mrp - item.price) / item.mrp) * 100)
      : null;
    const isChecked = selected.has(item.id);

    return (
      <TouchableOpacity
        style={[styles.card, isChecked && { borderColor: color, borderWidth: 2 }]}
        onPress={() => togglePackage(item.id)}
        activeOpacity={0.85}
      >
        <View style={[styles.iconBox, { backgroundColor: color + '18' }]}>
          <Icon name="document-text-outline" size={26} color={color} />
        </View>

        <View style={styles.cardInfo}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          {item.description ? (
            <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
          ) : null}

          <View style={styles.metaRow}>
            <View style={[styles.badge, { backgroundColor: color + '18' }]}>
              <Icon name="layers-outline" size={12} color={color} />
              <Text style={[styles.badgeText, { color }]}>
                {testCount} Test{testCount !== 1 ? 's' : ''}
              </Text>
            </View>
          </View>

          <View style={styles.priceRow}>
            {item.mrp && item.mrp > item.price ? (
              <Text style={styles.mrp}>₹{item.mrp}</Text>
            ) : null}
            <Text style={[styles.price, { color }]}>₹{item.price}</Text>
            {discount ? (
              <View style={styles.discountBadge}>
                <Text style={styles.discountText}>{discount}% OFF</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Checkbox */}
        <View style={[styles.checkbox, isChecked && { backgroundColor: color, borderColor: color }]}>
          {isChecked && <Icon name="checkmark" size={14} color="#fff" />}
        </View>
      </TouchableOpacity>
    );
  };

  const BundleCard = () => {
    if (!bundle) return null;
    const individualTotal = packages.reduce((sum, p) => sum + p.price, 0);
    const savings = individualTotal > bundle.price ? individualTotal - bundle.price : null;
    const discount = bundle.mrp && bundle.mrp > bundle.price
      ? Math.round(((bundle.mrp - bundle.price) / bundle.mrp) * 100)
      : null;

    return (
      <TouchableOpacity
        style={[styles.bundleCard, bundleSelected && styles.bundleCardSelected]}
        onPress={toggleBundle}
        activeOpacity={0.88}
      >
        <View style={styles.bundleTopRow}>
          <View style={styles.bundleBadge}>
            <Icon name="star" size={13} color="#FBBF24" />
            <Text style={styles.bundleBadgeText}>BEST VALUE</Text>
          </View>
          {savings ? (
            <View style={styles.savingsBadge}>
              <Text style={styles.savingsText}>Save ₹{savings}</Text>
            </View>
          ) : null}
          <View style={[styles.checkbox, bundleSelected && { backgroundColor: '#D97706', borderColor: '#D97706' }]}>
            {bundleSelected && <Icon name="checkmark" size={14} color="#fff" />}
          </View>
        </View>

        <View style={styles.bundleMainRow}>
          <View style={styles.bundleIconBox}>
            <Icon name="albums" size={28} color="#FBBF24" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.bundleTitle}>{bundle.label || 'Buy All Tests'}</Text>
            <Text style={styles.bundleSubtitle}>All {packages.length} test series included</Text>
            <View style={styles.priceRow}>
              {bundle.mrp && bundle.mrp > bundle.price ? (
                <Text style={styles.mrp}>₹{bundle.mrp}</Text>
              ) : null}
              <Text style={styles.bundlePrice}>₹{bundle.price}</Text>
              {discount ? (
                <View style={[styles.discountBadge, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[styles.discountText, { color: '#92400E' }]}>{discount}% OFF</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const ListHeader = () => (
    <>
      {/* Segment banners */}
      {upsellBanners.length > 0 && <UpsellBannerCarousel banners={upsellBanners} />}

      {/* Plan summary */}
      <View style={styles.planHeader}>
        <View style={styles.planRow}>
          <View style={styles.planIconBox}>
            <Icon name="star" size={20} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.planName}>{plan?.title || 'Premium Plan'}</Text>
            <Text style={styles.planPrice}>
              ₹{plan?.finalPrice ?? plan?.price ?? '—'}
              <Text style={styles.planValidity}> · {plan?.validityText || 'One-time payment'}</Text>
            </Text>
          </View>
        </View>
      </View>

      {showTestSeries && (bundle || packages.length > 0) && (
        <>
          <View style={styles.sectionHeaderRow}>
            <View>
              <Text style={styles.sectionTitle}>Add Test Series?</Text>
              <Text style={styles.sectionSubtitle}>Optional — select what you want</Text>
            </View>
          </View>

          {/* Bundle card — shown before individual packages */}
          <BundleCard />

          {packages.length > 0 && (
            <Text style={styles.orDivider}>— or pick individual series —</Text>
          )}
        </>
      )}
    </>
  );

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <FlatList
        data={showTestSeries ? packages : []}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderPackage}
        ListHeaderComponent={<ListHeader />}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Icon name="checkmark-circle-outline" size={40} color="#9CA3AF" />
            <Text style={styles.emptyText}>No test series available right now</Text>
          </View>
        }
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 220 }]}
        showsVerticalScrollIndicator={false}
      />

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        {showTestSeries && (bundleSelected || selected.size > 0) && (
          <View style={styles.selectionSummary}>
            <Icon name="checkmark-circle" size={16} color="#16A34A" />
            <Text style={styles.selectionText}>
              {bundleSelected
                ? `All Tests Bundle · +₹${bundle?.price ?? 0}`
                : `${selected.size} series selected · +₹${totalPrice}`}
            </Text>
            <TouchableOpacity onPress={() => { setSelected(new Set()); setBundleSelected(false); }}>
              <Icon name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        )}

        {/* Coupon Input */}
        <View style={styles.couponRow}>
          <TextInput
            style={styles.couponInput}
            placeholder="Have a coupon code?"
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
            <TouchableOpacity
              style={[styles.couponBtn, { backgroundColor: '#EF4444' }]}
              onPress={() => { setCouponData(null); setCouponCode(''); }}
            >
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
        {couponError ? (
          <Text style={styles.couponError}>{couponError}</Text>
        ) : null}
        {couponData ? (
          <View style={styles.couponSuccess}>
            <Icon name="checkmark-circle" size={14} color="#16A34A" />
            <Text style={styles.couponSuccessText}>
              {couponData.code} — Save ₹{couponData.discountAmount}
            </Text>
          </View>
        ) : null}

        {showPolicyError && (
          <View style={styles.policyErrorBanner}>
            <Icon name="alert-circle" size={16} color="#EF4444" />
            <Text style={styles.policyErrorText}>Please accept Terms & Privacy Policy to continue</Text>
          </View>
        )}
        <TouchableOpacity
          style={styles.policyRow}
          onPress={() => { setAcceptedPolicies(!acceptedPolicies); setShowPolicyError(false); }}
          activeOpacity={0.7}
        >
          <Icon
            name={acceptedPolicies ? 'checkbox' : 'square-outline'}
            size={20}
            color="#693f86"
          />
          <Text style={styles.policyText}>
            I accept{' '}
            <Text style={styles.policyLink} onPress={() => Linking.openURL(`${IMAGE_BASE_URL}/terms`)}>Terms</Text>
            {' '}&{' '}
            <Text style={styles.policyLink} onPress={() => Linking.openURL(`${IMAGE_BASE_URL}/privacy`)}>Privacy Policy</Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.payBtn, purchasing && styles.payBtnDisabled]}
          onPress={openRazorpay}
          disabled={purchasing}
          activeOpacity={0.85}
        >
          {purchasing ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Text style={styles.payBtnText}>
                Unlock Premium{isCombined ? ' + Test Series' : ''} for ₹{totalPayAmount}
              </Text>
              <Icon name="arrow-forward" size={18} color="#fff" />
            </>
          )}
        </TouchableOpacity>

        {showTestSeries && packages.length > 0 && selected.size === 0 ? (
          <Text style={styles.skipHint}>
            Test series can be added later from the app
          </Text>
        ) : null}
      </View>

      {/* Razorpay WebView Modal */}
      <Modal
        visible={!!razorpayOrder}
        animationType="slide"
        onRequestClose={cancelPayment}
      >
        <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: insets.top }}>
          <StatusBar barStyle="dark-content" backgroundColor="#fff" />
          <View style={styles.webViewHeader}>
            <TouchableOpacity onPress={cancelPayment} style={styles.webViewBackBtn}>
              <Icon name="close" size={22} color="#111827" />
            </TouchableOpacity>
            <Text style={styles.webViewTitle}>Secure Payment</Text>
            <Icon name="lock-closed" size={16} color="#16A34A" />
          </View>
          {razorpayOrder && (
            <WebView
              source={{
                html: `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body style="margin:0;background:#f9f9f9;display:flex;align-items:center;justify-content:center;height:100vh;">
  <div style="font-family:sans-serif;font-size:16px;color:#555;text-align:center;padding:24px;">Opening payment gateway...</div>
  <script>
    var options = {
      key: "${razorpayOrder.key}",
      amount: "${razorpayOrder.amount}",
      currency: "INR",
      name: "MITOS Learning",
      description: "${razorpayOrder.planTitle || 'Premium Plan'}",
      order_id: "${razorpayOrder.orderId}",
      theme: { color: "#667eea" },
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
</html>`
              }}
              onMessage={handleRazorpayMessage}
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              renderLoading={() => (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                  <ActivityIndicator size="large" color="#667eea" />
                </View>
              )}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </Modal>

      {purchasing && !razorpayOrder && (
        <View style={styles.overlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.overlayText}>Processing…</Text>
        </View>
      )}
    </View>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F8FF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  planHeader: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    marginBottom: 4,
  },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planIconBox: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: PRIMARY, alignItems: 'center', justifyContent: 'center',
  },
  planName: { fontSize: 15, fontFamily: 'Poppins-Bold', color: '#111827' },
  planPrice: { fontSize: 14, fontFamily: 'Poppins-SemiBold', color: PRIMARY },
  planValidity: { fontSize: 12, fontFamily: 'Poppins-Regular', color: '#6B7280' },

  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontFamily: 'Poppins-ExtraBold', color: '#111827' },
  sectionSubtitle: { fontSize: 12, color: '#6B7280', fontFamily: 'Poppins-Regular', marginTop: 1 },

  selectAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#fff',
  },
  selectAllBtnActive: { borderColor: PRIMARY, backgroundColor: PRIMARY + '12' },
  selectAllCheck: {
    width: 18, height: 18, borderRadius: 4,
    borderWidth: 1.5, borderColor: '#D1D5DB',
    alignItems: 'center', justifyContent: 'center',
  },
  selectAllCheckActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  selectAllText: { fontSize: 12, fontFamily: 'Poppins-SemiBold', color: '#6B7280' },
  selectAllTextActive: { color: PRIMARY },

  list: { paddingHorizontal: 16 },

  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  iconBox: {
    width: 50, height: 50, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: 14, fontFamily: 'Poppins-Bold', color: '#111827', marginBottom: 2 },
  cardDesc: { fontSize: 12, color: '#6B7280', marginBottom: 6, lineHeight: 17 },
  metaRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  badgeText: { fontSize: 11, fontFamily: 'Poppins-SemiBold' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mrp: { fontSize: 12, color: '#9CA3AF', textDecorationLine: 'line-through' },
  price: { fontSize: 16, fontFamily: 'Poppins-ExtraBold' },
  discountBadge: {
    backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10,
  },
  discountText: { fontSize: 11, fontFamily: 'Poppins-Bold', color: '#16A34A' },

  checkbox: {
    width: 24, height: 24, borderRadius: 6,
    borderWidth: 2, borderColor: '#D1D5DB',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#fff',
  },

  bundleCard: {
    backgroundColor: '#1C1240',
    borderRadius: 16,
    padding: 16,
    marginBottom: 4,
    borderWidth: 2,
    borderColor: 'transparent',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  bundleCardSelected: { borderColor: '#FBBF24' },
  bundleTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  bundleBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#FBBF2420', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 20, borderWidth: 1, borderColor: '#FBBF2440',
  },
  bundleBadgeText: { fontSize: 11, fontFamily: 'Poppins-Bold', color: '#FBBF24' },
  savingsBadge: {
    backgroundColor: '#16A34A20', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 20, borderWidth: 1, borderColor: '#16A34A40',
  },
  savingsText: { fontSize: 11, fontFamily: 'Poppins-Bold', color: '#4ADE80' },
  bundleMainRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bundleIconBox: {
    width: 52, height: 52, borderRadius: 14,
    backgroundColor: '#FBBF2420', alignItems: 'center', justifyContent: 'center',
  },
  bundleTitle: { fontSize: 15, fontFamily: 'Poppins-Bold', color: '#fff', marginBottom: 2 },
  bundleSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.6)', marginBottom: 6 },
  bundlePrice: { fontSize: 18, fontFamily: 'Poppins-ExtraBold', color: '#FBBF24' },

  orDivider: {
    textAlign: 'center',
    fontSize: 12,
    color: '#9CA3AF',
    fontFamily: 'Poppins-Regular',
    marginVertical: 12,
  },

  emptyBox: { alignItems: 'center', paddingTop: 40, gap: 10 },
  emptyText: { fontSize: 14, color: '#6B7280', fontFamily: 'Poppins-Regular' },

  footer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#F3F4F6',
    paddingHorizontal: 20, paddingTop: 12,
    elevation: 10, gap: 8,
  },
  selectionSummary: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F0FDF4', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 10, borderWidth: 1, borderColor: '#BBF7D0',
  },
  selectionText: { flex: 1, fontSize: 13, fontFamily: 'Poppins-SemiBold', color: '#15803D' },
  payBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: PRIMARY, paddingVertical: 16, paddingHorizontal: 16, borderRadius: 14,
  },
  payBtnDisabled: { opacity: 0.6 },
  payBtnText: { fontSize: 16, fontFamily: 'Poppins-Bold', color: '#fff', flexShrink: 1, textAlign: 'center' },
  skipHint: { textAlign: 'center', fontSize: 11, color: '#9CA3AF', fontFamily: 'Poppins-Regular' },
  policyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  policyText: { flex: 1, fontSize: 13, color: '#374151', fontFamily: 'Poppins-Regular' },
  policyLink: { color: PRIMARY, fontFamily: 'Poppins-SemiBold' },
  policyErrorBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FEE2E2', borderRadius: 8, padding: 10, marginBottom: 8 },
  policyErrorText: { flex: 1, fontSize: 12, color: '#EF4444', fontFamily: 'Poppins-Regular' },

  webViewHeader: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6', gap: 8,
  },
  webViewBackBtn: { padding: 4 },
  webViewTitle: { flex: 1, fontSize: 16, fontFamily: 'Poppins-SemiBold', color: '#111827' },

  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center', justifyContent: 'center', gap: 12,
  },
  overlayText: { color: '#fff', fontSize: 15, fontFamily: 'Poppins-SemiBold' },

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
});
