import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    StyleSheet,
    Animated,
    Dimensions,
    Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Rate, { AndroidMarket } from 'react-native-rate';
import Icon from 'react-native-vector-icons/Ionicons';
import { COLORS, FONTS, SPACING, SHADOWS, LAYOUT } from '../constants/theme';
import { usePractice } from '../contexts/PracticeContext';

const { width } = Dimensions.get('window');

// App Store ID of "Mitos Learning NEET Prep App" (bundle com.mitoslearning.app)
const APPLE_APP_ID = '6787350159';
const STORE_NAME = Platform.OS === 'ios' ? 'App Store' : 'Play Store';
const STORE_URL = Platform.OS === 'ios'
    ? `https://apps.apple.com/app/id${APPLE_APP_ID}?action=write-review`
    : 'https://play.google.com/store/apps/details?id=com.mitoslearning';

const RatingPopup = () => {
    const { showRating, setShowRating } = usePractice();
    const [scaleAnim] = useState(new Animated.Value(0));

    useEffect(() => {
        console.log('DEBUG: RatingPopup showRating state changed:', showRating);
        if (showRating) {
            Animated.spring(scaleAnim, {
                toValue: 1,
                tension: 50,
                friction: 7,
                useNativeDriver: true,
            }).start();
        } else {
            scaleAnim.setValue(0);
        }
    }, [showRating]);

    const handleRateNow = async () => {
        try {
            const options = {
                AppleAppID: APPLE_APP_ID,
                GooglePackageName: 'com.mitoslearning',
                AmazonPackageName: 'com.mitoslearning',
                preferredAndroidMarket: AndroidMarket.Google,
                preferInApp: false,
                openAppStoreIfInAppFails: true,
                fallbackPlatformURL: STORE_URL,
            };

            Rate.rate(options, (success, errorMessage) => {
                if (success) {
                    console.log('User rated the app');
                }
                if (errorMessage) {
                    console.error(`Error: ${errorMessage}`);
                }
            });

            await AsyncStorage.setItem('ratingPopupShown', 'true');
            setShowRating(false);
        } catch (error) {
            console.error('Error opening store:', error);
            setShowRating(false);
        }
    };

    const handleMaybeLater = () => {
        setShowRating(false);
    };

    const handleNoThanks = async () => {
        try {
            await AsyncStorage.setItem('ratingPopupShown', 'true');
            setShowRating(false);
        } catch (error) {
            console.error('Error handling no thanks:', error);
            setShowRating(false);
        }
    };

    if (!showRating) return null;

    return (
        <Modal
            visible={showRating}
            transparent
            animationType="fade"
            onRequestClose={() => setShowRating(false)}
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
                   

                    {/* Title */}
                    <Text style={styles.title}>Enjoying Mitos Learning?</Text>

                    {/* Description */}
                    <Text style={styles.description}>
                        Your feedback helps us improve and reach more students like you!
                    </Text>

                    {/* Star Rating Display */}
                    <View style={styles.starsContainer}>
                        {[1, 2, 3, 4, 5].map((star) => (
                            <Icon
                                key={star}
                                name="star"
                                size={32}
                                color={COLORS.warning}
                                style={styles.star}
                            />
                        ))}
                    </View>

                    {/* Buttons */}
                    <TouchableOpacity
                        style={styles.primaryButton}
                        onPress={handleRateNow}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.primaryButtonText}>Rate on {STORE_NAME}</Text>
                        <Icon name="arrow-forward" size={20} color="#fff" />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.secondaryButton}
                        onPress={handleMaybeLater}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.secondaryButtonText}>Maybe Later</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.textButton}
                        onPress={handleNoThanks}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.textButtonText}>No Thanks</Text>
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
        borderRadius: LAYOUT.borderRadius.xl,
        padding: SPACING.xl,
        width: width - SPACING.xl * 2,
        maxWidth: 400,
        alignItems: 'center',
        ...SHADOWS.lg,
    },
    iconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: `${COLORS.warning}15`,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: SPACING.md,
    },
    title: {
        fontSize: FONTS.sizes.xl,
        fontFamily: 'Poppins-Bold',
        color: COLORS.text.primary,
        marginBottom: SPACING.sm,
        textAlign: 'center',
    },
    description: {
        fontSize: FONTS.sizes.md,
        color: COLORS.text.secondary,
        textAlign: 'center',
        marginBottom: SPACING.lg,
        lineHeight: 22,
    },
    starsContainer: {
        flexDirection: 'row',
        marginBottom: SPACING.xl,
        gap: 8,
    },
    star: {
        marginHorizontal: 2,
    },
    primaryButton: {
        backgroundColor: COLORS.primary,
        paddingVertical: SPACING.md,
        paddingHorizontal: SPACING.xl,
        borderRadius: LAYOUT.borderRadius.lg,
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
        marginBottom: SPACING.sm,
        ...SHADOWS.md,
    },
    primaryButtonText: {
        color: '#fff',
        fontSize: FONTS.sizes.md,
        fontFamily: 'Poppins-Bold',
    },
    secondaryButton: {
        backgroundColor: COLORS.background,
        paddingVertical: SPACING.md,
        paddingHorizontal: SPACING.xl,
        borderRadius: LAYOUT.borderRadius.lg,
        width: '100%',
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: SPACING.xs,
    },
    secondaryButtonText: {
        color: COLORS.text.primary,
        fontSize: FONTS.sizes.md,
        fontFamily: 'Poppins-SemiBold',
        textAlign: 'center',
    },
    textButton: {
        paddingVertical: SPACING.sm,
    },
    textButtonText: {
        color: COLORS.text.secondary,
        fontSize: FONTS.sizes.sm,
        fontFamily: 'Poppins-Medium',
    },
});

export default RatingPopup;
