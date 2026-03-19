import React, { useEffect, useState, useContext } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  StyleSheet,
  Alert,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import { fetchPortions, fetchSubjectsByPortions } from "../../utils/api";
import { TestContext } from "../../contexts/TestContext"; // ✅ Import context
import { useSubscription } from "../../contexts/SubscriptionContext"; // ✅ Import subscription context
import RunningLoader from "../RunningLoader";
import { useNavigation } from "@react-navigation/native";
import PremiumModal from "../PremiumModal";

export default function TestSetupScreen() {
  const navigation = useNavigation();
  const { setTestData } = useContext(TestContext); // ✅ Use global context
  const { isPremium, isTrialExpired, subscriptionStatus } = useSubscription(); // ✅ Get premium status, trial expiry, and subscription status
  const [portions, setPortions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fullLoading, setFullLoading] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [error, setError] = useState(null);

  // ✅ User needs premium access if they're not premium
  const needsPremium = !isPremium;

  // ✅ Show lock icon only for non-REGISTERED users who need premium
  // REGISTERED users don't see locks, but still get popup when clicking
  const showLock = needsPremium && subscriptionStatus !== 'REGISTERED' && !isTrialExpired;

  /* ----------------------------- Load Portions ----------------------------- */
  useEffect(() => {
    const loadPortions = async () => {
      try {
        const data = await fetchPortions();
        if (!Array.isArray(data)) throw new Error("Invalid format");

        const withDetails = await Promise.all(
          data.map(async (portion) => {
            try {
              const details = await fetchSubjectsByPortions(portion.id);
              return {
                ...portion,
                subjectCount: Array.isArray(details) ? details.length : 0,
              };
            } catch {
              return { ...portion, subjectCount: 0 };
            }
          })
        );
        setPortions(withDetails);
      } catch (err) {
        console.error("Error loading portions:", err);
        setError("Unable to load portions.");
      } finally {
        setLoading(false);
      }
    };
    loadPortions();
  }, []);

  /* ----------------------------- Handlers ----------------------------- */
  const handleFullPortionTest = async () => {
    // ✅ Check if user has premium access
    if (needsPremium) {
      if (isTrialExpired) {
        navigation.navigate('Subscription');
        return;
      }
      setShowPremiumModal(true);
      return;
    }

    setFullLoading(true);
    setTimeout(() => {
      setFullLoading(false);
      // ✅ Save to global context
      setTestData({
        testname: "full-portion",
        portionId: null,
        testType: "full-portion",
      });
      navigation.navigate("TestScreen");
    }, 1000);
  };

  const handlePortionTest = (portion) => {
    // ✅ Check if user has premium access
    if (needsPremium) {
      if (isTrialExpired) {
        navigation.navigate('Subscription');
        return;
      }
      setShowPremiumModal(true);
      return;
    }

    // ✅ Save portion test info globally
    setTestData({
      testname: "portion-full-test",
      portionId: portion.id,
      testType: "portion-full",
    });
    navigation.navigate("TestScreen");
  };

  const handleCustomTest = (portion) => {
    // ✅ Check if user has premium access
    if (needsPremium) {
      if (isTrialExpired) {
        navigation.navigate('Subscription');
        return;
      }
      setShowPremiumModal(true);
      return;
    }

    // ✅ Save custom test info globally
    setTestData({
      testname: "custom-test",
      portionId: portion.id,
      testType: "custom",
    });
    navigation.navigate("TestSubjectsScreen", { portionId: portion.id });
  };

  /* ----------------------------- UI Rendering ----------------------------- */
  if (loading) return (
    <View style={{ paddingTop: "60%" }}>
      <RunningLoader />
    </View>
  );

  if (error)
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );

  return (
    <View style={styles.container}>
      {/* Notification Banner */}
      <View style={styles.notificationBanner}>
        <Icon name="information-circle" size={20} color="#2563eb" />
        <Text style={styles.notificationText}>
          Evaluate your NEET readiness with structured tests
        </Text>
      </View>

      {/* Test Series Entry */}
      <TouchableOpacity
        style={styles.testSeriesCard}
        onPress={() => navigation.navigate('TestSeriesPackages')}
        activeOpacity={0.85}
      >
        <View style={styles.testSeriesLeft}>
          <View style={styles.testSeriesIcon}>
            <Icon name="document-text" size={22} color="#693f86" />
          </View>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.testSeriesTitle}>Test Series</Text>
              <View style={styles.testSeriesBadge}>
                <Text style={styles.testSeriesBadgeText}>NEW</Text>
              </View>
            </View>
            <Text style={styles.testSeriesSub}>Full 180Q NEET mock tests with analysis</Text>
          </View>
        </View>
        <Icon name="chevron-forward" size={20} color="#693f86" />
      </TouchableOpacity>

      {/* Error Book Entry */}
      <TouchableOpacity
        style={styles.errorBookCard}
        onPress={() => navigation.navigate('ErrorBook')}
        activeOpacity={0.85}
      >
        <View style={styles.errorBookLeft}>
          <View style={styles.errorBookIcon}>
            <Icon name="book" size={22} color="#EF4444" />
          </View>
          <View>
            <Text style={styles.errorBookTitle}>Error Book</Text>
            <Text style={styles.errorBookSub}>Practice your wrong answers by chapter & topic</Text>
          </View>
        </View>
        <Icon name="chevron-forward" size={20} color="#EF4444" />
      </TouchableOpacity>
      {/* Card 1: 11th Custom Chapter Test */}
      {portions.find(p => p.name.toLowerCase().includes('11')) && (
        <View style={[styles.card, { backgroundColor: '#B57170' }]}>
          <View style={styles.cardTop}>
            <View>
              <Text style={styles.cardTitle}>11th Custom Chapter Test</Text>
              <Text style={styles.cardSub}>
                {portions.find(p => p.name.toLowerCase().includes('11'))?.subjectCount || 0} Subjects
              </Text>
            </View>
            <Image
              source={require('../../assets/practice/test-img1.png')}
              style={styles.cardImage}
            />
          </View>

          <TouchableOpacity
            style={[
              styles.fullButton,
              showLock && styles.lockedButton
            ]}
            onPress={() => handleCustomTest(portions.find(p => p.name.toLowerCase().includes('11')))}
          >
            <View style={styles.buttonContent}>
              {showLock && (
                <Icon name="lock-closed" size={18} color="#B57170" style={{ marginRight: 8 }} />
              )}
              <Text style={[styles.fullButtonText, { color: '#B57170' }]}>Start Custom Test- 50Q</Text>
            </View>
          </TouchableOpacity>
          <View style={styles.recommendedText}>
            <Text style={{ fontSize: 13, color: '#92400E', textAlign: 'center', lineHeight: 18 }}>💡 Recommended to identify weak chapters for <Text style={{ fontWeight: 'bold' }}>Mark Booster</Text></Text>
          </View>
        </View>
      )}

      {/* Card 2: 12th Custom Chapter Test */}
      {portions.find(p => p.name.toLowerCase().includes('12')) && (
        <View style={[styles.card, { backgroundColor: '#CDC50A' }]}>
          <View style={styles.cardTop}>
            <View>
              <Text style={styles.cardTitle}>12th Custom Chapter Test</Text>
              <Text style={styles.cardSub}>
                {portions.find(p => p.name.toLowerCase().includes('12'))?.subjectCount || 0} Subjects
              </Text>
            </View>
            <Image
              source={require('../../assets/practice/test-img1.png')}
              style={styles.cardImage}
            />
          </View>

          <TouchableOpacity
            style={[
              styles.fullButton,
              showLock && styles.lockedButton
            ]}
            onPress={() => handleCustomTest(portions.find(p => p.name.toLowerCase().includes('12')))}
          >
            <View style={styles.buttonContent}>
              {showLock && (
                <Icon name="lock-closed" size={18} color="#CDC50A" style={{ marginRight: 8 }} />
              )}
              <Text style={[styles.fullButtonText, { color: '#CDC50A' }]}>Start Custom Test - 50Q</Text>
            </View>

          </TouchableOpacity>
          <View style={styles.recommendedText}>
            <Text style={{ fontSize: 13, color: '#92400E', textAlign: 'center', lineHeight: 18 }}>💡 Recommended to identify weak chapters for <Text style={{ fontWeight: 'bold' }}>Mark Booster</Text></Text>
          </View>
        </View>
      )}

      {/* Card 3: Full Tests */}
      <View style={[styles.card, { backgroundColor: '#00A86B' }]}>
        <View style={styles.cardTop}>
          <View>
            <Text style={styles.cardTitle}>Full Tests</Text>
            <Text style={styles.cardSub}>Complete Mock Tests</Text>
          </View>
          <Image
            source={require('../../assets/practice/test-img1.png')}
            style={styles.cardImage}
          />
        </View>

        <View style={{ gap: 10 }}>
          {/* 11th Full Test */}
          {portions.find(p => p.name.toLowerCase().includes('11')) && (
            <TouchableOpacity
              style={[
                styles.btn,
                { borderColor: '#00A86B', backgroundColor: '#fff' },
                showLock && styles.lockedButton
              ]}
              onPress={() => handlePortionTest(portions.find(p => p.name.toLowerCase().includes('11')))}
            >
              <View style={styles.buttonContent}>
                {showLock && (
                  <Icon name="lock-closed" size={16} color="#00A86B" style={{ marginRight: 6 }} />
                )}
                <Text style={[styles.btnText, { color: '#00A86B' }]}>11th Full Test</Text>
              </View>
            </TouchableOpacity>
          )}

          {/* 12th Full Test */}
          {portions.find(p => p.name.toLowerCase().includes('12')) && (
            <TouchableOpacity
              style={[
                styles.btn,
                { borderColor: '#00A86B', backgroundColor: '#fff' },
                showLock && styles.lockedButton
              ]}
              onPress={() => handlePortionTest(portions.find(p => p.name.toLowerCase().includes('12')))}
            >
              <View style={styles.buttonContent}>
                {showLock && (
                  <Icon name="lock-closed" size={16} color="#00A86B" style={{ marginRight: 6 }} />
                )}
                <Text style={[styles.btnText, { color: '#00A86B' }]}>12th Full Test</Text>
              </View>
            </TouchableOpacity>
          )}

          {/* NEET Full Test */}
          <TouchableOpacity
            style={[
              styles.btn,
              { borderColor: '#00A86B', backgroundColor: '#fff' },
              showLock && styles.lockedButton
            ]}
            onPress={handleFullPortionTest}
            disabled={fullLoading}
          >
            {fullLoading ? (
              <ActivityIndicator color="#00A86B" />
            ) : (
              <View style={styles.buttonContent}>
                {showLock && (
                  <Icon name="lock-closed" size={16} color="#00A86B" style={{ marginRight: 6 }} />
                )}
                <Text style={[styles.btnText, { color: '#00A86B' }]}>NEET Full Test</Text>
              </View>
            )}
          </TouchableOpacity>
          <View style={styles.recommendedText}>
            <Text style={{ fontSize: 13, color: '#92400E', textAlign: 'center', lineHeight: 18 }}>💡 Best for complete score analysis and<Text style={{ fontWeight: 'bold' }}> Rank Prediction</Text></Text>
          </View>
        </View>
      </View>

      {/* Premium Modal */}
      <PremiumModal
        visible={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
      />
    </View>
  );
}

/* ----------------------------- Styles ----------------------------- */
const styles = StyleSheet.create({
  container: {
    paddingBottom: 60,
    backgroundColor: "#F1F8FF",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E3A8A",
  },
  iconBtn: {
    backgroundColor: "#E0E7FF",
    padding: 8,
    borderRadius: 10,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  error: {
    color: "red",
    fontSize: 16,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fff",
  },
  cardSub: {
    fontSize: 14,
    color: "#fff",
    opacity: 0.9,
  },
  cardImage: {
    width: 70,
    height: 70,
  },
  btn: {
    backgroundColor: "#fff",
    borderRadius: 25,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  btnText: {
    fontWeight: "700",
    fontSize: 14,
  },
  fullButton: {
    backgroundColor: "#fff",
    borderRadius: 25,
    paddingVertical: 12,
    alignItems: "center",
  },
  fullButtonText: {
    color: "#00A86B",
    fontWeight: "700",
    fontSize: 15,
  },
  recommendedText: {
    marginTop: 12,
    backgroundColor: '#FFF4E6',
    padding: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  lockedButton: {
    opacity: 0.6,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationBanner: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#2563eb',
  },
  notificationText: {
    flex: 1,
    fontSize: 14,
    color: '#1e3a8a',
    fontWeight: '500',
  },
  testSeriesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F3FF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    shadowColor: '#693f86',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  testSeriesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  testSeriesIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  testSeriesTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#4C1D95',
  },
  testSeriesBadge: {
    backgroundColor: '#693f86',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  testSeriesBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 0.5,
  },
  testSeriesSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  errorBookCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF5F5',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#FECACA',
    shadowColor: '#EF4444',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  errorBookLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  errorBookIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBookTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#B91C1C',
  },
  errorBookSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
});
