import React, { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ActivityIndicator,
  StyleSheet, Alert, StatusBar, TextInput, ScrollView, KeyboardAvoidingView, Platform,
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
} from '../utils/api';
import { useSubscription } from '../contexts/SubscriptionContext';

const PRIMARY = '#693f86';

export default function TestSeriesPaymentScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { checkStatus } = useSubscription();
  const { packageId, packageTitle, price, mrp, onSuccess, isBundle } = route.params;

  const [step, setStep] = useState('confirm'); // 'confirm' | 'address' | 'paying' | 'verifying' | 'success'
  const [orderData, setOrderData] = useState(null);
  const [error, setError] = useState(null);
  const webViewRef = useRef(null);

  const [shipping, setShipping] = useState({
    name: '', phone: '', address: '', city: '', pincode: '',
  });
  const [shippingErrors, setShippingErrors] = useState({});

  const discount = mrp && mrp > price
    ? Math.round(((mrp - price) / mrp) * 100)
    : null;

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

  const handleProceedToAddress = () => {
    setError(null);
    setStep('address');
  };

  const handleStartPayment = async () => {
    if (!validateShipping()) return;
    try {
      setStep('paying');
      setError(null);
      const data = isBundle
        ? await createBundleOrder()
        : await createTestSeriesOrder(packageId);
      setOrderData(data);
    } catch (err) {
      setError('Failed to create order. Please try again.');
      setStep('address');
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
        const shippingDetails = {
          name: shipping.name.trim(),
          phone: shipping.phone.trim(),
          address: shipping.address.trim(),
          city: shipping.city.trim(),
          pincode: shipping.pincode.trim(),
        };
        const payload = isBundle
          ? { orderId: msg.orderId, paymentId: msg.paymentId, signature: msg.signature, shippingDetails }
          : { orderId: msg.orderId, paymentId: msg.paymentId, signature: msg.signature, packageId, shippingDetails };
        const verifyFn = isBundle ? verifyBundlePayment : verifyTestSeriesPayment;
        const result = await verifyFn(payload);

        if (result.success) {
          // Refresh premium status in app
          await checkStatus();
          setStep('success');
          if (onSuccess) onSuccess();
        } else {
          setError('Payment verification failed. Contact support.');
          setStep('address');
        }
      } else if (msg.type === 'PAYMENT_FAILED') {
        setError(msg.error || 'Payment failed. Please try again.');
        setStep('address');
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
        <View style={styles.successContainer}>
          <View style={styles.successIcon}>
            <Icon name="checkmark-circle" size={80} color="#16A34A" />
          </View>
          <Text style={styles.successTitle}>Payment Successful!</Text>
          <View style={styles.premiumBadge}>
            <Icon name="star" size={14} color="#FBBF24" />
            <Text style={styles.premiumBadgeText}>You're now PREMIUM</Text>
          </View>
          <Text style={styles.successSub}>
            {isBundle
              ? 'You now have access to ALL current and future test packages!'
              : `You now have full access to ${packageTitle}`}
          </Text>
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
            <Icon name={isBundle ? 'star' : 'play-circle'} size={18} color="#fff" />
            <Text style={styles.successBtnText}>{isBundle ? 'View All Packages' : 'Start Tests'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.backLink}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backLinkText}>Back to Packages</Text>
          </TouchableOpacity>
        </View>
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
                  { text: 'Cancel', style: 'destructive', onPress: () => { setStep('address'); setOrderData(null); } },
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

  // ── Address Collection Screen ───────────────────────────────────────────────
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
            <Icon name="cube-outline" size={18} color={PRIMARY} />
            <Text style={styles.addressInfoText}>
              Your physical study material will be delivered to this address.
            </Text>
          </View>

          <Field
            label="Full Name *"
            placeholder="Enter your full name"
            value={shipping.name}
            onChangeText={(v) => setShipping(s => ({ ...s, name: v }))}
            error={shippingErrors.name}
          />
          <Field
            label="Phone Number *"
            placeholder="10-digit mobile number"
            value={shipping.phone}
            onChangeText={(v) => setShipping(s => ({ ...s, phone: v }))}
            keyboardType="phone-pad"
            maxLength={10}
            error={shippingErrors.phone}
          />
          <Field
            label="Address *"
            placeholder="Flat / House No, Street, Area"
            value={shipping.address}
            onChangeText={(v) => setShipping(s => ({ ...s, address: v }))}
            multiline
            error={shippingErrors.address}
          />
          <View style={styles.row2}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Field
                label="City *"
                placeholder="City"
                value={shipping.city}
                onChangeText={(v) => setShipping(s => ({ ...s, city: v }))}
                error={shippingErrors.city}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="Pincode *"
                placeholder="6-digit pincode"
                value={shipping.pincode}
                onChangeText={(v) => setShipping(s => ({ ...s, pincode: v }))}
                keyboardType="numeric"
                maxLength={6}
                error={shippingErrors.pincode}
              />
            </View>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Icon name="alert-circle-outline" size={16} color="#DC2626" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity style={styles.payBtn} onPress={handleStartPayment} activeOpacity={0.85}>
            <Icon name="card" size={20} color="#fff" />
            <Text style={styles.payBtnText}>Pay ₹{price} via Razorpay</Text>
          </TouchableOpacity>

          <View style={styles.secureRow}>
            <Icon name="lock-closed-outline" size={13} color="#9CA3AF" />
            <Text style={styles.secureText}>100% secure payment powered by Razorpay</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // ── Confirm Screen (default) ────────────────────────────────────────────────
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={22} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Purchase Test Series</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.packageCard}>
          <View style={styles.packageIconBox}>
            <Icon name="document-text" size={32} color={PRIMARY} />
          </View>
          <Text style={styles.packageTitle}>{packageTitle}</Text>
          <Text style={styles.packageSub}>Full NEET mock test series with detailed analysis</Text>

          <View style={styles.priceRow}>
            {mrp && mrp > price && (
              <Text style={styles.mrpText}>₹{mrp}</Text>
            )}
            <Text style={styles.priceText}>₹{price}</Text>
            {discount && (
              <View style={styles.discountBadge}>
                <Text style={styles.discountText}>{discount}% OFF</Text>
              </View>
            )}
          </View>
          {mrp && mrp > price && (
            <Text style={styles.saveText}>You save ₹{mrp - price}</Text>
          )}
        </View>

        <View style={styles.featuresCard}>
          <Text style={styles.featuresTitle}>What's included</Text>
          {[
            'Full 180-question NEET pattern mock tests',
            'Detailed subject-wise performance analysis',
            'Complete solutions & explanations',
            'Lifetime access to all tests in this package',
            'Physical study material delivered to your door',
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

        <TouchableOpacity
          style={styles.payBtn}
          onPress={handleProceedToAddress}
          activeOpacity={0.85}
        >
          <Icon name="card" size={20} color="#fff" />
          <Text style={styles.payBtnText}>Proceed to Pay ₹{price}</Text>
        </TouchableOpacity>

        <View style={styles.secureRow}>
          <Icon name="lock-closed-outline" size={13} color="#9CA3AF" />
          <Text style={styles.secureText}>100% secure payment powered by Razorpay</Text>
        </View>
      </ScrollView>
    </View>
  );
}

// ── Reusable field component ────────────────────────────────────────────────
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
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },

  content: { padding: 16, paddingBottom: 32 },

  packageCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 20,
    alignItems: 'center', marginBottom: 16,
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4,
  },
  packageIconBox: {
    width: 64, height: 64, borderRadius: 18,
    backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
  },
  packageTitle: { fontSize: 18, fontWeight: '800', color: '#111827', textAlign: 'center' },
  packageSub: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginTop: 4, marginBottom: 16 },

  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mrpText: { fontSize: 16, color: '#9CA3AF', textDecorationLine: 'line-through' },
  priceText: { fontSize: 28, fontWeight: '900', color: PRIMARY },
  discountBadge: {
    backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  discountText: { fontSize: 12, fontWeight: '700', color: '#16A34A' },
  saveText: { fontSize: 13, color: '#16A34A', fontWeight: '600', marginTop: 4 },

  featuresCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16,
    elevation: 1,
  },
  featuresTitle: { fontSize: 14, fontWeight: '700', color: '#374151', marginBottom: 12 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  featureText: { flex: 1, fontSize: 13, color: '#4B5563' },

  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FEF2F2', padding: 12, borderRadius: 10, marginBottom: 12,
  },
  errorText: { flex: 1, fontSize: 13, color: '#DC2626' },

  payBtn: {
    backgroundColor: PRIMARY, borderRadius: 14, paddingVertical: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    elevation: 3,
  },
  payBtnText: { fontSize: 17, fontWeight: '800', color: '#fff' },
  secureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12 },
  secureText: { fontSize: 12, color: '#9CA3AF' },

  // WebView header
  webViewHeader: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 12, gap: 10,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  webViewTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#111827' },

  // Success screen
  successContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  successIcon: { marginBottom: 16 },
  successTitle: { fontSize: 24, fontWeight: '800', color: '#111827', marginBottom: 10 },
  premiumBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FEF3C7', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6,
    marginBottom: 16,
  },
  premiumBadgeText: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  successSub: { fontSize: 15, color: '#6B7280', textAlign: 'center', marginBottom: 32, lineHeight: 22 },
  successBtn: {
    backgroundColor: PRIMARY, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 32,
    flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16,
  },
  successBtnText: { fontSize: 16, fontWeight: '800', color: '#fff' },
  backLink: { padding: 8 },
  backLinkText: { fontSize: 14, color: PRIMARY, fontWeight: '600' },

  verifyingText: { fontSize: 18, fontWeight: '700', color: '#111827' },
  verifyingSubText: { fontSize: 13, color: '#6B7280' },

  // Address form
  addressContent: { padding: 16, paddingBottom: 40 },
  addressInfo: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: '#EDE9FE', borderRadius: 10, padding: 12, marginBottom: 16,
  },
  addressInfoText: { flex: 1, fontSize: 13, color: '#5B21B6', lineHeight: 18 },
  row2: { flexDirection: 'row' },
  fieldWrap: { marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6 },
  fieldInput: {
    backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#111827',
  },
  fieldMultiline: { height: 80, paddingTop: 12 },
  fieldError: { borderColor: '#F87171' },
  fieldErrorText: { fontSize: 11, color: '#DC2626', marginTop: 4 },
});
