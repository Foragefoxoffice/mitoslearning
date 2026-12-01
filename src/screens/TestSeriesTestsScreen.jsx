import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, Pressable, ActivityIndicator,
  StyleSheet, StatusBar, Modal, ScrollView, Linking, BackHandler, Image, Dimensions, Platform,
} from 'react-native';
import Swiper from 'react-native-swiper';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TopicVideoModal from '../components/study/TopicVideoModal';
import { fetchTestSeriesTests, getMyTestRanks } from '../utils/api';
import { IMAGE_BASE_URL } from '../config';

const PRIMARY = '#693f86';

const getYouTubeVideoId = (url) => {
  if (!url) return null;
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
};


/* ─── Instructions bottom sheet ───────────────────────────────────────────── */
function InstructionsModal({ visible, test, attempted, onClose, onStart, onViewNotes, onWatchVideo }) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!test) return null;
  const subjectConfigs = test.subjectConfigs ?? [];
  // Available height minus: sheet paddingTop(20) + handle(24) + buttons(~76) + gap at top(60)
  const scrollMaxHeight = SCREEN_HEIGHT - insets.top - insets.bottom - 60 - 20 - 24 - 76;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={modal.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={modal.sheet}>
          <View style={modal.handle} />
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: scrollMaxHeight }} contentContainerStyle={{ paddingBottom: 8 }}>
            <Text style={modal.title}>{test.name}</Text>
            <Text style={modal.subtitle}>Read all instructions before starting</Text>

            <View style={modal.statsRow}>
              {[
                { icon: 'help-circle-outline', label: 'Questions', value: test.totalQuestions },
                { icon: 'time-outline',         label: 'Duration',  value: `${test.duration} min` },
                { icon: 'stats-chart-outline',  label: 'Max Marks', value: test.totalQuestions * 4 },
              ].map((s) => (
                <View key={s.label} style={modal.statBox}>
                  <Icon name={s.icon} size={22} color={PRIMARY} />
                  <Text style={modal.statValue}>{s.value}</Text>
                  <Text style={modal.statLabel}>{s.label}</Text>
                </View>
              ))}
            </View>

            {subjectConfigs.length > 0 && (
              <View style={modal.section}>
                <Text style={modal.sectionTitle}>Subject Distribution</Text>
                {subjectConfigs.filter(sc => sc.questionCount > 0).map((sc) => (
                  <View key={sc.id} style={modal.subjectRow}>
                    <View style={modal.subjectDot} />
                    <Text style={modal.subjectName}>{sc.subjectName}</Text>
                    <Text style={modal.subjectCount}>{sc.questionCount} Questions</Text>
                  </View>
                ))}
              </View>
            )}

            {!!test.notesUrl && (
              <View style={modal.section}>
                <Text style={modal.sectionTitle}>Test Notes</Text>
                <TouchableOpacity
                  style={modal.notesRow}
                  activeOpacity={0.8}
                  onPress={() => onViewNotes(test)}
                >
                  <Icon name="document-text-outline" size={18} color={PRIMARY} />
                  <Text style={modal.notesText} numberOfLines={1}>{test.notesFileName || 'View Notes (PDF)'}</Text>
                  <Icon name="chevron-forward" size={18} color={PRIMARY} />
                </TouchableOpacity>
              </View>
            )}

            {/* Explanation video only unlocks after the test is attempted */}
            {(!!test.materialVideoUrl || (attempted && !!test.videoUrl)) && (
              <View style={modal.section}>
                <Text style={modal.sectionTitle}>Videos</Text>
                {!!test.materialVideoUrl && (
                  <TouchableOpacity
                    style={modal.videoRow}
                    activeOpacity={0.8}
                    onPress={() => onWatchVideo(test.materialVideoUrl)}
                  >
                    <Icon name="play-circle" size={20} color="#DC2626" />
                    <Text style={modal.notesText} numberOfLines={1}>Lecture video</Text>
                    <Icon name="chevron-forward" size={18} color="#DC2626" />
                  </TouchableOpacity>
                )}
                {attempted && !!test.videoUrl && (
                  <TouchableOpacity
                    style={modal.videoRow}
                    activeOpacity={0.8}
                    onPress={() => onWatchVideo(test.videoUrl)}
                  >
                    <Icon name="logo-youtube" size={20} color="#DC2626" />
                    <Text style={modal.notesText} numberOfLines={1}>Solution video</Text>
                    <Icon name="chevron-forward" size={18} color="#DC2626" />
                  </TouchableOpacity>
                )}
              </View>
            )}

            <View style={modal.section}>
              <Text style={modal.sectionTitle}>Marking Scheme</Text>
              {[
                { label: 'Correct Answer', mark: '+4', color: '#16A34A' },
                { label: 'Wrong Answer',   mark: '-1', color: '#DC2626' },
                { label: 'Not Attempted',  mark: '0',  color: '#6B7280' },
              ].map((m) => (
                <View key={m.label} style={modal.markRow}>
                  <Text style={modal.markLabel}>{m.label}</Text>
                  <Text style={[modal.markValue, { color: m.color }]}>{m.mark}</Text>
                </View>
              ))}
            </View>

            <View style={modal.section}>
              <Text style={modal.sectionTitle}>General Instructions</Text>
              {[
                'The test will auto-submit when time runs out.',
                'You can review and change answers before submitting.',
                'Use the question palette to navigate between questions.',
                'Marked questions will not be submitted unless answered.',
                'Ensure stable internet before starting the test.',
              ].map((ins, i) => (
                <View key={i} style={modal.insRow}>
                  <Text style={modal.insBullet}>•</Text>
                  <Text style={modal.insText}>{ins}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          <View style={[modal.buttons, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <TouchableOpacity style={modal.cancelBtn} onPress={onClose}>
              <Text style={modal.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={modal.startBtn} onPress={onStart}>
              <Icon name="play-circle" size={18} color="#fff" />
              <Text style={modal.startText}>Start Test</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ─── Main screen ──────────────────────────────────────────────────────────── */
export default function TestSeriesTestsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { packageId, packageTitle, bannerImage = null, bannerImages = [], isFreeAccess = false, packagePrice, packageMrp, physicalPrice, physicalMrp, features, paymentSubtitle, openTestId } = route.params;
  
  // Normalize banners to always be objects [{imageUrl, redirectUrl}]
  const finalBanners = (bannerImages.length > 0 ? bannerImages : (bannerImage ? [bannerImage] : []))
    .map(b => typeof b === 'string' ? { imageUrl: b, redirectUrl: null } : b);

  const [tests, setTests]               = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [selectedTest, setSelectedTest] = useState(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [tsResults, setTsResults]       = useState({});   // { [testId]: resultRecord }
  const [expandedSyllabus, setExpandedSyllabus] = useState(new Set());
  const [ranks, setRanks]               = useState({});   // { [testId]: { rank, total } }
  const [videoModal, setVideoModal]     = useState(null); // { url, title, test, index, attempted }
  const [bannerHeight, setBannerHeight] = useState(200);

  const handleBannerPress = (redirectUrl) => {
    if (!redirectUrl) return;
    try {
      if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://')) {
        Linking.openURL(redirectUrl);
      } else {
        const [screenName, queryString] = redirectUrl.split('?');
        let params = {};
        if (queryString) {
          queryString.split('&').forEach(param => {
            const [key, value] = param.split('=');
            params[decodeURIComponent(key)] = decodeURIComponent(value);
          });
        }
        navigation.navigate(screenName, params);
      }
    } catch (error) {
      console.error('Banner navigation error:', error);
    }
  };

  // Update banner height based on first image's aspect ratio
  useEffect(() => {
    if (finalBanners.length > 0) {
      const firstBanner = `${IMAGE_BASE_URL}${finalBanners[0].imageUrl}`;
      Image.getSize(firstBanner, (w, h) => {
        const displayWidth = SCREEN_WIDTH - 32;
        const calculatedHeight = displayWidth * (h / w);
        setBannerHeight(calculatedHeight);
      }, () => {
        // Fallback to 16:9 if loading fails
        setBannerHeight((SCREEN_WIDTH - 32) * (9 / 16));
      });
    }
  }, [finalBanners]);

  // Load tests once
  useEffect(() => {
    const loadTests = async () => {
      try {
        const data = await fetchTestSeriesTests(packageId);
        setTests(data);
      } catch (err) {
        console.error('Error loading tests:', err);
        setError('Failed to load tests. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    loadTests();
  }, [packageId]);

  // Reload saved results + ranks every time screen is focused
  useFocusEffect(
    useCallback(() => {
      const loadResultsThenRanks = async () => {
        try {
          const allKeys = await AsyncStorage.getAllKeys();
          const tsKeys = allKeys.filter(k => k.startsWith('ts_result_'));
          if (tsKeys.length === 0) { setTsResults({}); return; }
          const pairs = await AsyncStorage.multiGet(tsKeys);
          const obj = {};
          pairs.forEach(([key, val]) => {
            if (val) {
              const id = key.replace('ts_result_', '');
              obj[id] = JSON.parse(val);
            }
          });
          setTsResults(obj);
        } catch { /* ignore */ }

        // Fetch ranks after results are confirmed
        try {
          const data = await getMyTestRanks();
          // Normalize all keys to strings for consistent lookup
          const normalized = {};
          Object.keys(data).forEach(k => { normalized[String(k)] = data[k]; });
          setRanks(normalized);
        } catch { /* ignore — ranks are optional */ }
      };
      loadResultsThenRanks();
    }, []),
  );

  const handleTestPress = useCallback((test, index) => {
    if (isFreeAccess && index > 0) {
      // Locked — go to payment
      navigation.navigate('TestSeriesPayment', {
        packageId,
        packageTitle,
        price: packagePrice,
        mrp: packageMrp,
        physicalPrice,
        physicalMrp,
        isPurchased: false,
        isPhysicalPurchased: false,
        features: features || null,
        paymentSubtitle: paymentSubtitle || null,
        bannerImages: finalBanners,
      });
      return;
    }
    setSelectedTest(test);
    setShowInstructions(true);
  }, [isFreeAccess, navigation, packageId, packageTitle, packagePrice, packageMrp, physicalPrice, physicalMrp, features, paymentSubtitle, finalBanners]);

  // Deep-linked from Home's Daily Challenge card — auto-open that test's
  // instructions modal once the list has loaded, instead of jumping straight in.
  const autoOpenedRef = React.useRef(false);
  useEffect(() => {
    if (autoOpenedRef.current || !openTestId || tests.length === 0) return;
    const index = tests.findIndex((t) => t.id === openTestId);
    if (index !== -1) {
      autoOpenedRef.current = true;
      handleTestPress(tests[index], index);
    }
  }, [openTestId, tests, handleTestPress]);

  const handleStartTest = () => {
    setShowInstructions(false);
    navigation.navigate('TestSeriesTest', {
      testId: selectedTest.id,
      testName: selectedTest.name,
      packageTitle,
      videoUrl: selectedTest.videoUrl || null, // solution video on the result screen
    });
  };

  const goToResult = (test, tab) => {
    navigation.navigate('TestSeriesResultDetail', {
      testId: test.id,
      testName: test.name,
      tab,
    });
  };

  /* ─── Test card ─────────────────────────────────────────────────────────── */
  const renderTest = ({ item, index }) => {
    const result = tsResults[String(item.id)];
    const rankInfo = ranks[String(item.id)];
    const attempted = !!result;
    const isComingSoon = !item.isPublished;
    const isLocked = isFreeAccess && index > 0;
    const isFreeFirst = isFreeAccess && index === 0;

    const syllabusOpen = expandedSyllabus.has(item.id);
    const toggleSyllabus = () => setExpandedSyllabus((prev) => {
      const next = new Set(prev);
      next.has(item.id) ? next.delete(item.id) : next.add(item.id);
      return next;
    });

    // Material video (study, available before attempting — also on Coming
    // Soon tests) and Explanation video (after attempting). Hidden when locked.
    const openVideo = (url) => setVideoModal({ url, title: item.name, test: item, index, attempted });
    const showMaterial = !!item.materialVideoUrl && !isLocked;
    const showExplanation = !!item.videoUrl && attempted && !isLocked;
    const videoButtons = (showMaterial || showExplanation) && (
      <View style={styles.videoBtnRow}>
        {showMaterial && (
          <TouchableOpacity style={styles.videoBtn} onPress={() => openVideo(item.materialVideoUrl)} activeOpacity={0.8}>
            <Icon name="play-circle" size={18} color="#DC2626" />
            <Text style={styles.videoBtnText}>Lecture video</Text>
          </TouchableOpacity>
        )}
        {showExplanation && (
          <TouchableOpacity style={styles.videoBtn} onPress={() => openVideo(item.videoUrl)} activeOpacity={0.8}>
            <Icon name="logo-youtube" size={18} color="#DC2626" />
            <Text style={styles.videoBtnText}>Solution video</Text>
          </TouchableOpacity>
        )}
      </View>
    );

    // "#001 Confusing Taxonomical Terms" → eyebrow "TEST 001", title without the prefix
    const numMatch = /^#?\s*(\d+)\s*[-.:)]?\s+(.+)$/.exec(item.name || '');
    const testNo = numMatch ? numMatch[1] : String(index + 1).padStart(3, '0');
    const title = numMatch ? numMatch[2] : item.name;
    const status = isLocked ? 'LOCKED' : attempted ? 'COMPLETED' : null;
    const subjects = (item.subjectConfigs ?? []).filter((sc) => sc.questionCount > 0);

    if (isComingSoon) {
      return (
        <View style={[styles.testCard, styles.comingSoonTestCard]}>
          <View style={styles.testRow}>
            <View style={[styles.numberBadge, { backgroundColor: '#D1D5DB' }]}>
              <Icon name="time-outline" size={18} color="#fff" />
            </View>
            <View style={styles.testInfo}>
              <Text style={[styles.testName, { color: '#9CA3AF' }]}>{item.name}</Text>
              <View style={styles.testMeta}>
                <View style={styles.metaItem}>
                  <Icon name="time-outline" size={13} color="#D1D5DB" />
                  <Text style={[styles.metaText, { color: '#D1D5DB' }]}>{item.duration} min</Text>
                </View>
                <View style={styles.metaItem}>
                  <Icon name="help-circle-outline" size={13} color="#D1D5DB" />
                  <Text style={[styles.metaText, { color: '#D1D5DB' }]}>{item.totalQuestions} Questions</Text>
                </View>
              </View>
            </View>
            <View style={[styles.metaBadge, { backgroundColor: '#FEF3C7' }]}>
              <Icon name="time-outline" size={12} color="#D97706" />
              <Text style={[styles.metaText, { color: '#D97706' }]}>Coming Soon</Text>
            </View>
          </View>
          {videoButtons}
          {!!item.syllabus && (
            <TouchableOpacity style={[styles.syllabusToggle, syllabusOpen && styles.syllabusToggleOpen]} onPress={toggleSyllabus} activeOpacity={0.8}>
              <Text style={[styles.syllabusToggleText, syllabusOpen && { color: '#fff' }]}>View Syllabus</Text>
              <Icon name={syllabusOpen ? 'chevron-up' : 'chevron-down'} size={16} color={syllabusOpen ? '#fff' : PRIMARY} />
            </TouchableOpacity>
          )}
          {syllabusOpen && !!item.syllabus && (
            <View style={styles.syllabusBody}>
              <Text style={styles.syllabusText}>{item.syllabus}</Text>
            </View>
          )}
        </View>
      );
    }

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => handleTestPress(item, index)}
        style={[styles.testCard, isLocked && styles.lockedCard]}
      >
        {/* Free Trial banner on first test */}
        {isFreeFirst && (
          <View style={styles.freeTrialBanner}>
            <Icon name="gift-outline" size={14} color="#fff" />
            <Text style={styles.freeTrialText}>Free Trial — Try this test for free!</Text>
          </View>
        )}

        {/* Header */}
        <View style={styles.testRow}>
          <View style={[styles.numberBadge, attempted && styles.numberBadgeDone, isLocked && styles.numberBadgeLocked]}>
            {isLocked
              ? <Icon name="lock-closed" size={18} color="#fff" />
              : attempted
                ? <Icon name="checkmark" size={22} color="#fff" />
                : <Text style={styles.numberText}>{index + 1}</Text>}
          </View>

          <View style={styles.testInfo}>
            <Text style={styles.eyebrow}>
              TEST {testNo}{status ? ` · ${status}` : ''}
            </Text>
            <Text style={[styles.testName, isLocked && { color: '#9CA3AF' }]}>{title}</Text>

            {/* Per-subject split only matters for multi-subject tests */}
            {subjects.length > 1 && (
              <View style={styles.subjectPills}>
                {subjects.map((sc) => (
                  <View key={sc.id} style={[styles.pill, isLocked && { backgroundColor: '#F3F4F6' }]}>
                    <Text style={[styles.pillText, isLocked && { color: '#9CA3AF' }]}>{sc.subjectName}: {sc.questionCount}Q</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.testMeta}>
              <Text style={[styles.metaText, isLocked && { color: '#D1D5DB' }]}>
                {item.totalQuestions} Qs  ·  {item.duration} min
              </Text>
              {attempted && !isLocked && (
                <View style={[styles.scorePill, result.score < 0 && styles.scorePillNeg]}>
                  <Text style={[styles.scoreText, result.score < 0 && styles.scoreTextNeg]}>
                    {rankInfo ? `Rank #${rankInfo.rank}/${rankInfo.total}` : `Score ${result.score}`}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Start / Lock — retake lives in the card tap and the video "Reattempt" button */}
          {!attempted && (
            <TouchableOpacity
              style={[styles.startBadge, isLocked && styles.lockedBadge]}
              onPress={() => handleTestPress(item, index)}
            >
              <Icon name={isLocked ? 'lock-closed' : 'play'} size={15} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        {/* Locked purchase row */}
        {isLocked && (
          <View style={styles.purchaseRow}>
            <Icon name="lock-closed-outline" size={13} color="#EA580C" />
            <Text style={styles.purchaseText}>Purchase to unlock this test</Text>
            <Icon name="chevron-forward" size={14} color="#EA580C" />
          </View>
        )}

        {/* Result tiles — only when attempted and not locked */}
        {attempted && !isLocked && (
          <View style={styles.tileRow}>
            <ResultTile icon="bar-chart-outline" label="Analytics" color="#693f86" onPress={() => goToResult(item, 'analytics')} />
            <ResultTile icon="eye-outline" label="Answers" color="#2563EB" onPress={() => goToResult(item, 'answers')} />
            <ResultTile icon="close-circle-outline" label="Error Book" color="#DC2626" onPress={() => goToResult(item, 'errors')} />
          </View>
        )}

        {videoButtons}

        {/* Syllabus expandable */}
        {!!item.syllabus && (
          <TouchableOpacity style={[styles.syllabusToggle, syllabusOpen && styles.syllabusToggleOpen]} onPress={toggleSyllabus} activeOpacity={0.8}>
            <Text style={[styles.syllabusToggleText, syllabusOpen && { color: '#fff' }]}>View Syllabus</Text>
            <Icon name={syllabusOpen ? 'chevron-up' : 'chevron-down'} size={16} color={syllabusOpen ? '#fff' : PRIMARY} />
          </TouchableOpacity>
        )}
        {syllabusOpen && !!item.syllabus && (
          <View style={styles.syllabusBody}>
            <Text style={styles.syllabusText}>{item.syllabus}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={20} color={PRIMARY} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{packageTitle}</Text>
          <Text style={styles.headerSub}>{tests.length} test{tests.length !== 1 ? 's' : ''} available</Text>
        </View>
        {tests.length > 0 && (
          <View style={styles.headerBadge}>
            <Icon name="layers-outline" size={13} color={PRIMARY} />
            <Text style={styles.headerBadgeText}>{tests.length} Tests</Text>
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Icon name="alert-circle-outline" size={48} color="#EF4444" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : tests.length === 0 ? (
        <View style={styles.center}>
          <Icon name="document-text-outline" size={56} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>No tests available</Text>
          <Text style={styles.emptyText}>Tests will appear here once published</Text>
        </View>
      ) : (
        <FlatList
          data={tests}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderTest}
          ListHeaderComponent={
            finalBanners.length > 0 ? (
              <View style={styles.bannerContainer}>
                <Swiper
                  autoplay
                  autoplayTimeout={5}
                  height={bannerHeight}
                  activeDotColor={PRIMARY}
                  dotColor="rgba(255,255,255,0.5)"
                  paginationStyle={{ bottom: 10 }}
                  removeClippedSubviews={false}
                >
                  {finalBanners.map((img, idx) => (
                    <TouchableOpacity 
                      key={idx} 
                      activeOpacity={0.9}
                      onPress={() => handleBannerPress(img.redirectUrl)}
                    >
                      <Image
                        source={{ uri: `${IMAGE_BASE_URL}${img.imageUrl}` }}
                        style={[styles.packageBanner, { height: bannerHeight }]}
                        resizeMode="cover"
                      />
                    </TouchableOpacity>
                  ))}
                </Swiper>
              </View>
            ) : null
          }
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 20 }]}
          showsVerticalScrollIndicator={false}
        />
      )}

      <InstructionsModal
        visible={showInstructions}
        test={selectedTest}
        attempted={!!(selectedTest && tsResults[String(selectedTest.id)])}
        onClose={() => setShowInstructions(false)}
        onStart={handleStartTest}
        onWatchVideo={(url) => {
          const test = selectedTest;
          setShowInstructions(false);
          // iOS can't present the player while the sheet is still sliding away
          setTimeout(() => setVideoModal({
            url,
            title: test.name,
            test,
            index: tests.findIndex((t) => t.id === test.id),
            attempted: !!tsResults[String(test.id)],
          }), Platform.OS === 'ios' ? 450 : 0);
        }}
        onViewNotes={(test) => {
          setShowInstructions(false);
          navigation.navigate('PDFViewer', {
            url: test.notesUrl.startsWith('http') ? test.notesUrl : `${IMAGE_BASE_URL}/${test.notesUrl.replace(/^\//, '')}`,
            title: test.notesFileName || test.name,
            testId: test.id,
            testName: test.name,
            packageTitle,
          });
        }}
      />

      {/* ─── Video Player (material / explanation) ─── */}
      <TopicVideoModal
        video={videoModal && {
          youtubeId: getYouTubeVideoId(videoModal.url),
          youtubeUrl: videoModal.url,
          title: videoModal.title,
        }}
        onClose={() => setVideoModal(null)}
        // "Attempt" → the same path as tapping the test card (instructions
        // sheet → Start Test; locked tests go to the purchase screen)
        onAction={videoModal ? () => handleTestPress(videoModal.test, videoModal.index) : undefined}
        actionLabel={videoModal?.attempted ? "Reattempt" : "Attempt"}
        actionIcon={videoModal?.attempted ? "refresh" : "play"}
      />
    </View>
  );
}

function ResultTile({ icon, label, color, onPress }) {
  return (
    <TouchableOpacity style={styles.tile} onPress={onPress} activeOpacity={0.75}>
      <Icon name={icon} size={16} color={color} />
      <Text style={styles.tileText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F8FF' },
  header: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 14, gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#EDE9FE', elevation: 3,
    shadowColor: PRIMARY, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: '#F3EAFF', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontFamily: 'Poppins-ExtraBold', color: '#111827' },
  headerSub: { fontSize: 12, color: '#6B7280', fontFamily: 'Poppins-Medium', marginTop: 1 },
  headerBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#EDE9FE', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  headerBadgeText: { fontSize: 11, fontFamily: 'Poppins-Bold', color: PRIMARY },
  list: { padding: 16 },
  bannerContainer: {
    width: SCREEN_WIDTH - 32,
    marginBottom: 16,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#fff',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  packageBanner: { width: SCREEN_WIDTH - 32, borderRadius: 14 },

  testCard: {
    backgroundColor: '#fff', borderRadius: 16, marginBottom: 10,
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 6, overflow: 'hidden',
  },
  comingSoonTestCard: { opacity: 0.6 },
  metaBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  testRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12,
  },
  numberBadge: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', backgroundColor: PRIMARY,
  },
  numberBadgeDone: { backgroundColor: '#16A34A' },
  numberText: { fontSize: 16, fontFamily: 'Poppins-ExtraBold', color: '#fff' },
  testInfo: { flex: 1 },
  eyebrow: { fontSize: 11, fontFamily: 'Poppins-SemiBold', color: '#6B7280', letterSpacing: 0.8, marginBottom: 0 },
  testName: { fontSize: 15, fontFamily: 'Poppins-Bold', color: '#111827', marginBottom: 2 },
  subjectPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 8 },
  pill: {
    backgroundColor: '#EDE9FE', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20,
  },
  pillText: { fontSize: 11, color: '#5B21B6', fontFamily: 'Poppins-SemiBold' },
  testMeta: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'center' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: '#6B7280', fontFamily: 'Poppins-Medium' },
  scorePill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20,
  },
  scoreText: { fontSize: 12, fontFamily: 'Poppins-Bold', color: '#16A34A' },
  scorePillNeg: { backgroundColor: '#FEE2E2' },
  scoreTextNeg: { color: '#DC2626' },
  tileRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 14, paddingBottom: 10 },
  tile: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    backgroundColor: '#F7F4FB', borderRadius: 10, paddingVertical: 8,
  },
  tileText: { fontSize: 11.5, fontFamily: 'Poppins-SemiBold', color: '#1F2937' },
  videoBtnRow: {
    flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: '#F3F4F6',
  },
  videoBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, paddingVertical: 8,
    backgroundColor: '#fff',
  },
  videoBtnText: { fontSize: 13, fontFamily: 'Poppins-SemiBold', color: '#111827' },
  startBadge: {
    width: 38, height: 38, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', backgroundColor: PRIMARY,
  },
  lockedBadge: { backgroundColor: '#CBD5E1' },
  lockedCard: { opacity: 0.9 },
  syllabusToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: '#F3F4F6',
  },
  syllabusToggleOpen: { backgroundColor: PRIMARY },
  syllabusToggleText: { fontSize: 13, fontFamily: 'Poppins-SemiBold', color: PRIMARY },
  syllabusBody: {
    backgroundColor: PRIMARY, paddingHorizontal: 16, paddingBottom: 14, paddingTop: 2,
  },
  syllabusText: { fontSize: 13, fontFamily: 'Poppins-Regular', color: '#fff', lineHeight: 22 },
  numberBadgeLocked: { backgroundColor: '#94A3B8' },
  freeTrialBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#16A34A', paddingHorizontal: 16, paddingVertical: 8,
  },
  freeTrialText: { fontSize: 12, fontFamily: 'Poppins-Bold', color: '#fff', flex: 1 },
  purchaseRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FFF7ED', paddingHorizontal: 16, paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: '#FED7AA',
  },
  purchaseText: { flex: 1, fontSize: 12, fontFamily: 'Poppins-SemiBold', color: '#EA580C' },

  // Action buttons row

  videoIconBtn: {},

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { fontSize: 15, color: '#EF4444', textAlign: 'center', marginTop: 12 },
  emptyTitle: { fontSize: 18, fontFamily: 'Poppins-Bold', color: '#374151', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 8 },
});

const modal = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 20,
  },
  handle: {
    width: 40, height: 4, backgroundColor: '#D1D5DB',
    borderRadius: 2, alignSelf: 'center', marginBottom: 20,
  },
  title: { fontSize: 20, fontFamily: 'Poppins-ExtraBold', color: '#111827', textAlign: 'center' },
  subtitle: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginTop: 4, marginBottom: 20 },
  statsRow: {
    flexDirection: 'row', justifyContent: 'space-around',
    backgroundColor: '#F5F3FF', borderRadius: 14, padding: 16, marginBottom: 20,
  },
  statBox: { alignItems: 'center', gap: 4 },
  statValue: { fontSize: 18, fontFamily: 'Poppins-ExtraBold', color: '#111827' },
  statLabel: { fontSize: 11, color: '#6B7280' },
  section: { marginBottom: 20 },
  sectionTitle: {
    fontSize: 14, fontFamily: 'Poppins-Bold', color: '#374151',
    marginBottom: 10, paddingBottom: 6,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  subjectRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  subjectDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: PRIMARY },
  subjectName: { flex: 1, fontSize: 14, color: '#374151', fontFamily: 'Poppins-SemiBold' },
  subjectCount: { fontSize: 14, color: PRIMARY, fontFamily: 'Poppins-Bold' },
  notesRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#f3eaff', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12,
  },
  notesText: { flex: 1, fontSize: 13.5, color: '#374151', fontFamily: 'Poppins-SemiBold' },
  videoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#FEF2F2', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8,
  },
  markRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F9FAFB',
  },
  markLabel: { fontSize: 14, color: '#374151' },
  markValue: { fontSize: 14, fontFamily: 'Poppins-ExtraBold' },
  insRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  insBullet: { fontSize: 14, color: PRIMARY, marginTop: 1 },
  insText: { flex: 1, fontSize: 13, color: '#4B5563', lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 12, paddingTop: 14 },
  cancelBtn: {
    flex: 1, paddingVertical: 13, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#E5E7EB', alignItems: 'center',
  },
  cancelText: { fontSize: 15, fontFamily: 'Poppins-Bold', color: '#6B7280' },
  startBtn: {
    flex: 2, paddingVertical: 13, borderRadius: 12,
    backgroundColor: PRIMARY, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  startText: { fontSize: 15, fontFamily: 'Poppins-ExtraBold', color: '#fff' },
});
