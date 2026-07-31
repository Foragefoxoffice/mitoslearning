import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Dimensions
} from "react-native";
import RenderHTML from "react-native-render-html";
import RunningLoader from "../components/RunningLoader";
import { API_BASE_URL, IMAGE_BASE_URL } from "../config";

const { width } = Dimensions.get("window");

export default function NewsDetailScreen({ route, navigation }) {
  const { id } = route.params;
  const [news, setNews] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNews();
  }, []);

  const loadNews = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/news/${id}`);

      if (!response.ok) throw new Error("Failed to fetch news");

      const data = await response.json();
      setNews(data);
    } catch {
      setNews(null);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => {
    try {
      return new Date(d).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return "Unknown date";
    }
  };

  if (loading)
    return (
      <RunningLoader />
    );

  if (!news)
    return (
      <View style={styles.center}>
        <Text style={{ color: "#333" }}>News not found</Text>

        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <Text style={{ color: "#fff" }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );

  return (
    <ScrollView style={styles.container}>
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => {
          if (navigation.canGoBack()) navigation.goBack();
          else navigation.navigate("NewsList");
        }}
      >
        <Text style={styles.backText}>← Back</Text>
      </TouchableOpacity>


      {news.image && (
        <Image
          source={{ uri: news.image }}
          style={styles.hero}
          onError={(e) => {
            e.target.src =
              "https://via.placeholder.com/800x400?text=No+Image";
          }}
        />
      )}

      <Text style={styles.title}>{news.title}</Text>
      <Text style={styles.date}>Published on {formatDate(news.createdAt)}</Text>

      <RenderHTML
        contentWidth={width}
        source={{ html: news.content || "" }}
        tagsStyles={{
          p: { fontSize: 16, color: "#333", lineHeight: 24 },
          h1: { color: "#222" },
        }}
      />
      <View style={{ height: 60 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, backgroundColor: "#fff" },
  backBtn: {
    padding: 6,
    paddingHorizontal: 12,
    backgroundColor: "#35095E",
    alignSelf: "flex-start",
    borderRadius: 8,
    marginBottom: 8,
  },
  backText: { color: "white", fontFamily: 'Poppins-SemiBold' },
  hero: { width: "100%", height: 220, borderRadius: 12, marginBottom: 18 },
  title: { fontSize: 24, fontFamily: 'Poppins-ExtraBold', color: "#111", marginBottom: 6 },
  date: { color: "#6b7280", marginBottom: 14 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
});
