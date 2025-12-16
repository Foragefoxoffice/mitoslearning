import React from "react";
import { View, Text, Image, StyleSheet } from "react-native";
import { getProfileImage } from "../../utils/getProfileImage";
import Icon from "react-native-vector-icons/Ionicons";

export default function TopThreePodium({ top3 }) {
  const podiumColors = ["#F7941D", "#35095E", "#007ACC"]; // Gold, Purple, Blue
  const heights = [150, 120, 100];

  const renderAvatar = (user, color) => {
    const profileImage = getProfileImage(user.profile);
    const isDefaultAvatar = !user.profile || profileImage.uri?.includes('avatar.png');

    if (isDefaultAvatar) {
      return (
        <View style={[styles.defaultAvatar, { backgroundColor: color }]}>
          <Icon name="person" size={32} color="#fff" />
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

  // Reorder for display: [2nd, 1st, 3rd]
  const displayOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  // Map original ranks to display indices to pick correct styles
  const getOriginalIndex = (user) => top3.findIndex(u => u.userId === user.userId);

  return (
    <View style={styles.container}>
      {displayOrder.map((u) => {
        const originalIndex = getOriginalIndex(u); // 0=1st, 1=2nd, 2=3rd
        const color = podiumColors[originalIndex];
        const height = heights[originalIndex];

        return (
          <View key={u.userId} style={[styles.column, originalIndex === 0 && { marginTop: -20 }]}>
            {/* Crown for 1st place */}
            {originalIndex === 0 && (
              <Icon name="trophy" size={24} color="#F7941D" style={styles.crown} />
            )}

            {/* Avatar */}
            <View style={styles.avatarContainer}>
              {renderAvatar(u, color)}
              <View style={[styles.rankBadge, { backgroundColor: color }]}>
                <Text style={styles.rankText}>{u.rank}</Text>
              </View>
            </View>

            {/* Name */}
            <Text style={styles.name} numberOfLines={1}>{u.name}</Text>

            {/* Score */}
            <View style={styles.scoreContainer}>
              <Icon name="star" size={12} color={color} />
              <Text style={[styles.score, { color: color }]}>
                {u.totalScore?.toLocaleString()}
              </Text>
            </View>

            {/* Podium Block */}
            <View
              style={[
                styles.block,
                {
                  height: height,
                  backgroundColor: color,
                },
              ]}
            >
              <Icon name="medal" size={24} color="#fff" style={styles.medalIcon} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "flex-end",
    paddingVertical: 20,
    paddingHorizontal: 10,
  },
  column: {
    alignItems: "center",
    flex: 1,
  },
  crown: {
    marginBottom: 8,
  },
  avatarContainer: {
    position: "relative",
    marginBottom: 8,
  },
  avatar: {
    width: 65,
    height: 65,
    borderRadius: 33,
    borderWidth: 3,
    borderColor: "#fff",
  },
  defaultAvatar: {
    width: 65,
    height: 65,
    borderRadius: 33,
    borderWidth: 3,
    borderColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  rankBadge: {
    position: "absolute",
    bottom: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  rankText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
  },
  name: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "700",
    marginBottom: 4,
    textAlign: "center",
  },
  scoreContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  score: {
    fontWeight: "800",
    fontSize: 14,
  },
  block: {
    width: "100%",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    justifyContent: "flex-start",
    alignItems: "center",
    paddingTop: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  medalIcon: {
    opacity: 0.9,
  },
});
