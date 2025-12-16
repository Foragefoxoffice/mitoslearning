import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import StudySubjectsScreen from "../../components/study/StudySubjectsScreen";
import StudyChaptersScreen from "../../components/study/StudyChaptersScreen";
import StudyTopicsScreen from "../../components/study/StudyTopicsScreen";

const Stack = createStackNavigator();

export default function MeterialStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="StudySubjects" component={StudySubjectsScreen} />
      <Stack.Screen name="StudyChapters" component={StudyChaptersScreen} />
      <Stack.Screen name="StudyTopics" component={StudyTopicsScreen} /> 
    </Stack.Navigator>
  );
}
