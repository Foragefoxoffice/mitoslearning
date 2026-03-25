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
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { COLORS, FONTS, SPACING, SHADOWS, LAYOUT } from '../constants/theme';

const { width } = Dimensions.get('window');

const ImprovementPlanPopup = ({ visible, onClose }) => {
    const [scaleAnim] = useState(new Animated.Value(0));
    const navigation = useNavigation();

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

    const handleStartTest = async () => {
        // Mark as shown so it doesn't pop up again immediately
        await AsyncStorage.setItem('analyticsImprovementPopupShown', 'true');
        onClose();
        // Navigate to Test tab
        navigation.navigate("Home", { tab: "test" });
    };

    const handleDoItLater = async () => {
        try {
            // Mark as shown
            await AsyncStorage.setItem('analyticsImprovementPopupShown', 'true');
            onClose();
        } catch (error) {
            console.error('Error closing popup:', error);
            onClose();
        }
    };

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
                    {/* Icon */}
                    <View style={styles.iconContainer}>
                        <Icon name="trending-up" size={40} color={COLORS.primary} />
                    </View>

                    {/* Title */}
                    <Text style={styles.title}>Get Your Personalized{'\n'}Improvement Plan</Text>

                    {/* Description */}
                    <Text style={styles.description}>
                        To understand where you're losing marks, we need at least one test attempt. This helps us analyze your weak chapters and question types accurately.
                    </Text>

                    {/* Feature List */}
                    <View style={styles.featureList}>
                        <View style={styles.featureItem}>
                            <Icon name="checkmark-circle" size={22} color="#10B981" />
                            <Text style={styles.featureText}>Identify weak chapters</Text>
                        </View>
                        <View style={styles.featureItem}>
                            <Icon name="checkmark-circle" size={22} color="#10B981" />
                            <Text style={styles.featureText}>Track your progress</Text>
                        </View>
                        <View style={styles.featureItem}>
                            <Icon name="checkmark-circle" size={22} color="#10B981" />
                            <Text style={styles.featureText}>Get personalized tips</Text>
                        </View>
                    </View>

                    {/* Buttons */}
                    <TouchableOpacity
                        style={styles.primaryButton}
                        onPress={handleStartTest}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.primaryButtonText}>Start a Test</Text>
                        <Icon name="arrow-forward" size={20} color="#fff" />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.secondaryButton}
                        onPress={handleDoItLater}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.secondaryButtonText}>Do It Later</Text>
                    </TouchableOpacity>
                </Animated.View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: SPACING.lg,
    },
    container: {
        backgroundColor: COLORS.surface,
        borderRadius: 24,
        padding: SPACING.xl,
        width: width - SPACING.xl * 2,
        maxWidth: 360,
        alignItems: 'center',
        ...SHADOWS.lg,
    },
    iconContainer: {
        width: 70,
        height: 70,
        borderRadius: 35,
        backgroundColor: '#EEF2FF', // Light blue background
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: SPACING.lg,
    },
    title: {
        fontSize: FONTS.sizes.xl,
        fontFamily: 'Poppins-ExtraBold', // Extra bold
        color: '#1F2937', // Dark gray
        marginBottom: SPACING.md,
        textAlign: 'center',
        lineHeight: 28,
    },
    description: {
        fontSize: 15,
        color: '#6B7280', // Medium gray
        textAlign: 'center',
        marginBottom: SPACING.xl,
        lineHeight: 22,
    },
    featureList: {
        width: '100%',
        marginBottom: SPACING.xl,
        paddingHorizontal: SPACING.sm,
        gap: 12,
    },
    featureItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    featureText: {
        fontSize: FONTS.sizes.md,
        color: '#374151',
        fontFamily: 'Poppins-SemiBold',
    },
    primaryButton: {
        backgroundColor: '#2563EB', // Bright Blue
        paddingVertical: 14,
        paddingHorizontal: SPACING.xl,
        borderRadius: 12,
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
        ...SHADOWS.md,
    },
    primaryButtonText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Poppins-Bold',
    },
    secondaryButton: {
        backgroundColor: '#F3F4F6',
        paddingVertical: 14,
        paddingHorizontal: SPACING.xl,
        borderRadius: 12,
        width: '100%',
        alignItems: 'center',
    },
    secondaryButtonText: {
        color: '#4B5563',
        fontSize: 16,
        fontFamily: 'Poppins-Bold',
    },
});

export default ImprovementPlanPopup;
