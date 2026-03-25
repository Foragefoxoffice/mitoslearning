import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StudyProvider } from "../contexts/StudyContext";

import StudySubjectsPage from "./study/StudySubjectsPage";
import StudyChaptersPage from "./study/StudyChaptersPage";
import StudyTopicsPage from "./study/StudyTopicsPage";

const Stack = createNativeStackNavigator();

function StudyStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="StudySubjects" component={StudySubjectsPage} />
      <Stack.Screen name="StudyChapters" component={StudyChaptersPage} />
      <Stack.Screen name="StudyTopics" component={StudyTopicsPage} />
    </Stack.Navigator>
  );
}

export default function StudyHomeScreen() {
  return (
    <StudyProvider>
      <StudyStack />
    </StudyProvider>
  );
}
