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
import { bannerMatchesPlatform } from '../utils/bannerPlatform';

const { width } = Dimensions.get("window");

export default function BannerCarousel({ section = 'HOME' }) {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentHeight, setCurrentHeight] = useState(200);
  const [bannerHeights, setBannerHeights] = useState({});
  const { subscriptionStatus, isTrialActive, isTrialExpired } = useSubscription();
  const navigation = useNavigation();

  useEffect(() => {
    const loadBanners = async () => {
      try {
        const data = await fetchBanners(section);

        console.log("Banner Data:", data);
        if (Array.isArray(data)) {
          const active = data.filter((b) => {
            if (!b.isActive) return false;
            if (!bannerMatchesPlatform(b)) return false;

            let targets;
            try {
              targets = Array.isArray(b.targetUsers)
                ? b.targetUsers
                : JSON.parse(b.targetUsers || '["ALL"]');
            } catch {
              targets = ['ALL'];
            }

            if (targets.includes('ALL')) return true;
            if (targets.includes('ACTIVE_TRIAL') && isTrialActive) return true;
            if (targets.includes('TRIAL_EXPIRED') && isTrialExpired) return true;

            const statusMap = {
              'PREMIUM': 'PREMIUM',
              'TRIAL': 'TRIALED',
              'TRIALED': 'TRIALED',
              'REGISTERED': 'REGISTERED',
              'SUSPENDED': 'SUSPENDED',
            };
            const myStatus = statusMap[subscriptionStatus] || 'REGISTERED';
            return targets.includes(myStatus);
          });

          const sorted = active.sort((a, b) => a.priority - b.priority);

          const DEFAULT_HEIGHT = 200;
          let loadedCount = 0;

          sorted.forEach((banner, index) => {
            const imgUrl = `${IMAGE_BASE_URL}${banner.imageUrl}`;
            Image.getSize(
              imgUrl,
              (w, h) => {
                const screenWidth = width - 32;
                const calculatedHeight = screenWidth * (h / w);
                loadedCount++;

                setBannerHeights(prev => {
                  const newHeights = { ...prev, [index]: calculatedHeight };
                  if (index === 0) setCurrentHeight(calculatedHeight);
                  return newHeights;
                });

                if (loadedCount === sorted.length) setBanners(sorted);
              },
              () => {
                loadedCount++;
                setBannerHeights(prev => ({ ...prev, [index]: DEFAULT_HEIGHT }));
                if (index === 0) setCurrentHeight(DEFAULT_HEIGHT);
                if (loadedCount === sorted.length) setBanners(sorted);
              }
            );
          });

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
  }, [subscriptionStatus, isTrialActive, isTrialExpired, section]);

  const handleIndexChanged = (index) => {
    const height = bannerHeights[index];
    if (height) {
      setCurrentHeight(height);
    }
  };

  const handleBannerPress = (redirectUrl) => {
    if (!redirectUrl) return;

    try {
      if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://')) {
        Linking.openURL(redirectUrl);
      } else {
        const [screenName, queryString] = redirectUrl.split('?');

        let params = {};
        if (queryString) {
          queryString.split('&').forEach(param => {
            const [key, value] = param.split('=');
            params[decodeURIComponent(key)] = decodeURIComponent(value);
          });
        }

        if (Object.keys(params).length > 0) {
          navigation.navigate(screenName, params);
        } else {
          navigation.navigate(screenName);
        }
      }
    } catch (error) {
      console.error('Banner navigation error:', error);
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
        key={banners.map(b => b.id).join('-')}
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
    overflow: 'hidden',
    paddingHorizontal: 16,
    marginTop: 12,
  },
  slide: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    overflow: 'hidden',
  },
  bannerImage: {
    width: '100%',
    borderRadius: 14,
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
