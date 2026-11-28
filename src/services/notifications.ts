/**
 * notifications.ts — Local notification permission, scheduling, and
 * deduplication for background verification completions.
 */

import * as Notifications from 'expo-notifications';
import { Alert } from 'react-native';
import { VerificationResult } from '../types/document';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let hasAskedForPermission = false;
const notifiedVerificationIds = new Set<string>();

function showPermissionExplanation(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Stay Updated on Verifications',
      'DocVerify can send a local notification if your document finishes verifying while the app is in the background.',
      [
        { text: 'Not Now', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Enable', onPress: () => resolve(true) },
      ],
    );
  });
}

/**
 * Requests notification permission on the user's first verification with
 * a short explanation first. Handles denial gracefully without blocking.
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (hasAskedForPermission || !current.canAskAgain) return false;

    hasAskedForPermission = true;
    const userAgreed = await showPermissionExplanation();
    if (!userAgreed) return false;

    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch (err) {
    console.warn('[notifications] permission check failed:', err);
    return false;
  }
}

/**
 * Schedules a local notification when verification completes in the
 * background. Deduplicated by verification id and suppressed when active.
 */
export async function notifyVerificationComplete(
  result: VerificationResult,
  isAppInBackground: boolean,
): Promise<void> {
  if (!isAppInBackground) {
    return;
  }

  if (notifiedVerificationIds.has(result.id)) {
    return;
  }

  try {
    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted) return;

    notifiedVerificationIds.add(result.id);

    const total = result.extractedFields.length;
    const matched = total - result.mismatches.length;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Verification Complete',
        body: `Verification complete: ${matched} of ${total} fields matched`,
        data: { result },
      },
      trigger: null,
    });
  } catch (err) {
    console.warn('[notifications] schedule failed:', err);
  }
}
