import React from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, StatusBar,
    Linking, Dimensions, ActivityIndicator, ScrollView,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import { useNavigation } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import { API_BASE_URL } from '../config';
import { getAppSettings } from '../utils/api';

const { width } = Dimensions.get('window');
const PRIMARY = '#512878';
const PURPLE_LIGHT = '#EDE9F6';

const STUDY_TIPS = [
    { icon: 'bulb-outline', text: 'Review your Error Book — weak spots are your fastest score gains.' },
    { icon: 'time-outline', text: 'Even 10 minutes of focused revision beats an hour of passive reading.' },
    { icon: 'repeat-outline', text: 'Spaced repetition: revisit yesterday\'s topics before learning new ones.' },
    { icon: 'trophy-outline', text: 'NEET toppers attempt at least 2 mock tests per week.' },
    { icon: 'book-outline', text: 'NCERT first — most NEET questions are directly from NCERT.' },
];

const NoApiScreen = () => {
    const navigation = useNavigation();
    const [isChecking, setIsChecking] = React.useState(false);
    const [telegramLink, setTelegramLink] = React.useState('https://t.me/mitoslearning');
    const tip = React.useMemo(() => STUDY_TIPS[Math.floor(Math.random() * STUDY_TIPS.length)], []);

    React.useEffect(() => {
        getAppSettings().then((s) => {
            if (s?.telegram_link) setTelegramLink(s.telegram_link);
        }).catch(() => {});
    }, []);

    const handleRetry = async () => {
        setIsChecking(true);
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 6000);
            const response = await fetch(`${API_BASE_URL.replace('/api', '')}/`, {
                signal: controller.signal,
            });
            clearTimeout(timeoutId);
            if (response.status === 200) {
                navigation.reset({ index: 0, routes: [{ name: 'MainApp' }] });
            } else {
                throw new Error('not ok');
            }
        } catch {
            setTimeout(() => setIsChecking(false), 800);
        }
    };

    const handleGoBack = () => {
        if (navigation.canGoBack()) {
            navigation.goBack();
        } else {
            navigation.reset({ index: 0, routes: [{ name: 'MainApp' }] });
        }
    };

    return (
        <View style={styles.root}>
            <StatusBar backgroundColor="#F5F0FF" barStyle="dark-content" />
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

                {/* Top illustration area */}
                <View style={styles.topCard}>
                    <LinearGradient colors={['#F5F0FF', '#EDE9F6']} style={StyleSheet.absoluteFill} />
                    <View style={styles.iconCircle}>
                        <Icon name="wifi-outline" size={48} color={PRIMARY} />
                        <View style={styles.iconBadge}>
                            <Icon name="close" size={14} color="#fff" />
                        </View>
                    </View>
                    <Text style={styles.title}>No Connection</Text>
                    <Text style={styles.subtitle}>
                        Check your internet — the app will reconnect automatically once you're back online.
                    </Text>
                </View>

                {/* Study tip card */}
                <View style={styles.tipCard}>
                    <View style={styles.tipRow}>
                        <View style={styles.tipIconWrap}>
                            <Icon name={tip.icon} size={22} color={PRIMARY} />
                        </View>
                        <View style={styles.tipTextWrap}>
                            <Text style={styles.tipLabel}>STUDY TIP</Text>
                            <Text style={styles.tipText}>{tip.text}</Text>
                        </View>
                    </View>
                </View>

                {/* Actions */}
                <TouchableOpacity
                    style={styles.retryBtn}
                    onPress={handleRetry}
                    disabled={isChecking}
                    activeOpacity={0.85}
                >
                    <LinearGradient colors={[PRIMARY, '#3d1e5a']} style={StyleSheet.absoluteFill} />
                    <View style={styles.retryGradient}>
                        {isChecking ? (
                            <ActivityIndicator color="#fff" size="small" />
                        ) : (
                            <>
                                <Icon name="refresh-outline" size={20} color="#fff" />
                                <Text style={styles.retryText}>Try Reconnecting</Text>
                            </>
                        )}
                    </View>
                </TouchableOpacity>

                <TouchableOpacity style={styles.backBtn} onPress={handleGoBack} activeOpacity={0.8}>
                    <Icon name="arrow-back-outline" size={18} color={PRIMARY} />
                    <Text style={styles.backText}>Go Back</Text>
                </TouchableOpacity>

                {/* Divider */}
                <View style={styles.dividerRow}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerLabel}>NEED HELP?</Text>
                    <View style={styles.dividerLine} />
                </View>

                {/* Support options */}
                <View style={styles.supportRow}>
                    <TouchableOpacity
                        style={styles.supportBtn}
                        onPress={() => Linking.openURL(telegramLink)}
                        activeOpacity={0.85}
                    >
                        <View style={[styles.supportIcon, { backgroundColor: '#E0F2FE' }]}>
                            <FontAwesome5 name="telegram-plane" size={20} color="#0EA5E9" />
                        </View>
                        <Text style={styles.supportBtnLabel}>Telegram</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.supportBtn}
                        onPress={() => Linking.openURL('mailto:support@mitoslearning.in')}
                        activeOpacity={0.85}
                    >
                        <View style={[styles.supportIcon, { backgroundColor: '#EEF2FF' }]}>
                            <Icon name="mail-outline" size={20} color="#4F46E5" />
                        </View>
                        <Text style={styles.supportBtnLabel}>Email Us</Text>
                    </TouchableOpacity>
                </View>

                <Text style={styles.footer}>Support available 10 AM – 7 PM</Text>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    scroll: {
        padding: 20,
        paddingBottom: 40,
        alignItems: 'center',
    },
    topCard: {
        width: '100%',
        borderRadius: 24,
        overflow: 'hidden',
        padding: 32,
        alignItems: 'center',
        marginBottom: 20,
    },
    iconCircle: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: '#fff',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
        elevation: 4,
        shadowColor: PRIMARY,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
    },
    iconBadge: {
        position: 'absolute',
        bottom: 6,
        right: 6,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#EF4444',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#fff',
    },
    title: {
        fontSize: 24,
        fontFamily: 'Poppins-Bold',
        color: '#1F1235',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 14,
        fontFamily: 'Poppins-Regular',
        color: '#6B5E8A',
        textAlign: 'center',
        lineHeight: 20,
    },
    tipCard: {
        width: '100%',
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 24,
        borderLeftWidth: 4,
        borderLeftColor: PRIMARY,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
    },
    tipRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
    },
    tipIconWrap: {
        width: 40,
        height: 40,
        borderRadius: 10,
        backgroundColor: PURPLE_LIGHT,
        justifyContent: 'center',
        alignItems: 'center',
        flexShrink: 0,
    },
    tipTextWrap: {
        flex: 1,
    },
    tipLabel: {
        fontSize: 10,
        fontFamily: 'Poppins-Bold',
        color: PRIMARY,
        letterSpacing: 1,
        marginBottom: 3,
    },
    tipText: {
        fontSize: 13,
        fontFamily: 'Poppins-Regular',
        color: '#374151',
        lineHeight: 19,
    },
    retryBtn: {
        width: '100%',
        borderRadius: 14,
        overflow: 'hidden',
        marginBottom: 12,
        elevation: 6,
        shadowColor: PRIMARY,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
    },
    retryGradient: {
        paddingVertical: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    retryText: {
        color: '#fff',
        fontSize: 15,
        fontFamily: 'Poppins-SemiBold',
    },
    backBtn: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 14,
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: PRIMARY,
        marginBottom: 28,
        backgroundColor: '#fff',
    },
    backText: {
        color: PRIMARY,
        fontSize: 15,
        fontFamily: 'Poppins-SemiBold',
    },
    dividerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        marginBottom: 20,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: '#E5E7EB',
    },
    dividerLabel: {
        fontSize: 10,
        fontFamily: 'Poppins-Bold',
        color: '#9CA3AF',
        marginHorizontal: 14,
        letterSpacing: 1,
    },
    supportRow: {
        flexDirection: 'row',
        width: '100%',
        gap: 12,
        marginBottom: 24,
    },
    supportBtn: {
        flex: 1,
        backgroundColor: '#fff',
        borderRadius: 14,
        paddingVertical: 16,
        alignItems: 'center',
        gap: 8,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
    },
    supportIcon: {
        width: 44,
        height: 44,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    supportBtnLabel: {
        fontSize: 13,
        fontFamily: 'Poppins-SemiBold',
        color: '#374151',
    },
    footer: {
        fontSize: 12,
        fontFamily: 'Poppins-Regular',
        color: '#9CA3AF',
    },
});

export default NoApiScreen;
