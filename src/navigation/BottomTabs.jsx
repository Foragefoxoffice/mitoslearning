// src/navigation/BottomTabs.js
import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import Icon from "react-native-vector-icons/Ionicons";
import { View, StyleSheet } from "react-native";

import HomeScreen from "../screens/HomeScreen";
import UserAnalyticsScreen from "../screens/UserAnalyticsScreen";
import LeaderboardScreen from "../screens/LeaderboardScreen";
import UserSettingsScreen from "../screens/UserSettingsScreen";
import FavoriteQuestionsScreen from "../screens/FavoriteQuestionsScreen";
import FreeMaterialsSubjectScreen from "../screens/FreeMaterialsSubjectScreen";
const Tab = createBottomTabNavigator();

// ✅ CLEAN ROUTE LIST (CLEAR, CONSISTENT)
const TAB_ROUTES = [
  { name: "Home", icon: "home", component: HomeScreen },
  { name: "Materials", icon: "book", component: FreeMaterialsSubjectScreen },
  { name: "Analytics", icon: "bar-chart", component: UserAnalyticsScreen },
  { name: "Leaderboard", icon: "trophy", component: LeaderboardScreen },
  { name: "FavoriteQuestions", icon: "heart", component: FavoriteQuestionsScreen },
];

export default function BottomTabs() {
  return (
    <Tab.Navigator
      detachInactiveScreens={false}
      screenOptions={({ route }) => {
        const config = TAB_ROUTES.find((r) => r.name === route.name);

        return {
          headerShown: false,
          tabBarShowLabel: false,
          tabBarStyle: styles.tabBar,
          tabBarIcon: ({ focused }) => {
            const icon = config?.icon || "ellipse";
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
    bottom: 0,
    left: 20,
    right: 20,
    elevation: 6,
    backgroundColor: "#fff",
    borderRadius: 30,
    height: 65,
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
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#2563eb",
    marginTop: 2,
  },
});
