import React, { useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { persistPickedFile } from '../services/filePicker';
import { verifyDocument } from '../services/verificationService';
import { saveHistoryEntry } from '../services/historyStorage';
import { clearDraft } from '../services/draftStorage';
import Button from '../components/Button';
import {
  borderRadius,
  colors,
  fontSizes,
  fontWeights,
  spacing,
} from '../constants/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Preview'>;

/**
 * PreviewScreen — lets the user confirm the picked image or PDF
 * before persisting it to documentDirectory and starting verification.
 */
export default function PreviewScreen({ navigation, route }: Props) {
  const { biodata, documentType, file } = route.params;
  const [loading, setLoading] = useState(false);

  const isImage = file.mimeType.startsWith('image/');

  const handleConfirm = async () => {
    try {
      setLoading(true);
      const persistedFile = await persistPickedFile(file);
      const result = await verifyDocument(documentType, persistedFile, biodata);
      await saveHistoryEntry(result, persistedFile.name, persistedFile.uri);
      await clearDraft();
      navigation.navigate('Result', { result });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Verification failed. Please try again.';
      Alert.alert('Verification Error', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.heading}>Review Your Document</Text>
        <Text style={styles.subheading}>
          Confirm this file is clear and matches the selected category (
          {documentType.toUpperCase()}).
        </Text>

        <View style={styles.previewBox}>
          {isImage ? (
            <Image
              source={{ uri: file.uri }}
              style={styles.imagePreview}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.pdfPlaceholder}>
              <Text style={styles.pdfIcon}>📄</Text>
              <Text style={styles.pdfLabel}>PDF Document</Text>
            </View>
          )}

          <View style={styles.fileInfo}>
            <Text style={styles.fileName}>{file.name}</Text>
            <Text style={styles.fileMime}>{file.mimeType}</Text>
          </View>
        </View>

        <Button
          label={loading ? 'Verifying…' : 'Use this'}
          onPress={handleConfirm}
          loading={loading}
          style={styles.primaryBtn}
        />

        <Button
          label="Choose another"
          variant="outline"
          onPress={() => navigation.goBack()}
          disabled={loading}
          style={styles.secondaryBtn}
        />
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
    lineHeight: 20,
  },
  previewBox: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: spacing.xl,
  },
  imagePreview: {
    width: '100%',
    height: 280,
    backgroundColor: colors.primaryLight,
  },
  pdfPlaceholder: {
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  pdfIcon: {
    fontSize: 54,
    marginBottom: spacing.xs,
  },
  pdfLabel: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semiBold,
    color: colors.textSecondary,
  },
  fileInfo: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  fileName: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semiBold,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  fileMime: {
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  primaryBtn: {
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  secondaryBtn: {
    alignSelf: 'center',
  },
});
