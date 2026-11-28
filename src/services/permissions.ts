/**
 * permissions.ts — Camera and photo-library permission flow with rationale,
 * re-checking on every use, and Linking.openSettings() when blocked.
 */

import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

export type PermissionOutcome = 'granted' | 'denied' | 'blocked';

function showBlockedAlert(featureLabel: string): void {
  Alert.alert(
    `${featureLabel} Permission Blocked`,
    `DocVerify needs ${featureLabel.toLowerCase()} access to capture or select your document. Please enable it in Settings.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open Settings', onPress: () => Linking.openSettings() },
    ],
  );
}

function showRationaleAlert(title: string, message: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Not Now', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Continue', onPress: () => resolve(true) },
    ]);
  });
}

async function runPermissionFlow(
  featureLabel: string,
  rationaleTitle: string,
  rationaleMessage: string,
  getPermission: () => Promise<ImagePicker.PermissionResponse>,
  requestPermission: () => Promise<ImagePicker.PermissionResponse>,
): Promise<PermissionOutcome> {
  // Always re-check current status so revoked permissions are detected
  const current = await getPermission();
  if (current.granted) {
    return 'granted';
  }

  if (!current.canAskAgain) {
    showBlockedAlert(featureLabel);
    return 'blocked';
  }

  const shouldRequest = await showRationaleAlert(
    rationaleTitle,
    rationaleMessage,
  );
  if (!shouldRequest) {
    return 'denied';
  }

  const next = await requestPermission();
  if (next.granted) {
    return 'granted';
  }

  if (!next.canAskAgain) {
    showBlockedAlert(featureLabel);
    return 'blocked';
  }

  Alert.alert(
    `${featureLabel} Permission Denied`,
    `Without ${featureLabel.toLowerCase()} access, DocVerify cannot select this document.`,
  );
  return 'denied';
}

export function ensureMediaLibraryPermission(): Promise<PermissionOutcome> {
  return runPermissionFlow(
    'Photo Library',
    'Allow Photo Library Access',
    'DocVerify needs access to your photo library so you can select an existing image of your certificate or marksheet.',
    ImagePicker.getMediaLibraryPermissionsAsync,
    ImagePicker.requestMediaLibraryPermissionsAsync,
  );
}

export function ensureCameraPermission(): Promise<PermissionOutcome> {
  return runPermissionFlow(
    'Camera',
    'Allow Camera Access',
    'DocVerify needs camera access so you can take a clear photo of your DRDO RAC document.',
    ImagePicker.getCameraPermissionsAsync,
    ImagePicker.requestCameraPermissionsAsync,
  );
}
