/**
 * draftStorage.ts — Persists the in-progress biodata form and selected
 * document type in AsyncStorage so drafts survive app restarts.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Biodata } from '../types/biodata';
import { DocumentType } from '../types/document';

const DRAFT_STORAGE_KEY = '@docverify/biodata_draft';

export interface VerificationDraft {
  biodata: Biodata;
  selectedDocumentType: DocumentType | null;
}

/**
 * Saves the current draft (biodata + selected document type) as JSON.
 */
export async function saveDraft(draft: VerificationDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch (err) {
    console.warn('[draftStorage] saveDraft failed:', err);
  }
}

/**
 * Loads any previously saved draft from AsyncStorage, or returns null.
 */
export async function loadDraft(): Promise<VerificationDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VerificationDraft>;
    if (!parsed || typeof parsed !== 'object' || !parsed.biodata) {
      return null;
    }
    return {
      biodata: {
        fullName: parsed.biodata.fullName ?? '',
        dateOfBirth: parsed.biodata.dateOfBirth ?? '',
        fatherName: parsed.biodata.fatherName ?? '',
        documentReference: parsed.biodata.documentReference ?? '',
      },
      selectedDocumentType: parsed.selectedDocumentType ?? null,
    };
  } catch (err) {
    console.warn('[draftStorage] loadDraft failed:', err);
    return null;
  }
}

/**
 * Clears the saved draft after a successful submission.
 */
export async function clearDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch (err) {
    console.warn('[draftStorage] clearDraft failed:', err);
  }
}
