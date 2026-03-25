import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { fetchSubjects, fetchChapter } from "../../utils/api";
import { getSubjectImage, getSubjectTheme } from "../../utils/imageMap";
import RunningLoader from "../RunningLoader";


import { useStudy } from "../../contexts/StudyContext";

export default function StudySubjectsScreen() {
  // const nav = useNavigation(); // ❌ Not needed
  const { updateStudyData } = useStudy();
  const route = useRoute();
  const searchTerm = String(route?.params?.searchTerm || "").trim().toLowerCase();

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingSubjectId, setLoadingSubjectId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError(null);

        const subjectsData = await fetchSubjects();
        console.log("✅ Subjects:", subjectsData);

        let list = Array.isArray(subjectsData) ? subjectsData : [];

        const subjectsWithChapters = await Promise.all(
          list.map(async (subject) => {
            try {
              const chapters = await fetchChapter(subject.id);

              const chapterList = Array.isArray(chapters?.data)
                ? chapters.data
                : Array.isArray(chapters)
                  ? chapters
                  : [];

              return {
                ...subject,
                chapterCount: chapterList.length,
              };
            } catch (err) {
              console.log("❌ fetchChapter failed for:", subject.id, err);
              return { ...subject, chapterCount: 0 };
            }
          })
        );

        setSubjects(subjectsWithChapters);
      } catch (err) {
        console.log("❌ Error loading subjects:", err);
        setError("Unable to load subjects. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const filtered = useMemo(
    () => subjects.filter((s) => String(s.name || "").toLowerCase().includes(searchTerm)),
    [subjects, searchTerm]
  );

  // Corrected handlePress
  const handlePress = (subject) => {
    setLoadingSubjectId(subject.id);
    // little delay for feedback
    setTimeout(() => {
      // nav.navigate("StudyChapters", { subjectId: subject.id, subjectName: subject.name });
      updateStudyData({ subjectId: subject.id, subjectName: subject.name });
      setLoadingSubjectId(null);
    }, 300);
  };

  if (loading) return (
    <View style={{ paddingTop: "60%" }}>
      <RunningLoader />
    </View>
  );

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={[styles.error]}>{error}</Text>
      </View>
    );
  }
  if (filtered.length === 0) {
    return (
      <View style={styles.center}>
        <Text>No subjects match your search.</Text>
      </View>
    );
  }

  const renderItem = ({ item }) => {
    const theme = getSubjectTheme(item.name);
    const img = getSubjectImage(item.name);

    return (
      <View style={[styles.subjectCard, { backgroundColor: theme.bg }]}>
        <View style={styles.subjectInner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.subjectTitle}>{item.name}</Text>
            {/* <Text style={styles.subjectSub}>{item.chapterCount} Chapters</Text> */}
          </View>
          <Image source={img} style={styles.subjectImg} resizeMode="contain" />
        </View>

        <TouchableOpacity
          disabled={loadingSubjectId === item.id}
          onPress={() => handlePress(item)}
          style={[styles.subjectBtn, { borderColor: theme.btn }]}
        >
          {loadingSubjectId === item.id ? (
            <ActivityIndicator />
          ) : (
            <Text style={[styles.subjectBtnText, { color: theme.btn }]}>Revise Chapter Wise</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.listPad}>
      {/* 📘 Info Box */}
      <View style={styles.infoBox}>
        <View style={styles.infoIcon}>
          <Text style={{ color: "#fff", fontFamily: 'Poppins-Bold' }}>i</Text>
        </View>
        <Text style={styles.infoText}>
          <Text style={{ fontFamily: 'Poppins-Bold' }}>Key Info:</Text> NCERT-aligned notes with exam-focused explanations
        </Text>
      </View>
      {filtered.map((item) => (
        <React.Fragment key={item.id}>
          {renderItem({ item })}
        </React.Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 16 },
  mtop: { marginTop: 8 },
  error: { color: "red" },
  listPad: { paddingBottom: 60 },
  subjectCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  subjectInner: { flexDirection: "row", alignItems: "center" },
  subjectTitle: { fontSize: 18, fontFamily: 'Poppins-Bold', color: "#fff" },
  subjectSub: { marginTop: 4, color: "#fff" },
  subjectImg: { width: 60, height: 60, marginLeft: 12 },
  subjectBtn: {
    marginTop: 12,
    backgroundColor: "#fff",
    alignSelf: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 2,
  },
  subjectBtnText: { fontFamily: 'Poppins-Bold' },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3E8FF",
    borderColor: "#E9D5FF",
    borderWidth: 1,
    padding: 10,
    borderRadius: 12,
    marginBottom: 20,
  },
  infoIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#9333EA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  infoText: { flex: 1, color: "#4C1D95", fontSize: 14 },
});
