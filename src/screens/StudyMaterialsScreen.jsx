import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";

import Pdf from "react-native-pdf";
import RNBlob from "react-native-blob-util";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useRoute } from "@react-navigation/native";
import { usePractice } from "../contexts/PracticeContext";
import { useSubscription } from "../contexts/SubscriptionContext";
import { fetchTopicPdfs, fetchQuestionByTopic } from "../utils/api";
import Icon from "react-native-vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import RunningLoader from "../components/RunningLoader";

export default function StudyMaterialsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const pdfRef = useRef(null); // ✅ PDF viewer reference
  const { updatePracticeData } = usePractice();
  const { subscriptionStatus } = useSubscription();

  const { topicId, topicName } = route.params ?? {};

  const [localPdfPath, setLocalPdfPath] = useState(null);
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [questionCount, setQuestionCount] = useState(0);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState(null);

  /* ✅ Load token */
  useEffect(() => {
    AsyncStorage.getItem("token").then((t) => {
      if (t) setToken(t);
    });
  }, []);

  /* ✅ STEP 1: Download PDF manually to local storage */
  useEffect(() => {
    const loadAndDownloadPDF = async () => {
      try {
        setLoading(true);

        const pdfs = await fetchTopicPdfs(topicId);

        if (!pdfs || pdfs.length === 0 || !pdfs[0].url) {
          throw new Error("No PDF found for this topic.");
        }

        const remotePdfUrl = `https://mitoslearning.in${pdfs[0].url}`;
        const localPath = `${RNBlob.fs.dirs.CacheDir}/topic-${topicId}.pdf`;

        const res = await RNBlob.config({
          path: localPath,
          fileCache: true,
          trustAllCerts: true,
        }).fetch("GET", remotePdfUrl, {
          Authorization: `Bearer ${token}`,
        });

        setLocalPdfPath(res.path());
      } catch (err) {
        console.log("❌ PDF download error:", err);
        setError("Failed to download study material.");
      } finally {
        setLoading(false);
      }
    };

    if (token) loadAndDownloadPDF();
  }, [topicId, token]);

  /* ✅ Load Question Count */
  useEffect(() => {
    const loadCount = async () => {
      try {
        const res = await fetchQuestionByTopic(topicId);

        let count = 0;
        if (Array.isArray(res)) count = res.length;
        else if (Array.isArray(res?.data)) count = res.data.length;

        setQuestionCount(count);
      } catch {
        setQuestionCount(0);
      }
    };

    loadCount();
  }, [topicId]);

  const handlePractice = () => {
    if (subscriptionStatus === 'REGISTERED') {
      Alert.alert(
        "🔒 Premium Feature",
        "Practice mode is only available for Trial and Premium users. Please upgrade to access.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Upgrade Now",
            onPress: () => navigation.navigate("Subscription")
          }
        ]
      );
      return;
    }
    updatePracticeData({
      topicIds: [topicId],
      selectedQuestionTypes: [],
      subjectId: null,
      chapterId: null,
    });

    navigation.navigate("Practice");
  };

  /* ✅ Loading UI */
  if (loading || !localPdfPath) {
    return (
      <RunningLoader />
    );
  }

  /* ✅ Error UI */
  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.btnBack}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.btnBackText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F3F4F6" }}>

      {/* ✅ HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => navigation.goBack()}
        >
          <Icon name="chevron-back" size={24} color="#007acc" />
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1}>
          {topicName || "Study Material"}
        </Text>

        {questionCount > 0 && (
          <TouchableOpacity style={styles.practiceBtn} onPress={handlePractice}>
            <Text style={styles.practiceBtnText}>Practice</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ✅ PDF VIEWER */}
      <View style={{ flex: 1 }} pointerEvents="box-none">
        <Pdf
          ref={pdfRef}
          source={{ uri: `file://${localPdfPath}` }}
          style={{ flex: 1, width: "100%" }}
          onLoadComplete={(pages) => setNumPages(pages)}
          onPageChanged={(p) => setPage(p)}
          onError={(err) => setError("Failed to render PDF.")}
          trustAllCerts={true}
        />
      </View>

      {/* ✅ PAGE CONTROLLER */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          onPress={() => {
            const newPage = Math.max(1, page - 1);
            pdfRef.current?.setPage(newPage); // ✅ actual PDF navigation
            setPage(newPage);
          }}
          disabled={page === 1}
          style={styles.navBtn}
        >
          <Icon name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.pageIndicator}>
          {page} / {numPages}
        </Text>

        <TouchableOpacity
          onPress={() => {
            const newPage = Math.min(numPages, page + 1);
            pdfRef.current?.setPage(newPage); // ✅ actual PDF navigation
            setPage(newPage);
          }}
          disabled={page === numPages}
          style={styles.navBtn}
        >
          <Icon name="chevron-forward" size={22} color="#fff" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

/* ✅ Styles */
const styles = StyleSheet.create({
  center: {
    flex: 1, justifyContent: "center", alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  loadingText: { marginTop: 10, color: "#007acc", fontSize: 16 },
  errorText: { color: "red", fontSize: 16, marginBottom: 20 },

  btnBack: {
    backgroundColor: "#007acc",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  btnBackText: { color: "#fff", fontWeight: "600" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    paddingTop: Platform.OS === "android" ? 12 : 12,
    backgroundColor: "#fff",
    elevation: 4,
    zIndex: 100,
  },


  iconBtn: {
    padding: 6,
    backgroundColor: "#E6F0FA",
    borderRadius: 8,
  },

  headerTitle: {
    flex: 1,
    marginLeft: 10,
    fontSize: 18,
    fontWeight: "600",
    color: "#007acc",
  },

  practiceBtn: {
    backgroundColor: "#35095e",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },

  practiceBtnText: { color: "#fff", fontWeight: "600" },

  bottomBar: {
    flexDirection: "row",
    backgroundColor: "#007acc",
    padding: 12,
    justifyContent: "space-between",
    alignItems: "center",
  },

  navBtn: {
    padding: 10,
    backgroundColor: "#005a99",
    borderRadius: 50,
  },

  pageIndicator: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
