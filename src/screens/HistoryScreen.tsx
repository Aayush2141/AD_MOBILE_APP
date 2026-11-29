import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import {
  HistoryEntry,
  loadHistory,
  saveFailedHistoryEntry,
  saveHistoryEntry,
} from '../services/historyStorage';
import { verifyDocument } from '../services/verificationService';
import { useNetworkStatus } from '../utils/useNetworkStatus';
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
 * with loading, empty, error, and failed-item retry / re-sync states.
 */
export default function HistoryScreen({ navigation }: Props) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryingIds, setRetryingIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { isConnected, isOffline } = useNetworkStatus();
  const wasOfflineRef = useRef(false);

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

  const retrySingleEntry = useCallback(async (entry: HistoryEntry) => {
    if (!entry.biodata || !entry.fileUri) {
      Alert.alert('Cannot Retry', 'Original document details are unavailable.');
      return;
    }

    setRetryingIds((prev) => [...prev, entry.id]);
    try {
      const result = await verifyDocument(
        entry.documentType,
        {
          uri: entry.fileUri,
          name: entry.fileName,
          mimeType: entry.fileMimeType ?? 'application/pdf',
        },
        entry.biodata,
        { verificationId: entry.id, simulateFailureChance: 0 },
      );
      await saveHistoryEntry(
        result,
        entry.fileName,
        entry.fileUri,
        entry.fileMimeType,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Retry failed. Please try again.';
      await saveFailedHistoryEntry({
        id: entry.id,
        documentType: entry.documentType,
        fileName: entry.fileName,
        fileUri: entry.fileUri,
        fileMimeType: entry.fileMimeType ?? 'application/pdf',
        biodata: entry.biodata,
        errorMessage: msg,
      });
    } finally {
      setRetryingIds((prev) => prev.filter((id) => id !== entry.id));
      await fetchHistory();
    }
  }, [fetchHistory]);

  const failedEntries = entries.filter((item) => item.status === 'failed');

  const retryAllFailed = useCallback(async () => {
    if (isOffline) {
      Alert.alert('Offline', 'Reconnect to the internet to retry failed items.');
      return;
    }
    for (const entry of failedEntries) {
      await retrySingleEntry(entry);
    }
  }, [failedEntries, isOffline, retrySingleEntry]);

  // Offer to re-sync when connection returns while failed items exist
  useEffect(() => {
    if (isOffline) {
      wasOfflineRef.current = true;
      return;
    }
    if (wasOfflineRef.current && isConnected && failedEntries.length > 0) {
      wasOfflineRef.current = false;
      Alert.alert(
        'Back Online',
        `You have ${failedEntries.length} failed verification(s). Retry them now?`,
        [
          { text: 'Later', style: 'cancel' },
          { text: 'Retry all', onPress: () => retryAllFailed() },
        ],
      );
    }
  }, [failedEntries.length, isConnected, isOffline, retryAllFailed]);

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
        ListHeaderComponent={
          failedEntries.length > 0 && isConnected ? (
            <View style={styles.retryAllBanner}>
              <Text style={styles.retryAllText}>
                {failedEntries.length} failed verification(s) pending
              </Text>
              <Pressable
                onPress={retryAllFailed}
                style={({ pressed }) => [
                  styles.retryAllBtn,
                  pressed && styles.rowPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Retry all failed verifications"
              >
                <Text style={styles.retryAllBtnText}>Retry all</Text>
              </Pressable>
            </View>
          ) : undefined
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
          const isFailed = item.status === 'failed';
          const isRetrying = retryingIds.includes(item.id);
          const allMatched =
            !isFailed &&
            item.totalFields > 0 &&
            item.matchedFields === item.totalFields;

          return (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => navigation.navigate('HistoryDetail', { entry: item })}
              accessibilityRole="button"
              accessibilityLabel={`View ${item.documentType} verification details for ${item.fileName}`}
            >
              <View style={styles.rowMeta}>
                <Text style={styles.rowTitle}>
                  {item.documentType.toUpperCase()} • {item.fileName}
                </Text>
                <Text style={styles.rowSub}>
                  {isFailed
                    ? item.errorMessage ?? 'Verification failed'
                    : `${item.matchedFields}/${item.totalFields} fields matched`}{' '}
                  • {new Date(item.timestamp).toLocaleDateString()}
                </Text>
              </View>

              {isFailed ? (
                <Pressable
                  onPress={() => retrySingleEntry(item)}
                  disabled={isRetrying || isOffline}
                  style={({ pressed }) => [
                    styles.retryBtn,
                    (isRetrying || isOffline) && styles.retryBtnDisabled,
                    pressed && styles.rowPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Retry verification for ${item.fileName}`}
                >
                  <Text style={styles.retryBtnText}>
                    {isRetrying ? 'Retrying…' : 'Retry'}
                  </Text>
                </Pressable>
              ) : (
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
              )}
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
  retryAllBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.error + '14',
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  retryAllText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semiBold,
    color: colors.error,
    flex: 1,
    marginRight: spacing.sm,
  },
  retryAllBtn: {
    backgroundColor: colors.error,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
  },
  retryAllBtnText: {
    color: colors.white,
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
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
  retryBtn: {
    backgroundColor: colors.error,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.sm,
  },
  retryBtnDisabled: {
    opacity: 0.5,
  },
  retryBtnText: {
    color: colors.white,
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
  },
});
