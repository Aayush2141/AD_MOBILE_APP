import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Pressable,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { DocumentType } from '../types/document';
import DocumentTypeCard, { ALL_DOCUMENT_TYPES } from '../components/DocumentTypeCard';
import Button from '../components/Button';
import { pickDocument, pickImage, takePhoto, PickedFile } from '../services/filePicker';
import { verifyDocument } from '../services/verificationService';
import { saveHistoryEntry } from '../services/historyStorage';
import { clearDraft, loadDraft, saveDraft } from '../services/draftStorage';
import { colors, fontSizes, fontWeights, spacing, borderRadius } from '../constants/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Upload'>;

/**
 * UploadScreen — two-step form:
 *   Step 1 (Commit 5): select document type
 *   Step 2 (Commit 6): pick or capture the actual file
 *   Step 3 (Commit 7): run mock verification, navigate to ResultScreen
 */
export default function UploadScreen({ navigation, route }: Props) {
  const { biodata } = route.params;
  const [selectedType, setSelectedType] = useState<DocumentType | null>(null);
  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [loading, setLoading] = useState(false);

  // Restore saved document type from draft if present
  useEffect(() => {
    let active = true;
    loadDraft().then((draft) => {
      if (active && draft?.selectedDocumentType) {
        setSelectedType(draft.selectedDocumentType);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectType = (type: DocumentType) => {
    setSelectedType(type);
    saveDraft({ biodata, selectedDocumentType: type });
  };

  // ── File picker handlers ────────────────────────────────────────────────

  const handlePickDocument = async () => {
    const file = await pickDocument();
    if (file) setPickedFile(file);
  };

  const handlePickImage = async () => {
    const file = await pickImage();
    if (file) setPickedFile(file);
  };

  const handleTakePhoto = async () => {
    const file = await takePhoto();
    if (file) setPickedFile(file);
  };

  // ── Continue: run mock verification ─────────────────────────────────────

  const handleContinue = async () => {
    if (!selectedType || !pickedFile) return;

    try {
      setLoading(true);
      const result = await verifyDocument(selectedType, pickedFile, biodata);
      await saveHistoryEntry(result, pickedFile.name, pickedFile.uri);
      await clearDraft();
      // Navigate to ResultScreen, passing the result via params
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

  // ── Helpers ──────────────────────────────────────────────────────────────

  const isImage = pickedFile?.mimeType.startsWith('image/') ?? false;
  const canContinue = selectedType !== null && pickedFile !== null;

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
      {/* ── Step 1: document type ── */}
      <Text style={styles.sectionTitle}>Step 1 — Select Document Type</Text>
      <Text style={styles.sectionSub}>
        Choose the category of the document you want to verify.
      </Text>

      {ALL_DOCUMENT_TYPES.map((type) => (
        <DocumentTypeCard
          key={type}
          type={type}
          selected={selectedType === type}
          onSelect={handleSelectType}
        />
      ))}

      {/* ── Step 2: pick the file ── */}
      <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>
        Step 2 — Add Your Document
      </Text>
      <Text style={styles.sectionSub}>
        Upload a PDF or take / choose an image of your document.
      </Text>

      <View style={styles.pickerRow}>
        <PickerButton icon="📂" label="Choose PDF"    onPress={handlePickDocument} />
        <PickerButton icon="🖼️" label="Choose Image"  onPress={handlePickImage}   />
        <PickerButton icon="📷" label="Take Photo"    onPress={handleTakePhoto}   />
      </View>

      {/* File preview */}
      {pickedFile && (
        <View style={styles.previewCard}>
          {isImage && (
            <Image
              source={{ uri: pickedFile.uri }}
              style={styles.previewImage}
              resizeMode="cover"
            />
          )}
          <View style={styles.previewMeta}>
            <Text style={styles.previewIcon}>{isImage ? '🖼️' : '📄'}</Text>
            <Text style={styles.previewName} numberOfLines={2}>
              {pickedFile.name}
            </Text>
            <Text style={styles.previewMime}>{pickedFile.mimeType}</Text>
          </View>
          <Pressable
            onPress={() => setPickedFile(null)}
            style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Remove selected file"
          >
            <Text style={styles.clearBtnText}>✕</Text>
          </Pressable>
        </View>
      )}

      {/* ── Continue / loading ── */}
      <Button
        label={loading ? 'Verifying…' : 'Continue'}
        onPress={handleContinue}
        disabled={!canContinue}
        loading={loading}
        style={styles.continueButton}
      />
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Local sub-component
// ---------------------------------------------------------------------------

interface PickerButtonProps { icon: string; label: string; onPress: () => void; }
function PickerButton({ icon, label, onPress }: PickerButtonProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.pickerBtn, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text style={styles.pickerBtnIcon}>{icon}</Text>
      <Text style={styles.pickerBtnLabel}>{label}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1, backgroundColor: colors.background },
  pressed: { opacity: 0.75 },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  sectionTitle: { fontSize: fontSizes.lg, fontWeight: fontWeights.bold, color: colors.primary, marginBottom: spacing.xs },
  sectionSub: { fontSize: fontSizes.sm, color: colors.textSecondary, marginBottom: spacing.md, lineHeight: 20 },
  pickerRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  pickerBtn: { flex: 1, backgroundColor: colors.surface, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.border, paddingVertical: spacing.md, alignItems: 'center' },
  pickerBtnIcon: { fontSize: 24, marginBottom: 4 },
  pickerBtnLabel: { fontSize: fontSizes.xs, fontWeight: fontWeights.medium, color: colors.textPrimary, textAlign: 'center' },
  previewCard: { backgroundColor: colors.surface, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', marginBottom: spacing.md, flexDirection: 'row', alignItems: 'center' },
  previewImage: { width: 72, height: 72 },
  previewMeta: { flex: 1, padding: spacing.sm },
  previewIcon: { fontSize: 18, marginBottom: 2 },
  previewName: { fontSize: fontSizes.sm, fontWeight: fontWeights.medium, color: colors.textPrimary },
  previewMime: { fontSize: fontSizes.xs, color: colors.textMuted, marginTop: 2 },
  clearBtn: { padding: spacing.md },
  clearBtnText: { fontSize: fontSizes.md, color: colors.textMuted },
  continueButton: { marginTop: spacing.lg, alignSelf: 'center' },
});
