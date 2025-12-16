import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import TestSetupScreen from "../../components/test/TestSetupScreen";

const Stack = createStackNavigator();

export default function TestScreen() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="TestSetup" component={TestSetupScreen} />
    </Stack.Navigator>
  );
}
