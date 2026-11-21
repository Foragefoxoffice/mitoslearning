import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Icon from "react-native-vector-icons/Ionicons";

// Small "AI can make mistakes" notice — shown only in the Ask Mitos AI
// chat (not on translations, AI Dictionary, or the Home screen card).
const AiDisclaimer = ({ style }) => (
  <View style={[styles.row, style]}>
    <Icon name="information-circle" size={12} color="#B45309" />
    <Text style={styles.text}>AI can make mistakes. Please double-check important info.</Text>
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  text: { fontSize: 10.5, color: "#92400E", fontFamily: "Poppins-Medium" },
});

export default AiDisclaimer;
