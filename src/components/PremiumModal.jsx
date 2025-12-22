import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Modal,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation } from '@react-navigation/native';

const PremiumModal = ({ visible, onClose }) => {
    const navigation = useNavigation();

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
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
                            <Text style={styles.benefitText}>36,000+ NCERT Line by Line Based Questions</Text>
                        </View>
                        <View style={styles.benefitItem}>
                            <Text style={styles.benefitIcon}>✓</Text>
                            <Text style={styles.benefitText}>Personalised Weak Area Analytics</Text>
                        </View>
                        <View style={styles.benefitItem}>
                            <Text style={styles.benefitIcon}>✓</Text>
                            <Text style={styles.benefitText}>Unlimited Custom & Full Tests</Text>
                        </View>
                        <View style={styles.benefitItem}>
                            <Text style={styles.benefitIcon}>✓</Text>
                            <Text style={styles.benefitText}>Mark Booster and 34+ Years NEET PYQs</Text>
                        </View>
                        <View style={styles.benefitItem}>
                            <Text style={styles.benefitIcon}>✓</Text>
                            <Text style={styles.benefitText}>10+ Question Types for every NCERT line</Text>
                        </View>

                        <TouchableOpacity
                            style={styles.modalUpgradeButton}
                            onPress={() => {
                                onClose();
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
                            onPress={onClose}
                        >
                            <Text style={styles.modalCancelButtonText}>Maybe Later</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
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
        fontWeight: 'bold',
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
        fontWeight: 'bold',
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
        fontWeight: 'bold',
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

export default PremiumModal;