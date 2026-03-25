import React from "react";
import { View, StyleSheet } from "react-native";
import TestSetupScreen from "../components/test/TestSetupScreen";
import { COLORS } from "../constants/theme";

export default function TestHomeScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <TestSetupScreen navigation={navigation} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
