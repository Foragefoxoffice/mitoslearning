import React, { useEffect, useState, Component } from "react";
import { ActivityIndicator, View, StatusBar, Text, TextInput, TouchableOpacity, Alert } from "react-native";

// ─── Apply Poppins globally to all Text and TextInput ───────────────────────
Text.defaultProps = Text.defaultProps || {};
Text.defaultProps.style = { fontFamily: 'Poppins-SemiBold' };
TextInput.defaultProps = TextInput.defaultProps || {};
TextInput.defaultProps.style = { fontFamily: 'Poppins-SemiBold' };
// ─────────────────────────────────────────────────────────────────────────────
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import OnboardingScreen from "./src/screens/OnboardingScreen";
import WelcomeScreen from "./src/screens/WelcomeScreen";
import LoginScreen from "./src/screens/LoginScreen";
import OtpScreen from "./src/screens/OtpScreen";
import RegistrationScreen from "./src/screens/CompleteRegistrationScreen";
import BottomTabs from "./src/navigation/BottomTabs";
import AppHeader from "./src/navigation/AppHeader";
import HomeScreen from "./src/screens/HomeScreen";
import PracticeHomeScreen from "./src/screens/PracticeHomeScreen";
import StudyHomeScreen from "./src/screens/StudyHomeScreen";
import TestHomeScreen from "./src/screens/TestHomeScreen";

import PracticeTopics from "./src/components/Practice/PracticeTopics";
import PracticeQuestionTypes from "./src/components/Practice/PracticeQuestionTypes";
import PracticeScreen from "./src/screens/PracticeScreen";
import AiChatScreen from "./src/screens/AiChatScreen";
import PracticeChapters from "./src/components/Practice/PracticeChapters";
import TestSubjectsScreen from "./src/components/test/TestSubjectsScreen";
import TestScreen from "./src/screens/TestScreen";
import StudyMaterialsScreen from "./src/screens/StudyMaterialsScreen";
import StudyChaptersScreen from "./src/components/study/StudyChaptersScreen";
import StudyTopicsScreen from "./src/components/study/StudyTopicsScreen";
import UserAnalyticsScreen from "./src/screens/UserAnalyticsScreen";
import UserSettingsScreen from "./src/screens/UserSettingsScreen";
import LeaderboardScreen from "./src/screens/LeaderboardScreen";
import NewsListScreen from "./src/screens/NewsListScreen";
import NewsDetailScreen from "./src/screens/NewsDetailScreen";

import FavoriteQuestionsScreen from "./src/screens/FavoriteQuestionsScreen";
import MyTestsScreen from "./src/screens/MyTestsScreen";
import { PracticeProvider } from "./src/contexts/PracticeContext";
import { TestProvider } from "./src/contexts/TestContext";
import { PaymentProvider } from "./src/contexts/PaymentContext";
import SubscriptionScreen from "./src/screens/SubscriptionScreen";
import { NotificationProvider } from "./src/contexts/NotificationContext";
import NotificationScreen from "./src/screens/NotificationScreen";
import FreeMaterialsSubjectScreen from "./src/screens/FreeMaterialsSubjectScreen";
import FreeMaterialsChapterScreen from "./src/screens/FreeMaterialsChapterScreen";
import FreeMaterialsListScreen from "./src/screens/FreeMaterialsListScreen";
import PDFViewerScreen from "./src/screens/PDFViewerScreen";
import NoApiScreen from "./src/screens/NoApiScreen";
import ErrorBookScreen from "./src/screens/ErrorBookScreen";
import TestSeriesPackagesScreen from "./src/screens/TestSeriesPackagesScreen";
import TestSeriesTestsScreen from "./src/screens/TestSeriesTestsScreen";
import TestSeriesTestScreen from "./src/screens/TestSeriesTestScreen";
import TestSeriesPaymentScreen from "./src/screens/TestSeriesPaymentScreen";
import TestSeriesResultDetailScreen from "./src/screens/TestSeriesResultDetailScreen";
import TestSeriesReattemptScreen from "./src/screens/TestSeriesReattemptScreen";
import TestSeriesUpsellScreen from "./src/screens/TestSeriesUpsellScreen";

import messaging from "@react-native-firebase/messaging";
import notifee, { EventType } from "@notifee/react-native";
import { registerPushToken } from "./src/services/notificationService";

import UpdateChecker from "./src/utils/UpdateChecker";
import UpdateModal from "./src/components/UpdateModal";
import SystemSafeWrapper from "./src/components/SystemSafeWrapper";
import { navigationRef, navigateToDeepLink } from "./src/navigation/RootNavigation";
import RatingPopup from "./src/components/RatingPopup";
import ForegroundNotificationBanner from "./src/components/ForegroundNotificationBanner";
import { preloadCache } from "./src/utils/cachePreloader";
import { setOnSessionRevoked } from "./src/utils/api";

const Stack = createNativeStackNavigator();
const MainStack = createNativeStackNavigator();

// ✅ 1. MAIN STACK (Screens after login)
function MainAppStack() {
  return (
    <MainStack.Navigator screenOptions={{ headerShown: false }}>
      <MainStack.Screen
        name="DashboardTabs"
        component={BottomTabs}
        options={{
          header: ({ navigation }) => <AppHeader navigation={navigation} />,
          headerShown: true,
        }}
      />
      {/* Subscription moved to Root Stack */}
      <MainStack.Screen
        name="Notifications"
        component={NotificationScreen}
        options={{ headerShown: false }}
      />
      <MainStack.Screen name="PracticeTopics" component={PracticeTopics} />
      <MainStack.Screen name="PracticeQuestionTypes" component={PracticeQuestionTypes} />
      <MainStack.Screen name="Practice" component={PracticeScreen} />
      <MainStack.Screen name="AiChat" component={AiChatScreen} options={{ headerShown: false }} />
      <MainStack.Screen name="TestSubjectsScreen" component={TestSubjectsScreen} />
      <MainStack.Screen name="TestScreen" component={TestScreen} />
      <MainStack.Screen name="StudyMaterials" component={StudyMaterialsScreen} />
      <MainStack.Screen name="StudyHome" component={StudyHomeScreen} />
      {/* Reachable both as the Booster tab's own screen (inside
          DashboardTabs, gets the shared AppHeader + bottom tab bar for
          free) and pushed standalone here from screens outside the tabs
          (Leaderboard, Test Results, Score Predictor, HomeScreen's card).
          It briefly routed the latter through navigation.navigate(
          "DashboardTabs", { screen: "Analytics" }) to reuse the tab's own
          instance and pick up its header/tab bar automatically — that
          caused a real regression (Home became unresponsive afterward,
          header/bottom nav still worked — a stuck touch-responder/focus
          interaction specific to jumping into the persisted tab instance
          programmatically with detachInactiveScreens={false}, not
          something narrowed down further before reverting). Back to a
          plain pushed screen; just gets its own header instead of
          reusing the tab's, so it has SOMETHING to navigate back with —
          no bottom tab bar on this path, which is an accepted tradeoff
          against the freeze. */}
      <MainStack.Screen
        name="UserAnalytics"
        component={UserAnalyticsScreen}
        options={{ header: ({ navigation }) => <AppHeader navigation={navigation} />, headerShown: true }}
      />
      <MainStack.Screen name="UserSettings" component={UserSettingsScreen} />
      <MainStack.Screen name="Leaderboard" component={LeaderboardScreen} />
      <MainStack.Screen name="NewsList" component={NewsListScreen} />
      <MainStack.Screen name="NewsDetail" component={NewsDetailScreen} />
      <MainStack.Screen name="FavoriteQuestions" component={FavoriteQuestionsScreen} />
      <MainStack.Screen name="MyTests" component={MyTestsScreen} />
      <MainStack.Screen name="ErrorBook" component={ErrorBookScreen} />
      <MainStack.Screen name="TestSeriesPackages" component={TestSeriesPackagesScreen} />
      <MainStack.Screen name="TestSeriesTests" component={TestSeriesTestsScreen} />
      <MainStack.Screen name="TestSeriesTest" component={TestSeriesTestScreen} />
      <MainStack.Screen name="TestSeriesPayment" component={TestSeriesPaymentScreen} />
      <MainStack.Screen name="TestSeriesResultDetail" component={TestSeriesResultDetailScreen} />
      <MainStack.Screen name="TestSeriesReattempt" component={TestSeriesReattemptScreen} />

      <MainStack.Screen name="PracticeChapters" component={PracticeChapters} />
      <MainStack.Screen name="StudyChapters" component={StudyChaptersScreen} />
      <MainStack.Screen name="StudyTopics" component={StudyTopicsScreen} />

      {/* Free Materials Screens */}
      <MainStack.Screen
        name="FreeMaterialsSubject"
        component={FreeMaterialsSubjectScreen}
        options={{ headerShown: false }}
      />
      <MainStack.Screen
        name="FreeMaterialsChapter"
        component={FreeMaterialsChapterScreen}
        options={{ headerShown: false }}
      />
      <MainStack.Screen
        name="FreeMaterialsList"
        component={FreeMaterialsListScreen}
        options={{ headerShown: false }}
      />
      <MainStack.Screen
        name="PDFViewer"
        component={PDFViewerScreen}
        options={{ headerShown: false }}
      />
    </MainStack.Navigator>
  );
}


import { SubscriptionProvider, useSubscription } from "./src/contexts/SubscriptionContext";
import { useNavigation } from "@react-navigation/native";

// ✅ 2. SUBSCRIPTION GUARD (Prevents access if expired)
function SubscriptionGuard({ children }) {
  const { subscriptionStatus, isLoading } = useSubscription();
  const navigation = useNavigation();

  useEffect(() => {
    if (!isLoading && subscriptionStatus === 'expired') {
      // Reset to Subscription screen in Root Stack
      navigation.reset({
        index: 0,
        routes: [{ name: 'Subscription' }],
      });
    }
  }, [subscriptionStatus, isLoading, navigation]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return children;
}

/* ─── Error Boundary — catches render crashes before they kill the app ─────── */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Caught error:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#fff' }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#111', marginBottom: 8 }}>Something went wrong</Text>
          <Text style={{ fontSize: 13, color: '#666', textAlign: 'center', marginBottom: 24 }}>
            {this.state.error?.message || 'An unexpected error occurred.'}
          </Text>
          <TouchableOpacity
            onPress={() => this.setState({ hasError: false, error: null })}
            style={{ backgroundColor: '#512878', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

function AppRoot() {
  const [initialRoute, setInitialRoute] = useState(null);
  const [updateInfo, setUpdateInfo] = useState({
    needsUpdate: false,
    currentVersion: '',
    latestVersion: '',
  });

  // White system nav bar + dark icons is now set natively in
  // MainActivity.onCreate() via enableEdgeToEdge() — doing it again here via
  // react-native-system-navigation-bar was redundant and, on Android 15/SDK
  // 35, called the same deprecated Window.setNavigationBarColor API Play
  // Console flags (it fights edge-to-edge rather than using it).

  // Check for mandatory updates on app launch
  useEffect(() => {
    const checkUpdate = async () => {
      const info = await UpdateChecker.checkForUpdate();
      setUpdateInfo(info);
    };
    checkUpdate();
  }, []);

  useEffect(() => {
    const checkAuthAndOnboarding = async () => {
      try {
        const token = await AsyncStorage.getItem("token");
        console.log(token)
        const hasOnboarded = await AsyncStorage.getItem("hasOnboarded");

        if (token) {
          setInitialRoute("MainApp");
          // ✅ Preload cache in background after login
          preloadCache().catch(err => console.error('Cache preload error:', err));
        } else if (hasOnboarded) {
          setInitialRoute("Welcome");
        } else {
          setInitialRoute("Onboarding");
        }
      } catch (error) {
        console.log("Error checking auth status:", error);
        setInitialRoute("Onboarding");
      }
    };
    checkAuthAndOnboarding();
  }, []);

  useEffect(() => {
    setOnSessionRevoked((message) => {
      Alert.alert("Logged Out", message || "You've been logged out because your account was used on another device.");
    });
  }, []);

  useEffect(() => {
    async function initFCM() {
      const token = await AsyncStorage.getItem("token");
      if (!token) return; // only register after login

      console.log('🔔 Initializing FCM and requesting permissions...');

      // Register FCM token (this will also request permissions)
      const success = await registerPushToken();

      if (success) {
        console.log('✅ FCM initialized successfully');
      } else {
        console.log('⚠️ FCM initialization failed or permissions denied');
      }

      // When app opened from quit state
      messaging()
        .getInitialNotification()
        .then((remoteMessage) => {
          if (remoteMessage) {
            console.log("Opened from Quit State:", remoteMessage);
            navigateToDeepLink(remoteMessage.data?.screen);
          }
        });

      // When app opened from background
      messaging().onNotificationOpenedApp((remoteMessage) => {
        console.log("Opened from Background:", remoteMessage);
        navigateToDeepLink(remoteMessage.data?.screen);
      });
    }

    initFCM();

    // Tapping a Notifee-displayed notification (index.js's background
    // handler — see notifee.onBackgroundEvent there for the killed/
    // backgrounded case) while the JS engine is already running fires here
    // instead, since RNFirebase's onNotificationOpenedApp above only knows
    // about FCM's own auto-displayed notifications.
    return notifee.onForegroundEvent(({ type, detail }) => {
      if (type === EventType.PRESS) {
        navigateToDeepLink(detail.notification?.data?.screen);
      }
    });
  }, [initialRoute]);


  if (!initialRoute) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#fff",
        }}
      >
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <NotificationProvider>
      <SubscriptionProvider>
        <PaymentProvider>
          <PracticeProvider>
            <TestProvider>
              <SafeAreaProvider>
                <StatusBar barStyle="dark-content" backgroundColor="#fff" />
                <NavigationContainer ref={navigationRef}>
                  <SystemSafeWrapper>
                    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={initialRoute}>
                      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
                      <Stack.Screen name="Welcome" component={WelcomeScreen} />
                      <Stack.Screen name="Login" component={LoginScreen} />
                      <Stack.Screen name="OtpScreen" component={OtpScreen} />
                      <Stack.Screen name="RegistrationScreen" component={RegistrationScreen} />
                      <Stack.Screen name="NoApi" component={NoApiScreen} />
                      {/* ✅ Subscription Screen (Root Level) */}

                      <Stack.Screen
                        name="Subscription"
                        component={SubscriptionScreen}
                        options={{ headerShown: false }}
                      />

                      {/* Post-purchase test series upsell */}
                      <Stack.Screen name="TestSeriesUpsell" component={TestSeriesUpsellScreen} />

                      {/* ✅ All authenticated screens here */}
                      <Stack.Screen name="MainApp">
                        {() => (
                          <SubscriptionGuard>
                            <SystemSafeWrapper>
                              <MainAppStack />
                            </SystemSafeWrapper>
                          </SubscriptionGuard>
                        )}
                      </Stack.Screen>
                    </Stack.Navigator>
                  </SystemSafeWrapper>
                </NavigationContainer>
                <ForegroundNotificationBanner />
              </SafeAreaProvider>
              {/* Mandatory Update Modal - Blocks app until user updates */}
              <UpdateModal
                visible={updateInfo.needsUpdate}
                currentVersion={updateInfo.currentVersion}
                latestVersion={updateInfo.latestVersion}
                onUpdate={() => UpdateChecker.openPlayStore()}
              />
              {/* Rating Popup - Shows after 5 app opens */}
              <RatingPopup />
            </TestProvider>
          </PracticeProvider>
        </PaymentProvider>
      </SubscriptionProvider>
    </NotificationProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppRoot />
    </ErrorBoundary>
  );
}
