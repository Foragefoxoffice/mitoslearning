import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';

const TrialActivatedModal = ({ visible, onClose }) => {
    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <LinearGradient
                        colors={['#10B981', '#059669']}
                        style={styles.modalHeader}
                    >
                        <View style={styles.iconContainer}>
                            <Icon name="rocket" size={40} color="#10B981" />
                        </View>
                    </LinearGradient>

                    <View style={styles.modalBody}>
                        <Text style={styles.title}>You're In! 🚀</Text>
                        <Text style={styles.message}>
                            Your <Text style={styles.bold}>10-Day Free Trial</Text> is now active.
                        </Text>
                        <Text style={styles.subMessage}>
                            Enjoy unlimited access to all premium features, tests, and analytics.
                        </Text>

                        <TouchableOpacity
                            style={styles.button}
                            onPress={onClose}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={['#10B981', '#059669']}
                                style={styles.gradient}
                            >
                                <Text style={styles.buttonText}>Start Learning</Text>
                                <Icon name="arrow-forward" size={20} color="#fff" />
                            </LinearGradient>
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
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        width: '100%',
        maxWidth: 340,
        backgroundColor: '#fff',
        borderRadius: 24,
        overflow: 'hidden',
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
    },
    modalHeader: {
        height: 100,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 40,
    },
    iconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'absolute',
        bottom: -40,
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    modalBody: {
        paddingHorizontal: 30,
        paddingBottom: 30,
        paddingTop: 10,
        alignItems: 'center',
    },
    title: {
        fontSize: 26,
        fontFamily: 'Poppins-ExtraBold',
        color: '#1F2937',
        marginBottom: 12,
        textAlign: 'center',
    },
    message: {
        fontSize: 16,
        color: '#4B5563',
        textAlign: 'center',
        marginBottom: 8,
        lineHeight: 22,
    },
    subMessage: {
        fontSize: 14,
        color: '#6B7280',
        textAlign: 'center',
        marginBottom: 24,
        lineHeight: 20,
    },
    bold: {
        fontFamily: 'Poppins-Bold',
        color: '#059669',
    },
    button: {
        width: '100%',
        borderRadius: 16,
        overflow: 'hidden',
        marginTop: 8,
    },
    gradient: {
        paddingVertical: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    buttonText: {
        color: '#fff',
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
    },
});

export default TrialActivatedModal;
