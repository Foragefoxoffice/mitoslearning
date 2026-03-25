// components/fulltest/NumberStrip.js
import React, { useEffect, useRef, useState, useCallback } from "react";
import { View, Text, TouchableOpacity, FlatList, StyleSheet } from "react-native";

const ITEM_W = 35;
const ITEM_H = 35;
const SPACING = 8;

export default function NumberStrip({
  questions = [],
  currentIndex = 0,
  onJump,
  userAnswers = {},
  marked = {},
  visited = {},
  viewAnswersMode = false,
}) {
  const listRef = useRef(null);
  const [containerW, setContainerW] = useState(0);
  const [contentW, setContentW] = useState(0);

  const getOffsetForIndex = useCallback(
    (index) => {
      const itemCenter = index * (ITEM_W + SPACING) + ITEM_W / 2;
      const desired = itemCenter - containerW / 2;
      const max = Math.max(0, contentW - containerW);
      return Math.max(0, Math.min(desired, max));
    },
    [containerW, contentW]
  );

  useEffect(() => {
    if (!listRef.current || !containerW || !contentW) return;
    const offset = getOffsetForIndex(currentIndex);
    listRef.current.scrollToOffset({ offset, animated: true });
  }, [currentIndex, containerW, contentW]);

  const getColor = (index, qid) => {
    const isCurrent = index === currentIndex;
    const userAns = userAnswers[qid];
    const question = questions[index];

    if (viewAnswersMode) {
      if (userAns) {
        if (userAns === question?.correctOption) return "#22C55E"; // Correct
        return "#EF4444"; // Wrong
      }
      return "#eceaeaff"; // Unanswered
    }

    if (isCurrent) return "#FBBF24"; // orange
    if (userAns) return "#35095e"; // dark purple
    if (marked[qid]) return "#8e0068"; // marked purple
    if (visited[qid]) return "#EF4444"; // ✅ Unanswered (Red)
    return "#fff"; // light blue
  };

  const renderItem = ({ item, index }) => {
    const qid = item.id;
    const userAns = userAnswers[qid];
    const isMarked = marked[qid];
    const isCurrent = index === currentIndex;

    const bg = getColor(index, qid);

    const isWhiteText = isCurrent || userAns || isMarked || visited[qid];

    return (
      <TouchableOpacity
        onPress={() => onJump(index)}
        style={[styles.numberBox, { backgroundColor: bg }]}
      >
        <Text
          style={[
            styles.numberText,
            isWhiteText && styles.activeText, // ✅ force white text
          ]}
        >
          {index + 1}
        </Text>
      </TouchableOpacity>
    );
  };
  return (
    <View
      style={styles.container}
      onLayout={(e) => setContainerW(e.nativeEvent.layout.width)}
    >
      <FlatList
        ref={listRef}
        horizontal
        data={questions}
        keyExtractor={(q, i) => q.id?.toString() ?? String(i)}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={{ width: SPACING }} />}
        onContentSizeChange={(w) => setContentW(w)}
        showsHorizontalScrollIndicator={false}
        getItemLayout={(data, index) => ({
          length: ITEM_W + SPACING,
          offset: (ITEM_W + SPACING) * index,
          index,
        })}
        contentContainerStyle={{ paddingRight: 40 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "90%", // ✅ strip takes 90%
  },
  numberBox: {
    width: ITEM_W,
    height: ITEM_H,
    borderRadius: 100,
    justifyContent: "center",
    alignItems: "center",

  },
  numberText: {
    fontFamily: 'Poppins-Bold',
    color: "#111",
  },
  activeText: {
    color: "#fff",

  },
});
