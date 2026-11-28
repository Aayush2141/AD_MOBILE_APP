/**
 * historyStorage.ts — Local persistence for verification scan history
 * using AsyncStorage, with id-based deduplication for retries.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Biodata } from '../types/biodata';
import {
  DocumentType,
  VerificationResult,
  VerificationStatus,
} from '../types/document';

const HISTORY_STORAGE_KEY = '@docverify/scan_history';

export interface HistoryEntry {
  id: string;
  documentType: DocumentType;
  fileName: string;
  fileUri?: string;
  fileMimeType?: string;
  timestamp: string;
  matchedFields: number;
  totalFields: number;
  status?: VerificationStatus;
  errorMessage?: string;
  /** Stored when a job fails so it can be retried later */
  biodata?: Biodata;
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
 * Inserts or updates a history entry by id so retries never create duplicates.
 */
async function upsertHistoryEntry(entry: HistoryEntry): Promise<void> {
  let existing: HistoryEntry[] = [];
  try {
    existing = await loadHistory();
  } catch {
    existing = [];
  }

  const index = existing.findIndex((item) => item.id === entry.id);
  let updated: HistoryEntry[];
  if (index >= 0) {
    updated = [...existing];
    updated[index] = entry;
  } else {
    updated = [entry, ...existing];
  }

  await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
}

/**
 * Saves a completed VerificationResult to local history (deduplicated by id).
 */
export async function saveHistoryEntry(
  result: VerificationResult,
  fileName: string,
  fileUri?: string,
  fileMimeType?: string,
): Promise<void> {
  try {
    const totalFields = result.extractedFields.length;
    const matchedFields = totalFields - result.mismatches.length;

    const entry: HistoryEntry = {
      id: result.id,
      documentType: result.documentType,
      fileName,
      fileUri,
      fileMimeType,
      timestamp: result.verifiedAt,
      matchedFields,
      totalFields,
      status: result.status,
      result,
    };

    await upsertHistoryEntry(entry);
  } catch (err) {
    console.warn('[historyStorage] saveHistoryEntry failed:', err);
  }
}

/**
 * Saves a failed or offline verification attempt so it can be retried later
 * without creating duplicate entries.
 */
export async function saveFailedHistoryEntry(params: {
  id: string;
  documentType: DocumentType;
  fileName: string;
  fileUri: string;
  fileMimeType: string;
  biodata: Biodata;
  errorMessage: string;
}): Promise<void> {
  try {
    const entry: HistoryEntry = {
      id: params.id,
      documentType: params.documentType,
      fileName: params.fileName,
      fileUri: params.fileUri,
      fileMimeType: params.fileMimeType,
      timestamp: new Date().toISOString(),
      matchedFields: 0,
      totalFields: 0,
      status: 'failed',
      errorMessage: params.errorMessage,
      biodata: params.biodata,
    };

    await upsertHistoryEntry(entry);
  } catch (err) {
    console.warn('[historyStorage] saveFailedHistoryEntry failed:', err);
  }
}
