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
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchChaptersBySubjectWithCounts, fetchChaptersBySubject, isCacheValid } from '../utils/api';
import RunningLoader from "../components/RunningLoader";

const FreeMaterialsChapterScreen = ({ route, navigation }) => {
    const { subjectId, subjectName } = route.params;
    const [chapters, setChapters] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cachedStatus, setCachedStatus] = useState({});
    const insets = useSafeAreaInsets(); // ✅ Get safe area insets for system navigation

    const loadChapters = async () => {
        try {
            setLoading(true);
            let data;
            try {
                data = await fetchChaptersBySubjectWithCounts(subjectId);
            } catch {
                data = await fetchChaptersBySubject(subjectId);
            }

            // Filter to only show chapters that HAVE free materials
            const validChapters = data.filter(c => c.freeMaterialCount > 0);
            setChapters(validChapters);

            // Check which chapters are cached
            const status = {};
            for (const chapter of validChapters) {
                status[chapter.id] = await isCacheValid(`free_materials_chapter_${chapter.id}`);
            }
            setCachedStatus(status);
        } catch (error) {
            console.error('Error fetching chapters:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadChapters();
    }, [subjectId]);

    const renderItem = ({ item }) => (
        <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate('FreeMaterialsList', {
                chapterId: item.id,
                chapterName: item.name,
                subjectName: subjectName
            })}
        >
            <View style={styles.iconContainer}>
                <Icon name="list" size={24} color="#2563EB" />
            </View>
            <View style={styles.cardContent}>
                <View style={styles.titleRow}>
                    <Text style={styles.cardTitle}>{item.name}</Text>

                </View>
                <Text style={styles.cardSubtitle}>{item.freeMaterialCount} materials available</Text>
            </View>
            <Icon name="chevron-forward" size={20} color="#9CA3AF" />
        </TouchableOpacity>
    );

    if (loading) {
        return <RunningLoader />;
    }
    return (
        <View style={styles.container}>
            {/* Standard Header */}
            <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Icon name="arrow-back" size={24} color="#1F2937" />
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerTitle} numberOfLines={1}>{subjectName}</Text>
                    <Text style={styles.headerSubtitle}>Select Chapter</Text>
                </View>
            </View>

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#2563EB" />
                </View>
            ) : (
                <FlatList
                    data={chapters}
                    renderItem={renderItem}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={[styles.listContent, { paddingBottom: 20 + insets.bottom }]}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={loading} onRefresh={loadChapters} colors={['#2563EB']} />
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Icon name="folder-open-outline" size={64} color="#D1D5DB" />
                            <Text style={styles.emptyText}>No chapters found</Text>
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
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingRight: 8,
    },
    cachedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#A7F3D0',
    },
    cachedText: {
        fontSize: 10,
        fontFamily: 'Poppins-SemiBold',
        color: '#059669',
        marginLeft: 4,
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

export default FreeMaterialsChapterScreen;
