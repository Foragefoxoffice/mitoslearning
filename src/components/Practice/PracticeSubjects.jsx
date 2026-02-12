import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { fetchSubjects, fetchChapter } from "../../utils/api";
import { usePractice } from "../../contexts/PracticeContext"; // ✅ import context
import RunningLoader from "../RunningLoader";
import { COLORS, FONTS, SPACING, LAYOUT, SHADOWS } from "../../constants/theme";

import { useNavigation } from "@react-navigation/native";

export default function PracticeSubjects() {
  const navigation = useNavigation();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingSubjectId, setLoadingSubjectId] = useState(null);
  const [error, setError] = useState(null);

  const { updatePracticeData } = usePractice(); // ✅ use context updater

  const subjectStyles = {
    "11th Biology": {
      image: require("../../assets/practice/11th-biology.png"),
      bgColor: "#32CD32", // Lime Green
      textColor: "#32CD32",
      btn: "#1E7A1E", // Darker Green for contrast
    },
    "11th Physics": {
      image: require("../../assets/practice/11th-physics.png"),
      bgColor: "#B57170", // Rose Dust
      textColor: "#B57170",
      btn: "#8A5756", // Darker Brown-Red for contrast
    },
    "11th Chemistry": {
      image: require("../../assets/practice/11th-chemistry.png"),
      bgColor: "#E1AD01", // Golden Yellow
      textColor: "#E1AD01",
      btn: "#B88A00", // Darker Gold for contrast
    },
    "12th Biology": {
      image: require("../../assets/practice/12th-biology.png"),
      bgColor: "#00A86B", // Jade Green
      textColor: "#00A86B",
      btn: "#007A4D", // Darker Jade for contrast
    },
    "12th Physics": {
      image: require("../../assets/practice/12th-physics.png"),
      bgColor: "#967969", // Beaver Brown
      textColor: "#967969",
      btn: "#6D584D", // Darker Brown for contrast
    },
    "12th Chemistry": {
      image: require("../../assets/practice/12th-chemistry.png"),
      bgColor: "#CDC50A", // Apple Green
      textColor: "#CDC50A",
      btn: "#9B9500", // Darker Olive for contrast
    },
  };

  /* --------------------------- FETCH SUBJECTS --------------------------- */
  useEffect(() => {
    const loadSubjects = async () => {
      try {
        const data = await fetchSubjects();
        if (!Array.isArray(data)) throw new Error("Invalid subject data");

        // Fetch chapter count for each subject
        const withChapterCounts = await Promise.all(
          data.map(async (subject) => {
            try {
              const chapters = await fetchChapter(subject.id);
              return {
                ...subject,
                chapterCount: Array.isArray(chapters) ? chapters.length : 0,
              };
            } catch {
              return { ...subject, chapterCount: 0 };
            }
          })
        );

        // Sort: 11th first, then Bio > Phy > Chem
        const sorted = withChapterCounts.sort((a, b) => {
          const isA11th = a.name.includes("11th");
          const isB11th = b.name.includes("11th");
          if (isA11th !== isB11th) return isA11th ? -1 : 1;

          const order = { Biology: 1, Physics: 2, Chemistry: 3 };
          const getRank = (n) =>
            n.includes("Biology")
              ? order.Biology
              : n.includes("Physics")
                ? order.Physics
                : n.includes("Chemistry")
                  ? order.Chemistry
                  : 4;

          return getRank(a.name) - getRank(b.name);
        });

        setSubjects(sorted);
      } catch (err) {
        console.error(err);
        setError("Unable to load subjects. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    loadSubjects();
  }, []);

  /* ------------------------- SUBJECT SELECTION ------------------------- */
  const handleSubjectPress = (subject) => {
    setLoadingSubjectId(subject.id);

    // ✅ Store selected subject globally
    updatePracticeData({
      subjectId: subject.id,
      chapterId: null, // clear previous
      topicIds: null,
      selectedQuestionTypes: [],
      from: null, // ✅ Clear analytics flag
    });

    // Small delay for animation / loader
    setTimeout(() => {
      setLoadingSubjectId(null);
      // navigation.navigate("PracticeChapters"); // ❌ Removed: Parent handles rendering
    }, 600);
  };

  /* --------------------------- RENDER STATES --------------------------- */
   if (loading) return (
     <View style={{paddingTop: "60%" }}>
     <RunningLoader />
     </View>
   );

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }

  /* --------------------------- RENDER SUBJECTS -------------------------- */
  return (
    <View style={styles.container}>
      {subjects.map((subject) => {
        const style = subjectStyles[subject.name] || {};
        return (
          <View
            key={subject.id}
            style={[styles.card, { backgroundColor: style.bgColor || "#ddd" }]}
          >
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.subjectTitle}>{subject.name}</Text>
                <Text style={styles.chapterCount}>
                  {subject.chapterCount} Chapters
                </Text>
              </View>
              <Image
                source={
                  style.image || require("../../assets/practice/test-img1.png")
                }
                style={styles.image}
                resizeMode="contain"
              />
            </View>

            <TouchableOpacity
              style={[styles.button, { borderColor: style.btn }]}
              onPress={() => handleSubjectPress(subject)}
              disabled={loadingSubjectId === subject.id}
            >
              {loadingSubjectId === subject.id ? (
                <ActivityIndicator color={style.textColor || "#000"} />
              ) : (
                <Text
                  style={[styles.buttonText, { color: style.textColor || "#000" }]}
                >
                  Practice Chapter Wise
                </Text>
              )}
            </TouchableOpacity>
          </View>
        );
      })}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   STYLES                                   */
/* -------------------------------------------------------------------------- */
const styles = StyleSheet.create({
  container: {
    paddingBottom: 100, // ✅ Increased to clear bottom navigation bar
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  error: {
    color: COLORS.error,
    fontSize: FONTS.sizes.md,
    textAlign: "center",
  },
  card: {
    borderRadius: LAYOUT.borderRadius.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...SHADOWS.sm,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  subjectTitle: {
    color: COLORS.text.light,
    fontSize: FONTS.sizes.lg,
    fontWeight: FONTS.weights.bold,
    marginBottom: 6,
  },
  chapterCount: {
    color: COLORS.text.light,
    fontSize: FONTS.sizes.sm,
    opacity: 0.9,
  },
  image: {
    width: 70,
    height: 70,
  },
  button: {
    backgroundColor: COLORS.surface,
    paddingVertical: SPACING.sm,
    borderRadius: LAYOUT.borderRadius.pill,
    alignItems: "center",
    borderWidth: 1.5,
    marginTop: SPACING.md,
    ...SHADOWS.sm,
  },
  buttonText: {
    fontWeight: FONTS.weights.bold,
    fontSize: FONTS.sizes.sm,
  },
});
