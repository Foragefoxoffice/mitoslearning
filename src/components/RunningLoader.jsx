import React from "react";
import { View, Image, StyleSheet } from "react-native";
import { MaterialIndicator } from "react-native-indicators";

export default function BrainLoader() {
  return (
    <View style={styles.container}>
    <View style={styles.wrapper}>
      {/* Loader */}
      <View style={styles.loaderBox}>
        <MaterialIndicator size={70}  color="#6c5ce7" />
      </View>

      {/* Center icon */}
      <Image
        source={require("../assets/image/logo.png")}
        style={styles.icon}
      />
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  wrapper: {
    width: 60,
    height: 60,
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },


  loaderBox: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
  },

  icon: {
    width: 50,
    height: 50,
    position: "absolute",
  },
});
