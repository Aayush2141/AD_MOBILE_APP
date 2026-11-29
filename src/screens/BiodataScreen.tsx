import React, { useEffect, useRef, useState } from 'react';
import {
  Text,
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { Biodata } from '../types/biodata';
import { DocumentType } from '../types/document';
import { BiodataErrors, validateBiodata } from '../utils/validation';
import { loadDraft, saveDraft } from '../services/draftStorage';
import TextField from '../components/TextField';
import Button from '../components/Button';
import { colors, fontSizes, fontWeights, spacing, borderRadius } from '../constants/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Biodata'>;

const EMPTY_BIODATA: Biodata = {
  fullName: '',
  dateOfBirth: '',
  fatherName: '',
  documentReference: '',
};

/**
 * BiodataScreen — collects applicant biodata before document upload
 * and persists in-progress edits as a debounced draft in AsyncStorage.
 * Accepts an optional vacancy param to show vacancy context.
 */
export default function BiodataScreen({ navigation, route }: Props) {
  const vacancy = route.params?.vacancy;
  const [form, setForm] = useState<Biodata>(EMPTY_BIODATA);
  const [selectedDocType, setSelectedDocType] = useState<DocumentType | null>(null);
  const [errors, setErrors] = useState<BiodataErrors>({});
  const [draftLoaded, setDraftLoaded] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore any saved draft on mount
  useEffect(() => {
    let active = true;
    loadDraft().then((draft) => {
      if (!active) return;
      if (draft) {
        setForm(draft.biodata);
        setSelectedDocType(draft.selectedDocumentType);
      }
      setDraftLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Save draft on change (debounced 300ms) after initial load
  useEffect(() => {
    if (!draftLoaded) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      saveDraft({
        biodata: form,
        selectedDocumentType: selectedDocType,
      });
    }, 300);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [form, selectedDocType, draftLoaded]);

  const updateField = (field: keyof Biodata, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleContinue = async () => {
    const trimmed: Biodata = {
      fullName: form.fullName.trim(),
      dateOfBirth: form.dateOfBirth.trim(),
      fatherName: form.fatherName.trim(),
      documentReference: form.documentReference.trim(),
    };

    const validationErrors = validateBiodata(trimmed);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    await saveDraft({
      biodata: trimmed,
      selectedDocumentType: selectedDocType,
    });

    navigation.navigate('Upload', { biodata: trimmed, vacancy });
  };

  return (
    <SafeAreaView style={styles.flex} edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.heading}>Applicant Biodata</Text>
          {vacancy && (
            <View style={styles.vacancyBanner}>
              <Text style={styles.vacancyBannerLabel}>Applying for</Text>
              <Text style={styles.vacancyBannerTitle} numberOfLines={2}>
                {vacancy.title}
              </Text>
              <Text style={styles.vacancyBannerDept}>{vacancy.department}</Text>
            </View>
          )}
          <Text style={styles.subheading}>
            Enter your details as submitted in your DRDO RAC application. We will
            cross-check your document against these values.
          </Text>

          <TextField
            label="Full Name"
            placeholder="e.g. Rahul Sharma"
            value={form.fullName}
            onChangeText={(text) => updateField('fullName', text)}
            error={errors.fullName}
            autoCapitalize="words"
          />

          <TextField
            label="Date of Birth (DD/MM/YYYY)"
            placeholder="e.g. 15/08/2000"
            value={form.dateOfBirth}
            onChangeText={(text) => updateField('dateOfBirth', text)}
            error={errors.dateOfBirth}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />

          <TextField
            label="Father's Name"
            placeholder="e.g. Suresh Sharma"
            value={form.fatherName}
            onChangeText={(text) => updateField('fatherName', text)}
            error={errors.fatherName}
            autoCapitalize="words"
          />

          <TextField
            label="Roll Number / CGPA / GATE Score"
            placeholder="e.g. MTK2019045 or 7.8 or 712"
            value={form.documentReference}
            onChangeText={(text) => updateField('documentReference', text)}
            error={errors.documentReference}
          />

          <Button
            label="Continue to Upload"
            onPress={handleContinue}
            style={styles.continueButton}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
  continueButton: {
    marginTop: spacing.md,
    alignSelf: 'center',
  },
  vacancyBanner: {
    backgroundColor: colors.primary + '0d',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.primary + '30',
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  vacancyBannerLabel: {
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    marginBottom: 2,
  },
  vacancyBannerTitle: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    lineHeight: 20,
  },
  vacancyBannerDept: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
