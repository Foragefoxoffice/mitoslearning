// src/config.js
// Configuration file for API endpoints and environment settings

/**
 * Environment Configuration
 * 
 * To switch between environments:
 * 1. Change the ENVIRONMENT constant below
 * 2. Or use environment variables if available
 */

// Current environment: 'development' | 'production'
const ENVIRONMENT = 'development'; // Change this to switch environments
// const IP_ADDRESS = '192.168.0.102:5008';
/**
 * API Base URLs for different environments
 * const API_URLS = {
    development: {
        // 10.0.2.2 is the Android Emulator's special alias for the host
        // machine's localhost — plain "localhost" here would point at the
        // emulator itself, not your Mac running backend on :5008.
        baseURL: `http://10.0.2.2:5008/api`,
        imageBaseURL: `http://10.0.2.2:5008`,
    },
    production: {
        baseURL: `https://mitoslearning.in/api`,
        imageBaseURL: `https://mitoslearning.in`,
    },
};

 */
const API_URLS = {
    development: {
        baseURL: `https://mitoslearning.in/api`,
        imageBaseURL: `https://mitoslearning.in`,
    },
    production: {
        baseURL: `https://mitoslearning.in/api`,
        imageBaseURL: `https://mitoslearning.in`,
    },
};

/**
 * Get current environment configuration
 */
const getCurrentConfig = () => {
    return API_URLS[ENVIRONMENT] || API_URLS.production;
};

/**
 * Export configuration
 */
const config = getCurrentConfig();

export const API_BASE_URL = config.baseURL;
export const IMAGE_BASE_URL = config.imageBaseURL;
export const CURRENT_ENVIRONMENT = ENVIRONMENT;

// Export default config object
export default {
    API_BASE_URL,
    IMAGE_BASE_URL,
    ENVIRONMENT: CURRENT_ENVIRONMENT,

    // Other app-wide constants
    CACHE_TTL: 5 * 60 * 1000, // 5 minutes
    REFRESH_TOKEN_BUFFER: 60_000, // 1 minute before expiry

    // Feature flags
    FEATURES: {
        ENABLE_ANALYTICS: true,
        ENABLE_NOTIFICATIONS: true,
        ENABLE_CACHING: true,
    },
};
