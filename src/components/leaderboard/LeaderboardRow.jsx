import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";
import { getProfileImage } from "../../utils/getProfileImage";
import Icon from "react-native-vector-icons/Ionicons";

export default function LeaderboardRow({ item, isCurrentUser }) {
  const getRankColor = (rank) => {
    if (rank === 1) return "#F7941D";
    if (rank === 2) return "#35095E";
    if (rank === 3) return "#007ACC";
    if (rank <= 10) return "#2563EB";
    return "#6B7280";
  };

  const renderAvatar = () => {
    const profileImage = getProfileImage(item.profile);
    const isDefaultAvatar = !item.profile || profileImage.uri?.includes('avatar.png');

    if (isDefaultAvatar) {
      return (
        <View style={[styles.defaultAvatar, { backgroundColor: getRankColor(item.rank) }]}>
          <Icon name="person" size={20} color="#fff" />
        </View>
      );
    }

    return (
      <Image
        source={profileImage}
        style={styles.avatar}
      />
    );
  };

  return (
    <View style={[styles.row, isCurrentUser && styles.currentUserRow]}>
      {/* Rank Section */}
      <View style={styles.rankSection}>
        <View style={[styles.rankCircle, { borderColor: getRankColor(item.rank) }]}>
          <Text style={[styles.rankNumber, { color: getRankColor(item.rank) }]}>
            {item.rank}
          </Text>
        </View>
        {isCurrentUser && (
          <View style={styles.youBadge}>
            <Text style={styles.youText}>YOU</Text>
          </View>
        )}
      </View>

      {/* User Info Section */}
      <View style={styles.userSection}>
        <View style={styles.avatarWrapper}>
          {renderAvatar()}
          {item.rank <= 3 && (
            <View style={[styles.topBadge, { backgroundColor: getRankColor(item.rank) }]}>
              <Icon name="star" size={10} color="#fff" />
            </View>
          )}
        </View>
        <Text style={styles.userName} numberOfLines={1}>
          {item.name || "User"}
        </Text>
      </View>

      {/* Score Section */}
      <View style={styles.scoreSection}>
        <View style={styles.scoreCard}>
          <Text style={styles.scoreText}>
            {item.totalScore?.toLocaleString()}
          </Text>
          <Text style={styles.pointsLabel}>pts</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    marginBottom: 10,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "rgba(0,122,204,0.25)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  currentUserRow: {
    borderWidth: 2,
    borderColor: "#F7941D",
    backgroundColor: "#FFF8E1",
    shadowColor: "#F7941D",
    shadowOpacity: 0.15,
    elevation: 3,
  },
  rankSection: {
    flexDirection: "row",
    alignItems: "center",
    width: "20%",
    gap: 6,
  },
  rankCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  rankNumber: {
    fontSize: 15,
    fontFamily: 'Poppins-ExtraBold',
  },
  youBadge: {
    backgroundColor: "#F7941D",
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  youText: {
    fontSize: 9,
    fontFamily: 'Poppins-ExtraBold',
    color: "#fff",
  },
  userSection: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  avatarWrapper: {
    position: "relative",
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#fff",
  },
  defaultAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  topBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  userName: {
    fontSize: 15,
    fontFamily: 'Poppins-Bold',
    color: "#111827",
    flex: 1,
  },
  scoreSection: {
    alignItems: "flex-end",
  },
  scoreCard: {
    backgroundColor: "#E0F0FF",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  scoreText: {
    fontSize: 15,
    fontFamily: 'Poppins-ExtraBold',
    color: "#007ACC",
  },
  pointsLabel: {
    fontSize: 10,
    color: "#007ACC",
    fontFamily: 'Poppins-SemiBold',
  },
});
