import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Utility functions for managing the app rating popup
 */

/**
 * Reset the rating popup state - useful for testing
 */
export const resetRatingPopup = async () => {
    try {
        await AsyncStorage.removeItem('ratingPopupShown');
        await AsyncStorage.setItem('appOpenCount', '0');
        console.log('Rating popup state reset');
    } catch (error) {
        console.error('Error resetting rating popup:', error);
    }
};

/**
 * Force show the rating popup on next app open
 */
export const forceShowRatingPopup = async () => {
    try {
        await AsyncStorage.removeItem('ratingPopupShown');
        await AsyncStorage.setItem('appOpenCount', '5');
        console.log('Rating popup will show on next app restart');
    } catch (error) {
        console.error('Error forcing rating popup:', error);
    }
};

/**
 * Check if rating popup has been shown
 */
export const hasRatingBeenShown = async () => {
    try {
        const shown = await AsyncStorage.getItem('ratingPopupShown');
        return shown === 'true';
    } catch (error) {
        console.error('Error checking rating status:', error);
        return false;
    }
};

/**
 * Get current app open count
 */
export const getAppOpenCount = async () => {
    try {
        const count = await AsyncStorage.getItem('appOpenCount');
        return count ? parseInt(count, 10) : 0;
    } catch (error) {
        console.error('Error getting app open count:', error);
        return 0;
    }
};

/**
 * Manually mark rating as shown (if user rated outside the app)
 */
export const markRatingAsShown = async () => {
    try {
        await AsyncStorage.setItem('ratingPopupShown', 'true');
        console.log('Rating marked as shown');
    } catch (error) {
        console.error('Error marking rating as shown:', error);
    }
};
