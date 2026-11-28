import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HistoryStackParamList } from '../navigation/AppNavigator';
import { HistoryEntry, loadHistory } from '../services/historyStorage';
import Button from '../components/Button';
import {
  borderRadius,
  colors,
  fontSizes,
  fontWeights,
  spacing,
} from '../constants/theme';

type Props = NativeStackScreenProps<HistoryStackParamList, 'HistoryList'>;

/**
 * HistoryScreen — lists all past verifications using FlatList
 * with loading, empty, and error states.
 */
export default function HistoryScreen({ navigation }: Props) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await loadHistory();
      setEntries(data);
    } catch (err) {
      console.warn('[HistoryScreen] loadHistory error:', err);
      setError('Could not load verification history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchHistory();
    }, [fetchHistory]),
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.centered} edges={['left', 'right', 'bottom']}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Loading history…</Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.centered} edges={['left', 'right', 'bottom']}>
        <Text style={styles.errorTitle}>Something went wrong</Text>
        <Text style={styles.errorSub}>{error}</Text>
        <Button label="Try Again" onPress={fetchHistory} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={
          entries.length === 0 ? styles.emptyContainer : styles.listContainer
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No verification history</Text>
            <Text style={styles.emptySub}>
              Documents you verify will appear here so you can inspect them anytime.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const allMatched =
            item.totalFields > 0 && item.matchedFields === item.totalFields;

          return (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => navigation.navigate('HistoryDetail', { entry: item })}
              accessibilityRole="button"
            >
              <View style={styles.rowMeta}>
                <Text style={styles.rowTitle}>
                  {item.documentType.toUpperCase()} • {item.fileName}
                </Text>
                <Text style={styles.rowSub}>
                  {item.matchedFields}/{item.totalFields} fields matched •{' '}
                  {new Date(item.timestamp).toLocaleString()}
                </Text>
              </View>

              <View
                style={[
                  styles.badge,
                  allMatched ? styles.badgeMatch : styles.badgeMismatch,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    allMatched ? styles.badgeTextMatch : styles.badgeTextMismatch,
                  ]}
                >
                  {allMatched ? 'Matched' : 'Mismatch'}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  errorTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.error,
    marginBottom: spacing.xs,
  },
  errorSub: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  listContainer: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  emptySub: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowPressed: {
    opacity: 0.75,
  },
  rowMeta: {
    flex: 1,
    marginRight: spacing.sm,
  },
  rowTitle: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semiBold,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  rowSub: {
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  badge: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
  },
  badgeMatch: {
    backgroundColor: colors.success + '20',
  },
  badgeMismatch: {
    backgroundColor: colors.warning + '24',
  },
  badgeText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semiBold,
  },
  badgeTextMatch: {
    color: colors.success,
  },
  badgeTextMismatch: {
    color: colors.warning,
  },
});
