import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    Image,
    BackHandler,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';

const UpdateModal = ({ visible, currentVersion, latestVersion, onUpdate }) => {
    // Prevent back button from closing modal
    React.useEffect(() => {
        if (visible) {
            const backHandler = BackHandler.addEventListener('hardwareBackPress', () => true);
            return () => backHandler.remove();
        }
    }, [visible]);

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={() => { }} // Prevent closing
        >
            <View style={styles.overlay}>
                <View style={styles.container}>
                    {/* Header with gradient */}
                    <LinearGradient
                        colors={['#667eea', '#764ba2']}
                        style={styles.header}
                    >
                        <Icon name="cloud-download" size={60} color="#fff" />
                        <Text style={styles.title}>Update Required</Text>
                    </LinearGradient>

                    {/* Content */}
                    <View style={styles.content}>
                        <Text style={styles.message}>
                            A new version of Mitos Learning is available!
                        </Text>

                        <View style={styles.versionContainer}>
                            <View style={styles.versionBox}>
                                <Text style={styles.versionLabel}>Current Version</Text>
                                <Text style={styles.versionText}>{currentVersion}</Text>
                            </View>

                            <Icon name="arrow-forward" size={24} color="#667eea" style={styles.arrow} />

                            <View style={styles.versionBox}>
                                <Text style={styles.versionLabel}>New Version</Text>
                                <Text style={styles.versionTextNew}>{latestVersion}</Text>
                            </View>
                        </View>

                        <Text style={styles.description}>
                            Please update to the latest version to continue using the app with new features and improvements.
                        </Text>

                        {/* Update Button */}
                        <TouchableOpacity
                            style={styles.updateButton}
                            onPress={onUpdate}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={['#10B981', '#059669']}
                                style={styles.updateButtonGradient}
                            >
                                <Icon name="download" size={20} color="#fff" style={styles.buttonIcon} />
                                <Text style={styles.updateButtonText}>Update Now</Text>
                            </LinearGradient>
                        </TouchableOpacity>

                        <Text style={styles.note}>
                            You'll be redirected to Google Play Store
                        </Text>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    container: {
        backgroundColor: '#fff',
        borderRadius: 20,
        width: '100%',
        maxWidth: 400,
        overflow: 'hidden',
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
    },
    header: {
        padding: 30,
        alignItems: 'center',
    },
    title: {
        fontSize: 24,
        fontFamily: 'Poppins-ExtraBold',
        color: '#fff',
        marginTop: 15,
    },
    content: {
        padding: 25,
    },
    message: {
        fontSize: 16,
        color: '#333',
        textAlign: 'center',
        marginBottom: 20,
        fontFamily: 'Poppins-SemiBold',
    },
    versionContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 25,
    },
    versionBox: {
        alignItems: 'center',
        backgroundColor: '#F9FAFB',
        padding: 15,
        borderRadius: 12,
        minWidth: 100,
    },
    versionLabel: {
        fontSize: 12,
        color: '#666',
        marginBottom: 5,
    },
    versionText: {
        fontSize: 18,
        fontFamily: 'Poppins-ExtraBold',
        color: '#333',
    },
    versionTextNew: {
        fontSize: 18,
        fontFamily: 'Poppins-ExtraBold',
        color: '#10B981',
    },
    arrow: {
        marginHorizontal: 15,
    },
    description: {
        fontSize: 14,
        color: '#666',
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 25,
    },
    updateButton: {
        borderRadius: 12,
        overflow: 'hidden',
        marginBottom: 15,
    },
    updateButtonGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
    },
    buttonIcon: {
        marginRight: 10,
    },
    updateButtonText: {
        fontSize: 18,
        fontFamily: 'Poppins-ExtraBold',
        color: '#fff',
    },
    note: {
        fontSize: 12,
        color: '#999',
        textAlign: 'center',
    },
});

export default UpdateModal;
