import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import PracticeSubjects from "../../components/Practice/PracticeSubjects";
import PracticeChapters from "../../components/Practice/PracticeChapters";

const Stack = createStackNavigator();

export default function PracticeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="PracticeSubjects" component={PracticeSubjects} />
      <Stack.Screen name="PracticeChapters" component={PracticeChapters} />
    </Stack.Navigator>
  );
}
