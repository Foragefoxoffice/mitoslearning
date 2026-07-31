import React, { useMemo } from "react";
import { View, Text, StyleSheet, Dimensions } from "react-native";
import { LineChart } from "react-native-chart-kit";
import LinearGradient from "react-native-linear-gradient";
import Icon from "react-native-vector-icons/Ionicons";

const screenWidth = Dimensions.get("window").width;

const SUBJECT_COLORS = [
    "#8B5CF6", "#22C55E", "#3B82F6",
    "#F59E0B", "#EF4444", "#06B6D4",
    "#EC4899", "#10B981", "#6366F1"
];

export default function SubjectAccuracyCard({ weeks = [], cardStyle }) {

    const { labels, datasets, legend, avg } = useMemo(() => {

        /** ✅ Week labels */
        const labels = weeks.map(w => w.weekLabel);

        /** ✅ Gather all subjects across all weeks */
        const subjectSet = new Set();
        weeks.forEach(w => {
            Object.keys(w.subjects || {}).forEach(sub => subjectSet.add(sub));
        });

        const subjectList = Array.from(subjectSet);

        // 🔍 DEBUG LOG - Subject List
        console.log('📚 Subject-wise Accuracy Calculation:');
        console.log(`  Subjects found: [${subjectList.join(', ')}]`);
        console.log('---');

        /** ✅ Dataset for each subject (missing → 0) */
        const datasets = subjectList.map((subj, i) => {
            const data = weeks.map(w => w.subjects?.[subj]?.accuracy ?? 0);

            // 🔍 DEBUG LOG - Per Subject
            console.log(`Subject: ${subj}`);
            weeks.forEach((w, idx) => {
                const subjData = w.subjects?.[subj];
                if (subjData) {
                    console.log(`  ${w.weekLabel}:`);
                    console.log(`    Correct: ${subjData.correct}`);
                    console.log(`    Wrong: ${subjData.wrong}`);
                    console.log(`    Attempted: ${subjData.attempted}`);
                    console.log(`    Accuracy: ${subjData.accuracy}% = (${subjData.correct} / ${subjData.attempted}) × 100`);
                } else {
                    console.log(`  ${w.weekLabel}: No data (0%)`);
                }
            });
            console.log('---');

            return {
                data,
                color: () => SUBJECT_COLORS[i % SUBJECT_COLORS.length],
                strokeWidth: 3,
            };
        });

        /** ✅ Custom legend */
        const legend = subjectList;

        /** ✅ Overall average */
        const raw = weeks.map(w => w.accuracy).filter(n => Number.isFinite(n));
        const sum = raw.reduce((a, b) => a + b, 0);
        const avg = raw.length
            ? Math.round((sum / raw.length) * 10) / 10
            : 0;

        // 🔍 DEBUG LOG - Overall Average
        console.log('📊 Subject-wise Overall Average:');
        console.log(`  Weekly Accuracies: [${raw.join(', ')}]`);
        console.log(`  Sum: ${sum}`);
        console.log(`  Count: ${raw.length}`);
        console.log(`  Average: ${avg}% = (${sum} / ${raw.length})`);

        return { labels, datasets, legend, avg };
    }, [weeks]);

    return (
        <View style={[styles.card, cardStyle]}>
            {/* Header with Gradient */}
            <View style={styles.header}>
                <LinearGradient
                    colors={['#5041BC', '#6D28D9']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={StyleSheet.absoluteFill}
                />
                <View style={styles.headerContent}>
                    <View style={styles.titleRow}>
                        <Icon name="stats-chart" size={20} color="#fff" />
                        <Text style={styles.title}>Subject-wise Accuracy Comparison</Text>
                    </View>
                    <View style={styles.avgBadge}>
                        <Text style={styles.avgLabel}>Avg</Text>
                        <Text style={styles.avgValue}>{avg}%</Text>
                    </View>
                </View>
            </View>

            {/* ✅ CHART */}
            <View style={styles.chartContainer}>
                {datasets.length > 0 ? (
                    <LineChart
                        data={{
                            labels: labels.length > 0 ? labels : ["No Data"],
                            datasets: datasets.length > 0 ? datasets : [{ data: [0], color: () => 'transparent' }],
                            legend: []
                        }}
                        width={screenWidth - 32}
                        height={300}
                        fromZero
                        yAxisSuffix="%"
                        segments={4}
                        bezier
                        withShadow={false}
                        withInnerLines={true}
                        withOuterLines={false}
                        chartConfig={{
                            backgroundGradientFrom: "#ffffff",
                            backgroundGradientTo: "#ffffff",
                            decimalPlaces: 0,
                            color: () => "#000",
                            labelColor: (opacity = 1) => `rgba(55,65,81,${opacity})`,
                            propsForDots: {
                                r: "5",
                                strokeWidth: 2,
                                stroke: "#fff",
                            },
                            propsForBackgroundLines: {
                                strokeDasharray: "4",
                                stroke: "#e5e7eb",
                            },
                            propsForLabels: {
                                fontSize: 11,
                                fontFamily: 'Poppins-SemiBold',
                            },
                        }}
                        style={{
                            borderRadius: 16,
                        }}
                    />
                ) : (
                    <View style={{ height: 200, justifyContent: 'center', alignItems: 'center' }}>
                        <Text style={{ color: '#6B7280', fontSize: 14 }}>No subject data available for this period</Text>
                    </View>
                )}
            </View>

            {/* ✅ CLEAN CUSTOM LEGEND */}
            <View style={styles.legendBox}>
                <View style={styles.legendHeader}>
                    <Icon name="list" size={16} color="#374151" />
                    <Text style={styles.legendTitle}>Subjects</Text>
                </View>

                <View style={styles.legendWrap}>
                    {legend.map((name, i) => (
                        <View key={name} style={styles.legendItem}>
                            <View
                                style={[
                                    styles.legendDot,
                                    { backgroundColor: SUBJECT_COLORS[i % SUBJECT_COLORS.length] }
                                ]}
                            />
                            <Text style={styles.legendText}>{name}</Text>
                        </View>
                    ))}
                </View>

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
        marginBottom: 20,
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
        flex: 1,
    },

    title: {
        color: "#fff",
        fontFamily: 'Poppins-ExtraBold',
        fontSize: 14,
        flex: 1,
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
    },

    legendBox: {
        marginHorizontal: 14,
        marginTop: 12,
        marginBottom: 8,
        borderRadius: 12,
        backgroundColor: "#F9FAFB",
        borderWidth: 1,
        borderColor: "#E5E7EB",
        padding: 14,
    },

    legendHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: 10,
    },

    legendTitle: {
        fontFamily: 'Poppins-ExtraBold',
        color: "#111827",
        fontSize: 14,
    },

    legendWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
    },

    legendItem: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#E5E7EB",
    },

    legendDot: {
        width: 10,
        height: 10,
        borderRadius: 10,
        marginRight: 6,
    },

    legendText: {
        color: "#374151",
        fontSize: 12,
        fontFamily: 'Poppins-SemiBold',
    },
});
