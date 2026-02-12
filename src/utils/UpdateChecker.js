import VersionCheck from 'react-native-version-check';
import { Linking, Platform } from 'react-native';

// Import version from package.json
// Import removed as we use VersionCheck.getCurrentVersion()

class UpdateChecker {
    /**
     * Check if app update is available
     * @returns {Promise<{needsUpdate: boolean, currentVersion: string, latestVersion: string}>}
     */
    static async checkForUpdate() {
        try {
            // Only check on Android (iOS has automatic updates via App Store)
            if (Platform.OS !== 'android') {
                return { needsUpdate: false, currentVersion: '', latestVersion: '' };
            }

            // Get current version from package.json
            // Get current version from native app (build.gradle)
            const currentVersion = VersionCheck.getCurrentVersion() || '1.0.0';
            console.log('📱 Current Version:', currentVersion);

            // Get latest version from Play Store
            let latestVersion;
            try {
                latestVersion = await VersionCheck.getLatestVersion({
                    provider: 'playStore',
                });
                console.log('🆕 Latest Version from Play Store:', latestVersion);
            } catch (error) {
                console.warn('⚠️ Could not fetch Play Store version:', error.message);
                // If we can't check Play Store, assume no update needed
                return { needsUpdate: false, currentVersion, latestVersion: currentVersion };
            }

            // If latestVersion is null or undefined, no update needed
            if (!latestVersion) {
                console.log('ℹ️ No Play Store version found, skipping update check');
                return { needsUpdate: false, currentVersion, latestVersion: currentVersion };
            }

            // Compare versions manually
            const needsUpdate = this.compareVersions(currentVersion, latestVersion);

            console.log(`🔍 Update needed: ${needsUpdate}`);

            return {
                needsUpdate,
                currentVersion,
                latestVersion,
            };
        } catch (error) {
            console.error('❌ Error checking for updates:', error);
            return { needsUpdate: false, currentVersion: '', latestVersion: '' };
        }
    }

    /**
     * Compare two version strings
     * @param {string} current - Current version (e.g., "1.43")
     * @param {string} latest - Latest version (e.g., "1.44")
     * @returns {boolean} - True if update is needed
     */
    static compareVersions(current, latest) {
        if (!current || !latest) return false;

        const currentParts = current.split('.').map(Number);
        const latestParts = latest.split('.').map(Number);

        for (let i = 0; i < Math.max(currentParts.length, latestParts.length); i++) {
            const currentPart = currentParts[i] || 0;
            const latestPart = latestParts[i] || 0;

            if (latestPart > currentPart) return true;
            if (latestPart < currentPart) return false;
        }

        return false; // Versions are equal
    }

    /**
     * Open Play Store for app update
     */
    static openPlayStore() {
        try {
            const packageName = 'com.mitoslearning';
            const playStoreUrl = `market://details?id=${packageName}`;
            const browserUrl = `https://play.google.com/store/apps/details?id=${packageName}`;

            Linking.canOpenURL(playStoreUrl)
                .then((supported) => {
                    if (supported) {
                        Linking.openURL(playStoreUrl);
                    } else {
                        Linking.openURL(browserUrl);
                    }
                })
                .catch((err) => {
                    console.error('❌ Error opening Play Store:', err);
                    Linking.openURL(browserUrl);
                });
        } catch (error) {
            console.error('❌ Error opening Play Store:', error);
        }
    }
}

export default UpdateChecker;
