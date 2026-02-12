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
import { useNavigation } from "@react-navigation/native";
import { fetchBanners } from "../utils/api";
import { useSubscription } from "../contexts/SubscriptionContext";
import { IMAGE_BASE_URL } from '../config';

const { width } = Dimensions.get("window");

export default function BannerCarousel() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentHeight, setCurrentHeight] = useState(200);
  const [bannerHeights, setBannerHeights] = useState({});
  const { subscriptionStatus, isTrialActive, isTrialExpired } = useSubscription();
  const navigation = useNavigation();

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

            // Handle active trial and trial expired targets
            if (b.targetUser === 'ACTIVE_TRIAL') return isTrialActive;
            if (b.targetUser === 'TRIAL_EXPIRED') return isTrialExpired;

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

          // Track which banners have valid images
          const validBannerIndices = new Set();
          let loadedCount = 0;

          // Pre-calculate heights for all sorted banners
          sorted.forEach((banner, index) => {
            const imgUrl = `${IMAGE_BASE_URL}${banner.imageUrl}`;
            Image.getSize(
              imgUrl,
              (w, h) => {
                // Success - image exists and is valid
                const screenWidth = width - 32; // minus padding
                const aspectRatio = h / w;
                const calculatedHeight = screenWidth * aspectRatio;

                validBannerIndices.add(index);
                loadedCount++;

                setBannerHeights(prev => {
                  const newHeights = { ...prev, [index]: calculatedHeight };
                  // Set initial height if it's the first valid banner
                  if (validBannerIndices.size === 1) {
                    setCurrentHeight(calculatedHeight);
                  }
                  return newHeights;
                });

                // After all banners processed, filter out invalid ones
                if (loadedCount === sorted.length) {
                  const validBanners = sorted.filter((_, idx) => validBannerIndices.has(idx));
                  setBanners(validBanners);
                }
              },
              (err) => {
                // Error - image missing or invalid (404, etc.)
                console.warn(`⚠️ Skipping banner ${banner.id} (${banner.title}): Image not found`);
                loadedCount++;

                // After all banners processed, filter out invalid ones
                if (loadedCount === sorted.length) {
                  const validBanners = sorted.filter((_, idx) => validBannerIndices.has(idx));
                  setBanners(validBanners);
                }
              }
            );
          });

          // If no banners to process, set empty array immediately
          if (sorted.length === 0) {
            setBanners([]);
          }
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
  }, [subscriptionStatus, isTrialActive, isTrialExpired]);

  const handleIndexChanged = (index) => {
    const height = bannerHeights[index];
    if (height) {
      setCurrentHeight(height);
    }
  };

  /**
   * Handle banner press - supports both external URLs and in-app navigation
   * @param {string} redirectUrl - URL or screen name to navigate to
   * 
   * Supported formats:
   * - External URL: "https://example.com" or "http://example.com"
   * - Screen name: "Subscription", "UserSettings", etc.
   * - Screen with params: "NewsDetail?id=123"
   */
  const handleBannerPress = (redirectUrl) => {
    if (!redirectUrl) return;

    try {
      // Check if it's an external URL
      if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://')) {
        // Open external URL in browser
        Linking.openURL(redirectUrl);
      } else {
        // Handle in-app navigation
        // Parse screen name and parameters
        const [screenName, queryString] = redirectUrl.split('?');

        // Parse query parameters if they exist
        let params = {};
        if (queryString) {
          queryString.split('&').forEach(param => {
            const [key, value] = param.split('=');
            params[decodeURIComponent(key)] = decodeURIComponent(value);
          });
        }

        // Navigate to the screen
        if (Object.keys(params).length > 0) {
          navigation.navigate(screenName, params);
        } else {
          navigation.navigate(screenName);
        }

        console.log(`✅ Banner navigation: ${screenName}`, params);
      }
    } catch (error) {
      console.error('❌ Banner navigation error:', error);
      console.error('Failed to navigate to:', redirectUrl);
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
              onPress={() => handleBannerPress(item.redirectUrl)}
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
