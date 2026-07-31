import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  ScrollView,
  TouchableOpacity,
  Modal,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Swiper from "react-native-swiper";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import Icon from "react-native-vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fetchResultByUser } from "../utils/api";
import WeeklyPerformanceCard from "../components/analytics/WeeklyPerformanceCard";
import WeeklyAccuracyCard from "../components/analytics/WeeklyAccuracyCard";
import SubjectAccuracyCard from "../components/analytics/SubjectAccuracyCard";
import SubjectTabsRN from "../components/analytics/SubjectTabsRN";
import RunningLoader from "../components/RunningLoader";
import ImprovementPlanPopup from "../components/ImprovementPlanPopup";
import AnalyticsPlanPopup from "../components/AnalyticsPlanPopup";

import { COLORS, FONTS, SPACING, LAYOUT, SHADOWS } from "../constants/theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Chart specific colors
const CHART_COLORS = {
  indigo: "#35095e",
  blue: COLORS.primary,
  amber: COLORS.warning,
  green: COLORS.success,
  purple: "#8B5CF6",
};

export default function UserAnalyticsScreen() {
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState([]);
  const [weekly, setWeekly] = useState([]);
  const [monthly, setMonthly] = useState(null);
  const [subjectWeekly, setSubjectWeekly] = useState(null);
  const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

  // Month selector state
  const [availableMonths, setAvailableMonths] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showImprovementPopup, setShowImprovementPopup] = useState(false);

  const carouselRef = useRef(null);
  const navigation = useNavigation();

  // Check if improvement popup should be shown (first time only)
  useEffect(() => {
    const checkPopupStatus = async () => {
      try {
        const hasSeenPopup = await AsyncStorage.getItem('analyticsPlanPopupSeen');
        if (!hasSeenPopup && results.length > 0) {
          // Show popup after a short delay to let the screen render
          setTimeout(() => {
            setShowImprovementPopup(true);
          }, 500);
        }
      } catch (error) {
        console.error('Error checking popup status:', error);
      }
    };
    checkPopupStatus();
  }, [results]);

  const handleCloseImprovementPopup = async () => {
    try {
      await AsyncStorage.setItem('analyticsPlanPopupSeen', 'true');
      setShowImprovementPopup(false);
    } catch (error) {
      console.error('Error saving popup status:', error);
      setShowImprovementPopup(false);
    }
  };

  // ✅ Refresh data when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;

      const loadData = async () => {
        try {
          const uid = await AsyncStorage.getItem("userId");
          if (!uid) {
            if (isActive) setLoading(false);
            return;
          }
          const resp = await fetchResultByUser(parseInt(uid, 10));
          const data = resp?.data || resp || [];
          if (isActive) setResults(Array.isArray(data) ? data : []);
        } catch (e) {
          if (isActive) setResults([]);
        } finally {
          if (isActive) setLoading(false);
        }
      };

      loadData();

      return () => {
        isActive = false;
      };
    }, [])
  );

  // Helpers
  const safeParse = (str) => {
    try {
      return str ? JSON.parse(str) : {};
    } catch {
      return {};
    }
  };

  const normalizeToNEET = (raw = '') => {
    const s = String(raw).toLowerCase();
    if (s.includes('phys')) return 'Physics';
    if (s.includes('chem')) return 'Chemistry';
    if (s.includes('bio') || s.includes('bot') || s.includes('zoo')) return 'Biology';
    return null;
  };

  const formatSeconds = (s) => {
    if (!s || s < 60) return '< 1m';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    if (m >= 60) {
      const h = Math.floor(m / 60);
      const mins = m % 60;
      return mins > 0 ? `${h}h ${mins}m` : `${h}h`;
    }
    return sec > 0 ? `${m}m ${sec}s` : `${m}m`;
  };

  // Extract available months from results
  const extractAvailableMonths = (list) => {
    const monthsMap = new Map();
    list.forEach((t) => {
      if (!t.createdAt) return;
      const dt = new Date(t.createdAt);
      const monthKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const monthLabel = dt.toLocaleString("en", { month: "long", year: "numeric" });

      if (!monthsMap.has(monthKey)) {
        monthsMap.set(monthKey, {
          key: monthKey,
          label: monthLabel,
          date: new Date(dt.getFullYear(), dt.getMonth(), 1),
        });
      }
    });

    // Sort by date (most recent first)
    return Array.from(monthsMap.values()).sort((a, b) => b.date - a.date);
  };

  // Filter results by selected month
  const filterResultsByMonth = (list, monthKey) => {
    if (!monthKey) return list;

    return list.filter((t) => {
      if (!t.createdAt) return false;
      const dt = new Date(t.createdAt);
      const itemMonthKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      return itemMonthKey === monthKey;
    });
  };

  // Set available months and select current month when results change
  useEffect(() => {
    if (!results.length) {
      setAvailableMonths([]);
      setSelectedMonth(null);
      return;
    }

    const months = extractAvailableMonths(results);
    setAvailableMonths(months);

    // Set current month as default (most recent month)
    if (months.length > 0 && !selectedMonth) {
      setSelectedMonth(months[0].key);
    }
  }, [results]);

  // GROUPING — weeks inside each month (1-7, 8-14, 15-21, 22-28, 29-end)
  // ✅ NOW GENERATES ALL WEEKS EVEN IF NO DATA
  const groupByWeek = (list, monthKey) => {
    const weeks = new Map();
    const startDayFor = (d) => (d <= 7 ? 1 : d <= 14 ? 8 : d <= 21 ? 15 : d <= 28 ? 22 : 29);

    // ✅ Generate weeks for the selected month (only up to current week)
    if (monthKey) {
      const [year, month] = monthKey.split('-').map(Number);
      const monthDate = new Date(year, month - 1, 1);
      const monthShort = monthDate.toLocaleString("en", { month: "short" });
      const lastDay = new Date(year, month, 0).getDate();

      // Get current date info
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      const currentDay = now.getDate();

      // Determine if this is the current month
      const isCurrentMonth = year === currentYear && month === currentMonth;

      // Create week buckets for this month
      const weekStarts = [1, 8, 15, 22];
      if (lastDay > 28) weekStarts.push(29);

      weekStarts.forEach(startDay => {
        // Skip future weeks in the current month
        if (isCurrentMonth && startDay > currentDay) {
          return;
        }

        const endDay =
          startDay === 1 ? 7 :
            startDay === 8 ? 14 :
              startDay === 15 ? 21 :
                startDay === 22 ? 28 : lastDay;

        const label = `${monthShort} ${startDay}-${endDay}`;
        weeks.set(label, {
          weekLabel: label,
          totalQuestions: 0,
          correct: 0,
          wrong: 0,
          unanswered: 0,
          accuracy: 0,
        });
      });
    }

    // Fill in actual data
    list.forEach((t) => {
      if (!t.createdAt) return;
      const dt = new Date(t.createdAt);
      const startDay = startDayFor(dt.getDate());
      const endDay =
        startDay === 1 ? 7 : startDay === 8 ? 14 : startDay === 15 ? 21 : startDay === 22 ? 28 : new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();

      const monthShort = dt.toLocaleString("en", { month: "short" });
      const label = `${monthShort} ${startDay}-${endDay}`;

      if (!weeks.has(label)) {
        weeks.set(label, {
          weekLabel: label,
          totalQuestions: 0,
          correct: 0,
          wrong: 0,
          unanswered: 0,
          accuracy: 0,
        });
      }

      const bucket = weeks.get(label);
      const answered = Number(t.answered ?? (t.correct ?? 0) + (t.wrong ?? 0));
      const totalQ = Number(t.totalQuestions ?? answered + (t.unanswered ?? 0));
      bucket.totalQuestions += totalQ;
      bucket.correct += Number(t.correct ?? 0);
      bucket.wrong += Number(t.wrong ?? 0);
      bucket.unanswered += Number(t.unanswered ?? Math.max(totalQ - answered, 0));
      // ✅ FIX: Calculate accuracy as (correct / totalAnswered) × 100
      const totalAnswered = bucket.correct + bucket.wrong;
      bucket.accuracy = totalAnswered > 0 ? Math.round((bucket.correct / totalAnswered) * 100) : 0;

      // 🔍 DEBUG LOG
      console.log(`Week: ${label}`);
      console.log(`  Total Questions: ${bucket.totalQuestions}`);
      console.log(`  Correct: ${bucket.correct}`);
      console.log(`  Wrong: ${bucket.wrong}`);
      console.log(`  Total Answered: ${totalAnswered}`);
      console.log(`  Accuracy: ${bucket.accuracy}% = (${bucket.correct} / ${totalAnswered}) × 100`);
      console.log('---');
    });

    // sort by chronological order using first number
    return Array.from(weeks.values()).sort((a, b) => {
      const an = parseInt(a.weekLabel.split(" ")[1], 10);
      const bn = parseInt(b.weekLabel.split(" ")[1], 10);
      return an - bn;
    });
  };

  const buildMonthly = (list, monthKey) => {
    const map = new Map();
    list.forEach((t) => {
      if (!t.createdAt) return;
      const dt = new Date(t.createdAt);
      const mKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const monthLabel = dt.toLocaleString("en", { month: "long", year: "numeric" });

      if (!map.has(mKey)) {
        map.set(mKey, {
          label: monthLabel,
          weeks: [],
        });
      }
    });

    // weeks per month
    const weeksAll = groupByWeek(list, monthKey);
    // attach weeks that belong to the selected month labels
    const byMonthKey = {};
    weeksAll.forEach((w) => {
      // infer year-month from label by finding any test that belonged to it
      // simpler: push all, charts are per selected month anyway
    });

    // just return the latest month data with all weeks
    // pick most recent month appearing in results
    const months = Array.from(map.keys()).sort((a, b) => new Date(b) - new Date(a));
    const latestKey = months[0] || null;
    return latestKey
      ? {
        key: latestKey,
        label: map.get(latestKey).label,
        weeks: weeksAll, // show current month’s computed weeks (simple + effective)
      }
      : null;
  };

  const buildSubjectWeekly = (list, monthKey) => {
    // per week, per subject accuracy%
    const weeks = groupByWeek(list, monthKey).map((w) => ({ ...w, subjects: {} }));
    const weekIndexByLabel = new Map(weeks.map((w, i) => [w.weekLabel, i]));

    list.forEach((t) => {
      if (!t.createdAt) return;
      const dt = new Date(t.createdAt);
      const monthShort = dt.toLocaleString("en", { month: "short" });
      const d = dt.getDate();
      const startDay = d <= 7 ? 1 : d <= 14 ? 8 : d <= 21 ? 15 : d <= 28 ? 22 : 29;
      const endDay =
        startDay === 1 ? 7 : startDay === 8 ? 14 : startDay === 15 ? 21 : startDay === 22 ? 28 : new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
      const label = `${monthShort} ${startDay}-${endDay}`;

      const wIdx = weekIndexByLabel.get(label);
      if (wIdx == null) return;

      const bySubject = safeParse(t.resultsBySubject);
      Object.values(bySubject || {}).forEach((s) => {
        const sub = s.subjectName || s.name || "Unknown";
        const correct = Number(s.correct ?? 0);
        const wrong = Number(s.wrong ?? 0);
        const attempted = correct + wrong;
        const acc = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

        if (!weeks[wIdx].subjects[sub]) {
          weeks[wIdx].subjects[sub] = { correct: 0, wrong: 0, attempted: 0, accuracy: 0 };
        }
        weeks[wIdx].subjects[sub].correct += correct;
        weeks[wIdx].subjects[sub].wrong += wrong;
        weeks[wIdx].subjects[sub].attempted += attempted;
        weeks[wIdx].subjects[sub].accuracy =
          weeks[wIdx].subjects[sub].attempted > 0
            ? Math.round((weeks[wIdx].subjects[sub].correct / weeks[wIdx].subjects[sub].attempted) * 100)
            : 0;
      });
    });

    return weeks;
  };

  // compute groups when results or selected month changes
  useEffect(() => {
    if (!results.length || !selectedMonth) {
      setWeekly([]);
      setMonthly(null);
      setSubjectWeekly(null);
      return;
    }

    // Filter results by selected month
    const filteredResults = filterResultsByMonth(results, selectedMonth);

    const w = groupByWeek(filteredResults, selectedMonth);
    const m = buildMonthly(filteredResults, selectedMonth);
    const sw = buildSubjectWeekly(filteredResults, selectedMonth);
    setWeekly(w);
    setMonthly(m);
    setSubjectWeekly(sw);
  }, [results, selectedMonth]);

  const subjectTimingData = useMemo(() => {
    const filtered = filterResultsByMonth(results, selectedMonth);
    const totals = { Physics: 0, Chemistry: 0, Biology: 0 };

    filtered.forEach((r) => {
      const rbs = safeParse(r.resultsBySubject);
      Object.values(rbs).forEach((entry) => {
        const key = normalizeToNEET(entry?.subjectName);
        if (key && entry?.timeSpent) totals[key] += Number(entry.timeSpent);
      });
    });

    const total = totals.Physics + totals.Chemistry + totals.Biology;
    if (total === 0) return null;

    return {
      total,
      subjects: [
        { name: 'Physics',   seconds: totals.Physics,   color: CHART_COLORS.blue,  pct: Math.round((totals.Physics   / total) * 100) },
        { name: 'Chemistry', seconds: totals.Chemistry, color: CHART_COLORS.amber, pct: Math.round((totals.Chemistry / total) * 100) },
        { name: 'Biology',   seconds: totals.Biology,   color: CHART_COLORS.green, pct: Math.round((totals.Biology   / total) * 100) },
      ],
    };
  }, [results, selectedMonth]);

  if (loading) {
    return (
      <RunningLoader />
    );
  }

  // Dummy data for empty state
  const renderEmptyState = () => {
    const dummyWeekly = [
      { weekLabel: "Week 1", totalQuestions: 45, correct: 35, wrong: 10, accuracy: 78 },
      { weekLabel: "Week 2", totalQuestions: 60, correct: 50, wrong: 10, accuracy: 83 },
    ];
    const dummySubjectWeekly = [
      {
        weekLabel: "Week 1",
        subjects: {
          Physics: { accuracy: 75, attempted: 20 },
          Chemistry: { accuracy: 80, attempted: 20 },
          Biology: { accuracy: 85, attempted: 20 },
        },
      },
    ];

    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        <ScrollView scrollEnabled={false} style={{ opacity: 0.3 }}>
          {/* Header */}
          <View style={{ padding: SPACING.md, paddingTop: SPACING.sm, textAlign: "center" }}>
            <Text style={{ fontSize: FONTS.sizes.xl, fontFamily: 'Poppins-Bold', color: COLORS.primary, textAlign: "center", marginBottom: 4 }}>
              Mark Booster
            </Text>
            <Text style={{ color: COLORS.text.secondary, textAlign: 'center' }}>Your Personalized Improvement Plan</Text>
          </View>

          {/* Dummy Month Selector */}
          <View style={styles.monthSelectorContainer}>
            <View style={styles.monthSelector}>
              <View style={styles.monthSelectorContent}>
                <Icon name="calendar" size={20} color={COLORS.primary} />
                <Text style={styles.monthSelectorText}>September 2024</Text>
              </View>
              <Icon name="chevron-down" size={20} color={COLORS.primary} />
            </View>
          </View>

          {/* Dummy Weekly Analysis */}
          <View style={{ height: 620, marginBottom: 20 }}>
            <View style={{ flex: 1, alignItems: "center" }}>
              <WeeklyPerformanceCard data={dummyWeekly[1]} width={SCREEN_WIDTH - 32} />
            </View>
          </View>

          {/* Dummy Subject Analysis */}
          <View style={{ paddingHorizontal: SPACING.md }}>
            <SubjectAccuracyCard weeks={dummySubjectWeekly} cardStyle={{ marginBottom: 20 }} />
          </View>

        </ScrollView>

        {/* Locked Overlay */}
        <View style={[StyleSheet.absoluteFill, styles.blurOverlay]}>
          <View style={styles.blurContent}>
            <Icon name="lock-closed" size={40} color="#fff" />
            <Text style={styles.blurTitle}>Analytics Locked</Text>
            <Text style={styles.blurText}>Take at least one test to unlock your detailed performance analytics.</Text>
            <TouchableOpacity
              style={styles.takeTestBtn}
              onPress={() => navigation.navigate("Home", { tab: "test" })}
            >
              <Text style={styles.takeTestBtnText}>Take Test Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  if (!results.length) {
    return renderEmptyState();
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Header */}
      <View style={{ padding: SPACING.md, paddingTop: SPACING.sm, textAlign: "center" }}>
        <Text style={{ fontSize: FONTS.sizes.xl, fontFamily: 'Poppins-Bold', color: COLORS.primary, textAlign: "center", marginBottom: 4 }}>
          Mark Booster
        </Text>
        <Text style={{ color: COLORS.text.secondary, textAlign: 'center' }}>Your Personalized Improvement Plan</Text>
      </View>



      {/* Month Selector */}
      {availableMonths.length > 0 && (
        <View style={styles.monthSelectorContainer}>
          <TouchableOpacity
            style={styles.monthSelector}
            onPress={() => setShowMonthPicker(true)}
          >
            <View style={styles.monthSelectorContent}>
              <Icon name="calendar" size={20} color={COLORS.primary} />
              <Text style={styles.monthSelectorText}>
                {availableMonths.find(m => m.key === selectedMonth)?.label || "Select Month"}
              </Text>
            </View>
            <Icon name="chevron-down" size={20} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      )}

      {/* Month Picker Modal */}
      <Modal
        visible={showMonthPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMonthPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowMonthPicker(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Month</Text>
              <TouchableOpacity onPress={() => setShowMonthPicker(false)}>
                <Icon name="close-circle" size={28} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.monthList}>
              {availableMonths.map((month) => (
                <TouchableOpacity
                  key={month.key}
                  style={[
                    styles.monthItem,
                    selectedMonth === month.key && styles.monthItemSelected,
                  ]}
                  onPress={() => {
                    setSelectedMonth(month.key);
                    setShowMonthPicker(false);
                  }}
                >
                  <Icon
                    name={selectedMonth === month.key ? "checkmark-circle" : "calendar-outline"}
                    size={24}
                    color={selectedMonth === month.key ? COLORS.primary : COLORS.text.secondary}
                  />
                  <Text
                    style={[
                      styles.monthItemText,
                      selectedMonth === month.key && styles.monthItemTextSelected,
                    ]}
                  >
                    {month.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Wrong Answer Analysis (Chapter & Type) */}
      <View style={{ paddingHorizontal: SPACING.md, paddingBottom: 28 }}>
        <SubjectTabsRN results={results} selectedMonth={selectedMonth} />
      </View>

      <View style={{ paddingHorizontal: SPACING.md, paddingBottom: 22 }}>
        <Text style={{ fontSize: FONTS.sizes.xl, fontFamily: 'Poppins-Bold', color: COLORS.primary, textAlign: "center", marginBottom: 4 }}>Monthly and Weekly Analytics</Text>
        <Text style={{ color: COLORS.text.secondary, textAlign: 'center' }}>Get deep insights on your Preparation</Text>
      </View>

      {/* Weekly Analysis Carousel */}
      <View style={{ height: 620, marginBottom: 20 }}>
        <Swiper
          loop={false}
          index={0}
          showsPagination={true}
          paginationStyle={{ bottom: 10 }}
          dotColor="#C8D6E5"
          activeDotColor={COLORS.primary}
        >
          {[...weekly].reverse().map((item, index) => (
            <View key={index} style={{ flex: 1, alignItems: "center" }}>
              <WeeklyPerformanceCard data={item} width={SCREEN_WIDTH - 32} />
            </View>
          ))}
        </Swiper>
      </View>



      {/* Weekly Accuracy Trend */}
      {monthly && (
        <View style={{ paddingHorizontal: SPACING.md, paddingTop: SPACING.sm }}>
          <WeeklyAccuracyCard
            monthLabel={monthly.label}
            weeks={weekly}
            cardStyle={{ marginBottom: SPACING.md }}
          />
        </View>
      )}

      {/* Subject-wise Accuracy Comparison */}
      {subjectWeekly && (
        <View style={{ paddingHorizontal: SPACING.md }}>
          <SubjectAccuracyCard
            weeks={subjectWeekly}
            cardStyle={{ marginBottom: 20 }}
          />
        </View>
      )}

      {/* Subject Time Distribution */}
      {subjectTimingData && (
        <View style={{ paddingHorizontal: SPACING.md, marginBottom: 20 }}>
          <View style={styles.timingCard}>
            <View style={styles.timingCardHeader}>
              <Icon name="time-outline" size={20} color={COLORS.primary} />
              <Text style={styles.timingCardTitle}>Time Distribution</Text>
            </View>
            <Text style={styles.timingCardSub}>How you spend your test time this month</Text>

            {subjectTimingData.subjects.map(({ name, seconds, color, pct }) => (
              <View key={name} style={styles.timingRow}>
                <View style={styles.timingRowTop}>
                  <View style={[styles.timingDot, { backgroundColor: color }]} />
                  <Text style={styles.timingSubjectName}>{name}</Text>
                  <Text style={[styles.timingPct, { color }]}>{pct}%</Text>
                  <Text style={styles.timingDuration}>{formatSeconds(seconds)}</Text>
                </View>
                <View style={styles.timingBarBg}>
                  <View style={[styles.timingBarFill, { width: `${pct}%`, backgroundColor: color }]} />
                </View>
              </View>
            ))}

            <Text style={styles.timingTotal}>
              Total: {formatSeconds(subjectTimingData.total)}
            </Text>
          </View>
        </View>
      )}

      <View style={{ height: 65 + insets.bottom }} />

      {/* Analytics Plan Popup - Shows only on first visit to unlocked analytics */}
      <AnalyticsPlanPopup
        visible={showImprovementPopup}
        onClose={handleCloseImprovementPopup}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  btn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: LAYOUT.borderRadius.pill,
  },
  btnText: { color: COLORS.text.light, fontFamily: 'Poppins-Bold' },

  // Month Selector Styles
  monthSelectorContainer: {
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  monthSelector: {
    backgroundColor: COLORS.surface,
    borderRadius: LAYOUT.borderRadius.md,
    padding: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...SHADOWS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  monthSelectorContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  monthSelectorText: {
    fontSize: FONTS.sizes.md,
    fontFamily: 'Poppins-Bold',
    color: COLORS.primary,
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: SPACING.lg,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: LAYOUT.borderRadius.lg,
    width: "100%",
    maxWidth: 400,
    maxHeight: "70%",
    ...SHADOWS.md,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: FONTS.sizes.xl,
    fontFamily: 'Poppins-Bold',
    color: COLORS.primary,
  },
  monthList: {
    maxHeight: 400,
  },
  monthItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: SPACING.md,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.background,
  },
  monthItemSelected: {
    backgroundColor: "#EEF2FF",
  },
  monthItemText: {
    fontSize: FONTS.sizes.md,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text.secondary,
    flex: 1,
  },
  color: COLORS.primary,
  fontFamily: 'Poppins-Bold',
  // Blur Overlay Styles
  blurOverlay: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    marginTop: -200
  },
  blurContent: {
    backgroundColor: 'rgba(0,0,0,0.8)',
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    width: '80%',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  blurTitle: {
    color: '#fff',
    fontSize: 18,
    fontFamily: 'Poppins-Bold',
    marginTop: 12,
  },
  blurText: {
    color: '#D1D5DB',
    textAlign: 'center',
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
  },
  takeTestBtn: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 15,
  },
  takeTestBtnText: {
    color: '#fff',
    fontFamily: 'Poppins-Bold',
    fontSize: 14,
  },
  timingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: LAYOUT.borderRadius.md,
    padding: SPACING.md,
    ...SHADOWS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  timingCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  timingCardTitle: {
    fontSize: FONTS.sizes.lg,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text.primary,
  },
  timingCardSub: {
    fontSize: FONTS.sizes.sm,
    color: COLORS.text.secondary,
    marginBottom: SPACING.md,
  },
  timingRow: { marginBottom: 12 },
  timingRowTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 6 },
  timingDot: { width: 8, height: 8, borderRadius: 4 },
  timingSubjectName: { flex: 1, fontSize: FONTS.sizes.sm, fontFamily: 'Poppins-SemiBold', color: COLORS.text.primary },
  timingPct: { fontSize: FONTS.sizes.sm, fontFamily: 'Poppins-Bold', minWidth: 36, textAlign: 'right' },
  timingDuration: { fontSize: FONTS.sizes.xs, color: COLORS.text.secondary, marginLeft: 6, minWidth: 48, textAlign: 'right' },
  timingBarBg: { height: 6, backgroundColor: COLORS.background, borderRadius: 3, overflow: 'hidden' },
  timingBarFill: { height: 6, borderRadius: 3 },
  timingTotal: { fontSize: FONTS.sizes.xs, color: COLORS.text.secondary, textAlign: 'right', marginTop: 4 },
});
