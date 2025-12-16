import React, { useEffect, useState } from "react";
import { View, ScrollView, Text, StyleSheet, TouchableOpacity } from "react-native";
import { fetchLeaderBoard } from "../utils/api";
import LeaderboardRow from "../components/leaderboard/LeaderboardRow";
import TopThreePodium from "../components/leaderboard/TopThreePodium";
import AsyncStorage from "@react-native-async-storage/async-storage";
import RunningLoader from "../components/RunningLoader";
import Icon from "react-native-vector-icons/Ionicons";

const COLORS = {
  indigo: "#35095E",
  blue: "#2563EB",
  lightBlue: "#007ACC",
  amber: "#F7941D",
  pageBg: "#F1F8FF",
  cardBg: "#ffffff",
  muted: "#6B7280",
  border: "rgba(0,122,204,0.25)",
};

export default function LeaderboardScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [list, setList] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(10);

  useEffect(() => {
    (async () => {
      const uid = await AsyncStorage.getItem("userId");
      setCurrentUserId(uid);

      const data = await fetchLeaderBoard();
      let arr = Array.isArray(data) ? data : [];

      arr = arr
        .map((u, i) => ({
          ...u,
          totalScore: u.totalScore || 0,
        }))
        .sort((a, b) => b.totalScore - a.totalScore)
        .map((u, idx) => ({
          ...u,
          rank: idx + 1,
        }));

      setList(arr);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return <RunningLoader />;
  }

  const top3 = list.slice(0, 3);
  const others = list.slice(3, visibleCount);
  const currentUserRank = list.find(u => String(u.userId) === String(currentUserId));

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Icon name="trophy" size={28} color={COLORS.indigo} />
          <Text style={styles.headerTitle}>Leaderboard</Text>
        </View>
        <Text style={styles.headerSubtitle}>
          Compete with {list.length.toLocaleString()} students
        </Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {/* Top 3 Podium Card */}
        <View style={styles.podiumCard}>
          <TopThreePodium top3={top3} />
        </View>

        {/* Current User Rank (if not in top 3) */}
        {currentUserRank && currentUserRank.rank > 3 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Icon name="person" size={18} color={COLORS.indigo} />
              <Text style={styles.sectionTitle}>Your Rank</Text>
            </View>
            <LeaderboardRow
              item={currentUserRank}
              isCurrentUser={true}
            />
          </View>
        )}

        {/* Other Rankings */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="list" size={18} color={COLORS.indigo} />
            <Text style={styles.sectionTitle}>
              {currentUserRank && currentUserRank.rank <= 3 ? "Other Rankings" : "Top Rankings"}
            </Text>
          </View>
          {others.map((u) => (
            <LeaderboardRow
              key={u.userId}
              item={u}
              isCurrentUser={String(u.userId) === String(currentUserId)}
            />
          ))}
        </View>

        {/* Show More Button */}
        {visibleCount < list.length && (
          <TouchableOpacity
            onPress={() => setVisibleCount(list.length)}
            style={styles.showMoreButton}
          >
            <Text style={styles.showMoreText}>Show All Rankings</Text>
            <Icon name="chevron-down" size={18} color="#fff" />
          </TouchableOpacity>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.pageBg,
  },
  header: {
    paddingTop: 16,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: "#fff",
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    marginBottom: 6,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.indigo,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
    fontWeight: "600",
  },
  scrollView: {
    flex: 1,
  },
  podiumCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  section: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    paddingLeft: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.indigo,
  },
  showMoreButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: COLORS.blue,
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
    shadowColor: COLORS.blue,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  showMoreText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
