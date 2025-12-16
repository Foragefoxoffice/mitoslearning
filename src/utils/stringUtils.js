import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Replaces template variables in a string with user data.
 * @param {string} message - The message containing placeholders like {{name}}, {{phone}}.
 * @param {object} userData - Object containing user details.
 * @returns {string} - The processed string.
 */
export const replaceTemplateVariables = (message, userData) => {
    if (!message || !userData) return message;

    let replaced = message;
    replaced = replaced.replace(/\{\{name\}\}/g, userData.name || 'User');
    replaced = replaced.replace(/\{\{email\}\}/g, userData.email || '');
    replaced = replaced.replace(/\{\{phone\}\}/g, userData.phoneNumber || '');

    return replaced;
};

/**
 * Fetches user data from storage and processes the notification content.
 * @param {string} title - Notification title.
 * @param {string} body - Notification body.
 * @returns {Promise<{title: string, body: string}>} - Processed title and body.
 */
export const processNotificationContent = async (title, body) => {
    try {
        const name = await AsyncStorage.getItem('userName');
        const email = await AsyncStorage.getItem('userEmail');
        const phone = await AsyncStorage.getItem('userPhone');

        const userData = {
            name: name || 'User',
            email: email || '',
            phoneNumber: phone || '' // Ensure this matches the key expected by replaceTemplateVariables
        };

        return {
            title: replaceTemplateVariables(title, userData),
            body: replaceTemplateVariables(body, userData)
        };
    } catch (error) {
        console.error('Error processing notification content:', error);
        return { title, body }; // Return original on error
    }
};
