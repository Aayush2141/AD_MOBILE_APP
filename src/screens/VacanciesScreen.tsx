import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { Vacancy } from '../types/vacancy';
import {
  fetchVacancies,
  loadCachedVacancies,
  setLastOpenedVacancyId,
  VacancyFetchError,
} from '../services/vacancyService';
import Button from '../components/Button';
import {
  colors,
  fontSizes,
  fontWeights,
  spacing,
  borderRadius,
} from '../constants/theme';
import { useFocusEffect } from '@react-navigation/native';

type Props = NativeStackScreenProps<RootStackParamList, 'Vacancies'>;

/**
 * VacanciesScreen — lists DRDO RAC advertised vacancies fetched from remote JSON.
 * Features: loading spinner, error state + Retry, empty state, pull-to-refresh.
 * Tapping a vacancy navigates to Biodata with the vacancy in route params.
 */
export default function VacanciesScreen({ navigation }: Props) {
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showingCached, setShowingCached] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    setShowingCached(false);

    try {
      const data = await fetchVacancies();
      setVacancies(data);
    } catch (err) {
      const cached = await loadCachedVacancies();
      if (cached && cached.length > 0) {
        setVacancies(cached);
        setShowingCached(true);
      } else {
        const message =
          err instanceof VacancyFetchError
            ? err.message
            : 'An unexpected error occurred.';
        setError(message);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Reload whenever screen comes into focus
  useFocusEffect(
    useCallback(() => {
      load(false);
    }, [load]),
  );

  const handleRefresh = () => load(true);

  const handleSelectVacancy = (vacancy: Vacancy) => {
    setLastOpenedVacancyId(vacancy.id);
    navigation.navigate('Biodata', { vacancy });
  };

  // ── Render states ─────────────────────────────────────────────────────────

  if (loading) {
    return (
      <SafeAreaView style={styles.centered} edges={['left', 'right', 'bottom']}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading vacancies…</Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.centered} edges={['left', 'right', 'bottom']}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorTitle}>Could not load vacancies</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <Button
          label="Retry"
          onPress={() => load(false)}
          style={styles.retryButton}
          accessibilityLabel="Retry loading vacancies"
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      {showingCached && (
        <View style={styles.cachedBanner}>
          <Text style={styles.cachedBannerText}>
            ℹ️ Showing saved data (offline or server unreachable)
          </Text>
        </View>
      )}
      <FlatList
        data={vacancies}
        keyExtractor={(item) => item.id}
        contentContainerStyle={
          vacancies.length === 0 ? styles.emptyContainer : styles.listContainer
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📭</Text>
            <Text style={styles.emptyTitle}>No vacancies available</Text>
            <Text style={styles.emptySub}>
              There are currently no advertised DRDO RAC vacancies. Pull down to
              refresh.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <VacancyCard vacancy={item} onPress={handleSelectVacancy} />
        )}
      />
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: VacancyCard
// ---------------------------------------------------------------------------

interface VacancyCardProps {
  vacancy: Vacancy;
  onPress: (vacancy: Vacancy) => void;
}

function VacancyCard({ vacancy, onPress }: VacancyCardProps) {
  const daysLeft = Math.ceil(
    (new Date(vacancy.lastDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
  );
  const isExpired = daysLeft < 0;
  const isUrgent = daysLeft >= 0 && daysLeft <= 7;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => onPress(vacancy)}
      accessibilityRole="button"
      accessibilityLabel={`Apply for ${vacancy.title} at ${vacancy.department}`}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {vacancy.title}
        </Text>
        <View
          style={[
            styles.deadlineBadge,
            isExpired && styles.deadlineBadgeExpired,
            isUrgent && !isExpired && styles.deadlineBadgeUrgent,
          ]}
        >
          <Text
            style={[
              styles.deadlineBadgeText,
              isExpired && styles.deadlineBadgeTextExpired,
              isUrgent && !isExpired && styles.deadlineBadgeTextUrgent,
            ]}
          >
            {isExpired ? 'Closed' : isUrgent ? `${daysLeft}d left` : `${daysLeft}d`}
          </Text>
        </View>
      </View>

      <Text style={styles.cardDept}>🏢 {vacancy.department}</Text>

      <Text style={styles.cardDocs}>
        📄 Required:{' '}
        {vacancy.requiredDocuments
          .map((d) => d.charAt(0).toUpperCase() + d.slice(1))
          .join(', ')}
      </Text>

      <Text style={styles.cardDate}>
        Last date: {new Date(vacancy.lastDate).toLocaleDateString('en-IN')}
      </Text>

      {!isExpired && (
        <Text style={styles.applyHint}>Tap to apply →</Text>
      )}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  cachedBanner: {
    backgroundColor: colors.info + '1a',
    borderBottomWidth: 1,
    borderBottomColor: colors.info + '33',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  cachedBannerText: {
    fontSize: fontSizes.xs,
    color: colors.info,
    fontWeight: fontWeights.medium,
    textAlign: 'center',
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: fontSizes.md,
    color: colors.textSecondary,
  },

  // Error state
  errorIcon: { fontSize: 48, marginBottom: spacing.md },
  errorTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  retryButton: { minWidth: 120 },

  // List
  listContainer: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  emptyContainer: {
    flexGrow: 1,
    padding: spacing.xl,
    justifyContent: 'center',
  },

  // Empty state
  emptyCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  emptyIcon: { fontSize: 48, marginBottom: spacing.md },
  emptyTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Vacancy card
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardPressed: { opacity: 0.78 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  cardTitle: {
    flex: 1,
    fontSize: fontSizes.md,
    fontWeight: fontWeights.bold,
    color: colors.textPrimary,
    marginRight: spacing.sm,
    lineHeight: 22,
  },
  deadlineBadge: {
    backgroundColor: colors.info + '20',
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  deadlineBadgeUrgent: {
    backgroundColor: colors.warning + '25',
  },
  deadlineBadgeExpired: {
    backgroundColor: colors.error + '20',
  },
  deadlineBadgeText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semiBold,
    color: colors.info,
  },
  deadlineBadgeTextUrgent: {
    color: colors.warning,
  },
  deadlineBadgeTextExpired: {
    color: colors.error,
  },
  cardDept: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  cardDocs: {
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    marginBottom: spacing.xs,
    lineHeight: 18,
  },
  cardDate: {
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  applyHint: {
    marginTop: spacing.sm,
    fontSize: fontSizes.xs,
    color: colors.highlight,
    fontWeight: fontWeights.semiBold,
    textAlign: 'right',
  },
});
