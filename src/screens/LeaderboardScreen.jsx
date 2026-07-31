import React, { useEffect, useState } from "react";
import { View, ScrollView, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  const [totalUsers, setTotalUsers] = useState(0);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(10);
  const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

  useEffect(() => {
    (async () => {
      try {
        const uid = await AsyncStorage.getItem("userId");
        setCurrentUserId(uid);

        const data = await fetchLeaderBoard(uid);
        const raw = Array.isArray(data?.entries) ? data.entries : (Array.isArray(data) ? data : []);
        setTotalUsers(data?.totalUsers ?? raw.length);

        const arr = raw
          .map((u) => ({ ...u, totalScore: u.totalScore || 0 }))
          .sort((a, b) => b.totalScore - a.totalScore);

        setList(arr);
      } catch (e) {
        console.error('Leaderboard fetch error:', e);
      } finally {
        setLoading(false);
      }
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
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Icon name="arrow-back" size={22} color={COLORS.indigo} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Icon name="trophy" size={28} color={COLORS.indigo} />
            <Text style={styles.headerTitle}>Leaderboard</Text>
          </View>
          <View style={{ width: 34 }} />
        </View>
        <Text style={styles.headerSubtitle}>
          Compete with {totalUsers.toLocaleString()} students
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
            <Text style={styles.sectionTitle}>Your Rank</Text>

            <View style={styles.userRankCard}>
              <View style={styles.userRankRow}>
                {/* Rank Circle */}
                <View style={styles.rankCircle}>
                  <Text style={styles.rankNumber} adjustsFontSizeToFit numberOfLines={1}>{currentUserRank.rank}</Text>
                </View>

                {/* YOU Badge */}
                <View style={styles.youBadge}>
                  <Text style={styles.youText}>YOU</Text>
                </View>

                {/* Name */}
                <Text style={styles.userName} numberOfLines={1}>
                  {currentUserRank.name || "User"}
                </Text>

                {/* Points */}
                <View style={styles.pointsBadge}>
                  <Text style={styles.pointsValue}>{currentUserRank.totalScore}</Text>
                  <Text style={styles.pointsLabel}>pts</Text>
                </View>
              </View>

              <Text style={styles.rankSubtitle}>
                Improve accuracy to climb faster
              </Text>

              <TouchableOpacity
                style={styles.improveRankBtn}
                onPress={() => navigation.navigate('UserAnalytics')}
              >
                <Text style={styles.improveRankBtnText}>See How to Improve Rank</Text>
                <Icon name="chevron-forward" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Not Ranked - Info Card */}
        {!currentUserRank && (
          <View style={styles.section}>
            <View style={[styles.userRankCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Icon name="information-circle" size={28} color="#2563EB" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontFamily: 'Poppins-Bold', color: "#1E40AF" }}>
                    You are not ranked yet
                  </Text>
                  <Text style={{ fontSize: 13, color: "#1E3A8A", marginTop: 4 }}>
                    Please attend a test to see your rank.
                  </Text>
                </View>
              </View>
            </View>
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

        <View style={{ height: 100 + insets.bottom }} />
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
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  backBtn: {
    padding: 6,
    width: 34,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: 'Poppins-ExtraBold',
    color: COLORS.indigo,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
    fontFamily: 'Poppins-SemiBold',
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
    fontFamily: 'Poppins-ExtraBold',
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
    fontFamily: 'Poppins-Bold',
    fontSize: 16,
  },
  userRankCard: {
    marginTop: 12,
    backgroundColor: "#FFF8E1", // Light amber/yellow background
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#FFB300", // Darker amber border
    padding: 16,
  },
  userRankRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  rankCircle: {
    minWidth: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "#546E7A",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    marginRight: 8,
    backgroundColor: "#fff",
  },
  rankNumber: {
    fontSize: 16,
    fontFamily: 'Poppins-ExtraBold',
    color: "#37474F",
    textAlign: "center",
  },
  youBadge: {
    backgroundColor: "#FFB300",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 10,
  },
  youText: {
    color: "#fff",
    fontSize: 10,
    fontFamily: 'Poppins-ExtraBold',
  },
  userName: {
    flex: 1,
    fontSize: 18,
    fontFamily: 'Poppins-ExtraBold',
    color: "#263238",
  },
  pointsBadge: {
    backgroundColor: "#E3F2FD",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: "center",
  },
  pointsValue: {
    fontSize: 16,
    fontFamily: 'Poppins-ExtraBold',
    color: "#0288D1",
  },
  pointsLabel: {
    fontSize: 10,
    fontFamily: 'Poppins-SemiBold',
    color: "#0288D1",
  },
  rankSubtitle: {
    fontSize: 13,
    color: "#546E7A",
    marginBottom: 16,
    paddingLeft: 4,
  },
  improveRankBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFB300",
    paddingVertical: 12,
    borderRadius: 25,
    gap: 6,
  },
  improveRankBtnText: {
    color: "#fff",
    fontFamily: 'Poppins-Bold',
    fontSize: 14,
  },
});
