import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useSubscription } from '../contexts/SubscriptionContext';
import RunningLoader from './RunningLoader';

const SubscriptionGuard = ({ children }) => {
    const { isLoading } = useSubscription();

    if (isLoading) {
        return <RunningLoader />;
    }

    return children;
};

export default SubscriptionGuard;
