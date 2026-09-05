// src/utils/cache.js
// Cache utility for storing API responses with TTL (Time To Live)

import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_PREFIX = '@cache_';

/**
 * Cache configuration with TTL in milliseconds
 */
export const CACHE_CONFIG = {
    // Static data - rarely changes
    PORTIONS: 7 * 24 * 60 * 60 * 1000,      // 7 days
    SUBJECTS: 7 * 24 * 60 * 60 * 1000,      // 7 days
    CHAPTERS: 7 * 24 * 60 * 60 * 1000,      // 7 days
    TOPICS: 7 * 24 * 60 * 60 * 1000,        // 7 days
    QUESTION_TYPES: 7 * 24 * 60 * 60 * 1000, // 7 days
    FREE_MATERIALS: 7 * 24 * 60 * 60 * 1000, // 7 days

    // Dynamic data - changes more frequently
    QUESTIONS: 24 * 60 * 60 * 1000,         // 1 day
    USER_DATA: 5 * 60 * 1000,               // 5 minutes
    BANNERS: 60 * 60 * 1000,                // 1 hour
    NEWS: 60 * 60 * 1000,                   // 1 hour

    // AI Dictionary - which terms map to a question can grow as new
    // batches run, term explanations themselves essentially never change
    // once generated (short of a manual admin edit)
    DICTIONARY_TERMS: 24 * 60 * 60 * 1000,       // 1 day
    DICTIONARY_EXPLANATION: 7 * 24 * 60 * 60 * 1000, // 7 days

    // Regional Language Translation — same "essentially static once
    // generated" reasoning as DICTIONARY_EXPLANATION above.
    QUESTION_TRANSLATION: 7 * 24 * 60 * 60 * 1000, // 7 days

    // Default fallback
    DEFAULT: 60 * 60 * 1000,                // 1 hour
};

/**
 * Set data in cache with expiration time
 * @param {string} key - Cache key
 * @param {any} data - Data to cache
 * @param {number} ttl - Time to live in milliseconds
 */
export const setCache = async (key, data, ttl = CACHE_CONFIG.DEFAULT) => {
    try {
        const cacheData = {
            data,
            timestamp: Date.now(),
            expiresAt: Date.now() + ttl,
        };

        await AsyncStorage.setItem(
            `${CACHE_PREFIX}${key}`,
            JSON.stringify(cacheData)
        );

        console.log(`✅ Cached: ${key} (expires in ${Math.round(ttl / 1000 / 60)} minutes)`);
        return true;
    } catch (error) {
        console.error(`❌ Cache set error for ${key}:`, error);
        return false;
    }
};

/**
 * Get data from cache if not expired
 * @param {string} key - Cache key
 * @returns {any|null} - Cached data or null if expired/not found
 */
export const getCache = async (key) => {
    try {
        const cached = await AsyncStorage.getItem(`${CACHE_PREFIX}${key}`);

        if (!cached) {
            console.log(`⚠️ Cache miss: ${key}`);
            return null;
        }

        const cacheData = JSON.parse(cached);
        const now = Date.now();

        // Check if cache is expired
        if (now > cacheData.expiresAt) {
            console.log(`⏰ Cache expired: ${key}`);
            await clearCache(key); // Clean up expired cache
            return null;
        }

        const ageMinutes = Math.round((now - cacheData.timestamp) / 1000 / 60);
        console.log(`✅ Cache hit: ${key} (age: ${ageMinutes} minutes)`);
        return cacheData.data;
    } catch (error) {
        console.error(`❌ Cache get error for ${key}:`, error);
        return null;
    }
};

/**
 * Clear specific cache entry
 * @param {string} key - Cache key to clear
 */
export const clearCache = async (key) => {
    try {
        await AsyncStorage.removeItem(`${CACHE_PREFIX}${key}`);
        console.log(`🗑️ Cleared cache: ${key}`);
        return true;
    } catch (error) {
        console.error(`❌ Cache clear error for ${key}:`, error);
        return false;
    }
};

/**
 * Clear all cache entries
 */
export const clearAllCache = async () => {
    try {
        const keys = await AsyncStorage.getAllKeys();
        const cacheKeys = keys.filter(key => key.startsWith(CACHE_PREFIX));

        if (cacheKeys.length > 0) {
            await AsyncStorage.multiRemove(cacheKeys);
            console.log(`🗑️ Cleared ${cacheKeys.length} cache entries`);
        }

        return true;
    } catch (error) {
        console.error('❌ Clear all cache error:', error);
        return false;
    }
};

/**
 * Get cache statistics
 * @returns {Object} - Cache stats including size and count
 */
export const getCacheStats = async () => {
    try {
        const keys = await AsyncStorage.getAllKeys();
        const cacheKeys = keys.filter(key => key.startsWith(CACHE_PREFIX));

        let totalSize = 0;
        const entries = [];

        for (const key of cacheKeys) {
            const value = await AsyncStorage.getItem(key);
            if (value) {
                const size = new Blob([value]).size;
                totalSize += size;

                try {
                    const cacheData = JSON.parse(value);
                    entries.push({
                        key: key.replace(CACHE_PREFIX, ''),
                        size,
                        timestamp: cacheData.timestamp,
                        expiresAt: cacheData.expiresAt,
                        isExpired: Date.now() > cacheData.expiresAt,
                    });
                } catch (e) {
                    // Skip invalid entries
                }
            }
        }

        return {
            count: cacheKeys.length,
            totalSize,
            totalSizeMB: (totalSize / 1024 / 1024).toFixed(2),
            entries,
        };
    } catch (error) {
        console.error('❌ Get cache stats error:', error);
        return { count: 0, totalSize: 0, totalSizeMB: '0.00', entries: [] };
    }
};

/**
 * Check if cache exists and is valid
 * @param {string} key - Cache key
 * @returns {boolean} - True if cache exists and is not expired
 */
export const isCacheValid = async (key) => {
    try {
        const cached = await AsyncStorage.getItem(`${CACHE_PREFIX}${key}`);
        if (!cached) return false;

        const cacheData = JSON.parse(cached);
        return Date.now() <= cacheData.expiresAt;
    } catch (error) {
        return false;
    }
};
