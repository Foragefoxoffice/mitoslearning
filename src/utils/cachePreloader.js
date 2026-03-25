// src/utils/cachePreloader.js
// Preload and cache all static data on app startup

import {
    fetchPortions,
    fetchSubjects,
    fetchChaptersBySubjectWithCounts,
    fetchChaptersBySubject,
    fetchTopicsByChapterWithCounts,
    fetchQuestionType,
    fetchBanners,
    fetchSubjectsByPortions,
    fetchTopicsWithPDF
} from './api';
import { isCacheValid } from './cache';

/**
 * Preload all static data into cache
 * This runs once on app startup to warm up the cache
 */
export const preloadCache = async () => {
    try {
        console.log('🔄 Starting cache preload...');
        const startTime = Date.now();

        // Check if we need to preload (skip if already cached)
        const portionsCached = await isCacheValid('portions');
        const subjectsCached = await isCacheValid('subjects');
        const questionTypesCached = await isCacheValid('question_types');

        // If main data is already cached, skip preload
        if (portionsCached && subjectsCached && questionTypesCached) {
            console.log('✅ Cache already warm, skipping preload');
            return;
        }

        // Preload in parallel for speed
        const preloadPromises = [];

        // 1. Portions (2 items)
        preloadPromises.push(
            fetchPortions()
                .then(() => console.log('✅ Cached: Portions'))
                .catch(err => console.error('❌ Failed to cache portions:', err.message))
        );

        // 2. Subjects (4 items)
        preloadPromises.push(
            fetchSubjects()
                .then(() => console.log('✅ Cached: Subjects'))
                .catch(err => console.error('❌ Failed to cache subjects:', err.message))
        );

        // 3. Question Types (20+ items)
        preloadPromises.push(
            fetchQuestionType()
                .then(() => console.log('✅ Cached: Question Types'))
                .catch(err => console.error('❌ Failed to cache question types:', err.message))
        );

        // 4. Banners
        preloadPromises.push(
            fetchBanners()
                .then(() => console.log('✅ Cached: Banners'))
                .catch(err => console.error('❌ Failed to cache banners:', err.message))
        );

        // Wait for basic data to load first
        await Promise.all(preloadPromises);

        // 5. Now preload chapters and topics for each subject - WAIT for completion
        try {
            const subjects = await fetchSubjects();
            console.log(`📦 Preloading chapters and topics for ${subjects.length} subjects...`);

            // Create promises for all chapters
            const chapterPromises = subjects.map(async (subject) => {
                try {
                    let chapters;
                    try {
                        chapters = await fetchChaptersBySubjectWithCounts(subject.id);
                    } catch {
                        chapters = await fetchChaptersBySubject(subject.id);
                    }
                    console.log(`✅ Cached: Chapters for ${subject.name} (${chapters.length} chapters)`);

                    // Now preload ALL topics for these chapters - WAIT for completion
                    const topicPromises = chapters.map(async (chapter) => {
                        try {
                            const p1 = fetchTopicsByChapterWithCounts(chapter.id);

                            // const p2 = fetchFreeMaterialsByChapter(chapter.id); // No longer cached
                            const p3 = fetchTopicsWithPDF(chapter.id);

                            await Promise.all([p1, p3]);
                            console.log(`✅ Cached: Topics, Free Materials & Study PDF for chapter ${chapter.id}`);
                        } catch (err) {
                            console.error(`❌ Failed to cache data for chapter ${chapter.id}:`, err.message);
                        }
                    });

                    // Wait for all topics of this subject to be cached
                    await Promise.all(topicPromises);
                    console.log(`✅ Completed: All topics for ${subject.name}`);

                } catch (err) {
                    console.error(`❌ Failed to cache chapters for subject ${subject.id}:`, err.message);
                }
            });

            // Wait for ALL subjects' chapters and topics to be cached
            await Promise.all(chapterPromises);
            console.log('✅ All chapters and topics cached!');

        } catch (err) {
            console.error('❌ Failed to preload chapters/topics:', err.message);
        }

        // 6. Preload subjects by portions - WAIT for completion
        try {
            const portions = await fetchPortions();

            const portionPromises = portions.map(async (portion) => {
                try {
                    await fetchSubjectsByPortions(portion.id);
                    console.log(`✅ Cached: Subjects for portion ${portion.id}`);
                } catch (err) {
                    console.error(`❌ Failed to cache subjects for portion ${portion.id}:`, err.message);
                }
            });

            await Promise.all(portionPromises);
            console.log('✅ All subjects by portions cached!');

        } catch (err) {
            console.error('❌ Failed to preload subjects by portions:', err.message);
        }

        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(`🎉 Cache preload FULLY completed in ${duration}s - All data ready!`);

    } catch (error) {
        console.error('❌ Cache preload failed:', error);
        // Don't throw - app should work even if preload fails
    }
};

/**
 * Check cache health and show statistics
 */
export const checkCacheHealth = async () => {
    try {
        const checks = {
            portions: await isCacheValid('portions'),
            subjects: await isCacheValid('subjects'),
            questionTypes: await isCacheValid('question_types'),
            banners: await isCacheValid('banners'),
        };

        const healthyCount = Object.values(checks).filter(Boolean).length;
        const totalCount = Object.keys(checks).length;

        console.log(`📊 Cache Health: ${healthyCount}/${totalCount} items cached`);

        return {
            healthy: healthyCount === totalCount,
            checks,
            percentage: Math.round((healthyCount / totalCount) * 100),
        };
    } catch (error) {
        console.error('❌ Cache health check failed:', error);
        return { healthy: false, checks: {}, percentage: 0 };
    }
};
