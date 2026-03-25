import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";
import NumberStrip from "./NumberStrip";

export default function TestHeader({
  title,
  subtitle,
  questions,
  currentIndex,
  onJump,
  onOpenPopup,
  onBack,
  userAnswers,
  marked,
  visited,
  onFinish,
  viewAnswersMode,
  showResults,
}) {
  const insets = useSafeAreaInsets(); // ✅ Get safe area insets for status bar
  return (
    <>
      {/* Top Title Bar */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", flex: 1, paddingRight: 8 }}>
          <TouchableOpacity onPress={onBack} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>

          <View style={styles.titleBlock}>
            <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">{title}</Text>
            <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="tail">{subtitle}</Text>
          </View>
        </View>

        {viewAnswersMode ? null : (
          <TouchableOpacity
            onPress={() => onFinish(true)}
            style={[styles.finish]}
          >
            <Text style={[styles.finishbtn, { color: "#35095e" }]}>Finish</Text>
          </TouchableOpacity>
        )}

        {viewAnswersMode == true && (
          <TouchableOpacity
            onPress={() => showResults(true)}
            style={[styles.finish]}
          >
            <Text style={[styles.finishbtn, { color: "#35095e" }]}>Results</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Number Strip + Grid Button Row */}
      <View style={styles.bottomRow}>

        <NumberStrip
          questions={questions}
          currentIndex={currentIndex}
          onJump={onJump}
          userAnswers={userAnswers}
          marked={marked}
          visited={visited}
          viewAnswersMode={viewAnswersMode}
        />


        <TouchableOpacity onPress={onOpenPopup} style={styles.gridBtn}>
          <MaterialIcons name="grid-view" size={26} color="#fff" />
        </TouchableOpacity>

      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: "#693f86",
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  titleBlock: { marginLeft: 10, flex: 1 },
  title: { fontSize: 20, fontFamily: 'Poppins-ExtraBold', color: "#fff" },
  subtitle: { fontSize: 14, color: "#fff", opacity: 0.9 },
  iconBtn: { padding: 6 },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#693f86",
    paddingVertical: 6,
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  gridBtn: {
    width: "10%",
    justifyContent: "center",
    alignItems: "center",
  },
  finish: {
    backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6,
  },
  finishbtn: { fontSize: 16, fontFamily: 'Poppins-SemiBold', }
});
