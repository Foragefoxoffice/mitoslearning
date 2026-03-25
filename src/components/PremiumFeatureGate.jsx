import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Modal,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useNavigation } from '@react-navigation/native';

/**
 * Component to gate premium features
 * Usage: Wrap premium content with this component
 * 
 * Example:
 * <PremiumFeatureGate featureName="Advanced Analytics">
 *   <YourPremiumContent />
 * </PremiumFeatureGate>
 */
const PremiumFeatureGate = ({ children, featureName = 'Premium Feature' }) => {
    const { isPremium } = useSubscription();
    const navigation = useNavigation();
    const [showPrompt, setShowPrompt] = React.useState(false);

    // If user is premium, show the content
    if (isPremium) {
        return <>{children}</>;
    }

    // Otherwise, show upgrade prompt
    return (
        <>
            <View style={styles.container}>
                <View style={styles.lockOverlay}>
                    <View style={styles.lockIcon}>
                        <Text style={styles.lockEmoji}>🔒</Text>
                    </View>
                    <Text style={styles.lockTitle}>Premium Feature</Text>
                    <Text style={styles.lockDescription}>
                        Unlock {featureName} with Premium
                    </Text>
                    <TouchableOpacity
                        style={styles.upgradeButton}
                        onPress={() => setShowPrompt(true)}
                    >
                        <LinearGradient
                            colors={['#667eea', '#764ba2']}
                            style={styles.upgradeButtonGradient}
                        >
                            <Text style={styles.upgradeButtonText}>Upgrade Now</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>

                {/* Blurred background content */}
                <View style={styles.blurredContent}>
                    {children}
                </View>
            </View>

            {/* Upgrade Modal */}
            <Modal
                visible={showPrompt}
                transparent
                animationType="slide"
                onRequestClose={() => setShowPrompt(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <LinearGradient
                            colors={['#667eea', '#764ba2']}
                            style={styles.modalHeader}
                        >
                            <Text style={styles.modalTitle}>🚀 Upgrade to Premium</Text>
                            <Text style={styles.modalSubtitle}>
                                Get unlimited access to all features
                            </Text>
                        </LinearGradient>

                        <View style={styles.modalBody}>
                            <View style={styles.benefitItem}>
                                <Text style={styles.benefitIcon}>✓</Text>
                                <Text style={styles.benefitText}>Unlimited practice questions</Text>
                            </View>
                            <View style={styles.benefitItem}>
                                <Text style={styles.benefitIcon}>✓</Text>
                                <Text style={styles.benefitText}>Advanced analytics</Text>
                            </View>
                            <View style={styles.benefitItem}>
                                <Text style={styles.benefitIcon}>✓</Text>
                                <Text style={styles.benefitText}>Offline study materials</Text>
                            </View>
                            <View style={styles.benefitItem}>
                                <Text style={styles.benefitIcon}>✓</Text>
                                <Text style={styles.benefitText}>Ad-free experience</Text>
                            </View>
                            <View style={styles.benefitItem}>
                                <Text style={styles.benefitIcon}>✓</Text>
                                <Text style={styles.benefitText}>Priority support</Text>
                            </View>

                            <TouchableOpacity
                                style={styles.modalUpgradeButton}
                                onPress={() => {
                                    setShowPrompt(false);
                                    navigation.navigate('Subscription');
                                }}
                            >
                                <LinearGradient
                                    colors={['#667eea', '#764ba2']}
                                    style={styles.modalUpgradeButtonGradient}
                                >
                                    <Text style={styles.modalUpgradeButtonText}>
                                        View Plans
                                    </Text>
                                </LinearGradient>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.modalCancelButton}
                                onPress={() => setShowPrompt(false)}
                            >
                                <Text style={styles.modalCancelButtonText}>Maybe Later</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'relative',
        flex: 1,
    },
    lockOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        zIndex: 10,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    lockIcon: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#f0f0f0',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    lockEmoji: {
        fontSize: 40,
    },
    lockTitle: {
        fontSize: 24,
        fontFamily: 'Poppins-Bold',
        color: '#1a1a1a',
        marginBottom: 10,
    },
    lockDescription: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        marginBottom: 30,
    },
    upgradeButton: {
        borderRadius: 12,
        overflow: 'hidden',
    },
    upgradeButtonGradient: {
        paddingHorizontal: 40,
        paddingVertical: 16,
    },
    upgradeButtonText: {
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
        color: '#fff',
    },
    blurredContent: {
        opacity: 0.3,
        pointerEvents: 'none',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        overflow: 'hidden',
    },
    modalHeader: {
        padding: 30,
        alignItems: 'center',
    },
    modalTitle: {
        fontSize: 28,
        fontFamily: 'Poppins-Bold',
        color: '#fff',
        marginBottom: 8,
    },
    modalSubtitle: {
        fontSize: 16,
        color: '#fff',
        opacity: 0.9,
    },
    modalBody: {
        padding: 30,
    },
    benefitItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
    },
    benefitIcon: {
        fontSize: 20,
        color: '#4caf50',
        fontFamily: 'Poppins-Bold',
        marginRight: 15,
        width: 30,
    },
    benefitText: {
        fontSize: 16,
        color: '#333',
        flex: 1,
    },
    modalUpgradeButton: {
        marginTop: 20,
        borderRadius: 12,
        overflow: 'hidden',
    },
    modalUpgradeButtonGradient: {
        paddingVertical: 16,
        alignItems: 'center',
    },
    modalUpgradeButtonText: {
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
        color: '#fff',
    },
    modalCancelButton: {
        marginTop: 15,
        paddingVertical: 12,
        alignItems: 'center',
    },
    modalCancelButtonText: {
        fontSize: 16,
        color: '#666',
    },
});

export default PremiumFeatureGate;
