import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    Image,
    FlatList,
    TouchableOpacity,
    StyleSheet,
    RefreshControl,
    ActivityIndicator,
    Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNotifications } from '../contexts/NotificationContext';
import Icon from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';

const NotificationScreen = ({ navigation }) => {
    const {
        notifications,
        unreadCount,
        isLoading,
        loadNotifications,
        markAsRead,
        markAllAsRead,
    } = useNotifications();

    const [filter, setFilter] = useState('all'); // 'all', 'unread', 'read'
    const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

    useEffect(() => {
        loadNotifications();
    }, []);

    const handleNotificationPress = (notification) => {
        // Mark as read
        if (!notification.isRead) {
            markAsRead(notification.id);
        }

        // Navigate based on notification data if needed
        // if (notification.data?.screen) {
        //     navigation.navigate(notification.data.screen);
        // }
    };

    const filteredNotifications = notifications.filter(n => {
        if (filter === 'unread') return !n.isRead;
        if (filter === 'read') return n.isRead;
        return true;
    });

    const renderNotification = ({ item, index }) => (
        <NotificationCard
            notification={item}
            onPress={() => handleNotificationPress(item)}
            index={index}
        />
    );

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.headerShadowWrapper}>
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

                    <View style={styles.headerTitleContainer}>
                        <Text style={styles.headerTitle}>Notifications</Text>
                        {unreadCount > 0 && (
                            <View style={styles.headerBadge}>
                                <Text style={styles.headerBadgeText}>{unreadCount}</Text>
                            </View>
                        )}
                    </View>

                    {unreadCount > 0 && (
                        <TouchableOpacity
                            onPress={markAllAsRead}
                            style={styles.markAllButton}
                        >
                            <Icon name="checkmark-done" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Filter Tabs */}
                <View style={styles.filterContainer}>
                    <TouchableOpacity
                        style={[styles.filterTab, filter === 'all' && styles.filterTabActive]}
                        onPress={() => setFilter('all')}
                    >
                        <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
                            All
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.filterTab, filter === 'unread' && styles.filterTabActive]}
                        onPress={() => setFilter('unread')}
                    >
                        <Text style={[styles.filterText, filter === 'unread' && styles.filterTextActive]}>
                            Unread ({unreadCount})
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.filterTab, filter === 'read' && styles.filterTabActive]}
                        onPress={() => setFilter('read')}
                    >
                        <Text style={[styles.filterText, filter === 'read' && styles.filterTextActive]}>
                            Read
                        </Text>
                    </TouchableOpacity>
                </View>
                </LinearGradient>
            </View>

            {/* Notifications List */}
            {isLoading && notifications.length === 0 ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#667eea" />
                </View>
            ) : filteredNotifications.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <LinearGradient
                        colors={['#667eea20', '#764ba220']}
                        style={styles.emptyIconContainer}
                    >
                        <Icon name="notifications-off-outline" size={64} color="#667eea" />
                    </LinearGradient>
                    <Text style={styles.emptyText}>
                        {filter === 'unread' ? 'No unread notifications' :
                            filter === 'read' ? 'No read notifications' :
                                'No notifications yet'}
                    </Text>
                    <Text style={styles.emptySubtext}>
                        {filter === 'all' ? "You'll see updates and announcements here" :
                            `Switch to "${filter === 'unread' ? 'All' : 'Unread'}" to see more`}
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={filteredNotifications}
                    renderItem={renderNotification}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={[styles.listContent, { paddingBottom: 16 + insets.bottom }]}
                    refreshControl={
                        <RefreshControl
                            refreshing={isLoading}
                            onRefresh={loadNotifications}
                            colors={['#667eea']}
                            tintColor="#667eea"
                        />
                    }
                />
            )}
        </View>
    );
};

// Notification Card Component with Animation
const NotificationCard = ({ notification, onPress, index }) => {
    const [scaleAnim] = useState(new Animated.Value(0));
    const [expanded, setExpanded] = useState(false);

    useEffect(() => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            delay: index * 50,
            useNativeDriver: true,
            tension: 50,
            friction: 7,
        }).start();
    }, []);

    const handlePress = () => {
        setExpanded(!expanded);
        onPress();
    };

    const formatTimestamp = (timestamp) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return date.toLocaleDateString();
    };

    return (
        <Animated.View
            style={[
                styles.cardWrapper,
                { transform: [{ scale: scaleAnim }] }
            ]}
        >
            <TouchableOpacity
                style={[
                    styles.notificationCard,
                    !notification.isRead && styles.unreadCard,
                ]}
                onPress={handlePress}
                activeOpacity={0.7}
            >
                <View style={[
                    styles.iconContainer,
                    !notification.isRead && styles.iconContainerUnread
                ]}>
                    <Icon
                        name={notification.isRead ? 'mail-open' : 'mail-unread'}
                        size={24}
                        color={notification.isRead ? '#9CA3AF' : '#667eea'}
                    />
                </View>

                <View style={styles.contentContainer}>
                    <Text style={[styles.title, !notification.isRead && styles.unreadTitle]}>
                        {notification.title}
                    </Text>
                    <Text style={styles.message} numberOfLines={expanded ? undefined : 2}>
                        {notification.finalMessage || notification.message}
                    </Text>
                    {notification.imageUrl ? (
                        <Image
                            source={{ uri: notification.imageUrl }}
                            style={styles.notifImage}
                            resizeMode="cover"
                        />
                    ) : null}
                    <View style={styles.footer}>
                        <Icon name="time-outline" size={14} color="#9CA3AF" />
                        <Text style={styles.timestamp}>
                            {formatTimestamp(notification.createdAt)}
                        </Text>
                        <Text style={[styles.timestamp, { marginLeft: 'auto', color: '#667eea' }]}>
                            {expanded ? 'Show Less' : 'Tap to Expand'}
                        </Text>
                    </View>
                </View>

                {!notification.isRead && <View style={styles.unreadDot} />}
            </TouchableOpacity>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    notifImage: {
        width: '100%',
        height: 160,
        borderRadius: 10,
        marginTop: 8,
        marginBottom: 4,
        backgroundColor: '#F3F4F6',
    },
    headerShadowWrapper: {
        shadowColor: '#667eea',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    header: {
        paddingBottom: 16,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        overflow: 'hidden',
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        marginBottom: 16,
    },
    backButton: {
        padding: 8,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    headerTitleContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        marginLeft: 12,
    },
    headerTitle: {
        fontSize: 24,
        fontFamily: 'Poppins-Bold',
        color: '#FFFFFF',
    },
    headerBadge: {
        backgroundColor: '#FF6B6B',
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 2,
        marginLeft: 8,
    },
    headerBadgeText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontFamily: 'Poppins-Bold',
    },
    markAllButton: {
        padding: 8,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    filterContainer: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        gap: 8,
    },
    filterTab: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    filterTabActive: {
        backgroundColor: '#FFFFFF',
    },
    filterText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontFamily: 'Poppins-SemiBold',
    },
    filterTextActive: {
        color: '#667eea',
    },
    listContent: {
        padding: 16,
    },
    cardWrapper: {
        marginBottom: 12,
    },
    notificationCard: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 3,
    },
    unreadCard: {
        backgroundColor: '#F0F4FF',
        borderLeftWidth: 4,
        borderLeftColor: '#667eea',
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#F3F4F6',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    iconContainerUnread: {
        backgroundColor: '#E0E7FF',
    },
    contentContainer: {
        flex: 1,
    },
    title: {
        fontSize: 16,
        fontFamily: 'Poppins-SemiBold',
        color: '#374151',
        marginBottom: 4,
    },
    unreadTitle: {
        color: '#1F2937',
        fontFamily: 'Poppins-Bold',
    },
    message: {
        fontSize: 14,
        color: '#6B7280',
        lineHeight: 20,
        marginBottom: 8,
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    timestamp: {
        fontSize: 12,
        color: '#9CA3AF',
    },
    unreadDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#667eea',
        marginLeft: 8,
        alignSelf: 'center',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 32,
    },
    emptyIconContainer: {
        width: 120,
        height: 120,
        borderRadius: 60,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
    },
    emptyText: {
        fontSize: 20,
        fontFamily: 'Poppins-Bold',
        color: '#374151',
        marginBottom: 8,
        textAlign: 'center',
    },
    emptySubtext: {
        fontSize: 14,
        color: '#9CA3AF',
        textAlign: 'center',
    },
});

export default NotificationScreen;
