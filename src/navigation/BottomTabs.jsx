// src/navigation/BottomTabs.js
import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import Icon from "react-native-vector-icons/Ionicons";
import { View, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import HomeScreen from "../screens/HomeScreen";
import UserAnalyticsScreen from "../screens/UserAnalyticsScreen";
import LeaderboardScreen from "../screens/LeaderboardScreen";
import FreeMaterialsSubjectScreen from "../screens/FreeMaterialsSubjectScreen";
import MyTestsScreen from "../screens/MyTestsScreen";
import ErrorBookScreen from "../screens/ErrorBookScreen";

const Tab = createBottomTabNavigator();

// ✅ CLEAN ROUTE LIST
const TAB_ROUTES = [
  { name: "Home", icon: "home", component: HomeScreen },
  { name: "Materials", icon: "book", component: FreeMaterialsSubjectScreen },
  { name: "Analytics", icon: "bar-chart", component: UserAnalyticsScreen },
  { name: "MyTests", icon: "clipboard", component: MyTestsScreen },
  { name: "ErrorBook", icon: "alert-circle", component: ErrorBookScreen },
  { name: "Leaderboard", icon: "trophy", component: LeaderboardScreen },
];

export default function BottomTabs() {
  const insets = useSafeAreaInsets();

  // Position tab bar directly above system navigation (no extra spacing)
  const bottomOffset = insets.bottom;

  return (
    <Tab.Navigator
      detachInactiveScreens={false}
      screenOptions={({ route }) => {
        const config = TAB_ROUTES.find((r) => r.name === route.name);

        return {
          headerShown: false,
          tabBarShowLabel: false,

          // ✅ ADAPTIVE TAB BAR POSITIONING
          tabBarStyle: [
            styles.tabBar,
            {
              bottom: bottomOffset, // 👈 Position above system nav
              height: 65,
              backgroundColor: '#fff',
            },
          ],

          tabBarIcon: ({ focused }) => {
            const config = TAB_ROUTES.find((r) => r.name === route.name);
            const icon = config?.icon || "ellipse";

            // Special handling for Analytics with emoji
            if (route.name === "Analytics") {
              return (
                <View style={[styles.iconWrapper, styles.emojiWrapper]}>
                  <Text style={styles.emojiIcon}>🚀</Text>
                  {focused && <View style={styles.activeDot} />}
                </View>
              );
            }

            const iconName = focused ? icon : `${icon}-outline`;

            return (
              <View style={styles.iconWrapper}>
                <Icon
                  name={iconName}
                  size={26}
                  color={focused ? "#2563eb" : "#9ca3af"}
                />
                {focused && <View style={styles.activeDot} />}
              </View>
            );
          },
        };
      }}
    >
      {TAB_ROUTES.map((route) => (
        <Tab.Screen
          key={route.name}
          name={route.name}
          component={route.component}
        />
      ))}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: "absolute",
    left: 20,
    right: 20,
    elevation: 6,
    backgroundColor: "#fff",

    paddingTop: 10,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  iconWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  emojiWrapper: {
    height: 40,
    paddingTop: 4,
  },
  emojiIcon: {
    fontSize: 26,
    lineHeight: 30,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#2563eb",
    marginTop: 2,
  },
});
