import React, { useEffect, useState, useContext } from "react";
import {
  View,
  Text,
  ScrollView,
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

export default function TestSetupScreen({ navigation }) {
  const { setTestData } = useContext(TestContext); // ✅ Use global context
  const { subscriptionStatus } = useSubscription(); // ✅ Get subscription status
  const [portions, setPortions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fullLoading, setFullLoading] = useState(false);
  const [error, setError] = useState(null);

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
    // ✅ Check if user is REGISTERED (locked)
    if (subscriptionStatus === 'REGISTERED') {
      Alert.alert(
        "🔒 Test Locked",
        "Please activate a Free Trial or upgrade to Premium to access tests.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Upgrade Now",
            onPress: () => navigation.navigate("Subscription")
          }
        ]
      );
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
    // ✅ Check if user is REGISTERED (locked)
    if (subscriptionStatus === 'REGISTERED') {
      Alert.alert(
        "🔒 Test Locked",
        "Please activate a Free Trial or upgrade to Premium to access tests.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Upgrade Now",
            onPress: () => navigation.navigate("Subscription")
          }
        ]
      );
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
    // ✅ Check if user is REGISTERED (locked)
    if (subscriptionStatus === 'REGISTERED') {
      Alert.alert(
        "🔒 Test Locked",
        "Please activate a Free Trial or upgrade to Premium to access tests.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Upgrade Now",
            onPress: () => navigation.navigate("Subscription")
          }
        ]
      );
      return;
    }

    // ✅ Save basic data in context (will continue in next screen)
    setTestData({
      testname: "custom-test",
      portionId: portion.id,
      testType: "custom",
    });
    navigation.navigate("TestSubjectsScreen", { portionId: portion.id });
  };

  /* ----------------------------- UI Rendering ----------------------------- */
  if (loading)
    return (
      <RunningLoader />
    );

  if (error)
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );

  return (
    <ScrollView contentContainerStyle={styles.container}>


      {/* Full Portion Card */}
      <View style={[styles.card, { backgroundColor: "#00A86B" }]}>
        <View style={styles.cardTop}>
          <View>
            <Text style={styles.cardTitle}>Full Portion</Text>
            <Text style={styles.cardSub}>11th & 12th</Text>
          </View>
          <Image
            source={require("../../assets/practice/test-img1.png")}
            style={styles.cardImage}
          />
        </View>

        <TouchableOpacity
          style={[
            styles.fullButton,
            subscriptionStatus === 'REGISTERED' && styles.lockedButton
          ]}
          onPress={handleFullPortionTest}
          disabled={fullLoading}
        >
          {fullLoading ? (
            <ActivityIndicator color="#00A86B" />
          ) : (
            <View style={styles.buttonContent}>
              {subscriptionStatus === 'REGISTERED' && (
                <Icon name="lock-closed" size={18} color="#00A86B" style={{ marginRight: 8 }} />
              )}
              <Text style={styles.fullButtonText}>Full Portion Test</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Portion Cards */}
      {portions.map((portion) => {
        const is11 = portion.name.toLowerCase().includes("11");
        const bgColor = is11 ? "#B57170" : "#CDC50A";
        const textColor = is11 ? "#B57170" : "#CDC50A";

        return (
          <View
            key={portion.id}
            style={[styles.card, { backgroundColor: bgColor }]}
          >
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.cardTitle}>
                  {portion.name} Portion
                </Text>
                <Text style={styles.cardSub}>
                  {portion.subjectCount} Subjects
                </Text>
              </View>
              <Image
                source={require("../../assets/practice/test-img1.png")}
                style={styles.cardImage}
              />
            </View>

            <View style={{ gap: 10 }}>
              {/* Custom Chapter Test */}
              <TouchableOpacity
                style={[
                  styles.btn,
                  { borderColor: textColor },
                  subscriptionStatus === 'REGISTERED' && styles.lockedButton
                ]}
                onPress={() => handleCustomTest(portion)}
              >
                <View style={styles.buttonContent}>
                  {subscriptionStatus === 'REGISTERED' && (
                    <Icon name="lock-closed" size={16} color={textColor} style={{ marginRight: 6 }} />
                  )}
                  <Text style={[styles.btnText, { color: textColor }]}>
                    Custom Chapter Test
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Full Test */}
              <TouchableOpacity
                style={[
                  styles.btn,
                  { borderColor: textColor },
                  subscriptionStatus === 'REGISTERED' && styles.lockedButton
                ]}
                onPress={() => handlePortionTest(portion)}
              >
                <View style={styles.buttonContent}>
                  {subscriptionStatus === 'REGISTERED' && (
                    <Icon name="lock-closed" size={16} color={textColor} style={{ marginRight: 6 }} />
                  )}
                  <Text style={[styles.btnText, { color: textColor }]}>
                    Full Test
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </ScrollView>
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
  lockedButton: {
    opacity: 0.6,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
});
