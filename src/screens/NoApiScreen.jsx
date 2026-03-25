import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import SystemNavigationBar from 'react-native-system-navigation-bar';
import LinearGradient from 'react-native-linear-gradient';

const NoApiScreen = () => {
    const navigation = useNavigation();

    const handleRetry = () => {
        // Attempt to go back to the previous screen or reset to Splash/Home
        // Ideally, the app logic should retry the failed request, but a simple
        // reload/navigation reset is a good start.
        navigation.reset({
            index: 0,
            routes: [{ name: 'MainApp' }],
        });
    };

    return (
        <View style={styles.container}>
            <StatusBar backgroundColor="#fff" barStyle="dark-content" />

            <View style={styles.content}>
                <View style={styles.iconContainer}>
                    <Icon name="cloud-offline-outline" size={80} color="#EF4444" />
                </View>

                <Text style={styles.title}>Server Unavailable</Text>
                <Text style={styles.message}>
                    We're having trouble connecting to our servers. Please check your internet connection or try again later.
                </Text>

                <TouchableOpacity
                    style={styles.button}
                    onPress={handleRetry}
                    activeOpacity={0.8}
                >
                    <LinearGradient
                        colors={['#2563EB', '#1D4ED8']}
                        style={styles.gradient}
                    >
                        <Text style={styles.buttonText}>Try Again</Text>
                        <Icon name="refresh" size={20} color="#fff" />
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
        justifyContent: 'center',
        padding: 24,
    },
    content: {
        alignItems: 'center',
    },
    iconContainer: {
        width: 160,
        height: 160,
        backgroundColor: '#FEF2F2',
        borderRadius: 80,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 32,
    },
    title: {
        fontSize: 24,
        fontFamily: 'Poppins-Bold',
        color: '#1F2937',
        marginBottom: 12,
        textAlign: 'center',
    },
    message: {
        fontSize: 16,
        color: '#6B7280',
        textAlign: 'center',
        marginBottom: 40,
        lineHeight: 24,
    },
    button: {
        width: '100%',
        borderRadius: 12,
        overflow: 'hidden',
    },
    gradient: {
        paddingVertical: 16,
        paddingHorizontal: 24,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Poppins-SemiBold',
    },
});

export default NoApiScreen;
