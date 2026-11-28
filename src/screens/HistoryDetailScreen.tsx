import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HistoryStackParamList } from '../navigation/AppNavigator';
import { ExtractedField } from '../types/document';
import {
  borderRadius,
  colors,
  fontSizes,
  fontWeights,
  spacing,
} from '../constants/theme';

type Props = NativeStackScreenProps<HistoryStackParamList, 'HistoryDetail'>;

function formatKey(key: string): string {
  return key
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * HistoryDetailScreen — shows the full saved verification result
 * passed via route.params when tapping an item in HistoryScreen.
 */
export default function HistoryDetailScreen({ route }: Props) {
  const { entry } = route.params;
  const allMatched =
    entry.totalFields > 0 && entry.matchedFields === entry.totalFields;
  const fields: ExtractedField[] = entry.result?.extractedFields ?? [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Summary card ── */}
        <View style={styles.summaryCard}>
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
              {allMatched ? 'All Fields Matched' : 'Mismatches Found'}
            </Text>
          </View>

          <Text style={styles.title}>{entry.documentType.toUpperCase()}</Text>
          <Text style={styles.meta}>File: {entry.fileName}</Text>
          <Text style={styles.meta}>
            Verified: {new Date(entry.timestamp).toLocaleString()}
          </Text>
          <Text style={styles.summaryCount}>
            {entry.matchedFields} of {entry.totalFields} fields matched
          </Text>
        </View>

        {/* ── Extracted fields ── */}
        <Text style={styles.sectionTitle}>Extracted Fields</Text>

        {fields.length === 0 ? (
          <View style={styles.emptyFields}>
            <Text style={styles.emptyFieldsText}>
              Detailed field breakdown is not available for this entry.
            </Text>
          </View>
        ) : (
          fields.map((field) => {
            const matched = field.matchesBiodata;
            return (
              <View
                key={field.key}
                style={[
                  styles.fieldRow,
                  matched ? styles.fieldMatch : styles.fieldMismatch,
                ]}
              >
                <Text style={styles.indicator}>{matched ? '✓' : '✗'}</Text>
                <View style={styles.fieldBody}>
                  <Text style={styles.fieldKey}>{formatKey(field.key)}</Text>
                  <Text style={styles.fieldValue}>{field.value}</Text>
                  {!matched && (
                    <Text style={styles.mismatchNote}>
                      Does not match applicant biodata
                    </Text>
                  )}
                </View>
                <Text style={styles.confidence}>
                  {Math.round(field.confidence * 100)}%
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
    marginBottom: spacing.sm,
  },
  badgeMatch: { backgroundColor: colors.success + '20' },
  badgeMismatch: { backgroundColor: colors.warning + '24' },
  badgeText: { fontSize: fontSizes.xs, fontWeight: fontWeights.semiBold },
  badgeTextMatch: { color: colors.success },
  badgeTextMismatch: { color: colors.warning },
  title: {
    fontSize: fontSizes.xl,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  meta: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  summaryCount: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semiBold,
    color: colors.accent,
    marginTop: spacing.sm,
  },
  sectionTitle: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semiBold,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  emptyFields: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyFieldsText: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderLeftWidth: 4,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  fieldMatch: { borderLeftColor: colors.success },
  fieldMismatch: { borderLeftColor: colors.error },
  indicator: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
  },
  fieldBody: { flex: 1 },
  fieldKey: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semiBold,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  fieldValue: {
    fontSize: fontSizes.md,
    color: colors.textPrimary,
  },
  mismatchNote: {
    fontSize: fontSizes.xs,
    color: colors.error,
    marginTop: 4,
  },
  confidence: {
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
});
