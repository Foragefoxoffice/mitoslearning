import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchMyNotifications, markNotificationRead, markAllNotificationsRead } from '../utils/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setNotificationContext } from '../services/notificationService';

const NotificationContext = createContext();

export const useNotifications = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotifications must be used within NotificationProvider');
    }
    return context;
};

import { replaceTemplateVariables } from '../utils/stringUtils';

export const NotificationProvider = ({ children }) => {
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [userData, setUserData] = useState(null);

    // Load user data for template replacement
    useEffect(() => {
        const loadUserData = async () => {
            try {
                const name = await AsyncStorage.getItem('userName');
                const email = await AsyncStorage.getItem('userEmail');
                const phone = await AsyncStorage.getItem('userPhone');

                setUserData({
                    name: name || 'User',
                    email: email || '',
                    phoneNumber: phone || ''
                });
            } catch (error) {
                console.error('Error loading user data:', error);
            }
        };
        loadUserData();
    }, []);

    // Load notifications
    const loadNotifications = async () => {
        try {
            setIsLoading(true);
            const token = await AsyncStorage.getItem('token');
            if (!token) return;

            // Fetch fresh user data for template replacement
            const name = await AsyncStorage.getItem('userName');
            const email = await AsyncStorage.getItem('userEmail');
            const phone = await AsyncStorage.getItem('userPhone');

            const currentUserData = {
                name: name || 'User',
                email: email || '',
                phoneNumber: phone || ''
            };

            const data = await fetchMyNotifications();
            console.log('📥 Raw notifications data:', JSON.stringify(data?.[0], null, 2));

            // Replace template variables and map fields
            const processedData = data.map(notification => ({
                ...notification,
                // Map backend 'read' (0/1) to frontend 'isRead' (boolean)
                isRead: notification.isRead !== undefined ? notification.isRead : (notification.read === 1 || notification.read === true),
                message: replaceTemplateVariables(notification.message, currentUserData),
                title: replaceTemplateVariables(notification.title, currentUserData)
            }));

            setNotifications(processedData);

            // Count unread
            const unread = processedData.filter(n => !n.isRead).length;
            setUnreadCount(unread);
        } catch (error) {
            console.error('Error loading notifications:', error);
        } finally {
            setIsLoading(false);
        }
    };

    // Mark notification as read
    const markAsRead = async (notificationId) => {
        try {
            console.log('📝 Marking notification as read:', notificationId);

            // Update locally first for instant UI feedback
            setNotifications(prev =>
                prev.map(n =>
                    n.id === notificationId ? { ...n, isRead: true } : n
                )
            );
            setUnreadCount(prev => Math.max(0, prev - 1));

            // Call API to mark as read on backend
            const response = await markNotificationRead(notificationId);
            console.log('✅ Mark as read response:', response);
        } catch (error) {
            console.error('❌ Error marking notification as read:', error);
            console.error('Error details:', error.response?.data || error.message);

            // Revert on error
            loadNotifications();
        }
    };

    // Mark all as read
    const markAllAsRead = async () => {
        try {
            console.log('📝 Marking all notifications as read');

            setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
            setUnreadCount(0);

            // Call API to mark all as read
            const response = await markAllNotificationsRead();
            console.log('✅ Mark all as read response:', response);
        } catch (error) {
            console.error('❌ Error marking all as read:', error);
            console.error('Error details:', error.response?.data || error.message);

            // Revert on error
            loadNotifications();
        }
    };

    // Add new notification (for real-time updates)
    const addNotification = async (notification) => {
        // Fetch fresh user data for template replacement
        const name = await AsyncStorage.getItem('userName');
        const email = await AsyncStorage.getItem('userEmail');
        const phone = await AsyncStorage.getItem('userPhone');

        const currentUserData = {
            name: name || 'User',
            email: email || '',
            phoneNumber: phone || ''
        };

        // Replace template variables
        const processedNotification = {
            ...notification,
            message: replaceTemplateVariables(notification.message, currentUserData),
            title: replaceTemplateVariables(notification.title, currentUserData)
        };

        setNotifications(prev => [processedNotification, ...prev]);
        if (!processedNotification.isRead) {
            setUnreadCount(prev => prev + 1);
        }
    };

    // Load on mount and register with notification service
    useEffect(() => {
        loadNotifications();

        // Register this context with the notification service
        setNotificationContext({
            addNotification,
            loadNotifications,
        });

        return () => {
            // Cleanup
            setNotificationContext(null);
        };
    }, [userData]); // Reload when userData changes

    const value = {
        notifications,
        unreadCount,
        isLoading,
        loadNotifications,
        markAsRead,
        markAllAsRead,
        addNotification,
    };

    return (
        <NotificationContext.Provider value={value}>
            {children}
        </NotificationContext.Provider>
    );
};
