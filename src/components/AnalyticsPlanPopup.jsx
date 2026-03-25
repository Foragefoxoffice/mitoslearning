import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    StyleSheet,
    Animated,
    Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { COLORS, FONTS, SPACING, SHADOWS, LAYOUT } from '../constants/theme';

const { width } = Dimensions.get('window');

const AnalyticsPlanPopup = ({ visible, onClose }) => {
    const [scaleAnim] = useState(new Animated.Value(0));

    useEffect(() => {
        if (visible) {
            Animated.spring(scaleAnim, {
                toValue: 1,
                tension: 50,
                friction: 7,
                useNativeDriver: true,
            }).start();
        } else {
            scaleAnim.setValue(0);
        }
    }, [visible]);

    if (!visible) return null;

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <Animated.View
                    style={[
                        styles.container,
                        {
                            transform: [{ scale: scaleAnim }],
                        },
                    ]}
                >
                    {/* Icon Container */}
                    <View style={styles.iconContainer}>
                        <View style={styles.iconBg}>
                            <Icon name="rocket" size={40} color="#2563EB" />
                        </View>
                    </View>

                    {/* Title */}
                    <Text style={styles.title}>This is your personalized{'\n'}improvement plan</Text>

                    {/* Description */}
                    <Text style={styles.description}>
                        Based on your test performance, your{'\n'}mark booster shows:
                    </Text>

                    {/* Feature List */}
                    <View style={styles.featureList}>
                        <View style={styles.featureItem}>
                            <Icon name="checkmark-circle" size={24} color="#10B981" />
                            <Text style={styles.featureText}>Which chapters to focus on</Text>
                        </View>
                        <View style={styles.featureItem}>
                            <Icon name="checkmark-circle" size={24} color="#10B981" />
                            <Text style={styles.featureText}>Which chapters to pause</Text>
                        </View>
                        <View style={styles.featureItem}>
                            <Icon name="checkmark-circle" size={24} color="#10B981" />
                            <Text style={styles.featureText}>How to convert effort into marks</Text>
                        </View>
                    </View>

                    {/* Footer Warning */}
                    <Text style={styles.footerText}>
                        Following this plan saves time and prevents{'\n'}wasted practice.
                    </Text>

                    {/* Got It Button */}
                    <TouchableOpacity
                        style={styles.button}
                        onPress={onClose}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.buttonText}>Got It</Text>
                    </TouchableOpacity>
                </Animated.View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: SPACING.lg,
    },
    container: {
        backgroundColor: '#F9F9F7',
        borderRadius: 32,
        padding: 30,
        width: width - 40,
        maxWidth: 360,
        alignItems: 'center',
        ...SHADOWS.md,
    },
    iconContainer: {
        marginBottom: 20,
    },
    iconBg: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#F0F4FF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    title: {
        fontSize: 22,
        fontFamily: 'Poppins-ExtraBold',
        color: '#1F2937',
        textAlign: 'center',
        marginBottom: 10,
        lineHeight: 28,
    },
    description: {
        fontSize: 16,
        color: '#6B7280',
        textAlign: 'center',
        marginBottom: 25,
        lineHeight: 22,
    },
    featureList: {
        width: '100%',
        marginBottom: 25,
        gap: 15,
    },
    featureItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    featureText: {
        fontSize: 16,
        color: '#374151',
        fontFamily: 'Poppins-SemiBold',
    },
    footerText: {
        fontSize: 14,
        color: '#9CA3AF',
        textAlign: 'center',
        fontStyle: 'italic',
        marginBottom: 30,
        lineHeight: 20,
    },
    button: {
        backgroundColor: '#2563EB',
        width: '100%',
        paddingVertical: 16,
        borderRadius: 16,
        alignItems: 'center',
        ...SHADOWS.sm,
    },
    buttonText: {
        color: '#fff',
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
    },
});

export default AnalyticsPlanPopup;
