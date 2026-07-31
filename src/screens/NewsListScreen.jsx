import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  StyleSheet,
} from "react-native";

const { width } = Dimensions.get("window");
const ITEMS_PER_PAGE = 6;
import RunningLoader from "../components/RunningLoader";
import { API_BASE_URL } from "../config";

export default function NewsListScreen({ navigation }) {
  const [newsList, setNewsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    loadNews();
  }, []);

  const loadNews = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/news`);

      if (!response.ok) throw new Error("Failed to load news");

      const data = await response.json();

      if (!Array.isArray(data)) throw new Error("Invalid news format");

      const normalized = data.map((item) => ({
        ...item,
        _id: item.id || Math.random().toString(36).slice(2),
      }));

      setNewsList(normalized);
    } catch (err) {
      setError(err.message);
      setNewsList([]);
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.ceil(newsList.length / ITEMS_PER_PAGE);

  const paginated = newsList.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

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

  if (error)
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Error: {error}</Text>

        <TouchableOpacity style={styles.retry} onPress={loadNews}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>News Articles</Text>

      {/* Empty */}
      {paginated.length === 0 ? (
        <Text style={styles.noNews}>No news articles found.</Text>
      ) : (
        <View style={styles.grid}>
          {paginated.map((news) => (
            <TouchableOpacity
              key={news._id}
              style={styles.card}
              onPress={() =>
                navigation.navigate("NewsDetail", { id: news._id })
              }
            >
              <Image
                source={{ uri: news.image }}
                style={styles.image}
                onError={(e) => {
                  e.nativeEvent.target.src =
                    "https://via.placeholder.com/300x200?text=No+Image";
                }}
              />

              <View style={styles.cardBody}>
                <Text style={styles.title} numberOfLines={2}>
                  {news.title}
                </Text>
                <Text style={styles.date}>
                  Published on {formatDate(news.createdAt)}
                </Text>

                <Text style={styles.excerpt} numberOfLines={3}>
                  {news.content
                    ? news.content.replace(/<[^>]+>/g, "").slice(0, 120) +
                    "..."
                    : "No content available"}
                </Text>

                <Text style={styles.readMore}>Read More →</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {totalPages > 1 && (
        <View style={styles.pagination}>
          <TouchableOpacity
            disabled={currentPage === 1}
            onPress={() => setCurrentPage(currentPage - 1)}
            style={[styles.pageBtn, currentPage === 1 && styles.disabled]}
          >
            <Text style={styles.pageText}>Previous</Text>
          </TouchableOpacity>

          <Text style={styles.pageIndicator}>
            {currentPage} / {totalPages}
          </Text>

          <TouchableOpacity
            disabled={currentPage === totalPages}
            onPress={() => setCurrentPage(currentPage + 1)}
            style={[
              styles.pageBtn,
              currentPage === totalPages && styles.disabled,
            ]}
          >
            <Text style={styles.pageText}>Next</Text>
          </TouchableOpacity>
        </View>
      )}
      <View style={{ height: 60 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: "#F3F8FF" },
  header: { fontSize: 26, fontFamily: 'Poppins-ExtraBold', color: "#35095E", marginBottom: 20 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: width / 2 - 24,
    backgroundColor: "white",
    borderRadius: 14,
    marginBottom: 16,
    overflow: "hidden",
    elevation: 4,
  },
  image: { width: "100%", height: 120, backgroundColor: "#ddd" },
  cardBody: { padding: 10 },
  title: { fontSize: 15, fontFamily: 'Poppins-Bold', color: "#35095E" },
  date: { color: "#6b7280", fontSize: 11, marginVertical: 4 },
  excerpt: { color: "#475569", fontSize: 12 },
  readMore: { marginTop: 8, color: "#35095E", fontFamily: 'Poppins-SemiBold' },
  pagination: {
    marginVertical: 20,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 18,
  },
  pageBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#35095E",
    borderRadius: 10,
  },
  pageText: { color: "white", fontFamily: 'Poppins-SemiBold' },
  disabled: { opacity: 0.4 },
  pageIndicator: { fontSize: 16, fontFamily: 'Poppins-Bold', color: "#333" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  error: { color: "red", fontSize: 16 },
  retry: {
    marginTop: 10,
    backgroundColor: "#35095E",
    padding: 10,
    borderRadius: 8,
  },
  retryText: { color: "white" },
  noNews: { textAlign: "center", fontSize: 16, marginTop: 40, color: "#666" },
});
