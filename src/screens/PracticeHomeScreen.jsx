import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import PracticeSubjectsPage from "./practice/PracticeSubjectsPage";
import PracticeChaptersPage from "./practice/PracticeChaptersPage";

const Stack = createNativeStackNavigator();

export default function PracticeHomeScreen() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="PracticeSubjects" component={PracticeSubjectsPage} />
      <Stack.Screen name="PracticeChapters" component={PracticeChaptersPage} />
    </Stack.Navigator>
  );
}
