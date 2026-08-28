import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Modal,
    ScrollView,
    ActivityIndicator,
    Alert,
    Dimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useSubscription } from '../contexts/SubscriptionContext';
import { startFreeTrial, getAppSettings } from '../utils/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import TrialActivatedModal from './TrialActivatedModal'; // Import new modal

const SCREEN_HEIGHT = Dimensions.get('window').height;

const DEFAULT_MODAL = {
    title: '🎁 Start Your Free Trial',
    boldLine: 'No payment details required.',
    subLine: 'Get {days} days of Full Premium Access for free!',
    buttonText: 'Start Free Trial',
    features: [
        { icon: 'rocket', text: 'Mark Booster to Improve weak chapters and weak concepts', color: '#F59E0B' },
        { icon: 'analytics', text: 'Personalized weekly and monthly performance analytics', color: '#8B5CF6' },
        { icon: 'book', text: '42000+ NCERT Line by line questions and 35 year PYQs', color: '#3B82F6' },
        { icon: 'extension-puzzle', text: 'Unlimited custom chapter test and Full NEET Test', color: '#10B981' },
        { icon: 'help-circle', text: '10+ Question Types for every NCERT line', color: '#EF4444' },
        { icon: 'document-text', text: 'Full Access to Test Series', color: '#6366F1' },
        { icon: 'close-circle', text: 'Error Book — track and revise your mistakes', color: '#EC4899' },
    ],
};

const PremiumModal = ({ visible, onClose }) => {
    const navigation = useNavigation();
    const { subscriptionStatus, hasUsedTrial, checkStatus, isTrialActive, getDaysRemaining } = useSubscription();
    const [startingTrial, setStartingTrial] = React.useState(false);
    const [modal, setModal] = React.useState(DEFAULT_MODAL);
    const [trialDays, setTrialDays] = React.useState(7);
    const insets = useSafeAreaInsets();

    React.useEffect(() => {
        getAppSettings().then(s => {
            try {
                if (s?.trial_days && Number(s.trial_days) > 0) {
                    setTrialDays(Number(s.trial_days));
                }
                if (s?.trial_modal) {
                    const parsed = JSON.parse(s.trial_modal);
                    setModal({ ...DEFAULT_MODAL, ...parsed, features: parsed.features ?? DEFAULT_MODAL.features });
                } else if (s?.trial_days && Number(s.trial_days) > 0) {
                    setModal(m => ({ ...m, subLine: `Get ${s.trial_days} days of Full Premium Access for free!` }));
                }
            } catch {}
        }).catch(() => {});
    }, []);

    // Show trial promotion only for REGISTERED users who haven't used trial
    const showTrialPromotion = subscriptionStatus === 'REGISTERED' && !hasUsedTrial;
    const isTrial = isTrialActive;
    const daysLeft = getDaysRemaining();

    const renderFeatures = () => (
        modal.features.map((feature, index) => (
            <View key={index} style={styles.benefitItem}>
                <View style={[styles.benefitIconContainer, { backgroundColor: (feature.color || '#888') + '20' }]}>
                    <Icon name={feature.icon || 'checkmark-circle'} size={20} color={feature.color || '#888'} />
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
            Alert.alert('Success', `🎉 Your free trial has been activated!`);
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
                        <View style={styles.modalHeader}>
                            <LinearGradient
                                colors={['#10B981', '#059669']}
                                style={StyleSheet.absoluteFill}
                            />
                            <Text style={styles.modalTitle}>{modal.title}</Text>
                            <Text style={styles.modalSubtitle}>
                                <Text style={{ fontFamily: 'Poppins-Bold', fontSize: 18, paddingBottom: 5 }}>{modal.boldLine}</Text>{"\n"} {"\n"}
                                {modal.subLine.replace('{days}', trialDays)}
                            </Text>
                        </View>

                        <ScrollView
                            style={styles.modalScroll}
                            contentContainerStyle={[styles.modalBody, { paddingBottom: Math.max(insets.bottom, 20) }]}
                            showsVerticalScrollIndicator={false}
                        >
                            {renderFeatures()}

                            <TouchableOpacity
                                style={[styles.modalTrialButton, startingTrial && { opacity: 0.6 }]}
                                onPress={handleStartTrial}
                                disabled={startingTrial}
                            >
                                <LinearGradient
                                    colors={['#10B981', '#059669']}
                                    style={StyleSheet.absoluteFill}
                                />
                                <View style={styles.modalTrialButtonGradient}>
                                    {startingTrial ? (
                                        <ActivityIndicator color="#fff" />
                                    ) : (
                                        <>
                                            <Text style={styles.modalTrialButtonEmoji}>🎁</Text>
                                            <Text style={styles.modalTrialButtonText}>
                                                {modal.buttonText}
                                            </Text>
                                        </>
                                    )}
                                </View>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.modalCancelButton}
                                onPress={onClose}
                            >
                                <Text style={styles.modalCancelButtonText}>Maybe Later</Text>
                            </TouchableOpacity>
                        </ScrollView>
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
                    <View style={styles.modalHeader}>
                        <LinearGradient
                            colors={isTrial ? ['#F59E0B', '#D97706'] : ['#667eea', '#764ba2']}
                            style={StyleSheet.absoluteFill}
                        />
                        <Text style={styles.modalTitle} numberOfLines={1} adjustsFontSizeToFit>
                            {isTrial ? 'Free Trial Active ⚡️' : '🚀 Upgrade to Premium'}
                        </Text>
                        <Text style={styles.modalSubtitle}>
                            {isTrial
                                ? `You have ${daysLeft} days remaining in your trial`
                                : 'Get unlimited access to all features'}
                        </Text>
                    </View>

                    <ScrollView
                        style={styles.modalScroll}
                        contentContainerStyle={[styles.modalBody, { paddingBottom: Math.max(insets.bottom, 20) }]}
                        showsVerticalScrollIndicator={false}
                    >
                        {renderFeatures()}

                        <TouchableOpacity
                            style={styles.modalUpgradeButton}
                            onPress={handleViewPlans}
                        >
                            <LinearGradient
                                colors={['#667eea', '#764ba2']}
                                style={StyleSheet.absoluteFill}
                            />
                            <View style={styles.modalUpgradeButtonGradient}>
                                <Text style={styles.modalUpgradeButtonText}>
                                    View Plans
                                </Text>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.modalCancelButton}
                            onPress={onClose}
                        >
                            <Text style={styles.modalCancelButtonText}>Maybe Later</Text>
                        </TouchableOpacity>
                    </ScrollView>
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
        height: SCREEN_HEIGHT * 0.85,
    },
    modalHeader: {
        padding: 30,
        alignItems: 'center',
    },
    modalScroll: {
        flexGrow: 1,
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