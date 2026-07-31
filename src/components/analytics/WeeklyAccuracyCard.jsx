import React, { useMemo } from "react";
import { View, Text, StyleSheet, Dimensions } from "react-native";
import { LineChart } from "react-native-chart-kit";
import LinearGradient from "react-native-linear-gradient";
import Icon from "react-native-vector-icons/Ionicons";

const screenWidth = Dimensions.get("window").width;

export default function WeeklyAccuracyCard({ monthLabel, weeks = [], cardStyle }) {

  const labels = weeks.map((w) => w.weekLabel);
  const values = weeks.map((w) => w.accuracy);

  /** ✅ Average calculation */
  const avg = useMemo(() => {
    const v = values.filter((n) => Number.isFinite(n));
    const sum = v.reduce((a, b) => a + b, 0);
    const average = v.length ? Math.round((sum / v.length) * 10) / 10 : 0;

    // 🔍 DEBUG LOG
    console.log('📊 Weekly Accuracy Average Calculation:');
    console.log(`  Values: [${v.join(', ')}]`);
    console.log(`  Sum: ${sum}`);
    console.log(`  Count: ${v.length}`);
    console.log(`  Average: ${average}% = (${sum} / ${v.length})`);

    return average;
  }, [weeks]);

  return (
    <View style={[styles.card, cardStyle]}>

      {/* Header with Gradient */}
      <View style={styles.header}>
        <LinearGradient
          colors={['#BC41AA', '#9333EA']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.headerContent}>
          <View style={styles.titleRow}>
            <Icon name="trending-up" size={20} color="#fff" />
            <Text style={styles.title}>Weekly Accuracy Trend</Text>
          </View>
          <View style={styles.avgBadge}>
            <Text style={styles.avgLabel}>Avg</Text>
            <Text style={styles.avgValue}>{avg}%</Text>
          </View>
        </View>
      </View>

      {/* Chart Container */}
      <View style={styles.chartContainer}>
        <LineChart
          data={{
            labels: labels,
            datasets: [{ data: values.length > 0 ? values : [0] }],
          }}
          width={screenWidth - 40}
          height={250}
          fromZero
          yAxisSuffix="%"
          segments={4}   // 0 / 25 / 50 / 75 / 100
          withDots={true}
          bezier

          chartConfig={{
            backgroundGradientFrom: "#ffffff",
            backgroundGradientTo: "#ffffff",
            decimalPlaces: 0,
            color: (opacity = 1) => `rgba(188, 65, 170, ${opacity})`,
            labelColor: (opacity = 1) => `rgba(55, 65, 81, ${opacity})`,
            propsForBackgroundLines: {
              strokeDasharray: "4",
              stroke: "#e5e7eb",
            },
            propsForLabels: {
              fontSize: 10,
              fontFamily: 'Poppins-SemiBold',
            },
            propsForVerticalLabels: {
              rotation: 45,
              fontSize: 9,
              fontFamily: 'Poppins-SemiBold',
            },
          }}

          renderDotContent={({ x, y, index }) => {
            return (
              <View
                key={index}
                style={{
                  position: "absolute",
                  top: y - 6,
                  left: x - 6,
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: "#BC41AA",
                  borderWidth: 3,
                  borderColor: "#fff",
                  shadowColor: "#BC41AA",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.3,
                  shadowRadius: 3,
                  elevation: 3,
                }}
              />
            );
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    marginBottom: 16,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    color: "#fff",
    fontFamily: 'Poppins-ExtraBold',
    fontSize: 16,
  },
  avgBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  avgLabel: {
    color: "#fff",
    fontSize: 11,
    fontFamily: 'Poppins-SemiBold',
    opacity: 0.9,
  },
  avgValue: {
    color: "#fff",
    fontSize: 14,
    fontFamily: 'Poppins-ExtraBold',
  },
  chartContainer: {
    paddingTop: 10,
    paddingBottom: 8,
  },
});
