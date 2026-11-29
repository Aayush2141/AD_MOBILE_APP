import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { VerificationJobStatus } from '../types/document';
import { verifyDocument } from '../services/verificationService';
import {
  saveFailedHistoryEntry,
  saveHistoryEntry,
} from '../services/historyStorage';
import { clearDraft } from '../services/draftStorage';
import { notifyVerificationComplete } from '../services/notifications';
import { useAppState } from '../utils/useAppState';
import Button from '../components/Button';
import {
  borderRadius,
  colors,
  fontSizes,
  fontWeights,
  spacing,
} from '../constants/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Processing'>;

const STEPS: { key: Exclude<VerificationJobStatus, 'failed'>; label: string }[] = [
  { key: 'uploading', label: 'Uploading document' },
  { key: 'extracting', label: 'Extracting fields with IDP' },
  { key: 'verifying', label: 'Comparing against biodata' },
  { key: 'done', label: 'Verification complete' },
];

/**
 * ProcessingScreen — displays a vertical step tracker for the verification
 * lifecycle and provides a Retry action if a stage fails.
 */
export default function ProcessingScreen({ navigation, route }: Props) {
  const { biodata, documentType, file } = route.params;
  const [status, setStatus] = useState<VerificationJobStatus>('uploading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const runIdRef = useRef(0);
  const jobIdRef = useRef(`ver-${Date.now()}`);
  const appState = useAppState();
  const appStateRef = useRef(appState);

  useEffect(() => {
    appStateRef.current = appState;
  }, [appState]);

  // Prevent Android hardware back button from interrupting an active verification job
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (status !== 'failed' && status !== 'done') {
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [status]);

  const runVerification = useCallback(async () => {
    const currentRunId = ++runIdRef.current;
    setErrorMessage(null);
    setStatus('uploading');

    try {
      const netState = await NetInfo.fetch();
      if (netState.isConnected === false) {
        throw new Error('No internet connection. Saved to history for retry.');
      }

      const result = await verifyDocument(documentType, file, biodata, {
        verificationId: jobIdRef.current,
        onProgress: (nextStatus) => {
          if (runIdRef.current === currentRunId) {
            setStatus(nextStatus);
          }
        },
      });

      if (runIdRef.current !== currentRunId) return;

      await saveHistoryEntry(result, file.name, file.uri, file.mimeType);
      await clearDraft();
      await notifyVerificationComplete(result, appStateRef.current !== 'active');
      navigation.replace('Result', { result });
    } catch (err) {
      if (runIdRef.current !== currentRunId) return;
      const msg =
        err instanceof Error
          ? err.message
          : 'Verification failed. Please try again.';
      setStatus('failed');
      setErrorMessage(msg);

      await saveFailedHistoryEntry({
        id: jobIdRef.current,
        documentType,
        fileName: file.name,
        fileUri: file.uri,
        fileMimeType: file.mimeType,
        biodata,
        errorMessage: msg,
      });
    }
  }, [biodata, documentType, file, navigation]);

  useEffect(() => {
    runVerification();
    return () => {
      // Invalidate any in-flight run if user navigates away
      runIdRef.current += 1;
    };
  }, [runVerification]);

  const activeIndex =
    status === 'failed'
      ? -1
      : STEPS.findIndex((step) => step.key === status);

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.heading}>
          {status === 'failed' ? 'Verification Failed' : 'Verifying Document'}
        </Text>
        <Text style={styles.subheading}>
          {documentType.toUpperCase()} • {file.name}
        </Text>

        {/* ── Vertical step tracker ── */}
        <View style={styles.trackerCard}>
          {STEPS.map((step, index) => {
            const isCompleted =
              status === 'done' || (activeIndex > index && status !== 'failed');
            const isActive = status !== 'failed' && status !== 'done' && activeIndex === index;

            return (
              <View key={step.key} style={styles.stepRow}>
                <View style={styles.stepLeft}>
                  <View
                    style={[
                      styles.stepCircle,
                      isCompleted && styles.stepCircleDone,
                      isActive && styles.stepCircleActive,
                    ]}
                  >
                    {isCompleted ? (
                      <Text style={styles.stepCheck}>✓</Text>
                    ) : isActive ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <Text style={styles.stepIndex}>{index + 1}</Text>
                    )}
                  </View>
                  {index < STEPS.length - 1 && <View style={styles.stepLine} />}
                </View>

                <View style={styles.stepContent}>
                  <Text
                    style={[
                      styles.stepLabel,
                      isActive && styles.stepLabelActive,
                      isCompleted && styles.stepLabelDone,
                    ]}
                  >
                    {step.label}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* ── Failure state + Retry ── */}
        {status === 'failed' && (
          <View style={styles.failedBox}>
            <Text style={styles.failedTitle}>Failed</Text>
            <Text style={styles.failedMessage}>
              {errorMessage ?? 'An unexpected error occurred.'}
            </Text>
            <Button
              label="Retry"
              onPress={runVerification}
              style={styles.retryBtn}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  heading: {
    fontSize: fontSizes.xl,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  subheading: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  trackerCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepLeft: {
    alignItems: 'center',
    marginRight: spacing.md,
  },
  stepCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: colors.accent,
  },
  stepCircleDone: {
    backgroundColor: colors.success,
  },
  stepCheck: {
    color: colors.white,
    fontSize: fontSizes.md,
    fontWeight: fontWeights.bold,
  },
  stepIndex: {
    color: colors.textSecondary,
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
  },
  stepLine: {
    width: 2,
    height: 24,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  stepContent: {
    flex: 1,
    paddingTop: 4,
    paddingBottom: spacing.md,
  },
  stepLabel: {
    fontSize: fontSizes.md,
    color: colors.textMuted,
  },
  stepLabelActive: {
    color: colors.accent,
    fontWeight: fontWeights.bold,
  },
  stepLabelDone: {
    color: colors.success,
    fontWeight: fontWeights.semiBold,
  },
  failedBox: {
    backgroundColor: colors.error + '14',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.error,
    padding: spacing.lg,
    alignItems: 'center',
  },
  failedTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.error,
    marginBottom: spacing.xs,
  },
  failedMessage: {
    fontSize: fontSizes.sm,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  retryBtn: {
    alignSelf: 'center',
  },
});
