import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Modal,
    ActivityIndicator,
    Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useSubscription } from '../contexts/SubscriptionContext';
import { startFreeTrial } from '../utils/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import TrialActivatedModal from './TrialActivatedModal'; // Import new modal

const modalFeatures = [
    { icon: 'rocket', text: 'Mark Booster to Improve weak chapters and weak concepts', color: '#F59E0B' },
    { icon: 'analytics', text: 'Personalized weekly and monthly performance analytics', color: '#8B5CF6' },
    { icon: 'book', text: '36000+ NCERT Line by line questions and 35 year PYQs', color: '#3B82F6' },
    { icon: 'extension-puzzle', text: 'Unlimited custom chapter test and Full NEET Test', color: '#10B981' },
    { icon: 'help-circle', text: '10+ Question Types for every NCERT line', color: '#EF4444' },
];

const PremiumModal = ({ visible, onClose }) => {
    const navigation = useNavigation();
    const { subscriptionStatus, hasUsedTrial, checkStatus, isTrialActive, getDaysRemaining } = useSubscription();
    const [startingTrial, setStartingTrial] = React.useState(false);
    const insets = useSafeAreaInsets();

    // Show trial promotion only for REGISTERED users who haven't used trial
    const showTrialPromotion = subscriptionStatus === 'REGISTERED' && !hasUsedTrial;
    const isTrial = isTrialActive;
    const daysLeft = getDaysRemaining();

    const renderFeatures = () => (
        modalFeatures.map((feature, index) => (
            <View key={index} style={styles.benefitItem}>
                <View style={[styles.benefitIconContainer, { backgroundColor: feature.color + '20' }]}>
                    <Icon name={feature.icon} size={20} color={feature.color} />
                </View>
                <Text style={styles.benefitText}>{feature.text}</Text>
            </View>
        ))
    );

    const handleStartTrial = async () => {
        try {
            setStartingTrial(true);
            await startFreeTrial();
            await checkStatus();
            Alert.alert('Success', '🎉 Your 10-day free trial has been activated!');
            onClose();
        } catch (e) {
            Alert.alert('Trial Activation Failed', e.response?.data?.message || e.message);
        } finally {
            setStartingTrial(false);
        }
    };

    const handleViewPlans = () => {
        onClose();
        navigation.navigate('Subscription');
    };

    // TRIAL PROMOTION MODAL - For users who haven't used trial
    if (showTrialPromotion) {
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
                            colors={['#10B981', '#059669']}
                            style={styles.modalHeader}
                        >
                            <Text style={styles.modalTitle}>🎁 Start Your Free Trial</Text>
                            <Text style={styles.modalSubtitle}>
                                <Text style={{ fontFamily: 'Poppins-Bold', fontSize: 18, paddingBottom: 5 }}>No payment details required.</Text>{"\n"} {"\n"}
                                Get 10 days of Full Premium Access for free!
                            </Text>
                        </LinearGradient>

                        <View style={[styles.modalBody, { paddingBottom: Math.max(insets.bottom, 20) }]}>
                            {renderFeatures()}

                            <TouchableOpacity
                                style={[styles.modalTrialButton, startingTrial && { opacity: 0.6 }]}
                                onPress={handleStartTrial}
                                disabled={startingTrial}
                            >
                                <LinearGradient
                                    colors={['#10B981', '#059669']}
                                    style={styles.modalTrialButtonGradient}
                                >
                                    {startingTrial ? (
                                        <ActivityIndicator color="#fff" />
                                    ) : (
                                        <>
                                            <Text style={styles.modalTrialButtonEmoji}>🎁</Text>
                                            <Text style={styles.modalTrialButtonText}>
                                                Start Free Trial
                                            </Text>
                                        </>
                                    )}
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
    }

    // PREMIUM UPGRADE MODAL - For users who have used trial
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
                        colors={isTrial ? ['#F59E0B', '#D97706'] : ['#667eea', '#764ba2']}
                        style={styles.modalHeader}
                    >
                        <Text style={styles.modalTitle}>
                            {isTrial ? 'Free Trial Active ⚡️' : '🚀 Upgrade to Premium'}
                        </Text>
                        <Text style={styles.modalSubtitle}>
                            {isTrial
                                ? `You have ${daysLeft} days remaining in your trial`
                                : 'Get unlimited access to all features'}
                        </Text>
                    </LinearGradient>

                    <View style={[styles.modalBody, { paddingBottom: Math.max(insets.bottom, 20) }]}>
                        {renderFeatures()}

                        <TouchableOpacity
                            style={styles.modalUpgradeButton}
                            onPress={handleViewPlans}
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
        fontFamily: 'Poppins-Bold',
        color: '#fff',
        marginBottom: 8,
    },
    modalSubtitle: {
        fontSize: 16,
        color: '#fff',
        opacity: 0.9,
        textAlign: 'center',
    },
    modalBody: {
        padding: 30,
    },
    benefitItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
    },
    benefitIconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    benefitText: {
        fontSize: 15,
        color: '#333',
        flex: 1,
        fontFamily: 'Poppins-Medium',
    },
    modalTrialButton: {
        marginTop: 20,
        borderRadius: 12,
        overflow: 'hidden',
    },
    modalTrialButtonGradient: {
        paddingVertical: 16,
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'center',
    },
    modalTrialButtonEmoji: {
        fontSize: 20,
        marginRight: 8,
    },
    modalTrialButtonText: {
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
        color: '#fff',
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

export default PremiumModal;