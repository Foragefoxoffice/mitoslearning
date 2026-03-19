import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, ActivityIndicator,
  StyleSheet, StatusBar, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { fetchTestSeriesPackages, fetchBundlePrice } from '../utils/api';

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
    navigation.navigate('TestSeriesPayment', {
      isBundle: true,
      packageId: null,
      packageTitle: bundle.label || 'All Tests Bundle',
      price: bundle.price,
      mrp: bundle.mrp,
      onSuccess: () => loadPackages(true),
    });
  };

  const handlePackagePress = (pkg) => {
    if (pkg.price === 0 || pkg.isPurchased) {
      // Free or purchased — go directly to tests
      navigation.navigate('TestSeriesTests', { packageId: pkg.id, packageTitle: pkg.title });
    } else {
      // Paid & not purchased — go to payment screen
      navigation.navigate('TestSeriesPayment', {
        packageId: pkg.id,
        packageTitle: pkg.title,
        price: pkg.price,
        mrp: pkg.mrp,
        onSuccess: () => loadPackages(true),
      });
    }
  };

  const allPurchased = packages.length > 0 && packages.every(p => p.isPurchased || !p.price);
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
            <Text style={styles.bundleSubtitle}>Access every current & future test package</Text>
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
    const discount = item.mrp && item.mrp > item.price
      ? Math.round(((item.mrp - item.price) / item.mrp) * 100)
      : null;

    return (
      <TouchableOpacity
        style={[styles.packageCard, { borderLeftColor: color }]}
        onPress={() => handlePackagePress(item)}
        activeOpacity={0.85}
      >
        <View style={[styles.iconBox, { backgroundColor: color + '15' }]}>
          <Icon name="document-text-outline" size={26} color={color} />
        </View>

        <View style={styles.packageInfo}>
          <Text style={styles.packageTitle}>{item.title}</Text>
          {item.description ? (
            <Text style={styles.packageDesc} numberOfLines={2}>{item.description}</Text>
          ) : null}

          <View style={styles.packageMeta}>
            <View style={[styles.metaBadge, { backgroundColor: color + '18' }]}>
              <Icon name="layers-outline" size={13} color={color} />
              <Text style={[styles.metaText, { color }]}>
                {testCount} Test{testCount !== 1 ? 's' : ''}
              </Text>
            </View>

            {isFree ? (
              <View style={[styles.metaBadge, { backgroundColor: '#DCFCE7' }]}>
                <Icon name="gift-outline" size={13} color="#16A34A" />
                <Text style={[styles.metaText, { color: '#16A34A' }]}>Free</Text>
              </View>
            ) : isPurchased ? (
              <View style={[styles.metaBadge, { backgroundColor: '#DCFCE7' }]}>
                <Icon name="checkmark-circle-outline" size={13} color="#16A34A" />
                <Text style={[styles.metaText, { color: '#16A34A' }]}>Purchased</Text>
              </View>
            ) : (
              <View style={[styles.metaBadge, { backgroundColor: '#EDE9FE' }]}>
                <Icon name="lock-closed-outline" size={13} color={PRIMARY} />
                <Text style={[styles.metaText, { color: PRIMARY }]}>₹{item.price}</Text>
              </View>
            )}
          </View>

          {/* Price row for paid packages */}
          {!isFree && !isPurchased && (
            <View style={styles.priceRow}>
              {item.mrp && item.mrp > item.price && (
                <Text style={styles.mrpText}>₹{item.mrp}</Text>
              )}
              <Text style={styles.priceText}>₹{item.price}</Text>
              {discount && (
                <View style={styles.discountBadge}>
                  <Text style={styles.discountText}>{discount}% OFF</Text>
                </View>
              )}
            </View>
          )}
        </View>

        <Icon
          name={(!isFree && !isPurchased) ? 'lock-closed' : 'chevron-forward'}
          size={20}
          color={(!isFree && !isPurchased) ? PRIMARY : '#9CA3AF'}
        />
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={22} color="#111827" />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Test Series</Text>
          <Text style={styles.headerSub}>NEET Mock Test Packages</Text>
        </View>
      </View>

      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <Icon name="information-circle-outline" size={18} color={PRIMARY} />
        <Text style={styles.infoText}>
          Full 180-question NEET-pattern mock tests with detailed analysis
        </Text>
      </View>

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
          ListHeaderComponent={<BundleBanner />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); loadPackages(true); }}
              colors={[PRIMARY]}
            />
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
    paddingHorizontal: 16, paddingVertical: 12, gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6', elevation: 2,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  headerSub: { fontSize: 12, color: '#6B7280', marginTop: 1 },
  infoBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#EDE9FE', marginHorizontal: 16, marginTop: 12,
    padding: 12, borderRadius: 10, borderLeftWidth: 3, borderLeftColor: PRIMARY,
  },
  infoText: { flex: 1, fontSize: 13, color: '#5B21B6', fontWeight: '500' },
  list: { padding: 16, paddingBottom: 80 },
  packageCard: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 14,
    marginBottom: 12, elevation: 2, borderLeftWidth: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06, shadowRadius: 4,
  },
  iconBox: { width: 50, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  packageInfo: { flex: 1 },
  packageTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 3 },
  packageDesc: { fontSize: 13, color: '#6B7280', marginBottom: 8, lineHeight: 18 },
  packageMeta: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  metaBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  metaText: { fontSize: 12, fontWeight: '600' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  mrpText: { fontSize: 13, color: '#9CA3AF', textDecorationLine: 'line-through' },
  priceText: { fontSize: 16, fontWeight: '800', color: PRIMARY },
  discountBadge: {
    backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10,
  },
  discountText: { fontSize: 11, fontWeight: '700', color: '#16A34A' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { fontSize: 15, color: '#EF4444', textAlign: 'center', marginTop: 12 },
  retryBtn: {
    marginTop: 16, backgroundColor: PRIMARY, paddingHorizontal: 24,
    paddingVertical: 10, borderRadius: 20,
  },
  retryText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151', marginTop: 16 },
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
  bundleTitle: { fontSize: 15, fontWeight: '800', color: '#fff' },
  bundleSubtitle: { fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  bundleDiscountBadge: {
    backgroundColor: '#FBBF24', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2,
  },
  bundleDiscountText: { fontSize: 10, fontWeight: '800', color: '#111' },
  bundlePriceBox: { alignItems: 'flex-end', gap: 2, flexDirection: 'row', alignItems: 'center', gap: 6 },
  bundleMrp: { fontSize: 12, color: 'rgba(255,255,255,0.55)', textDecorationLine: 'line-through' },
  bundlePrice: { fontSize: 18, fontWeight: '900', color: '#fff' },
});
