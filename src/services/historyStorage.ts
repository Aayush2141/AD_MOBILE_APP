/**
 * historyStorage.ts — Local persistence for verification scan history
 * using AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { DocumentType, VerificationResult } from '../types/document';

const HISTORY_STORAGE_KEY = '@docverify/scan_history';

export interface HistoryEntry {
  id: string;
  documentType: DocumentType;
  fileName: string;
  fileUri?: string;
  timestamp: string;
  matchedFields: number;
  totalFields: number;
  /** Full verification result stored for HistoryDetailScreen */
  result?: VerificationResult;
}

/**
 * Loads all saved verification history entries (newest first).
 */
export async function loadHistory(): Promise<HistoryEntry[]> {
  const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
}

/**
 * Saves a completed VerificationResult to local history (prepends newest entry).
 */
export async function saveHistoryEntry(
  result: VerificationResult,
  fileName: string,
  fileUri?: string,
): Promise<void> {
  try {
    let existing: HistoryEntry[] = [];
    try {
      existing = await loadHistory();
    } catch {
      existing = [];
    }

    const totalFields = result.extractedFields.length;
    const matchedFields = totalFields - result.mismatches.length;

    const entry: HistoryEntry = {
      id: result.id,
      documentType: result.documentType,
      fileName,
      fileUri,
      timestamp: result.verifiedAt,
      matchedFields,
      totalFields,
      result,
    };

    const updated = [entry, ...existing];
    await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('[historyStorage] saveHistoryEntry failed:', err);
  }
}
