// src/components/BannerCarousel.js
import React, { useEffect, useState, useRef } from "react";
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
import { fetchBanners } from "../utils/api";
import { useSubscription } from "../contexts/SubscriptionContext";

const { width } = Dimensions.get("window");
const IMAGE_BASE_URL = "https://mitoslearning.in";

export default function BannerCarousel() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentHeight, setCurrentHeight] = useState(200);
  const [bannerHeights, setBannerHeights] = useState({});
  const { subscriptionStatus } = useSubscription();

  useEffect(() => {
    const loadBanners = async () => {
      try {
        const data = await fetchBanners();
        console.log("Banner Data:", data);
        if (Array.isArray(data)) {
          const active = data.filter((b) => {
            if (!b.isActive) return false;
            if (b.platform !== 'MOBILE_APP') return false;
            if (b.targetUser === 'ALL') return true;

            const statusMap = {
              'PREMIUM': 'PREMIUM',
              'TRIAL': 'TRIALED',
              'TRIALED': 'TRIALED',
              'REGISTERED': 'REGISTERED',
              'SUSPENDED': 'SUSPENDED'
            };

            const myStatus = statusMap[subscriptionStatus] || 'REGISTERED';
            return b.targetUser === myStatus;
          });

          // Priority: Lower number = Higher priority (1 shows before 2)
          const sorted = active.sort((a, b) => a.priority - b.priority);
          setBanners(sorted);

          // Pre-calculate heights for all sorted banners
          sorted.forEach((banner, index) => {
            const imgUrl = `${IMAGE_BASE_URL}${banner.imageUrl}`;
            Image.getSize(imgUrl, (w, h) => {
              const screenWidth = width - 32; // minus padding
              const aspectRatio = h / w;
              const calculatedHeight = screenWidth * aspectRatio;

              setBannerHeights(prev => {
                const newHeights = { ...prev, [index]: calculatedHeight };
                // Set initial height if it's the first banner
                if (index === 0) {
                  setCurrentHeight(calculatedHeight);
                }
                return newHeights;
              });
            }, (err) => console.error("Failed to get image size for banner", banner.id, err));
          });
        }
      } catch (error) {
        console.error("Error fetching banners:", error);
      } finally {
        setLoading(false);
      }
    };

    if (subscriptionStatus !== 'loading') {
      loadBanners();
    }
  }, [subscriptionStatus]);

  const handleIndexChanged = (index) => {
    const height = bannerHeights[index];
    if (height) {
      setCurrentHeight(height);
    }
  };

  if (loading) {
    return (
      <View style={[styles.loader, { height: currentHeight }]}>
        <ActivityIndicator color="#6c5ce7" />
      </View>
    );
  }

  if (!banners.length) {
    return null;
  }

  return (
    <View style={[styles.container, { height: currentHeight + 30 }]}>
      <Swiper
        key={banners.map(b => b.id).join('-')} // Force re-render on banner change
        autoplay={true}
        autoplayTimeout={6}
        showsPagination
        dotStyle={styles.dot}
        activeDotStyle={styles.activeDot}
        paginationStyle={styles.pagination}
        removeClippedSubviews={false}
        height={currentHeight}
        onIndexChanged={handleIndexChanged}
        loop={true}
      >
        {banners.map((item, index) => {
          const height = bannerHeights[index] || 200;
          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.9}
              style={styles.slide}
              onPress={() => {
                if (item.redirectUrl) Linking.openURL(item.redirectUrl);
              }}
            >
              <Image
                source={{ uri: `${IMAGE_BASE_URL}${item.imageUrl}` }}
                style={[styles.bannerImage, { height }]}
                resizeMode="contain"
              />
            </TouchableOpacity>
          );
        })}
      </Swiper>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginVertical: 10,
    overflow: 'hidden', // Ensure smooth transition
  },
  slide: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  bannerImage: {
    width: '100%',
    borderRadius: 12,
  },
  loader: {
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    backgroundColor: "rgba(0,0,0,0.2)",
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 3,
  },
  activeDot: {
    backgroundColor: "#6c5ce7",
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 3,
  },
  pagination: {
    bottom: -20,
  },
});
