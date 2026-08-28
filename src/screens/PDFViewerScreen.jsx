import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Dimensions,
    ActivityIndicator,
    Platform,
} from 'react-native';
import Pdf from 'react-native-pdf';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';


const PDFViewerScreen = ({ route, navigation }) => {
    const { url, title, testId, testName, packageTitle } = route.params;
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [progress, setProgress] = useState(0); // ✅ Progress state
    const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#667eea', '#764ba2']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.header, { paddingTop: insets.top + 16 }]}
            >
                <View style={styles.headerContent}>
                    <TouchableOpacity
                        onPress={() => navigation.goBack()}
                        style={styles.backButton}
                    >
                        <Icon name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {title}
                    </Text>
                </View>
            </LinearGradient>

            {error ? (
                <View style={styles.centerContainer}>
                    <Icon name="alert-circle-outline" size={48} color="#EF4444" />
                    <Text style={styles.errorText}>{error}</Text>
                    <TouchableOpacity
                        style={styles.retryButton}
                        onPress={() => navigation.goBack()}
                    >
                        <Text style={styles.retryButtonText}>Go Back</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <View style={{ flex: 1 }}>
                    {loading && (
                        <View style={[styles.centerContainer, StyleSheet.absoluteFill, { zIndex: 10, backgroundColor: '#F7FAFC' }]}>
                            <ActivityIndicator size="large" color="#667eea" />
                            <Text style={styles.loadingText}>Loading PDF... {progress}%</Text>
                        </View>
                    )}
                    <Pdf
                        source={{
                            uri: url,
                            cache: true,
                            expiration: 60 * 60 * 24 * 7 // 7 days
                        }}
                        onLoadProgress={(percent) => {
                            setProgress(Math.round(percent * 100));
                        }}
                        onLoadComplete={(numberOfPages, filePath) => {
                            console.log(`Number of pages: ${numberOfPages}`);
                            setLoading(false);
                        }}
                        onPageChanged={(page, numberOfPages) => {
                            console.log(`Current page: ${page}`);
                        }}
                        onError={(err) => {
                            console.log(err);
                            const errorMessage = err?.message || err?.toString() || "Unknown error";
                            setError(`Failed to render PDF: ${errorMessage}`);
                            setLoading(false);
                        }}
                        onPressLink={(uri) => {
                            console.log(`Link pressed: ${uri}`);
                        }}
                        style={[styles.pdf, { marginBottom: insets.bottom }]}
                        trustAllCerts={false}
                    />

                    {!!testId && (
                        <View style={[styles.startTestBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
                            <TouchableOpacity
                                style={styles.startTestBtn}
                                activeOpacity={0.88}
                                onPress={() => navigation.navigate('TestSeriesTest', { testId, testName, packageTitle })}
                            >
                                <Icon name="play-circle" size={18} color="#fff" />
                                <Text style={styles.startTestText}>Start Test</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F7FAFC',
    },
    header: {
        paddingBottom: 16,
        paddingHorizontal: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 5,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    backButton: {
        marginRight: 12,
        padding: 4,
    },
    headerTitle: {
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
        color: '#FFFFFF',
        flex: 1,
    },
    pdf: {
        flex: 1,
        width: Dimensions.get('window').width,
        height: Dimensions.get('window').height,
    },
    startTestBar: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 16,
        paddingTop: 10,
        backgroundColor: 'rgba(255,255,255,0.96)',
        borderTopWidth: 1,
        borderTopColor: '#E5E7EB',
    },
    startTestBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#693f86',
        borderRadius: 14,
        paddingVertical: 13,
    },
    startTestText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontFamily: 'Poppins-Bold',
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 16,
        color: '#667eea',
        fontFamily: 'Poppins-Medium',
    },
    errorText: {
        marginTop: 12,
        fontSize: 16,
        color: '#EF4444',
        marginBottom: 20,
    },
    retryButton: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        backgroundColor: '#667eea',
        borderRadius: 8,
    },
    retryButtonText: {
        color: '#FFFFFF',
        fontFamily: 'Poppins-SemiBold',
    },
});

export default PDFViewerScreen;
