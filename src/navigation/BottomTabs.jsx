// src/navigation/BottomTabs.js
import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import Icon from "react-native-vector-icons/Ionicons";
import { View, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import HomeScreen from "../screens/HomeScreen";
import PracticeHomeScreen from "../screens/PracticeHomeScreen";
import TestHomeScreen from "../screens/TestHomeScreen";
import UserAnalyticsScreen from "../screens/UserAnalyticsScreen";
import LeaderboardScreen from "../screens/LeaderboardScreen";
import TestSeriesPackagesScreen from "../screens/TestSeriesPackagesScreen";

import { useSubscription } from "../contexts/SubscriptionContext";

const Tab = createBottomTabNavigator();

const ACTIVE_COLOR = "#2563eb";
const INACTIVE_COLOR = "#9ca3af";

export default function BottomTabs() {
  const insets = useSafeAreaInsets();
  const { isPremium } = useSubscription();

  const tabs = [
    {
      name: "Home",
      label: "Home",
      icon: "home",
      component: HomeScreen,
    },
    {
      name: "PracticeHome",
      label: "Practice",
      icon: "flash",
      component: PracticeHomeScreen,
    },
    {
      name: "TestHome",
      label: "Test",
      icon: "document-text",
      component: TestHomeScreen,
    },
    {
      name: "Analytics",
      label: "Booster",
      icon: "rocket",
      component: UserAnalyticsScreen,
      emoji: "🚀",
    },
  {
          name: "TestSeriesPackages",
          label: "Series",
          icon: "layers",
          component: TestSeriesPackagesScreen,
        },
      
  ];

  return (
    <Tab.Navigator
      detachInactiveScreens={false}
      screenOptions={({ route }) => {
        const tab = tabs.find((t) => t.name === route.name);

        return {
          headerShown: false,
          tabBarShowLabel: true,
          tabBarStyle: [
            styles.tabBar,
            {
              bottom: insets.bottom,
              height: 65,
            },
          ],
          tabBarLabelStyle: styles.label,
          tabBarActiveTintColor: ACTIVE_COLOR,
          tabBarInactiveTintColor: INACTIVE_COLOR,

          tabBarLabel: ({ focused }) => (
            <Text
              style={[
                styles.label,
                { color: focused ? ACTIVE_COLOR : INACTIVE_COLOR },
              ]}
            >
              {tab?.label}
            </Text>
          ),

          tabBarIcon: ({ focused }) => {
            if (tab?.emoji) {
              return (
                <View style={styles.iconWrapper}>
                  <Text style={[styles.emojiIcon, !focused && { opacity: 0.5 }]}>
                    {tab.emoji}
                  </Text>
                  {focused && <View style={styles.activeDot} />}
                </View>
              );
            }

            const iconName = focused ? tab?.icon : `${tab?.icon}-outline`;

            return (
              <View style={styles.iconWrapper}>
                <Icon
                  name={iconName || "ellipse"}
                  size={24}
                  color={focused ? ACTIVE_COLOR : INACTIVE_COLOR}
                />
                {focused && <View style={styles.activeDot} />}
              </View>
            );
          },
        };
      }}
    >
      {tabs.map((tab) => (
        <Tab.Screen key={tab.name} name={tab.name} component={tab.component} />
      ))}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: "absolute",
    left: 16,
    right: 16,
    elevation: 8,
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: -2 },
    shadowRadius: 8,
    paddingTop: 6,
    borderTopWidth: 0,
  },
  iconWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  emojiIcon: {
    fontSize: 22,
    lineHeight: 28,
  },
  label: {
    fontSize: 10,
    fontFamily: "Poppins-SemiBold",
    marginTop: 0,
    marginBottom: 4,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: ACTIVE_COLOR,
    marginTop: 2,
  },
});
