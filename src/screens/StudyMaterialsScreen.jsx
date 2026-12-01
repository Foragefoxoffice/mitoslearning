import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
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
  const { practiceData, updatePracticeData } = usePractice();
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
  // { kind: "missing" | "load" | "render" } — shown as a friendly error card,
  // never the raw library message.
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(0); // ✅ Download progress
  const [attempt, setAttempt] = useState(0); // bumps on "Try Again"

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
          setError({ kind: "missing" });
          return;
        }

        const remotePdfUrl = `${IMAGE_BASE_URL}${pdfs[0].url}`;

        // Use Pdf component's internal caching and networking. On a retry,
        // skip the cache: a failed/partial download may be what's cached.
        setPdfSource({
          uri: remotePdfUrl,
          headers: { Authorization: `Bearer ${token}` },
          cache: attempt === 0,
          expiration: 60 * 60 * 24, // 1 Day cache
        });

      } catch (err) {
        console.log("❌ PDF setup error:", err);
        setError({ kind: "load" });
      } finally {
        setLoading(false);
      }
    };

    if (token) loadPdfUrl();
  }, [topicId, token, attempt]);

  const retry = () => {
    setError(null);
    setPdfSource(null);
    setPdfLoading(true);
    setProgress(0);
    setPage(1);
    setAttempt((a) => a + 1);
  };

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
    // Keep the chapter/subject the student came from: going Back from Practice
    // returns here and then to the topic list, which needs chapterId to load.
    // (Practice still loads by topicIds — from/questionTypes stay empty.)
    updatePracticeData({
      topicIds: [topicId],
      selectedQuestionTypes: [],
      subjectId: practiceData?.subjectId ?? null,
      chapterId: practiceData?.chapterId ?? null,
    });

    navigation.navigate("Practice");
  };

  /* ✅ Error UI */
  if (error) {
    const copy = ERROR_COPY[error.kind] || ERROR_COPY.load;
    const canPractice = questionCount > 0;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#F3F4F6" }}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
            <Icon name="chevron-back" size={24} color="#007acc" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {topicName || "Study Material"}
          </Text>
        </View>

        <View style={styles.errorWrap}>
          <View style={styles.errorCard}>
            <View style={styles.errorIconCircle}>
              <Icon name={copy.icon} size={38} color="#007acc" />
            </View>
            <Text style={styles.errorTitle}>{copy.title}</Text>
            <Text style={styles.errorMessage}>{copy.message}</Text>

            {error.kind !== "missing" && (
              <TouchableOpacity style={styles.btnPrimary} onPress={retry} activeOpacity={0.85}>
                <Icon name="refresh" size={18} color="#fff" />
                <Text style={styles.btnPrimaryText}>Try Again</Text>
              </TouchableOpacity>
            )}

            {canPractice && (
              <TouchableOpacity style={styles.btnSecondary} onPress={handlePractice} activeOpacity={0.85}>
                <Icon name="flash-outline" size={18} color="#35095e" />
                <Text style={styles.btnSecondaryText}>Practice this topic</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.btnLink} onPress={() => navigation.goBack()}>
              <Text style={styles.btnLinkText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        </View>

        <PremiumModal visible={showPremiumModal} onClose={() => setShowPremiumModal(false)} />
      </SafeAreaView>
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
            key={attempt}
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
              setError({ kind: "render" });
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

const ERROR_COPY = {
  missing: {
    icon: "document-outline",
    title: "No notes yet",
    message: "Study material for this topic isn't available yet. Check back soon.",
  },
  load: {
    icon: "cloud-offline-outline",
    title: "Couldn't load notes",
    message: "Please check your internet connection and try again.",
  },
  render: {
    icon: "document-text-outline",
    title: "Couldn't open this PDF",
    message: "The file didn't download properly. Tap Try Again to download it fresh.",
  },
};

/* ✅ Styles */
const styles = StyleSheet.create({
  center: {
    flex: 1, justifyContent: "center", alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  loadingText: { marginTop: 10, color: "#007acc", fontSize: 16 },

  errorWrap: { flex: 1, justifyContent: "center", paddingHorizontal: 20 },
  errorCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  errorIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#E6F0FA",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },
  errorTitle: { fontSize: 18, fontFamily: "Poppins-SemiBold", color: "#111827", textAlign: "center" },
  errorMessage: {
    marginTop: 6,
    marginBottom: 24,
    fontSize: 14,
    lineHeight: 21,
    color: "#6B7280",
    textAlign: "center",
  },
  btnPrimary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    alignSelf: "stretch",
    backgroundColor: "#007acc",
    paddingVertical: 13,
    borderRadius: 25,
  },
  btnPrimaryText: { color: "#fff", fontSize: 15, fontFamily: "Poppins-SemiBold" },
  btnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    alignSelf: "stretch",
    marginTop: 10,
    paddingVertical: 12,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: "#35095e",
  },
  btnSecondaryText: { color: "#35095e", fontSize: 15, fontFamily: "Poppins-SemiBold" },
  btnLink: { marginTop: 14, padding: 6 },
  btnLinkText: { color: "#6B7280", fontSize: 14, fontFamily: "Poppins-SemiBold" },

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
