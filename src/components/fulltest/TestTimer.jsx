import React from "react";
import { View, Text, StyleSheet } from "react-native";

export default function TestTimer({ totalTime, timeLeft, formatTime }) {
  const progress = totalTime > 0 ? (timeLeft / totalTime) * 100 : 0;
  return (
    <View style={styles.container}>
      <Text style={styles.timer}>⏱ {formatTime(timeLeft)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
  },
  timer: {
    color: "#EF4444",
    fontFamily: 'Poppins-Bold',
    marginBottom: 6,
    fontSize: 16,
  },
  progressBar: {
    height: 6,
    backgroundColor: "#E5E7EB",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    backgroundColor: "#2563EB",
  },
});
