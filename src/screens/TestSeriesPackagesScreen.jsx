import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, ActivityIndicator,
  StyleSheet, StatusBar, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { fetchTestSeriesPackages, fetchBundlePrice } from '../utils/api';
import BannerCarousel from '../components/BannerCarousel';

const PRIMARY = '#693f86';

export default function TestSeriesPackagesScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [packages, setPackages] = useState([]);
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadPackages = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [data, bundleData] = await Promise.all([
        fetchTestSeriesPackages(),
        fetchBundlePrice().catch(() => null),
      ]);
      setPackages(data);
      setBundle(bundleData);
      setError(null);
    } catch (err) {
      console.error('Error loading packages:', err);
      setError('Failed to load packages. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadPackages(); }, []));

  const handleBundlePress = () => {
    if (!bundle) return;
    const rawBanners = Array.isArray(bundle.bannerImages) ? bundle.bannerImages : [];
    navigation.navigate('TestSeriesPayment', {
      isBundle: true,
      packageId: null,
      packageTitle: bundle.title || bundle.label || 'All Tests Bundle',
      price: bundle.price,
      mrp: bundle.mrp,
      physicalPrice: bundle.physicalPrice,
      physicalMrp: bundle.physicalMrp,
      isPurchased: false,
      isPhysicalPurchased: false,
      features: bundle.features || null,
      paymentSubtitle: bundle.paymentSubtitle || null,
      bannerImages: rawBanners,
      onSuccess: () => loadPackages(true),
    });
  };

  const handlePackagePress = (pkg) => {
    if (!pkg.isActive) return;
    const navParams = { 
      packageId: pkg.id, 
      packageTitle: pkg.title, 
      bannerImage: pkg.bannerImage || null,
      bannerImages: pkg.bannerImages || (pkg.bannerImage ? [pkg.bannerImage] : []) 
    };

    if (pkg.price === 0 || pkg.isPurchased) {
      navigation.navigate('TestSeriesTests', navParams);
    } else {
      // First test is free — let them in with free access flag
      navigation.navigate('TestSeriesTests', {
        ...navParams,
        isFreeAccess: true,
        packagePrice: pkg.price,
        packageMrp: pkg.mrp,
        physicalPrice: pkg.physicalPrice,
        physicalMrp: pkg.physicalMrp,
        features: pkg.features || null,
        paymentSubtitle: pkg.paymentSubtitle || null,
      });
    }
  };

  const allPurchased = packages.length > 0 && packages.filter(p => p.isActive).every(p => p.isPurchased || !p.price);
  const showBundleBanner = bundle && bundle.isActive && !allPurchased;

  const BundleBanner = () => {
    if (!showBundleBanner) return null;
    const discount = bundle.mrp && bundle.mrp > bundle.price
      ? Math.round(((bundle.mrp - bundle.price) / bundle.mrp) * 100)
      : null;
    return (
      <TouchableOpacity style={styles.bundleBanner} onPress={handleBundlePress} activeOpacity={0.88}>
        <View style={styles.bundleLeft}>
          <View style={styles.bundleIconBox}>
            <Icon name="star" size={20} color="#FBBF24" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.bundleTitle}>{bundle.label || 'Buy All Tests'}</Text>
              {discount && (
                <View style={styles.bundleDiscountBadge}>
                  <Text style={styles.bundleDiscountText}>{discount}% OFF</Text>
                </View>
              )}
            </View>
            <Text style={styles.bundleSubtitle}>Get every test series at the best value</Text>
          </View>
        </View>
        <View style={styles.bundlePriceBox}>
          {bundle.mrp && bundle.mrp > bundle.price && (
            <Text style={styles.bundleMrp}>₹{bundle.mrp}</Text>
          )}
          <Text style={styles.bundlePrice}>₹{bundle.price}</Text>
          <Icon name="chevron-forward" size={16} color="rgba(255,255,255,0.7)" />
        </View>
      </TouchableOpacity>
    );
  };

  const renderPackage = ({ item, index }) => {
    const colors = ['#693f86', '#2563EB', '#059669', '#D97706', '#DC2626'];
    const color = colors[index % colors.length];
    const testCount = item._count?.tests ?? 0;
    const isFree = !item.price || item.price === 0;
    const isPurchased = item.isPurchased;
    const isPhysicalPurchased = item.isPhysicalPurchased;
    const hasPhysical = !!item.physicalPrice;
    const isComingSoon = !item.isActive;

    if (isComingSoon) {
      return (
        <View style={[styles.packageCard, styles.comingSoonCard, { borderLeftColor: '#D1D5DB' }]}>
          <View style={[styles.iconBox, { backgroundColor: '#F3F4F6' }]}>
            <Icon name="time-outline" size={26} color="#9CA3AF" />
          </View>
          <View style={styles.packageInfo}>
            <Text style={[styles.packageTitle, { color: '#9CA3AF' }]}>{item.title}</Text>
            {item.description ? (
              <Text style={[styles.packageDesc, { color: '#D1D5DB' }]} numberOfLines={2}>{item.description}</Text>
            ) : null}
            <View style={styles.packageMeta}>
              <View style={[styles.metaBadge, { backgroundColor: '#FEF3C7' }]}>
                <Icon name="time-outline" size={13} color="#D97706" />
                <Text style={[styles.metaText, { color: '#D97706' }]}>Coming Soon</Text>
              </View>
            </View>
          </View>
          <Icon name="chevron-forward" size={20} color="#D1D5DB" />
        </View>
      );
    }

    return (
      <TouchableOpacity
        style={[styles.packageCard, { borderLeftColor: color }]}
        onPress={() => handlePackagePress(item)}
        activeOpacity={0.85}
      >
        <View style={styles.cardBody}>
          <View style={[styles.iconBox, { backgroundColor: color + '15' }]}>
            <Icon name="document-text-outline" size={26} color={color} />
          </View>

        <View style={styles.packageInfo}>
          <Text style={styles.packageTitle}>{item.title}</Text>
          {item.description ? (
            <Text style={styles.packageDesc} numberOfLines={2}>{item.description}</Text>
          ) : null}

          {/* Test count badge + free trial badge */}
          <View style={[styles.packageMeta, { marginBottom: 8 }]}>
            <View style={[styles.metaBadge, { backgroundColor: color + '18' }]}>
              <Icon name="layers-outline" size={13} color={color} />
              <Text style={[styles.metaText, { color }]}>
                {testCount} Test{testCount !== 1 ? 's' : ''}
              </Text>
            </View>
            {!isFree && !isPurchased && (
              <View style={[styles.metaBadge, { backgroundColor: '#FFF7ED' }]}>
                <Icon name="gift-outline" size={12} color="#EA580C" />
                <Text style={[styles.metaText, { color: '#EA580C' }]}>1st Test Free</Text>
              </View>
            )}
          </View>

          {/* Online Test Series row */}
          <View style={styles.typeRow}>
            <View style={styles.typeLabel}>
              <Icon name="phone-portrait-outline" size={13} color="#7C3AED" />
              <Text style={styles.typeLabelText}>Online Test Series</Text>
            </View>
            {isFree ? (
              <View style={[styles.metaBadge, { backgroundColor: '#DCFCE7' }]}>
                <Icon name="gift-outline" size={12} color="#16A34A" />
                <Text style={[styles.metaText, { color: '#16A34A' }]}>Free</Text>
              </View>
            ) : isPurchased ? (
              <View style={[styles.metaBadge, { backgroundColor: '#DCFCE7' }]}>
                <Icon name="checkmark-circle-outline" size={12} color="#16A34A" />
                <Text style={[styles.metaText, { color: '#16A34A' }]}>Paid</Text>
              </View>
            ) : (
              <View style={styles.typePriceBox}>
                {item.mrp && item.mrp > item.price ? (
                  <Text style={styles.typeMrp}>₹{item.mrp}</Text>
                ) : null}
                <Text style={[styles.typePrice, { color }]}>₹{item.price}</Text>
              </View>
            )}
          </View>

          {/* Physical Print row — only if set by admin */}
          {hasPhysical && (
            <View style={[styles.typeRow, { marginTop: 6 }]}>
              <View style={styles.typeLabel}>
                <Icon name="cube-outline" size={13} color="#D97706" />
                <Text style={[styles.typeLabelText, { color: '#92400E' }]}>Physical + Online Test</Text>
              </View>
              {isPhysicalPurchased ? (
                <View style={[styles.metaBadge, { backgroundColor: '#DCFCE7' }]}>
                  <Icon name="checkmark-circle-outline" size={12} color="#16A34A" />
                  <Text style={[styles.metaText, { color: '#16A34A' }]}>Paid</Text>
                </View>
              ) : (
                <View style={styles.typePriceBox}>
                  {item.physicalMrp && item.physicalMrp > item.physicalPrice ? (
                    <Text style={styles.typeMrp}>₹{item.physicalMrp}</Text>
                  ) : null}
                  <Text style={[styles.typePrice, { color: '#D97706' }]}>₹{item.physicalPrice}</Text>
                </View>
              )}
            </View>
          )}
        </View>

          <Icon name="chevron-forward" size={20} color="#9CA3AF" />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>


      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Icon name="alert-circle-outline" size={48} color="#EF4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadPackages()}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : packages.length === 0 ? (
        <View style={styles.center}>
          <Icon name="document-text-outline" size={56} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>No packages available</Text>
          <Text style={styles.emptyText}>Test series packages will appear here once published</Text>
        </View>
      ) : (
        <FlatList
          data={packages}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderPackage}
          ListHeaderComponent={
            <>
              <BannerCarousel  section="TEST_SERIES" />
              <BundleBanner />
            </>
          }
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 20 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); loadPackages(true); }}
              colors={[PRIMARY]}
            />

          }
          ListFooterComponent={
            <View style={{ height: 80 }} />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F8FF' },
  header: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 14, gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#EDE9FE', elevation: 3,
    shadowColor: PRIMARY, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6,
  },
  headerIconBox: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: PRIMARY, alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontFamily: 'Poppins-ExtraBold', color: '#111827' },
  headerSub: { fontSize: 12, color: '#6B7280', fontFamily: 'Poppins-Medium', marginTop: 1 },
  headerBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#EDE9FE', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  headerBadgeText: { fontSize: 11, fontFamily: 'Poppins-Bold', color: PRIMARY },
  infoBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#EDE9FE', marginHorizontal: 16, marginTop: 12,
    padding: 12, borderRadius: 10, borderLeftWidth: 3, borderLeftColor: PRIMARY,
  },
  infoText: { flex: 1, fontSize: 13, color: '#5B21B6', fontFamily: 'Poppins-Medium' },
  list: { padding: 16 },
  packageCard: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 14,
    marginBottom: 12, elevation: 2, borderLeftWidth: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4,
  },
  comingSoonCard: { opacity: 0.7 },
  typeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  typeLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  typeLabelText: { fontSize: 12, fontFamily: 'Poppins-SemiBold', color: '#5B21B6' },
  typePriceBox: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  typeMrp: { fontSize: 11, color: '#9CA3AF', textDecorationLine: 'line-through' },
  typePrice: { fontSize: 14, fontFamily: 'Poppins-ExtraBold' },
  iconBox: { width: 50, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardBody: { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 },
  packageInfo: { flex: 1 },
  packageTitle: { fontSize: 16, fontFamily: 'Poppins-Bold', color: '#111827', marginBottom: 3 },
  packageDesc: { fontSize: 13, color: '#6B7280', marginBottom: 8, lineHeight: 18 },
  packageMeta: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  metaBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  metaText: { fontSize: 12, fontFamily: 'Poppins-SemiBold' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  mrpText: { fontSize: 13, color: '#9CA3AF', textDecorationLine: 'line-through' },
  priceText: { fontSize: 16, fontFamily: 'Poppins-ExtraBold', color: PRIMARY },
  discountBadge: {
    backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10,
  },
  discountText: { fontSize: 11, fontFamily: 'Poppins-Bold', color: '#16A34A' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { fontSize: 15, color: '#EF4444', textAlign: 'center', marginTop: 12 },
  retryBtn: {
    marginTop: 16, backgroundColor: PRIMARY, paddingHorizontal: 24,
    paddingVertical: 10, borderRadius: 20,
  },
  retryText: { color: '#fff', fontFamily: 'Poppins-Bold', fontSize: 14 },
  emptyTitle: { fontSize: 18, fontFamily: 'Poppins-Bold', color: '#374151', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 8, lineHeight: 20 },

  // Bundle banner
  bundleBanner: {
    backgroundColor: PRIMARY, borderRadius: 16, padding: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 16, elevation: 4,
    shadowColor: PRIMARY, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3, shadowRadius: 6,
  },
  bundleLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  bundleIconBox: {
    width: 38, height: 38, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center',
  },
  bundleTitle: { fontSize: 15, fontFamily: 'Poppins-ExtraBold', color: '#fff' },
  bundleSubtitle: { fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  bundleDiscountBadge: {
    backgroundColor: '#FBBF24', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2,
  },
  bundleDiscountText: { fontSize: 10, fontFamily: 'Poppins-ExtraBold', color: '#111' },
  bundlePriceBox: { alignItems: 'flex-end', gap: 2, flexDirection: 'row', alignItems: 'center', gap: 6 },
  bundleMrp: { fontSize: 12, color: 'rgba(255,255,255,0.55)', textDecorationLine: 'line-through' },
  bundlePrice: { fontSize: 18, fontFamily: 'Poppins-ExtraBold', color: '#fff' },
});
