// src/components/BannerCarousel.js
import React, { useEffect, useState } from "react";
import {
  View,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  Linking,
  Text,
} from "react-native";
import Swiper from "react-native-swiper";

const { width } = Dimensions.get("window");
const API_URL = "https://mitoslearning.in";

export default function BannerCarousel() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBanners = async () => {
      try {
        const response = await fetch(`${API_URL}/api/banners`);
        if (!response.ok) throw new Error("Failed to fetch banners");
        const data = await response.json();
        const active = data.filter((b) => b.isActive);
        setBanners(active);
      } catch (error) {
        console.error("Error fetching banners:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBanners();
  }, []);

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color="#2563eb" />
      </View>
    );
  }

  if (!banners.length) {
    return (
      <View style={styles.loader}>
        <Text style={{ color: "#999" }}>No banners available</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Swiper
        autoplay
        showsPagination
        autoplayTimeout={3}
        dotStyle={styles.dot}
        activeDotStyle={styles.activeDot}
        paginationStyle={styles.pagination}
      >
        {banners.map((item) => (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.9}
            // onPress={() => {
            //   if (item.redirectUrl) Linking.openURL(item.redirectUrl);
            // }}
          >
            <Image
              source={{ uri: `${API_URL}${item.imageUrl}` }}
              style={styles.bannerImage}
              resizeMode="contain"
            />
          </TouchableOpacity>
        ))}
      </Swiper>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 100,
    width: '100%' ,
    paddingHorizontal: 16,
  },
  bannerImage: {
    width: '100%',
    height: 80,
    borderRadius: 16,
    alignSelf: "center",
  },
  loader: {
    alignItems: "center",
    justifyContent: "center",
    height: 150,
  },
  dot: {
    backgroundColor: "#ddd",
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 3,
  },
  activeDot: {
    backgroundColor: "#2563eb",
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 3,
  },
  pagination: {
    bottom: 5,
  },
});
