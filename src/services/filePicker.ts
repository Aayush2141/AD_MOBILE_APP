/**
 * filePicker.ts — thin wrappers around expo-document-picker,
 * expo-image-picker, and expo-file-system persistence.
 */

import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Alert } from 'react-native';
import {
  ensureCameraPermission,
  ensureMediaLibraryPermission,
} from './permissions';

/** Normalised file descriptor returned by all picker functions. */
export interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
}

/**
 * Copies a picked file from its temporary OS cache URI (which the OS may
 * evict at any time) into FileSystem.documentDirectory so the persisted
 * path remains valid when opened later from verification history.
 */
export async function persistPickedFile(file: PickedFile): Promise<PickedFile> {
  const baseDir = FileSystem.documentDirectory;
  if (!baseDir) {
    return file;
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const destUri = `${baseDir}doc_${Date.now()}_${safeName}`;

  try {
    await FileSystem.copyAsync({
      from: file.uri,
      to: destUri,
    });
    return {
      ...file,
      uri: destUri,
    };
  } catch (err) {
    console.warn('[filePicker] persistPickedFile failed, using original URI:', err);
    return file;
  }
}

/**
 * pickDocument — opens the OS file browser filtered to PDF files.
 * Returns a PickedFile, or null if the user cancelled or an error occurred.
 */
export async function pickDocument(): Promise<PickedFile | null> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });

    if (result.canceled) return null;

    const asset = result.assets[0];
    return {
      uri: asset.uri,
      name: asset.name ?? 'document.pdf',
      mimeType: asset.mimeType ?? 'application/pdf',
    };
  } catch (err) {
    console.warn('[filePicker] pickDocument error:', err);
    Alert.alert('Error', 'Could not open the document picker. Please try again.');
    return null;
  }
}

/**
 * pickImage — runs the rationale + permission flow, then opens the gallery.
 */
export async function pickImage(): Promise<PickedFile | null> {
  const outcome = await ensureMediaLibraryPermission();
  if (outcome !== 'granted') return null;

  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.9,
      allowsEditing: false,
    });

    if (result.canceled) return null;

    const asset = result.assets[0];
    const name = asset.fileName ?? asset.uri.split('/').pop() ?? 'image.jpg';
    const mimeType = asset.mimeType ?? 'image/jpeg';

    return { uri: asset.uri, name, mimeType };
  } catch (err) {
    console.warn('[filePicker] pickImage error:', err);
    Alert.alert('Error', 'Could not open the image picker. Please try again.');
    return null;
  }
}

/**
 * takePhoto — runs the rationale + permission flow, then opens the camera.
 */
export async function takePhoto(): Promise<PickedFile | null> {
  const outcome = await ensureCameraPermission();
  if (outcome !== 'granted') return null;

  try {
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.9,
      allowsEditing: true,
    });

    if (result.canceled) return null;

    const asset = result.assets[0];
    const name = asset.fileName ?? `photo_${Date.now()}.jpg`;
    const mimeType = asset.mimeType ?? 'image/jpeg';

    return { uri: asset.uri, name, mimeType };
  } catch (err) {
    console.warn('[filePicker] takePhoto error:', err);
    Alert.alert('Error', 'Could not open the camera. Please try again.');
    return null;
  }
}
