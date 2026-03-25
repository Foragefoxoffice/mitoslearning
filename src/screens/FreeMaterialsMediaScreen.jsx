import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    RefreshControl,
    Platform,
    Linking,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchFreeMaterialsByChapter } from '../utils/api';
import RunningLoader from "../components/RunningLoader";

const FreeMaterialsMediaScreen = ({ route, navigation }) => {
    const { chapterId, chapterName, subjectName } = route.params;
    const [materials, setMaterials] = useState([]);
    const [loading, setLoading] = useState(true);
    const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

    const loadMaterials = async () => {
        try {
            setLoading(true);
            const data = await fetchFreeMaterialsByChapter(chapterId);
            setMaterials(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching materials:', error);
            setMaterials([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadMaterials();
    }, [chapterId]);

    const handleMaterialPress = (item) => {
        if (item.type === 'PDF' || item.fileUrl?.endsWith('.pdf')) {
            navigation.navigate('PDFViewer', {
                url: item.fileUrl,
                title: item.title || item.name
            });
        } else if (item.type === 'VIDEO' || item.videoUrl) {
            const url = item.videoUrl || item.fileUrl;
            if (url) {
                Linking.openURL(url).catch(err => console.error("Couldn't load page", err));
            }
        }
    };

    const getIconName = (item) => {
        if (item.type === 'PDF' || item.fileUrl?.endsWith('.pdf')) return 'document-text';
        if (item.type === 'VIDEO' || item.videoUrl) return 'play-circle';
        return 'document';
    };

    const renderItem = ({ item }) => (
        <TouchableOpacity
            style={styles.card}
            onPress={() => handleMaterialPress(item)}
        >
            <View style={[styles.iconContainer, { backgroundColor: item.type === 'VIDEO' ? '#FEE2E2' : '#EFF6FF' }]}>
                <Icon
                    name={getIconName(item)}
                    size={24}
                    color={item.type === 'VIDEO' ? '#EF4444' : '#2563EB'}
                />
            </View>
            <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{item.title || item.name}</Text>
                <Text style={styles.cardSubtitle}>
                    {item.type === 'VIDEO' ? 'Video Class' : 'PDF Document'}
                </Text>
            </View>
            <Icon name="chevron-forward" size={20} color="#9CA3AF" />
        </TouchableOpacity>
    );

    if (loading) {
        return <RunningLoader />;
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Icon name="arrow-back" size={24} color="#1F2937" />
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerTitle} numberOfLines={1}>{chapterName}</Text>
                    <Text style={styles.headerSubtitle}>{subjectName}</Text>
                </View>
            </View>

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#2563EB" />
                </View>
            ) : (
                <FlatList
                    data={materials}
                    renderItem={renderItem}
                    keyExtractor={(item) => (item.id || Math.random()).toString()}
                    contentContainerStyle={[styles.listContent, { paddingBottom: 20 + insets.bottom }]}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={loading} onRefresh={loadMaterials} colors={['#2563EB']} />
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Icon name="folder-open-outline" size={64} color="#D1D5DB" />
                            <Text style={styles.emptyText}>No materials available</Text>
                        </View>
                    }
                />
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F1F8FF',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    backButton: {
        padding: 8,
        marginRight: 8,
    },
    headerTitleContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 18,
        fontFamily: 'Poppins-Bold',
        color: '#111827',
    },
    headerSubtitle: {
        fontSize: 12,
        color: '#6B7280',
    },
    listContent: {
        padding: 20,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#EFF6FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    cardContent: {
        flex: 1,
    },
    cardTitle: {
        fontSize: 16,
        fontFamily: 'Poppins-SemiBold',
        color: '#1F2937',
        marginBottom: 4,
    },
    cardSubtitle: {
        fontSize: 13,
        color: '#6B7280',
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
        marginTop: 50,
    },
    emptyText: {
        marginTop: 12,
        fontSize: 16,
        color: '#9CA3AF',
        fontFamily: 'Poppins-Medium',
    },
});

export default FreeMaterialsMediaScreen;
