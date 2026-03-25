import React from "react";
import { View, Text, StyleSheet, Dimensions } from "react-native";
import { BarChart } from "react-native-chart-kit";

const screenWidth = Dimensions.get("window").width;

const COLORS = {
  cardBg: "#fff",
  border: "rgba(0,122,204,0.25)",
  green: "#22C55E",
  red: "#EF4444",
  gray: "#94A3B8",
  navy: "#1f2937",
};

export default function WeeklyPerformanceCard({ data, width }) {
  const chartWidth = Math.min(screenWidth - 32, (width || screenWidth) - 32);

  const values = [
    Number(data?.correct) || 0,
    Number(data?.wrong) || 0,
    Number(data?.unanswered) || 0,
  ];

  const chartData = {
    labels: ["Correct", "Wrong", "Unanswered"],
    datasets: [
      {
        data: values,
        // per-bar colors (functions)
        colors: [
          (opacity = 1) => COLORS.green,
          (opacity = 1) => COLORS.red,
          (opacity = 1) => COLORS.gray,
        ],
      },
    ],
  };

  const attempted = values[0] + values[1];
  const total = attempted + values[2];
  const accuracy =
    Number.isFinite(Number(data?.accuracy))
      ? Number(data.accuracy)
      : attempted > 0
        ? Math.round((values[0] / attempted) * 100)
        : 0;

  return (
    <View style={[styles.card, { width }]}>
      {/* Header */}
      <View style={styles.monthHeader}>
        <Text style={styles.monthText}>{data?.weekLabel || "This Week"}</Text>
        <Text style={styles.subText}>Average Accuracy: {accuracy}%</Text>
      </View>

      {/* KPIs */}
      <View style={styles.kpiRow}>
        <KpiChip label="Correct" value={values[0]} color={COLORS.green} />
        <KpiChip label="Wrong" value={values[1]} color={COLORS.red} />
        <KpiChip label="Unanswered" value={values[2]} color={COLORS.gray} />
        <KpiChip label="Total Questions" value={data?.totalQuestions || total} strong />
      </View>

      {/* Chart */}
      <View style={styles.block}>
        <View style={styles.blockHeader}>
          <Text style={styles.blockHeaderText}>Weekly Performance</Text>
        </View>

        <BarChart
          data={chartData}
          width={chartWidth}
          height={250}
          fromZero
          withInnerLines
          showValuesOnTopOfBars
          withCustomBarColorFromData
          flatColor
          yAxisInterval={1}
          chartConfig={{
            backgroundGradientFrom: "#fff",
            backgroundGradientTo: "#fff",
            decimalPlaces: 0,
            barPercentage: 0.5,
            color: (opacity = 1) => `rgba(0,0,0,${opacity})`,   // axis/labels
            labelColor: () => COLORS.navy,
            propsForBackgroundLines: {
              strokeDasharray: "4",
              stroke: "#e5e7eb",
            },
            propsForLabels: { fontSize: 12 },
          }}
          style={{ marginVertical: 8, borderRadius: 12, alignSelf: "center" }}
        />

        {/* Legend */}
        <View style={styles.legendRow}>
          <LegendDot color={COLORS.green} label="Correct" />
          <LegendDot color={COLORS.red} label="Wrong" />
          <LegendDot color={COLORS.gray} label="Unanswered" />
        </View>
      </View>


    </View>
  );
}

const KpiChip = ({ label, value, strong, color }) => (
  <View style={styles.kpi}>
    <Text style={[styles.kpiValue, strong && { color: "#111827" }, color && { color }]}>{value}</Text>
    <Text style={styles.kpiLabel}>{label}</Text>
  </View>
);

const LegendDot = ({ color, label }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
    <View style={{ width: 10, height: 10, borderRadius: 10, backgroundColor: color }} />
    <Text style={{ fontSize: 12, color: "#111827" }}>{label}</Text>
  </View>
);

const Pill = ({ color, label, value }) => (
  <View style={[styles.pill, { shadowColor: color }]}>
    <View style={{ width: 18, height: 18, borderRadius: 18, backgroundColor: color }} />
    <View style={{ marginLeft: 8 }}>
      <Text style={{ fontSize: 16, fontFamily: 'Poppins-ExtraBold', color: "#111827" }}>{value}</Text>
      <Text style={{ fontSize: 12, color: "#6b7280" }}>{label}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 18,
    padding: 12,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
    alignSelf: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  monthHeader: {
    backgroundColor: "#F8FAFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  monthText: { fontSize: 16, fontFamily: 'Poppins-ExtraBold', color: "#111827" },
  subText: { fontSize: 12, color: "#6b7280", marginTop: 2 },

  kpiRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 8,
  },
  kpi: {
    width: "48%",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  kpiValue: { fontSize: 16, fontFamily: 'Poppins-ExtraBold', color: "#0f172a" },
  kpiLabel: { fontSize: 12, color: "#6b7280", marginTop: 2 },

  block: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingBottom: 8,
  },
  blockHeader: {
    backgroundColor: COLORS.green,
    paddingVertical: 10,
    margin: 8,
    borderRadius: 10,
    alignItems: "center",
  },
  blockHeaderText: { color: "#fff", fontFamily: 'Poppins-ExtraBold', fontSize: 16 },

  legendRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    paddingBottom: 10,
  },
  pillsRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 6,
    paddingBottom: 8,
    marginTop: 4,
  },
  pill: {
    flexDirection: "row",
    padding: 10,
    backgroundColor: "#fff",
    borderRadius: 10,
    elevation: 2,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    flex: 1,
  },
});
