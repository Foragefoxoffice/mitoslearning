import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, ActivityIndicator,
  StyleSheet, StatusBar, Modal, ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchTestSeriesTests } from '../utils/api';

const PRIMARY = '#693f86';

/* ─── Instructions bottom sheet ───────────────────────────────────────────── */
function InstructionsModal({ visible, test, onClose, onStart }) {
  if (!test) return null;
  const subjectConfigs = test.subjectConfigs ?? [];

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={modal.overlay}>
        <View style={modal.sheet}>
          <View style={modal.handle} />
          <ScrollView showsVerticalScrollIndicator={false}>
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
                {subjectConfigs.map((sc) => (
                  <View key={sc.id} style={modal.subjectRow}>
                    <View style={modal.subjectDot} />
                    <Text style={modal.subjectName}>{sc.subjectName}</Text>
                    <Text style={modal.subjectCount}>{sc.questionCount} Questions</Text>
                  </View>
                ))}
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

          <View style={modal.buttons}>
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
  const { packageId, packageTitle } = route.params;

  const [tests, setTests]               = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [selectedTest, setSelectedTest] = useState(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [tsResults, setTsResults]       = useState({});   // { [testId]: resultRecord }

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

  // Reload saved results every time screen is focused
  useFocusEffect(
    useCallback(() => {
      const loadResults = async () => {
        try {
          const raw = await AsyncStorage.getItem('ts_results');
          setTsResults(raw ? JSON.parse(raw) : {});
        } catch { /* ignore */ }
      };
      loadResults();
    }, []),
  );

  const handleTestPress = (test) => {
    setSelectedTest(test);
    setShowInstructions(true);
  };

  const handleStartTest = () => {
    setShowInstructions(false);
    navigation.navigate('TestSeriesTest', {
      testId: selectedTest.id,
      testName: selectedTest.name,
      packageTitle,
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
    const attempted = !!result;

    return (
      <View style={styles.testCard}>
        {/* Top row */}
        <View style={styles.testRow}>
          <View style={[styles.numberBadge, attempted && styles.numberBadgeDone]}>
            {attempted
              ? <Icon name="checkmark" size={18} color="#fff" />
              : <Text style={styles.numberText}>{index + 1}</Text>}
          </View>

          <View style={styles.testInfo}>
            <Text style={styles.testName}>{item.name}</Text>

            <View style={styles.subjectPills}>
              {(item.subjectConfigs ?? []).map((sc) => (
                <View key={sc.id} style={styles.pill}>
                  <Text style={styles.pillText}>{sc.subjectName}: {sc.questionCount}Q</Text>
                </View>
              ))}
            </View>

            <View style={styles.testMeta}>
              <View style={styles.metaItem}>
                <Icon name="time-outline" size={13} color="#6B7280" />
                <Text style={styles.metaText}>{item.duration} min</Text>
              </View>
              <View style={styles.metaItem}>
                <Icon name="help-circle-outline" size={13} color="#6B7280" />
                <Text style={styles.metaText}>{item.totalQuestions} Questions</Text>
              </View>
              {attempted && (
                <View style={[styles.metaItem, styles.scorePill]}>
                  <Icon name="trophy-outline" size={12} color="#16A34A" />
                  <Text style={styles.scoreText}>{result.score}/{result.totalMarks}</Text>
                </View>
              )}
            </View>
          </View>

          {/* Play / Retake button */}
          <TouchableOpacity
            style={[styles.startBadge, attempted && styles.retakeBadge]}
            onPress={() => handleTestPress(item)}
          >
            <Icon name={attempted ? 'refresh' : 'play'} size={15} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Action buttons — only when attempted */}
        {attempted && (
          <View style={styles.actionRow}>
            <ActionBtn
              icon="analytics-outline"
              label="Analytics"
              color="#693f86"
              bg="#F3EAFF"
              onPress={() => goToResult(item, 'analytics')}
            />
            <ActionBtn
              icon="eye-outline"
              label="View Answers"
              color="#2563EB"
              bg="#EFF6FF"
              onPress={() => goToResult(item, 'answers')}
            />
            <ActionBtn
              icon="close-circle-outline"
              label="Error Book"
              color="#DC2626"
              bg="#FEF2F2"
              onPress={() => goToResult(item, 'errors')}
            />
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={22} color="#111827" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{packageTitle}</Text>
          <Text style={styles.headerSub}>{tests.length} test{tests.length !== 1 ? 's' : ''} available</Text>
        </View>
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
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      <InstructionsModal
        visible={showInstructions}
        test={selectedTest}
        onClose={() => setShowInstructions(false)}
        onStart={handleStartTest}
      />
    </View>
  );
}

function ActionBtn({ icon, label, color, bg, onPress }) {
  return (
    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: bg }]} onPress={onPress} activeOpacity={0.75}>
      <Icon name={icon} size={16} color={color} />
      <Text style={[styles.actionBtnText, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F8FF' },
  header: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 12, gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6', elevation: 2,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  headerSub: { fontSize: 12, color: '#6B7280', marginTop: 1 },
  list: { padding: 16, paddingBottom: 80 },

  testCard: {
    backgroundColor: '#fff', borderRadius: 16, marginBottom: 14,
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 6, overflow: 'hidden',
  },
  testRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
  },
  numberBadge: {
    width: 42, height: 42, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center', backgroundColor: PRIMARY,
  },
  numberBadgeDone: { backgroundColor: '#16A34A' },
  numberText: { fontSize: 16, fontWeight: '800', color: '#fff' },
  testInfo: { flex: 1 },
  testName: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 6 },
  subjectPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 8 },
  pill: {
    backgroundColor: '#EDE9FE', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  pillText: { fontSize: 11, color: '#5B21B6', fontWeight: '600' },
  testMeta: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: '#6B7280' },
  scorePill: {
    backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20,
  },
  scoreText: { fontSize: 12, fontWeight: '700', color: '#16A34A' },
  startBadge: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center', backgroundColor: PRIMARY,
  },
  retakeBadge: { backgroundColor: '#6B7280' },

  // Action buttons row
  actionRow: {
    flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F3F4F6',
  },
  actionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 5, paddingVertical: 10,
  },
  actionBtnText: { fontSize: 12, fontWeight: '700' },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { fontSize: 15, color: '#EF4444', textAlign: 'center', marginTop: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 8 },
});

const modal = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, maxHeight: '90%',
  },
  handle: {
    width: 40, height: 4, backgroundColor: '#D1D5DB',
    borderRadius: 2, alignSelf: 'center', marginBottom: 20,
  },
  title: { fontSize: 20, fontWeight: '800', color: '#111827', textAlign: 'center' },
  subtitle: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginTop: 4, marginBottom: 20 },
  statsRow: {
    flexDirection: 'row', justifyContent: 'space-around',
    backgroundColor: '#F5F3FF', borderRadius: 14, padding: 16, marginBottom: 20,
  },
  statBox: { alignItems: 'center', gap: 4 },
  statValue: { fontSize: 18, fontWeight: '800', color: '#111827' },
  statLabel: { fontSize: 11, color: '#6B7280' },
  section: { marginBottom: 20 },
  sectionTitle: {
    fontSize: 14, fontWeight: '700', color: '#374151',
    marginBottom: 10, paddingBottom: 6,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  subjectRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  subjectDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: PRIMARY },
  subjectName: { flex: 1, fontSize: 14, color: '#374151', fontWeight: '600' },
  subjectCount: { fontSize: 14, color: PRIMARY, fontWeight: '700' },
  markRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F9FAFB',
  },
  markLabel: { fontSize: 14, color: '#374151' },
  markValue: { fontSize: 14, fontWeight: '800' },
  insRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  insBullet: { fontSize: 14, color: PRIMARY, marginTop: 1 },
  insText: { flex: 1, fontSize: 13, color: '#4B5563', lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 12, paddingTop: 16 },
  cancelBtn: {
    flex: 1, paddingVertical: 13, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#E5E7EB', alignItems: 'center',
  },
  cancelText: { fontSize: 15, fontWeight: '700', color: '#6B7280' },
  startBtn: {
    flex: 2, paddingVertical: 13, borderRadius: 12,
    backgroundColor: PRIMARY, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  startText: { fontSize: 15, fontWeight: '800', color: '#fff' },
});
