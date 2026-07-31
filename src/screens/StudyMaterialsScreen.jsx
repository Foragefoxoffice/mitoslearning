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

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useRoute } from "@react-navigation/native";
import { usePractice } from "../contexts/PracticeContext";
import { useSubscription } from "../contexts/SubscriptionContext";
import { fetchTopicPdfs, fetchQuestionByTopic } from "../utils/api";
import Icon from "react-native-vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import RunningLoader from "../components/RunningLoader";
import PremiumModal from "../components/PremiumModal";
import { IMAGE_BASE_URL } from "../config";

export default function StudyMaterialsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const pdfRef = useRef(null); // ✅ PDF viewer reference
  const { updatePracticeData } = usePractice();
  const { subscriptionStatus, isTrialActive } = useSubscription();

  const { topicId, topicName } = route.params ?? {};

  const [pdfSource, setPdfSource] = useState(null);
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true); // Metadata loading
  const [pdfLoading, setPdfLoading] = useState(true); // PDF File loading
  const [questionCount, setQuestionCount] = useState(0);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(0); // ✅ Download progress

  /* ✅ Load token */
  useEffect(() => {
    AsyncStorage.getItem("token").then((t) => {
      if (t) setToken(t);
    });
  }, []);

  /* ✅ STEP 1: Fetch PDF URL */
  useEffect(() => {
    const loadPdfUrl = async () => {
      try {
        setLoading(true);

        const pdfs = await fetchTopicPdfs(topicId);

        if (!pdfs || pdfs.length === 0 || !pdfs[0].url) {
          throw new Error("No PDF found for this topic.");
        }

        const remotePdfUrl = `${IMAGE_BASE_URL}${pdfs[0].url}`;

        // Use Pdf component's internal caching and networking
        setPdfSource({
          uri: remotePdfUrl,
          headers: { Authorization: `Bearer ${token}` },
          cache: true,
          expiration: 60 * 60 * 24, // 1 Day cache
        });

      } catch (err) {
        console.log("❌ PDF setup error:", err);
        setError("Failed to load study material.");
      } finally {
        setLoading(false);
      }
    };

    if (token) loadPdfUrl();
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

  /* ✅ Handle Practice Navigation */
  const handlePractice = () => {
    // Allow if Premium OR Active Trial
    const hasAccess = subscriptionStatus === 'PREMIUM' || isTrialActive;

    if (!hasAccess) {
      setShowPremiumModal(true);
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

  /* ✅ Loading UI (Metadata) */
  if (loading || !token) {
    return <RunningLoader />;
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
        {pdfSource && (
          <Pdf
            ref={pdfRef}
            source={pdfSource}
            style={{ flex: 1, width: "100%" }}
            onLoadProgress={(percent) => {
              setProgress(Math.round(percent * 100));
            }}
            onLoadComplete={(pages) => {
              setNumPages(pages);
              setPdfLoading(false);
            }}
            onPageChanged={(p) => setPage(p)}
            onError={(err) => {
              console.log("PDF Render Error:", err);
              const errorMessage = err?.message || err?.toString() || "Unknown error";
              setError(`(Try #2) Failed to render: ${errorMessage}`);
              setPdfLoading(false);
            }}
            trustAllCerts={false}
          />
        )}

        {/* Loader Overlay for PDF */}
        {pdfLoading && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#F3F4F6', zIndex: 10, justifyContent: 'center', alignItems: 'center' }]}>
            <ActivityIndicator size="large" color="#007acc" />
            <Text style={{ marginTop: 10, color: '#555' }}>Loading PDF... {progress}%</Text>
          </View>
        )}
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

      {/* Premium Modal */}
      <PremiumModal
        visible={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
      />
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
  btnBackText: { color: "#fff", fontFamily: 'Poppins-SemiBold' },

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
    fontFamily: 'Poppins-SemiBold',
    color: "#007acc",
  },

  practiceBtn: {
    backgroundColor: "#35095e",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },

  practiceBtnText: { color: "#fff", fontFamily: 'Poppins-SemiBold' },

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
    fontFamily: 'Poppins-SemiBold',
  },
});
