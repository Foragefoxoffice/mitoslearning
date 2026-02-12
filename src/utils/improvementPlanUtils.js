import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Utility functions for managing the improvement plan popup
 */

/**
 * Check if improvement plan popup has been shown
 */
export const hasImprovementPopupBeenShown = async () => {
    try {
        const shown = await AsyncStorage.getItem('improvementPlanPopupShown');
        return shown === 'true';
    } catch (error) {
        console.error('Error checking improvement popup status:', error);
        return false;
    }
};

/**
 * Mark improvement plan popup as shown
 */
export const markImprovementPopupAsShown = async () => {
    try {
        await AsyncStorage.setItem('improvementPlanPopupShown', 'true');
        console.log('Improvement plan popup marked as shown');
    } catch (error) {
        console.error('Error marking improvement popup as shown:', error);
    }
};

/**
 * Reset improvement plan popup state - useful for testing
 */
export const resetImprovementPopup = async () => {
    try {
        await AsyncStorage.removeItem('improvementPlanPopupShown');
        console.log('Improvement plan popup state reset');
    } catch (error) {
        console.error('Error resetting improvement popup:', error);
    }
};

/**
 * Check if user has completed at least one test
 */
export const hasUserCompletedTest = async () => {
    try {
        const completed = await AsyncStorage.getItem('hasCompletedFirstTest');
        return completed === 'true';
    } catch (error) {
        console.error('Error checking test completion:', error);
        return false;
    }
};

/**
 * Mark that user has completed their first test
 */
export const markFirstTestCompleted = async () => {
    try {
        await AsyncStorage.setItem('hasCompletedFirstTest', 'true');
        console.log('First test marked as completed');
    } catch (error) {
        console.error('Error marking first test as completed:', error);
    }
};
